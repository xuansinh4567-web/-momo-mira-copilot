import { inspectPaymentUrl, scanPhishingMessage } from '@/lib/risk-engine';
import {
  McpToolDefinition,
  McpToolName,
  ToolExecutionContext,
  ToolTraceSpan,
} from '@/types/mira-security';
import { TransferChannelType } from '@/types/mira';
import { miraCache } from './cache';
import { runPreTransferDecision } from './decision-engine';
import { intelStore } from './intel-store';
import { observability } from './observability';
import { miraRag } from './rag';
import { authorize } from './rbac';

const MAX_TOOL_CALLS_PER_REQUEST = 5;
const rateLimitCounters = new Map<string, { windowStartMs: number; count: number }>();

function checkRateLimit(actorId: string, toolName: McpToolName, limitPerMin: number): boolean {
  const key = `${actorId}:${toolName}`;
  const now = Date.now();
  const current = rateLimitCounters.get(key);
  if (!current || now - current.windowStartMs > 60_000) {
    rateLimitCounters.set(key, { windowStartMs: now, count: 1 });
    return true;
  }
  if (current.count >= limitPerMin) {
    return false;
  }
  current.count += 1;
  return true;
}

function assertSafeUrlNoSsrf(rawUrl: string): boolean {
  try {
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    // Chống SSRF vào mạng nội bộ / metadata cloud
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const TOOL_REGISTRY: Record<McpToolName, McpToolDefinition<Record<string, unknown>, unknown>> = {
  lookup_recipient_intel: {
    name: 'lookup_recipient_intel',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:lookup_recipient_intel',
    timeoutMs: 150,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'HASH',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.accountNumber !== 'string' || r.accountNumber.trim().length < 4) {
        return { valid: false, error: 'accountNumber is required' };
      }
      return {
        valid: true,
        data: {
          bankOrWalletCode: typeof r.bankOrWalletCode === 'string' ? r.bankOrWalletCode : 'MOMO',
          accountNumber: r.accountNumber.trim(),
        },
      };
    },
    execute: async (input) =>
      intelStore.lookupRecipient(
        String(input.bankOrWalletCode),
        String(input.accountNumber)
      ),
  },
  check_blacklist: {
    name: 'check_blacklist',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:check_blacklist',
    timeoutMs: 100,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'HASH',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.accountNumber !== 'string' || r.accountNumber.trim().length < 4) {
        return { valid: false, error: 'accountNumber is required' };
      }
      return {
        valid: true,
        data: {
          bankOrWalletCode: typeof r.bankOrWalletCode === 'string' ? r.bankOrWalletCode : 'MOMO',
          accountNumber: r.accountNumber.trim(),
        },
      };
    },
    execute: async (input) => ({
      blacklisted: Boolean(
        intelStore.checkBlacklist(String(input.bankOrWalletCode), String(input.accountNumber))
      ),
    }),
  },
  check_whitelist: {
    name: 'check_whitelist',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:check_whitelist',
    timeoutMs: 100,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'HASH',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.accountNumber !== 'string') return { valid: false, error: 'accountNumber required' };
      return {
        valid: true,
        data: {
          bankOrWalletCode: typeof r.bankOrWalletCode === 'string' ? r.bankOrWalletCode : 'MOMO',
          accountNumber: r.accountNumber.trim(),
        },
      };
    },
    execute: async (input, ctx) => ({
      whitelisted: Boolean(
        intelStore.checkWhitelist(
          ctx.userScopedActorId,
          String(input.bankOrWalletCode),
          String(input.accountNumber)
        )
      ),
    }),
  },
  get_risk_signals: {
    name: 'get_risk_signals',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:get_risk_signals',
    timeoutMs: 150,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'REDACT',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.accountNumber !== 'string' || typeof r.amountVnd !== 'number') {
        return { valid: false, error: 'accountNumber and numeric amountVnd required' };
      }
      return { valid: true, data: r };
    },
    execute: async (input, ctx) => {
      const channelType: TransferChannelType =
        input.channelType === 'MOMO_ON_US' ? 'MOMO_ON_US' : 'NAPAS_OFF_US';
      return runPreTransferDecision({
        userScopedActorId: ctx.userScopedActorId,
        senderFullName: typeof input.senderFullName === 'string' ? input.senderFullName : 'USER',
        savedTrustedKeys: Array.isArray(input.savedTrustedKeys)
          ? (input.savedTrustedKeys as string[])
          : [],
        channelType,
        bankOrWalletCode: typeof input.bankOrWalletCode === 'string' ? input.bankOrWalletCode : 'VCB',
        accountNumber: String(input.accountNumber),
        amountVnd: Number(input.amountVnd),
        claimedRecipientLabel:
          typeof input.claimedRecipientLabel === 'string' ? input.claimedRecipientLabel : '',
        message: typeof input.message === 'string' ? input.message : '',
      });
    },
  },
  scan_url_reputation: {
    name: 'scan_url_reputation',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:scan_url_reputation',
    timeoutMs: 150,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'NONE',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.urlOrText !== 'string' || r.urlOrText.trim().length === 0) {
        return { valid: false, error: 'urlOrText is required' };
      }
      if (/^https?:\/\//i.test(r.urlOrText.trim()) && !assertSafeUrlNoSsrf(r.urlOrText.trim())) {
        return { valid: false, error: 'SSRF blocked: private or internal host' };
      }
      return { valid: true, data: { urlOrText: r.urlOrText.trim() } };
    },
    execute: async (input) => {
      const text = String(input.urlOrText);
      const scan = scanPhishingMessage(text, intelStore.getAllIntelProfiles());
      const urlCheck = /^https?:\/\//i.test(text) ? inspectPaymentUrl(text) : null;
      return { scan, urlCheck };
    },
  },
  report_scam: {
    name: 'report_scam',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:report_scam',
    timeoutMs: 250,
    rateLimitPerMinute: 20,
    idempotent: true,
    piiHandling: 'HASH',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.accountNumber !== 'string' || r.accountNumber.trim().length < 4) {
        return { valid: false, error: 'accountNumber is required' };
      }
      return {
        valid: true,
        data: {
          bankOrWalletCode: typeof r.bankOrWalletCode === 'string' ? r.bankOrWalletCode : 'MOMO',
          accountNumber: r.accountNumber.trim(),
          reasonHint: typeof r.reasonHint === 'string' ? r.reasonHint : 'USER_REPORT',
        },
      };
    },
    execute: async (input, ctx) => {
      const idempKey =
        ctx.idempotencyKey ??
        `${ctx.userScopedActorId}:${String(input.bankOrWalletCode)}:${String(input.accountNumber)}`;
      const res = intelStore.recordScamReport({
        idempotencyKey: idempKey,
        reportId: observability.createId('scam'),
        bankOrWalletCode: String(input.bankOrWalletCode),
        accountNumber: String(input.accountNumber),
        reasonHint: String(input.reasonHint),
      });
      if (!res.duplicate) {
        miraCache.invalidateByTag(res.recipientIntel.recipient_key);
      }
      return res;
    },
  },
  get_policy_evidence: {
    name: 'get_policy_evidence',
    inputSchemaVersion: '1.0',
    requiredPermission: 'tool:get_policy_evidence',
    timeoutMs: 200,
    rateLimitPerMinute: 60,
    idempotent: true,
    piiHandling: 'NONE',
    validateInput: (raw) => {
      if (!raw || typeof raw !== 'object') return { valid: false, error: 'Invalid object' };
      const r = raw as Record<string, unknown>;
      if (typeof r.query !== 'string' || r.query.trim().length === 0) {
        return { valid: false, error: 'query is required' };
      }
      return { valid: true, data: { query: r.query.trim() } };
    },
    execute: async (input) => miraRag.retrieve({ query: String(input.query), topK: 3 }),
  },
};

export async function invokeMcpTool(
  toolName: McpToolName,
  rawInput: unknown,
  ctx: ToolExecutionContext,
  currentLoopCount = 0
): Promise<{ ok: true; data: unknown; span: ToolTraceSpan } | { ok: false; error: string; span: ToolTraceSpan }> {
  const startTimeMs = Date.now();
  const tool = TOOL_REGISTRY[toolName];

  const recordSpan = (
    status: ToolTraceSpan['status'],
    authResult: 'ALLOWED' | 'DENIED',
    errorType?: string
  ): ToolTraceSpan => {
    const endTimeMs = Date.now();
    const span: ToolTraceSpan = {
      toolName,
      inputSchemaVersion: tool?.inputSchemaVersion ?? 'unknown',
      sanitizedArgumentHash: observability.hashValue(JSON.stringify(rawInput ?? {})),
      startTimeMs,
      endTimeMs,
      durationMs: Math.max(1, endTimeMs - startTimeMs),
      status,
      retryCount: 0,
      callerRole: ctx.role,
      authorizationResult: authResult,
      outputClassification: 'SAFE',
      errorType,
    };
    observability.recordToolSpan(span);
    return span;
  };

  if (!tool) {
    const span = recordSpan('DENIED', 'DENIED', 'UNKNOWN_TOOL');
    return { ok: false, error: `Tool "${String(toolName)}" không nằm trong allowlist.`, span };
  }

  if (currentLoopCount >= MAX_TOOL_CALLS_PER_REQUEST) {
    const span = recordSpan('DENIED', 'DENIED', 'UNBOUNDED_LOOP_BLOCKED');
    return { ok: false, error: 'Vượt quá giới hạn số lần gọi tool trong 1 request.', span };
  }

  const auth = authorize(ctx.role, tool.requiredPermission);
  if (!auth.allowed) {
    observability.recordAudit({
      traceId: ctx.traceId,
      eventType: 'RBAC_DENIED',
      actorRole: ctx.role,
      userScopedActorId: ctx.userScopedActorId,
      metadata: { toolName, permission: tool.requiredPermission },
    });
    const span = recordSpan('DENIED', 'DENIED', 'RBAC_DENIED');
    return { ok: false, error: auth.reason, span };
  }

  if (!checkRateLimit(ctx.userScopedActorId, toolName, tool.rateLimitPerMinute)) {
    const span = recordSpan('DENIED', 'ALLOWED', 'RATE_LIMIT_EXCEEDED');
    return { ok: false, error: 'Vượt quá giới hạn tần suất gọi tool.', span };
  }

  const validated = tool.validateInput(rawInput);
  if (!validated.valid) {
    const span = recordSpan('ERROR', 'ALLOWED', 'VALIDATION_ERROR');
    return { ok: false, error: validated.error, span };
  }

  try {
    const result = await Promise.race([
      tool.execute(validated.data, ctx),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('TOOL_TIMEOUT')), tool.timeoutMs)
      ),
    ]);
    const span = recordSpan('SUCCESS', 'ALLOWED');
    return { ok: true, data: result, span };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TOOL_EXECUTION_ERROR';
    const isTimeout = msg === 'TOOL_TIMEOUT';
    const span = recordSpan(isTimeout ? 'TIMEOUT' : 'ERROR', 'ALLOWED', msg);
    return { ok: false, error: msg, span };
  }
}

export function resetMcpRateLimits(): void {
  rateLimitCounters.clear();
}
