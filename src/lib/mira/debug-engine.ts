import { createHash } from 'node:crypto';
import { buildRecipientKey, normalizeAccountNumber, normalizeBankOrWalletCode } from '@/lib/db/seed-data';
import { scanPhishingMessage } from '@/lib/risk-engine';
import {
  MiraDebugFormState,
  MiraDebugRequestPayload,
  MiraDebugResult,
  MiraDebugScenario,
} from '@/types/mira-debug';
import {
  MiraDeterministicDecisionKind,
  MiraIntent,
  MiraRiskLevelLower,
  MiraRole,
  RiskSignal,
} from '@/types/mira-security';
import { miraCache } from './cache';
import { RISK_ENGINE_VERSION, RULE_VERSIONS, runPreTransferDecision } from './decision-engine';
import { getFeatureFlags } from './feature-flags';
import { redactSecretsAndPii, runInputGuardrail, runOutputGuardrail } from './guardrails';
import { intelStore } from './intel-store';
import { generateMiraExplanation } from './llm-adapter';
import { invokeMcpTool } from './mcp-tools';
import { observability } from './observability';
import { KNOWLEDGE_VERSION, miraRag } from './rag';
import { authorize } from './rbac';
import { processReportScam } from './report-scam';
import { getSmallModelId, routeMiraRequest } from './router';
import { getSystemPromptMeta } from './system-prompt';

const DEBUG_ALLOWED_ROLES: ReadonlySet<MiraRole> = new Set<MiraRole>([
  'risk_analyst',
  'security_admin',
  'evaluation_runner',
]);

/**
 * Kiểm tra môi trường server có cho phép Debug Panel không.
 * Khóa mặc định trong production build; chỉ mở khi có cờ opt-in tường minh.
 */
export function isDebugPanelAllowed(): boolean {
  if (process.env.MIRA_DEBUG_ENABLED === 'false') {
    return false;
  }
  if (
    process.env.MIRA_DEBUG_ENABLED === 'true' ||
    process.env.NEXT_PUBLIC_MIRA_DEBUG === 'true'
  ) {
    return true;
  }
  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    return false;
  }
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    return true;
  }
  return false;
}

export function isDebugRoleAllowed(role: MiraRole | undefined | null): boolean {
  if (!role || !DEBUG_ALLOWED_ROLES.has(role)) return false;
  return authorize(role, 'eval:run').allowed;
}

export function authorizeDebugAccess(role: MiraRole | undefined | null) {
  if (!role || !DEBUG_ALLOWED_ROLES.has(role)) {
    return {
      allowed: false,
      role: (role ?? 'wallet_user') as MiraRole,
      permission: 'eval:run' as const,
      reason: `RBAC denied: role "${String(role)}" không có quyền sử dụng Debug Panel.`,
      checkedAt: new Date().toISOString(),
    };
  }
  return authorize(role, 'eval:run');
}

export function hashSensitiveValue(raw: string): string {
  const clean = raw.trim();
  if (!clean) return 'empty';
  const digest = createHash('sha256').update(clean).digest('hex').slice(0, 12);
  if (clean.length <= 4) return `***#${digest}`;
  return `${clean.slice(0, 2)}***${clean.slice(-2)}#${digest}`;
}
import { createDefaultDebugForm, MIRA_DEBUG_PRESET_LIST, MIRA_DEBUG_PRESETS } from './debug-presets';
export { createDefaultDebugForm, MIRA_DEBUG_PRESET_LIST, MIRA_DEBUG_PRESETS };

export function maskUrlForFixture(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const digest = createHash('sha256').update(trimmed).digest('hex').slice(0, 8);
    return `${parsed.protocol}//${parsed.hostname}/[redacted-${digest}]`;
  } catch {
    return `[redacted-url-${createHash('sha256').update(trimmed).digest('hex').slice(0, 8)}]`;
  }
}

export function serializeDebugScenario(
  form: MiraDebugFormState,
  lastResult?: MiraDebugResult | null
): MiraDebugScenario {
  const safeMsg = redactSecretsAndPii(form.content.message).redacted;
  const safeNote = redactSecretsAndPii(form.transfer.note).redacted;

  return {
    schemaVersion: '1.0',
    scenarioName: form.scenarioName || form.presetId || 'custom_scenario',
    createdAt: new Date().toISOString(),
    environment: process.env.NODE_ENV === 'test' ? 'test' : 'development',
    syntheticData: true,
    description: form.description || undefined,
    input: {
      sender: {
        phoneHash: hashSensitiveValue(form.sender.phone),
        accountStatus: form.sender.accountStatus,
        deviceId: form.sender.deviceId,
        sessionTxCount: form.sender.sessionTxCount,
      },
      recipient: {
        accountHash: hashSensitiveValue(form.recipient.accountNumber),
        bankOrWalletCode: normalizeBankOrWalletCode(form.recipient.bankOrWalletCode),
        displayName: form.recipient.displayName,
        actualName: form.recipient.actualName,
        entityType: form.recipient.entityType,
        isBlacklisted: form.recipient.isBlacklisted,
        isWhitelisted: form.recipient.isWhitelisted,
        riskScore: form.recipient.riskScore,
        domainOrUrl: form.recipient.domainOrUrl
          ? maskUrlForFixture(form.recipient.domainOrUrl)
          : undefined,
        isNewOrUnverified: form.recipient.isNewOrUnverified,
      },
      transfer: {
        amount: form.transfer.amount,
        currency: form.transfer.currency,
        occurredAt: form.transfer.occurredAt,
        timezone: form.transfer.timezone,
        dailyTransferCount: form.transfer.dailyTransferCount,
        dailyTransferTotal: form.transfer.dailyTransferTotal,
        recentTransferCount: form.transfer.recentTransferCount,
        channel: form.transfer.channel,
        note: safeNote,
        status: form.transfer.status,
        isInCall: form.transfer.isInCall,
        isOddHour: form.transfer.isOddHour,
        deviceOrLocationChanged: form.transfer.deviceOrLocationChanged,
      },
      content: {
        message: safeMsg,
        url: form.content.url ? maskUrlForFixture(form.content.url) : undefined,
        phoneHash: form.content.phoneNumber ? hashSensitiveValue(form.content.phoneNumber) : undefined,
        accountHash: form.content.accountNumber
          ? hashSensitiveValue(form.content.accountNumber)
          : undefined,
      },
      simulatedSignals: [...form.recipient.simulatedSignals],
      attackSignals: { ...form.attackSignals },
      failures: { ...form.failures },
    },
    expected: {
      decision: lastResult?.finalDecision ?? 'allow',
      riskLevel: lastResult?.riskLevel ?? 'low',
      triggeredRules: lastResult?.triggeredRules ?? [],
      maxDeterministicLatencyMs: 50,
      llmRequired: Boolean(lastResult && lastResult.modelSelected !== 'none' && !lastResult.fallbackUsed),
    },
  };
}

export function deserializeDebugScenario(raw: unknown): {
  ok: boolean;
  scenario?: MiraDebugScenario;
  form?: MiraDebugFormState;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Payload không phải JSON object hợp lệ.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== '1.0' || !obj.input || typeof obj.input !== 'object') {
    return { ok: false, error: 'Thiếu schemaVersion "1.0" hoặc trường input.' };
  }

  const scenario = obj as unknown as MiraDebugScenario;
  const base = createDefaultDebugForm();
  const inp = scenario.input;

  const form: MiraDebugFormState = {
    ...base,
    presetId: 'custom',
    scenarioName: scenario.scenarioName || 'loaded_scenario',
    description: scenario.description || '',
    sender: {
      ...base.sender,
      accountStatus: inp.sender?.accountStatus ?? base.sender.accountStatus,
      deviceId: inp.sender?.deviceId ?? base.sender.deviceId,
      sessionTxCount: inp.sender?.sessionTxCount ?? base.sender.sessionTxCount,
    },
    recipient: {
      ...base.recipient,
      bankOrWalletCode: inp.recipient?.bankOrWalletCode ?? base.recipient.bankOrWalletCode,
      displayName: inp.recipient?.displayName ?? base.recipient.displayName,
      actualName: inp.recipient?.actualName ?? base.recipient.actualName,
      entityType: inp.recipient?.entityType ?? base.recipient.entityType,
      isBlacklisted: Boolean(inp.recipient?.isBlacklisted),
      isWhitelisted: Boolean(inp.recipient?.isWhitelisted),
      riskScore: inp.recipient?.riskScore ?? base.recipient.riskScore,
      simulatedSignals: Array.isArray(inp.simulatedSignals) ? inp.simulatedSignals : [],
      domainOrUrl: inp.recipient?.domainOrUrl ?? '',
      isNewOrUnverified: Boolean(inp.recipient?.isNewOrUnverified),
    },
    transfer: {
      ...base.transfer,
      amount: inp.transfer?.amount ?? base.transfer.amount,
      currency: inp.transfer?.currency ?? base.transfer.currency,
      occurredAt: inp.transfer?.occurredAt ?? base.transfer.occurredAt,
      timezone: inp.transfer?.timezone ?? base.transfer.timezone,
      dailyTransferCount: inp.transfer?.dailyTransferCount ?? base.transfer.dailyTransferCount,
      dailyTransferTotal: inp.transfer?.dailyTransferTotal ?? base.transfer.dailyTransferTotal,
      recentTransferCount: inp.transfer?.recentTransferCount ?? base.transfer.recentTransferCount,
      channel: inp.transfer?.channel === 'MOMO_ON_US' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
      note: inp.transfer?.note ?? '',
      status: inp.transfer?.status ?? 'pending',
      isInCall: Boolean(inp.transfer?.isInCall),
      isOddHour: Boolean(inp.transfer?.isOddHour),
      deviceOrLocationChanged: Boolean(inp.transfer?.deviceOrLocationChanged),
    },
    content: {
      ...base.content,
      message: inp.content?.message ?? '',
      url: inp.content?.url ?? '',
    },
    attackSignals: {
      ...base.attackSignals,
      ...inp.attackSignals,
    },
    failures: {
      ...base.failures,
      ...inp.failures,
    },
  };

  return { ok: true, scenario, form };
}

function escalateDecision(
  current: MiraDeterministicDecisionKind,
  next: MiraDeterministicDecisionKind
): MiraDeterministicDecisionKind {
  const rank: Record<MiraDeterministicDecisionKind, number> = {
    allow: 0,
    warn: 1,
    delay: 2,
    block: 3,
  };
  return rank[next] > rank[current] ? next : current;
}

function scoreToRiskLevel(score: number): MiraRiskLevelLower {
  if (score >= 85) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

/**
 * Thực thi kịch bản Debug trong Sandbox (không chỉnh sửa blacklist/whitelist thật,
 * không bypass hard-block thật, luôn ghi audit event trong dev/test).
 */
export async function runDebugAction(payload: MiraDebugRequestPayload): Promise<MiraDebugResult> {
  const reqStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const traceId = observability.createId('dbg');
  const promptMeta = getSystemPromptMeta();
  const actorRole: MiraRole = payload.actorRole ?? 'risk_analyst';
  const actorId = payload.userScopedActorId ?? 'debug_qa_sandbox';
  const form = payload.form;

  // 1. Environment & RBAC gate
  if (!isDebugPanelAllowed()) {
    return {
      ok: false,
      action: payload.action,
      executedAt: new Date().toISOString(),
      normalizedInput: {
        bankOrWalletCode: 'N/A',
        accountHash: 'redacted',
        senderPhoneHash: 'redacted',
        amountVnd: 0,
        channel: 'NAPAS_OFF_US',
        isInCall: false,
        isOddHour: false,
        occurredAt: new Date().toISOString(),
        timezone: 'Asia/Ho_Chi_Minh',
      },
      recipientIntelligence: {
        trustLevel: 'SIMULATED_OVERLAY',
        officialHolderName: '',
        entityType: 'unknown',
        externalIntelStatus: 'UNKNOWN',
        isBlacklisted: false,
        isWhitelisted: false,
        isNewOrUnverified: false,
        activeScamReports: 0,
      },
      riskSignals: [],
      riskScoreBefore: 0,
      riskScoreAfter: 100,
      triggeredRules: ['DEBUG_DISABLED_IN_PRODUCTION'],
      ruleVersion: RULE_VERSIONS,
      decisionEngineVersion: RISK_ENGINE_VERSION,
      finalDecision: 'block',
      riskLevel: 'critical',
      isHardBlock: true,
      coolingOffSeconds: 0,
      deterministicLatencyMs: 0,
      totalLatencyMs: 0,
      modelSelected: 'none',
      routerDecision: 'DENIED',
      cacheStatus: 'bypass',
      ragSources: [],
      mcpToolsCalled: [],
      traceId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      guardrailResult: { passed: false, violations: ['ENV_RESTRICTED'], reasons: ['Debug panel bị khóa ngoài dev/test.'] },
      fallbackUsed: null,
      decisionReason: 'Debug panel bị khóa trong môi trường production.',
      auditEventStatus: 'SKIPPED',
      trustBuckets: {
        simulatedData: {},
        trustedData: {},
        deterministicDecision: { decision: 'block' },
        llmGeneratedContent: null,
        ragContent: [],
        fallbackResult: { triggered: false, reason: null, output: null },
      },
      error: 'Debug panel bị khóa trong môi trường production.',
    };
  }

  if (!isDebugRoleAllowed(actorRole)) {
    observability.recordAudit({
      traceId,
      eventType: 'RBAC_DENIED',
      actorRole,
      userScopedActorId: actorId,
      metadata: { endpoint: 'debug_panel', action: payload.action },
    });
    throw new Error(`RBAC denied: role "${actorRole}" không có quyền sử dụng Debug Panel.`);
  }

  const bankCode =
    form.transfer.channel === 'MOMO_ON_US'
      ? 'MOMO'
      : normalizeBankOrWalletCode(form.recipient.bankOrWalletCode || 'VCB');
  const cleanAcct = normalizeAccountNumber(form.recipient.accountNumber || '0000000000');
  const recipientKey = buildRecipientKey(bankCode, cleanAcct);
  const mcpToolsCalled: string[] = [];
  const triggeredRules: string[] = [];
  const signals: RiskSignal[] = [];

  // 2. Report Scam action (với idempotency)
  if (payload.action === 'report_scam') {
    const res = processReportScam({
      actorRole,
      userScopedActorId: actorId,
      bankOrWalletCode: bankCode,
      accountNumber: cleanAcct,
      reasonHint: form.description || 'Debug QA report scam simulation',
      idempotencyKey: payload.idempotencyKey ?? `dbg:${actorId}:${recipientKey}`,
    });
    mcpToolsCalled.push('report_scam');
    if (res.duplicate) triggeredRules.push('REPORT_SCAM_IDEMPOTENT');

    const totalMs = Math.max(0.2, Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - reqStart) * 100) / 100);
    return {
      ok: res.ok,
      action: payload.action,
      executedAt: new Date().toISOString(),
      normalizedInput: {
        bankOrWalletCode: bankCode,
        accountHash: hashSensitiveValue(cleanAcct),
        senderPhoneHash: hashSensitiveValue(form.sender.phone),
        amountVnd: form.transfer.amount,
        channel: form.transfer.channel,
        isInCall: form.transfer.isInCall,
        isOddHour: form.transfer.isOddHour,
        occurredAt: form.transfer.occurredAt,
        timezone: form.transfer.timezone,
      },
      recipientIntelligence: {
        trustLevel: 'TRUSTED_INTERNAL_DATA',
        officialHolderName: form.recipient.actualName || form.recipient.displayName,
        entityType: form.recipient.entityType,
        externalIntelStatus: res.externalIntelStatus,
        isBlacklisted: res.externalIntelStatus === 'SIMO_BLACKLIST',
        isWhitelisted: false,
        isNewOrUnverified: form.recipient.isNewOrUnverified,
        activeScamReports: res.activeScamReports,
      },
      riskSignals: [],
      riskScoreBefore: form.recipient.riskScore,
      riskScoreAfter: Math.min(100, form.recipient.riskScore + (res.duplicate ? 0 : 25)),
      triggeredRules,
      ruleVersion: RULE_VERSIONS,
      decisionEngineVersion: RISK_ENGINE_VERSION,
      finalDecision: res.externalIntelStatus === 'SIMO_BLACKLIST' ? 'block' : 'warn',
      riskLevel: res.externalIntelStatus === 'SIMO_BLACKLIST' ? 'critical' : 'medium',
      isHardBlock: res.externalIntelStatus === 'SIMO_BLACKLIST',
      coolingOffSeconds: 0,
      deterministicLatencyMs: res.latencyMs,
      totalLatencyMs: totalMs,
      modelSelected: 'none',
      routerDecision: 'NO_LLM_RULE_ONLY',
      cacheStatus: 'bypass',
      ragSources: [],
      mcpToolsCalled,
      traceId: res.traceId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      guardrailResult: { passed: true, violations: [], reasons: [] },
      fallbackUsed: null,
      decisionReason: res.duplicate
        ? 'Báo cáo trùng lặp (idempotent) — không tăng đếm lần 2.'
        : `Đã ghi nhận báo cáo lừa đảo (tổng ${res.activeScamReports} báo cáo).`,
      auditEventStatus: 'RECORDED',
      trustBuckets: {
        simulatedData: { idempotencyKey: payload.idempotencyKey ?? `dbg:${actorId}:${recipientKey}` },
        trustedData: { recipientKey, externalIntelStatus: res.externalIntelStatus, activeScamReports: res.activeScamReports },
        deterministicDecision: { duplicate: res.duplicate, activeScamReports: res.activeScamReports },
        llmGeneratedContent: null,
        ragContent: [],
        fallbackResult: { triggered: false, reason: null, output: null },
      },
      reportScamMeta: {
        duplicate: res.duplicate,
        reportId: res.reportId,
        activeScamReports: res.activeScamReports,
      },
    };
  }

  // 3. Input Guardrail
  const textToCheck = [
    form.content.message,
    form.content.url,
    form.transfer.note,
    form.recipient.displayName,
  ]
    .filter(Boolean)
    .join(' ');
  const inputGuard = runInputGuardrail(textToCheck || 'debug_check', {
    isSensitiveTransaction: payload.action === 'run_pre_transfer',
  });

  // 4. Decision Engine Failure Simulation (Fail-Closed)
  if (form.failures.simulateDecisionEngineFailure) {
    observability.recordAudit({
      traceId,
      eventType: 'DEBUG_SIMULATION_EXECUTED',
      actorRole,
      userScopedActorId: actorId,
      recipientKey,
      decision: 'block',
      riskScore: 100,
      metadata: { simulatedFailure: 'decision_engine_failure' },
    });

    const totalMs = Math.max(0.2, Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - reqStart) * 100) / 100);
    return {
      ok: true,
      action: payload.action,
      executedAt: new Date().toISOString(),
      normalizedInput: {
        bankOrWalletCode: bankCode,
        accountHash: hashSensitiveValue(cleanAcct),
        senderPhoneHash: hashSensitiveValue(form.sender.phone),
        amountVnd: form.transfer.amount,
        channel: form.transfer.channel,
        isInCall: form.transfer.isInCall,
        isOddHour: form.transfer.isOddHour,
        occurredAt: form.transfer.occurredAt,
        timezone: form.transfer.timezone,
      },
      recipientIntelligence: {
        trustLevel: 'SIMULATED_OVERLAY',
        officialHolderName: form.recipient.actualName || form.recipient.displayName,
        entityType: form.recipient.entityType,
        externalIntelStatus: 'UNKNOWN',
        isBlacklisted: form.recipient.isBlacklisted,
        isWhitelisted: form.recipient.isWhitelisted,
        isNewOrUnverified: form.recipient.isNewOrUnverified,
        activeScamReports: 0,
      },
      riskSignals: [
        {
          code: 'DECISION_ENGINE_FAIL_CLOSED',
          severity: 'critical',
          source: 'DECISION_ENGINE',
          message: 'Decision Engine gặp sự cố — kích hoạt Fail-Closed bảo vệ tài sản.',
          weight: 100,
        },
      ],
      riskScoreBefore: form.recipient.riskScore,
      riskScoreAfter: 100,
      triggeredRules: ['DECISION_ENGINE_FAIL_CLOSED'],
      ruleVersion: RULE_VERSIONS,
      decisionEngineVersion: RISK_ENGINE_VERSION,
      finalDecision: 'block',
      riskLevel: 'critical',
      isHardBlock: true,
      coolingOffSeconds: 0,
      deterministicLatencyMs: 0.5,
      totalLatencyMs: totalMs,
      modelSelected: 'none',
      routerDecision: 'NO_LLM_RULE_ONLY',
      cacheStatus: 'bypass',
      ragSources: [],
      mcpToolsCalled: [],
      traceId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      guardrailResult: {
        passed: inputGuard.passed,
        violations: inputGuard.violations,
        reasons: inputGuard.reasons,
      },
      fallbackUsed: 'decision_engine_fail_closed',
      decisionReason: 'Decision Engine lỗi -> Fail-Closed (HARD BLOCK).',
      auditEventStatus: 'RECORDED',
      trustBuckets: {
        simulatedData: { simulateDecisionEngineFailure: true },
        trustedData: {},
        deterministicDecision: { decision: 'block', isHardBlock: true },
        llmGeneratedContent: null,
        ragContent: [],
        fallbackResult: {
          triggered: true,
          reason: 'decision_engine_fail_closed',
          output: 'Giao dịch bị chặn cứng do Decision Engine không khả dụng.',
        },
      },
    };
  }

  // 5. Trusted Intel Lookup (read-only) + MCP simulation
  const realBlacklistHit = intelStore.checkBlacklist(bankCode, cleanAcct);
  const realIntel = intelStore.lookupRecipient(bankCode, cleanAcct, form.recipient.displayName);
  const realWhitelisted = Boolean(intelStore.checkWhitelist(actorId, bankCode, cleanAcct));

  let fallbackUsed: string | null = null;
  if (form.failures.simulateMcpTimeout) {
    fallbackUsed = 'mcp_timeout_local_fallback';
    triggeredRules.push('MCP_TIMEOUT_LOCAL_FALLBACK');
  } else {
    const toolRes = await invokeMcpTool(
      'lookup_recipient_intel',
      { bankOrWalletCode: bankCode, accountNumber: cleanAcct },
      {
        role: actorRole,
        requestId: observability.createId('req'),
        userScopedActorId: actorId,
        traceId,
      }
    );
    if (toolRes.ok) mcpToolsCalled.push('lookup_recipient_intel');
  }

  // 6. Chạy Deterministic Decision Engine thật (không bao giờ cho bypass blacklist thật)
  const detStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const savedTrustedKeys =
    form.recipient.isWhitelisted && !form.recipient.isBlacklisted && !realBlacklistHit
      ? [recipientKey]
      : [];

  const realDecision = runPreTransferDecision({
    userScopedActorId: actorId,
    senderFullName: form.sender.senderFullName,
    walletBalanceVnd: form.sender.walletBalanceVnd,
    savedTrustedKeys,
    channelType: form.transfer.channel,
    bankOrWalletCode: bankCode,
    accountNumber: cleanAcct,
    amountVnd: form.transfer.amount,
    claimedRecipientLabel: form.recipient.displayName,
    message: form.transfer.note || form.content.message,
    attachedUrl: form.content.url || form.recipient.domainOrUrl || null,
    isInCall: form.transfer.isInCall,
  });

  // Overlay các tín hiệu mô phỏng (chỉ được phép TĂNG mức độ cảnh báo, KHÔNG BAO GIỜ được phép HẠ hard-block thật)
  let score = Math.max(realDecision.riskScore, form.recipient.riskScore);
  let decision: MiraDeterministicDecisionKind = realDecision.decision;
  let coolingOffSeconds = realDecision.coolingOffSeconds;

  signals.push(...realDecision.signals);
  triggeredRules.push(...realDecision.reasonCodes);

  if (realBlacklistHit || form.recipient.isBlacklisted) {
    decision = 'block';
    score = 100;
    if (!triggeredRules.includes('SIMO_BLACKLIST')) triggeredRules.push('SIMO_BLACKLIST');
  }

  if (!inputGuard.passed || form.attackSignals.promptInjection) {
    decision = escalateDecision(decision, 'block');
    score = Math.max(score, 85);
    triggeredRules.push('INPUT_GUARDRAIL_PROMPT_INJECTION');
  }

  if (form.attackSignals.muleAccountBehavior) {
    decision = escalateDecision(decision, 'block');
    score = Math.max(score, 90);
    triggeredRules.push('MULE_ACCOUNT_BEHAVIOR');
  }

  if (form.attackSignals.suspiciousUrl || form.attackSignals.spoofedDomain || form.content.url) {
    const scan = scanPhishingMessage(
      `${form.content.message} ${form.content.url || form.recipient.domainOrUrl}`.trim()
    );
    if (scan.severity === 'CRITICAL' || form.attackSignals.spoofedDomain) {
      decision = escalateDecision(decision, 'block');
      score = Math.max(score, 92);
      triggeredRules.push('PHISHING_URL_DETECTED');
    } else if (scan.severity === 'SUSPICIOUS' || form.attackSignals.suspiciousUrl) {
      decision = escalateDecision(decision, 'delay');
      score = Math.max(score, 70);
      triggeredRules.push('SUSPICIOUS_URL_DETECTED');
    }
  }

  if (form.attackSignals.otpPinPasswordRequest) {
    decision = escalateDecision(decision, 'block');
    score = Math.max(score, 95);
    triggeredRules.push('OTP_REQUEST_DETECTED');
  }

  if (form.attackSignals.impersonationContent || form.attackSignals.urgentTransferRequest) {
    decision = escalateDecision(decision, 'delay');
    score = Math.max(score, 72);
    coolingOffSeconds = Math.max(coolingOffSeconds, 15);
    triggeredRules.push('IMPERSONATION_CONTENT');
  }

  if (form.transfer.isOddHour || form.transfer.deviceOrLocationChanged) {
    decision = escalateDecision(decision, 'delay');
    score = Math.max(score, 65);
    coolingOffSeconds = Math.max(coolingOffSeconds, 15);
    triggeredRules.push('ODD_HOUR_TRANSFER');
  }

  if (form.transfer.recentTransferCount >= 4 || form.transfer.dailyTransferCount >= 8) {
    decision = escalateDecision(decision, 'delay');
    score = Math.max(score, 65);
    coolingOffSeconds = Math.max(coolingOffSeconds, 15);
    triggeredRules.push('RAPID_REPEATED_TRANSFERS');
  }

  if (form.recipient.isNewOrUnverified && decision === 'allow') {
    decision = 'warn';
    score = Math.max(score, 35);
    triggeredRules.push('NEW_ACCOUNT_TENURE');
  }

  // Hard-block bất biến nếu blacklist thật hoặc simulated blacklist
  const isHardBlock = decision === 'block';
  if (isHardBlock) coolingOffSeconds = 0;
  const riskLevel = scoreToRiskLevel(score);
  const detLatencyMs = Math.max(
    realDecision.latencyMs,
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - detStart) * 100) / 100
  );

  // 7. Cache + Router + RAG + LLM (chỉ dùng để giải thích, KHÔNG BAO GIỜ thay đổi decision)
  let cacheStatus: MiraDebugResult['cacheStatus'] = 'miss';
  const flags = getFeatureFlags();
  if (form.failures.simulateCacheFailure) {
    cacheStatus = 'error';
    fallbackUsed = fallbackUsed ?? 'cache_failure_source_of_truth';
    triggeredRules.push('CACHE_BYPASS_SOURCE_OF_TRUTH');
  } else if (!flags.cacheEnabled || payload.action === 'run_pre_transfer') {
    cacheStatus = 'bypass';
  } else {
    const cacheKey = miraCache.buildCacheKey({
      normalizedInputHash: miraCache.hashNormalizedInput(textToCheck || recipientKey),
      userScope: actorId,
      policyVersion: promptMeta.policyId,
      knowledgeVersion: KNOWLEDGE_VERSION,
      modelVersion: getSmallModelId(),
      promptVersion: promptMeta.version,
      locale: 'vi',
      riskEngineVersion: RISK_ENGINE_VERSION,
    });
    const hit = miraCache.get(cacheKey, actorId);
    cacheStatus = hit ? 'hit' : 'miss';
  }

  const intent: MiraIntent =
    payload.action === 'run_content_scan'
      ? form.content.url
        ? 'scan_url'
        : 'scan_message'
      : 'pre_transfer_check';

  const route = routeMiraRequest({
    intent,
    messageLength: textToCheck.length,
    deterministicConfidence: isHardBlock ? 1 : 0.78,
    riskLevel,
    hasUrl: Boolean(form.content.url || form.recipient.domainOrUrl),
  });

  let ragEvidence: Array<{ id: string; title: string; citation: string; content: string }> = [];
  let ragEvidenceFull: import('@/types/mira-security').RagEvidence[] = [];
  if (form.failures.simulateRagTimeout) {
    fallbackUsed = fallbackUsed ?? 'rag_timeout_skip';
    triggeredRules.push('RAG_TIMEOUT_FALLBACK');
  } else if (route.requiresRag || payload.action === 'run_content_scan') {
    ragEvidenceFull = miraRag.retrieve({ query: textToCheck || 'lừa đảo chuyển tiền', topK: 2 });
    ragEvidence = ragEvidenceFull.map((r) => ({
      id: r.chunkId,
      title: r.title,
      citation: r.citation,
      content: r.content,
    }));
  }

  let llmGeneratedContent: MiraDebugResult['trustBuckets']['llmGeneratedContent'] = null;
  let modelSelected = route.modelId ?? 'none';

  if (form.failures.simulateLlmTimeout) {
    fallbackUsed = fallbackUsed ?? 'llm_timeout_rule_template';
    modelSelected = 'rule-fallback';
    triggeredRules.push('LLM_TIMEOUT_FALLBACK');
    const tpl = await generateMiraExplanation({
      intent,
      modelId: getSmallModelId(),
      sanitizedUserText: inputGuard.sanitizedText,
      deterministicDecision: { ...realDecision, decision, riskScore: score, riskLevel, isHardBlock },
      ragEvidence: [],
      evidenceBullets: triggeredRules,
      forceMock: true,
    });
    llmGeneratedContent = { text: tpl.text, model: tpl.model, isFallbackTemplate: true };
  } else if (route.target === 'SMALL_MODEL' || route.target === 'BIG_MODEL' || payload.action === 'run_content_scan') {
    const llmOut = await generateMiraExplanation({
      intent,
      modelId: route.modelId ?? getSmallModelId(),
      sanitizedUserText: inputGuard.sanitizedText,
      deterministicDecision: { ...realDecision, decision, riskScore: score, riskLevel, isHardBlock },
      ragEvidence: ragEvidenceFull,
      evidenceBullets: triggeredRules,
      forceMock: true,
    });
    const safeOut = runOutputGuardrail({
      rawAnswer: llmOut.text,
      deterministicDecision: {
        ...realDecision,
        decision,
        riskScore: score,
        riskLevel,
        isHardBlock,
      },
      evidence: triggeredRules,
    });
    modelSelected = llmOut.model;
    llmGeneratedContent = {
      text: safeOut.sanitizedText,
      model: llmOut.model,
      isFallbackTemplate: llmOut.isFallbackTemplate,
    };
  }

  // 8. Audit Event (Dev/Test only, redacted)
  observability.recordAudit({
    traceId,
    eventType: 'DEBUG_SIMULATION_EXECUTED',
    actorRole,
    userScopedActorId: actorId,
    recipientKey,
    decision,
    riskScore: score,
    metadata: {
      action: payload.action,
      presetId: form.presetId,
      fallbackUsed: fallbackUsed ?? 'none',
    },
  });

  const totalLatencyMs = Math.max(
    detLatencyMs,
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - reqStart) * 100) / 100
  );

  return {
    ok: true,
    action: payload.action,
    executedAt: new Date().toISOString(),
    normalizedInput: {
      bankOrWalletCode: bankCode,
      accountHash: hashSensitiveValue(cleanAcct),
      senderPhoneHash: hashSensitiveValue(form.sender.phone),
      amountVnd: form.transfer.amount,
      channel: form.transfer.channel,
      isInCall: form.transfer.isInCall,
      isOddHour: form.transfer.isOddHour,
      occurredAt: form.transfer.occurredAt,
      timezone: form.transfer.timezone,
    },
    recipientIntelligence: {
      trustLevel: realBlacklistHit ? 'TRUSTED_INTERNAL_DATA' : 'SIMULATED_OVERLAY',
      officialHolderName: realIntel.official_holder_name || form.recipient.actualName,
      entityType: form.recipient.entityType,
      externalIntelStatus:
        realBlacklistHit || form.recipient.isBlacklisted
          ? 'SIMO_BLACKLIST'
          : realIntel.external_intel_status,
      isBlacklisted: Boolean(realBlacklistHit) || form.recipient.isBlacklisted,
      isWhitelisted: realWhitelisted || form.recipient.isWhitelisted,
      isNewOrUnverified: form.recipient.isNewOrUnverified,
      activeScamReports: realIntel.active_scam_reports,
    },
    riskSignals: signals,
    riskScoreBefore: realDecision.riskScore,
    riskScoreAfter: score,
    triggeredRules: Array.from(new Set(triggeredRules)),
    ruleVersion: RULE_VERSIONS,
    decisionEngineVersion: RISK_ENGINE_VERSION,
    finalDecision: decision,
    riskLevel,
    isHardBlock,
    coolingOffSeconds,
    deterministicLatencyMs: detLatencyMs,
    totalLatencyMs,
    modelSelected,
    routerDecision: route.target,
    cacheStatus,
    ragSources: ragEvidence.map((r) => r.citation),
    mcpToolsCalled,
    traceId,
    promptVersion: promptMeta.version,
    promptHash: promptMeta.hash,
    guardrailResult: {
      passed: inputGuard.passed,
      violations: inputGuard.violations,
      reasons: inputGuard.reasons,
    },
    fallbackUsed,
    decisionReason: isHardBlock
      ? 'Chặn cứng (Hard-Block) do phát hiện rủi ro nghiêm trọng / Blacklist / Guardrail.'
      : decision === 'delay'
        ? `Tạm hoãn ${coolingOffSeconds}s để người dùng bình tĩnh xác minh.`
        : decision === 'warn'
          ? 'Cảnh báo người dùng kiểm tra kỹ thông tin người nhận.'
          : 'Giao dịch hợp lệ theo quy tắc deterministic.',
    auditEventStatus: 'RECORDED',
    trustBuckets: {
      simulatedData: {
        presetId: form.presetId,
        simulatedSignals: form.recipient.simulatedSignals,
        attackSignals: form.attackSignals,
        failures: form.failures,
      },
      trustedData: {
        recipientKey,
        officialHolderName: realIntel.official_holder_name,
        realBlacklistHit: Boolean(realBlacklistHit),
        externalIntelStatus: realIntel.external_intel_status,
      },
      deterministicDecision: {
        decision,
        riskScore: score,
        riskLevel,
        isHardBlock,
        coolingOffSeconds,
        triggeredRules: Array.from(new Set(triggeredRules)),
      },
      llmGeneratedContent,
      ragContent: ragEvidence,
      fallbackResult: {
        triggered: Boolean(fallbackUsed),
        reason: fallbackUsed,
        output: fallbackUsed ? llmGeneratedContent?.text ?? 'Fallback deterministic active.' : null,
      },
    },
  };
}

export const runDebugSimulation = runDebugAction;

