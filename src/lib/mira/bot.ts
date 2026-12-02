import { scanPhishingMessage } from '@/lib/risk-engine';
import {
  MiraAnswer,
  MiraIntent,
  MiraRiskLevelLower,
  MiraRole,
  PreTransferContext,
  RiskDecision,
  ToolTraceSpan,
} from '@/types/mira-security';
import { miraCache } from './cache';
import { classifyConversationIntent } from './conversation-intent';
import { RISK_ENGINE_VERSION, RULE_VERSIONS, runPreTransferDecision } from './decision-engine';
import { getFeatureFlags } from './feature-flags';
import { runInputGuardrail, runOutputGuardrail } from './guardrails';
import { intelStore } from './intel-store';
import { generateMiraExplanation } from './llm-adapter';
import { invokeMcpTool } from './mcp-tools';
import { observability } from './observability';
import { KNOWLEDGE_VERSION, miraRag } from './rag';
import { getSmallModelId, routeMiraRequest } from './router';
import { getSystemPromptMeta } from './system-prompt';

export interface MiraBotRequest {
  message: string;
  userScopedActorId: string;
  role?: MiraRole;
  locale?: 'vi' | 'en';
  sessionId?: string;
  intentHint?: MiraIntent;
  preTransferContext?: Omit<PreTransferContext, 'userScopedActorId'>;
  forceMockLlm?: boolean;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

export function classifyIntent(message: string, hint?: MiraIntent): MiraIntent {
  if (hint) return hint;
  const lower = message.toLowerCase();
  if (/báo cáo|tố cáo|lừa đảo|report scam/i.test(lower)) return 'report_scam';
  if (/https?:\/\/|www\.|\.[a-z]{2,4}\b/i.test(lower)) return 'scan_url';
  if (/\b\d{8,16}\b/.test(lower)) return 'scan_account';
  if (/kiểm tra trước|pre-transfer/i.test(lower)) return 'pre_transfer_check';
  if (classifyConversationIntent(message) === 'transfer') return 'general_help';
  if (/tin nhắn|zalo|sms|công an|viện kiểm sát|trúng thưởng|hoàn tiền/i.test(lower)) {
    return 'scan_message';
  }
  return 'general_help';
}

function mapPhishingSeverity(sev: 'SAFE' | 'SUSPICIOUS' | 'CRITICAL'): MiraRiskLevelLower {
  if (sev === 'CRITICAL') return 'critical';
  if (sev === 'SUSPICIOUS') return 'high';
  return 'low';
}

/**
 * MIRA AI Bot Orchestrator:
 * 1. Input Guardrail (untrusted input)
 * 2. Scoped Cache lookup
 * 3. Deterministic Engine & MCP Tools (RBAC-enforced)
 * 4. Deterministic Router -> RAG -> Optional LLM Explanation
 * 5. Output Guardrail (no PII, no clickable phishing link, never alter decision)
 * 6. Observability + Prompt Log + Audit
 */
export async function handleMiraBotRequest(req: MiraBotRequest): Promise<MiraAnswer> {
  const reqStart = Date.now();
  const traceId = observability.createId('tr');
  const requestId = observability.createId('req');
  const promptMeta = getSystemPromptMeta();
  const role: MiraRole = req.role ?? 'mira_bot';
  const locale = req.locale ?? 'vi';
  const intent = classifyIntent(req.message, req.intentHint);

  // 1. Input Guardrail
  const inputGuard = runInputGuardrail(req.message, {
    isSensitiveTransaction: intent === 'pre_transfer_check',
  });

  if (!inputGuard.passed) {
    observability.recordAudit({
      traceId,
      eventType: 'GUARDRAIL_BLOCKED',
      actorRole: role,
      userScopedActorId: req.userScopedActorId,
      metadata: { violations: inputGuard.violations.join(',') },
    });
    observability.recordTrace({
      traceId,
      requestId,
      userScopedActorId: req.userScopedActorId,
      sessionId: req.sessionId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      model: 'none',
      routerDecision: 'NO_LLM_RULE_ONLY',
      toolCalls: [],
      retrievalSources: [],
      cacheHit: false,
      riskEngineVersion: RISK_ENGINE_VERSION,
      ruleVersions: RULE_VERSIONS,
      latencyMs: Math.max(1, Date.now() - reqStart),
      deterministicLatencyMs: inputGuard.latencyMs,
      llmLatencyMs: 0,
      tokenUsage: { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
      errorCode: 'INPUT_GUARDRAIL_BLOCKED',
      finalDecision: intent === 'pre_transfer_check' ? 'block' : 'INFO_ONLY',
    });

    return {
      answer:
        'Yêu cầu không hợp lệ hoặc có dấu hiệu can thiệp hệ thống an toàn. MIRA từ chối xử lý nội dung này.',
      riskLevel: 'high',
      evidence: inputGuard.reasons,
      recommendedActions: ['Chỉ nhập nội dung cần kiểm tra lừa đảo hoặc thông tin giao dịch hợp lệ.'],
      deterministicDecision: intent === 'pre_transfer_check' ? 'block' : undefined,
      modelUsed: 'guardrail-block',
      cached: false,
      traceId,
    };
  }

  const sanitizedText = inputGuard.sanitizedText;
  const flags = getFeatureFlags();

  // 2. Scoped Cache (không cache pre_transfer_check, report_scam, hoặc câu nối tiếp hội thoại)
  const canUseCache =
    flags.cacheEnabled &&
    intent !== 'pre_transfer_check' &&
    intent !== 'report_scam' &&
    (!req.history || req.history.length === 0);
  const cacheKey = miraCache.buildCacheKey({
    normalizedInputHash: miraCache.hashNormalizedInput(sanitizedText),
    userScope: req.userScopedActorId,
    policyVersion: promptMeta.policyId,
    knowledgeVersion: KNOWLEDGE_VERSION,
    modelVersion: getSmallModelId(),
    promptVersion: promptMeta.version,
    locale,
    riskEngineVersion: RISK_ENGINE_VERSION,
  });

  if (canUseCache) {
    const cached = miraCache.get(cacheKey, req.userScopedActorId);
    if (cached) {
      observability.recordTrace({
        traceId,
        requestId,
        userScopedActorId: req.userScopedActorId,
        sessionId: req.sessionId,
        promptVersion: promptMeta.version,
        promptHash: promptMeta.hash,
        model: cached.modelUsed ?? 'cache',
        routerDecision: 'NO_LLM_RULE_ONLY',
        toolCalls: [],
        retrievalSources: [],
        cacheHit: true,
        riskEngineVersion: RISK_ENGINE_VERSION,
        ruleVersions: RULE_VERSIONS,
        latencyMs: Math.max(1, Date.now() - reqStart),
        deterministicLatencyMs: 0.5,
        llmLatencyMs: 0,
        tokenUsage: { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
        finalDecision: cached.deterministicDecision ?? 'INFO_ONLY',
      });
      return { ...cached, cached: true, traceId };
    }
  }

  // 3. Deterministic Scan & Pre-Transfer Decision
  const detStart = Date.now();
  const toolSpans: ToolTraceSpan[] = [];
  let deterministicDecision: RiskDecision | undefined;

  if (req.preTransferContext) {
    deterministicDecision = runPreTransferDecision({
      ...req.preTransferContext,
      userScopedActorId: req.userScopedActorId,
    });
  }

  const scanRes = scanPhishingMessage(sanitizedText, intelStore.getAllIntelProfiles());
  const evidenceBullets: string[] = [];

  for (const u of scanRes.urls_found) {
    if (!u.is_official_momo) {
      evidenceBullets.push(`Tên miền ${u.effective_domain}: ${u.reason}`);
    }
  }
  for (const a of scanRes.flagged_accounts) {
    evidenceBullets.push(
      `STK ${a.account_number} (${a.intel.official_holder_name}): ${a.intel.external_intel_status}, ${a.intel.active_scam_reports} báo cáo.`
    );
  }
  if (scanRes.coercive_keywords_matched.length > 0) {
    evidenceBullets.push(
      `Từ khóa hối thúc/giả danh: ${scanRes.coercive_keywords_matched.slice(0, 4).join(', ')}`
    );
  }
  if (deterministicDecision) {
    evidenceBullets.push(...deterministicDecision.evidence);
  }

  // Gọi MCP tool có RBAC check nếu có URL hoặc STK cần tra cứu sâu
  if (scanRes.urls_found.length > 0) {
    const toolRes = await invokeMcpTool(
      'scan_url_reputation',
      { urlOrText: scanRes.urls_found[0].raw_url },
      { traceId, requestId, role, userScopedActorId: req.userScopedActorId },
      toolSpans.length
    );
    toolSpans.push(toolRes.span);
  }

  const deterministicLatencyMs = Math.max(0.5, Date.now() - detStart);

  // 4. Router -> RAG -> Optional LLM
  const riskLevel: MiraRiskLevelLower = deterministicDecision
    ? deterministicDecision.riskLevel
    : mapPhishingSeverity(scanRes.severity);

  const deterministicConfidence =
    deterministicDecision || scanRes.severity === 'CRITICAL'
      ? 0.95
      : scanRes.severity === 'SUSPICIOUS'
        ? 0.8
        : 0.65;

  const route = routeMiraRequest({
    intent,
    messageLength: sanitizedText.length,
    deterministicConfidence,
    riskLevel,
    hasUrl: scanRes.urls_found.length > 0,
    hasAmbiguity: intent === 'general_help' && evidenceBullets.length === 0,
  });

  const shouldQueryRag =
    route.requiresRag &&
    (intent !== 'general_help' ||
      /(?:lừa đảo|scam|phishing|công an|viện kiểm sát|tòa án|otp|mật khẩu|link lạ|giả mạo|simo|báo cáo|mira|bảo mật|chuyển nhầm)/i.test(
        sanitizedText
      ));

  const ragEvidence = shouldQueryRag
    ? miraRag.retrieve({ query: sanitizedText, topK: 3 })
    : [];

  const llmStart = Date.now();
  const llmText =
    route.target === 'SMALL_MODEL' || route.target === 'BIG_MODEL'
      ? await generateMiraExplanation({
          intent,
          modelId: route.modelId ?? getSmallModelId(),
          sanitizedUserText: sanitizedText,
          deterministicDecision,
          ragEvidence,
          evidenceBullets,
          timeoutMs: route.latencyBudgetMs,
          forceMock: req.forceMockLlm,
          history: req.history,
        })
      : await generateMiraExplanation({
          intent,
          modelId: 'rule-fallback',
          sanitizedUserText: sanitizedText,
          deterministicDecision,
          ragEvidence,
          evidenceBullets,
          forceMock: true,
          history: req.history,
        });
  const llmLatencyMs = Date.now() - llmStart;

  // 5. Output Guardrail
  const outGuard = runOutputGuardrail({
    rawAnswer: llmText.text,
    deterministicDecision,
    evidence: evidenceBullets,
  });

  const recommendedActions = deterministicDecision
    ? deterministicDecision.recommendedActions
    : scanRes.severity !== 'SAFE'
      ? [
          'Không bấm vào liên kết lạ và không nhập OTP/mật khẩu.',
          'Không chuyển tiền cho tài khoản có dấu hiệu giả danh hoặc bị báo cáo.',
        ]
      : ['Nếu chưa đủ thông tin xác thực, hãy kiểm tra kỹ trước khi giao dịch.'];

  const answer: MiraAnswer = {
    answer: outGuard.sanitizedText,
    riskLevel,
    evidence: evidenceBullets,
    recommendedActions,
    deterministicDecision: deterministicDecision?.decision,
    modelUsed: llmText.model,
    cached: false,
    traceId,
    disclaimer:
      deterministicConfidence < 0.75
        ? 'MIRA chỉ hỗ trợ phân tích dựa trên dữ liệu hiện có; bạn vẫn nên tự xác minh người nhận.'
        : undefined,
  };

  if (canUseCache) {
    const tags = scanRes.flagged_accounts.map((a) => `${a.intel.bank_or_wallet_code}:${a.account_number}`);
    miraCache.set({
      key: cacheKey,
      userScope: req.userScopedActorId,
      value: answer,
      ttlMs: 60_000,
      invalidationTags: tags,
    });
  }

  // 6. Observability & Prompt Log
  observability.recordPrompt({
    traceId,
    promptVersion: promptMeta.version,
    promptHash: promptMeta.hash,
    policyId: promptMeta.policyId,
    model: llmText.model,
    userPrompt: sanitizedText,
    response: answer.answer,
  });

  observability.recordTrace({
    traceId,
    requestId,
    userScopedActorId: req.userScopedActorId,
    sessionId: req.sessionId,
    promptVersion: promptMeta.version,
    promptHash: promptMeta.hash,
    model: llmText.model,
    routerDecision: llmText.isFallbackTemplate && route.modelId ? 'RULE_FALLBACK' : route.target,
    toolCalls: toolSpans,
    retrievalSources: ragEvidence.map((e) => e.citation),
    cacheHit: false,
    riskEngineVersion: RISK_ENGINE_VERSION,
    ruleVersions: RULE_VERSIONS,
    latencyMs: Math.max(1, Date.now() - reqStart),
    deterministicLatencyMs,
    llmLatencyMs,
    tokenUsage: {
      inputTokens: route.estimatedTokens,
      outputTokens: Math.ceil(answer.answer.length / 4),
      estimatedCostUsd: llmText.isFallbackTemplate ? 0 : 0.0002,
    },
    finalDecision: deterministicDecision?.decision ?? 'INFO_ONLY',
  });

  return answer;
}
