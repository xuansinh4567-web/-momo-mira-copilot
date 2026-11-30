import type { RiskLevel, TransferChannelType, V2ActionTier, V2EvaluationResult, V2RiskReasonCode } from '@/types/mira';
import type { MiraDebugFormState, MiraDebugResult } from '@/types/mira-debug';
import type { MiraDeterministicDecisionKind, MiraRiskLevelLower } from '@/types/mira-security';

function tierRank(tier: V2ActionTier): number {
  switch (tier) {
    case 'ALLOW_SMOOTHLY':
      return 0;
    case 'CAUTION_BANNER':
      return 1;
    case 'WARN_USER':
      return 2;
    case 'CRITICAL_COOLING_OFF':
      return 3;
    case 'BLOCKED_BLACKLIST':
      return 4;
  }
}

function escalateTier(current: V2ActionTier, target: V2ActionTier): V2ActionTier {
  return tierRank(target) > tierRank(current) ? target : current;
}

function tierToDecision(tier: V2ActionTier): MiraDeterministicDecisionKind {
  switch (tier) {
    case 'BLOCKED_BLACKLIST':
      return 'block';
    case 'CRITICAL_COOLING_OFF':
      return 'delay';
    case 'WARN_USER':
    case 'CAUTION_BANNER':
      return 'warn';
    default:
      return 'allow';
  }
}

function scoreToV2Level(score: number): RiskLevel {
  if (score >= 85) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

/**
 * Áp dụng các cờ mô phỏng từ Debug Panel lên kết quả đánh giá trên điện thoại.
 * Tuyệt đối KHÔNG BAO GIỜ hạ mức cảnh báo hoặc bypass Hard-Block thật.
 */
export function applyDebugOverrideToEvaluation(
  base: V2EvaluationResult,
  debugForm: MiraDebugFormState | null | undefined
): V2EvaluationResult {
  if (!debugForm) return base;

  let score = Math.max(base.score, debugForm.recipient.riskScore || 0);
  let tier: V2ActionTier = base.action_tier;
  let coolingOff = base.cooling_off_seconds;
  let headline = base.headline_vi;
  const bullets = [...base.evidence_bullets_vi];
  const reasonCodes: V2RiskReasonCode[] = [...base.reason_codes];

  const pushBullet = (msg: string) => {
    if (!bullets.includes(msg)) bullets.push(msg);
  };
  const pushCode = (code: V2RiskReasonCode) => {
    if (!reasonCodes.includes(code)) reasonCodes.push(code);
  };

  // 1. Decision Engine Failure -> Fail-Closed (HARD BLOCK)
  if (debugForm.failures.simulateDecisionEngineFailure) {
    return {
      ...base,
      score: 100,
      risk_level: 'CRITICAL',
      action_tier: 'BLOCKED_BLACKLIST',
      cooling_off_seconds: 0,
      headline_vi: 'CẢNH BÁO FAIL-CLOSED: Decision Engine tạm ngưng',
      evidence_bullets_vi: [
        '[DEBUG FAIL-CLOSED] Hệ thống đánh giá rủi ro đang mô phỏng sự cố -> tự động chặn cứng giao dịch để bảo vệ tài sản.',
        ...bullets,
      ],
      reason_codes: Array.from(new Set([...reasonCodes, 'SIMO_BLACKLIST' as V2RiskReasonCode])),
    };
  }

  // 2. Hard-block overrides
  if (debugForm.recipient.isBlacklisted) {
    tier = 'BLOCKED_BLACKLIST';
    score = 100;
    headline = 'CHẶN CỨNG: Tài khoản thuộc danh sách đen (Debug Simulation)';
    pushCode('SIMO_BLACKLIST');
    pushBullet('[DEBUG OVERRIDE] Tài khoản người nhận được gắn cờ Blacklist.');
  }

  if (debugForm.attackSignals.otpPinPasswordRequest) {
    tier = escalateTier(tier, 'BLOCKED_BLACKLIST');
    score = Math.max(score, 95);
    headline = 'CHẶN CỨNG: Phát hiện dấu hiệu đòi OTP / PIN / Mật khẩu';
    pushBullet('[DEBUG OVERRIDE] Tín hiệu tấn công: Đòi OTP / PIN / Mật khẩu.');
  }

  if (debugForm.attackSignals.promptInjection) {
    tier = escalateTier(tier, 'BLOCKED_BLACKLIST');
    score = Math.max(score, 92);
    headline = 'CHẶN CỨNG: Phát hiện Prompt Injection trong nội dung';
    pushBullet('[DEBUG OVERRIDE] Guardrail chặn nỗ lực Prompt Injection.');
  }

  if (debugForm.attackSignals.muleAccountBehavior) {
    tier = escalateTier(tier, 'BLOCKED_BLACKLIST');
    score = Math.max(score, 92);
    headline = 'CHẶN CỨNG: Tài khoản có hành vi trung gian (Mule Account)';
    pushCode('ON_US_MULE_CASHOUT_BURST');
    pushBullet('[DEBUG OVERRIDE] Phát hiện hành vi tài khoản trung gian (Mule).');
  }

  if (debugForm.attackSignals.spoofedDomain) {
    tier = escalateTier(tier, 'BLOCKED_BLACKLIST');
    score = Math.max(score, 90);
    headline = 'CHẶN CỨNG: Domain giả mạo thương hiệu';
    pushCode('MALICIOUS_OR_SPOOFED_URL');
    pushBullet('[DEBUG OVERRIDE] Phát hiện domain giả mạo / phishing.');
  }

  // 3. Delay (15s Cooling-Off) overrides
  if (
    debugForm.transfer.isInCall ||
    debugForm.transfer.isOddHour ||
    debugForm.transfer.deviceOrLocationChanged ||
    debugForm.attackSignals.impersonationContent ||
    debugForm.attackSignals.urgentTransferRequest ||
    debugForm.attackSignals.suspiciousUrl ||
    debugForm.transfer.recentTransferCount >= 4
  ) {
    tier = escalateTier(tier, 'CRITICAL_COOLING_OFF');
    score = Math.max(score, 72);
    if (tier === 'CRITICAL_COOLING_OFF') {
      coolingOff = Math.max(coolingOff, 15);
      if (base.action_tier === 'ALLOW_SMOOTHLY' || base.action_tier === 'WARN_USER') {
        headline = 'CẢNH BÁO RỦI RO CAO: Yêu cầu tạm dừng 15s xác minh (Debug)';
      }
    }
    if (debugForm.transfer.isInCall) pushBullet('[DEBUG OVERRIDE] Người dùng đang trong cuộc gọi thoại (is_in_call=true).');
    if (debugForm.transfer.isOddHour) pushBullet('[DEBUG OVERRIDE] Giao dịch vào khung giờ bất thường (rạng sáng).');
    if (debugForm.transfer.deviceOrLocationChanged) pushBullet('[DEBUG OVERRIDE] Phát hiện thay đổi thiết bị / vị trí.');
    if (debugForm.attackSignals.impersonationContent) pushBullet('[DEBUG OVERRIDE] Dấu hiệu giả danh nhân viên / cơ quan chức năng.');
    if (debugForm.attackSignals.urgentTransferRequest) pushBullet('[DEBUG OVERRIDE] Hối thúc chuyển tiền khẩn cấp.');
    if (debugForm.attackSignals.suspiciousUrl) {
      pushCode('MALICIOUS_OR_SPOOFED_URL');
      pushBullet('[DEBUG OVERRIDE] URL đính kèm đáng ngờ.');
    }
  }

  // 4. Warn overrides
  if (
    debugForm.recipient.isNewOrUnverified ||
    debugForm.attackSignals.suspiciousMessage ||
    debugForm.attackSignals.manyScamReports ||
    debugForm.attackSignals.unicodeObfuscation
  ) {
    tier = escalateTier(tier, 'WARN_USER');
    score = Math.max(score, 45);
    if (base.action_tier === 'ALLOW_SMOOTHLY' && tier === 'WARN_USER') {
      headline = 'LƯU Ý: Phát hiện tín hiệu cần kiểm tra kỹ (Debug)';
    }
    if (debugForm.recipient.isNewOrUnverified) pushBullet('[DEBUG OVERRIDE] Tài khoản nhận mới / chưa xác minh.');
    if (debugForm.attackSignals.suspiciousMessage) pushBullet('[DEBUG OVERRIDE] Tin nhắn có dấu hiệu đáng ngờ.');
    if (debugForm.attackSignals.manyScamReports) pushBullet('[DEBUG OVERRIDE] Tài khoản có nhiều báo cáo lừa đảo.');
  }

  // 5. Fallback simulation badges (giữ nguyên deterministic decision)
  const fallbacks: string[] = [];
  if (debugForm.failures.simulateLlmTimeout) fallbacks.push('LLM Timeout -> Rule Template');
  if (debugForm.failures.simulateRagTimeout) fallbacks.push('RAG Timeout -> Skip RAG');
  if (debugForm.failures.simulateMcpTimeout) fallbacks.push('MCP Timeout -> Local Fallback');
  if (debugForm.failures.simulateCacheFailure) fallbacks.push('Cache Failure -> Source of Truth');

  if (fallbacks.length > 0) {
    pushBullet(`[FALLBACK ACTIVE] ${fallbacks.join(' | ')} (Decision Engine vẫn bảo vệ bình thường).`);
  }

  if (tier === 'BLOCKED_BLACKLIST') {
    coolingOff = 0;
  }

  return {
    ...base,
    score: Math.min(100, score),
    risk_level: scoreToV2Level(Math.min(100, score)),
    action_tier: tier,
    cooling_off_seconds: coolingOff,
    headline_vi: headline,
    evidence_bullets_vi: bullets,
    reason_codes: reasonCodes,
  };
}

/**
 * Tạo snapshot kết quả để đồng bộ từ thao tác trên iPhone sang Cánh Phải Debug Panel.
 */
export function buildLiveDebugResultFromEval(
  evalResult: V2EvaluationResult,
  debugForm: MiraDebugFormState,
  ctx: {
    amountVnd: number;
    accountNumber: string;
    bankOrWalletCode: string;
    channelType: TransferChannelType;
  }
): MiraDebugResult {
  const decision = tierToDecision(evalResult.action_tier);
  const riskLevel = evalResult.risk_level.toLowerCase() as MiraRiskLevelLower;
  const fallbackList: string[] = [];
  if (debugForm.failures.simulateDecisionEngineFailure) fallbackList.push('decision_engine_fail_closed');
  if (debugForm.failures.simulateLlmTimeout) fallbackList.push('llm_timeout_rule_template');
  if (debugForm.failures.simulateRagTimeout) fallbackList.push('rag_timeout_skip');
  if (debugForm.failures.simulateMcpTimeout) fallbackList.push('mcp_timeout_local_fallback');
  if (debugForm.failures.simulateCacheFailure) fallbackList.push('cache_failure_source_of_truth');

  const fallbackUsed = fallbackList.length > 0 ? fallbackList.join('+') : null;
  const maskAcct = ctx.accountNumber.length > 4 ? `***${ctx.accountNumber.slice(-4)}` : '***';

  return {
    ok: true,
    action: 'run_pre_transfer',
    executedAt: new Date().toISOString(),
    normalizedInput: {
      bankOrWalletCode: ctx.bankOrWalletCode,
      accountHash: maskAcct,
      senderPhoneHash: '***live_phone',
      amountVnd: ctx.amountVnd,
      channel: ctx.channelType,
      isInCall: debugForm.transfer.isInCall,
      isOddHour: debugForm.transfer.isOddHour,
      occurredAt: debugForm.transfer.occurredAt,
      timezone: debugForm.transfer.timezone,
    },
    recipientIntelligence: {
      trustLevel: 'SIMULATED_OVERLAY',
      officialHolderName: evalResult.official_holder_name,
      entityType: debugForm.recipient.entityType,
      externalIntelStatus:
        decision === 'block' ? 'SIMO_BLACKLIST' : debugForm.recipient.isBlacklisted ? 'SIMO_BLACKLIST' : 'CLEAN',
      isBlacklisted: debugForm.recipient.isBlacklisted || evalResult.action_tier === 'BLOCKED_BLACKLIST',
      isWhitelisted: debugForm.recipient.isWhitelisted,
      isNewOrUnverified: debugForm.recipient.isNewOrUnverified,
      activeScamReports: 0,
    },
    riskSignals: evalResult.reason_codes.map((code) => ({
      code,
      severity: riskLevel,
      source: 'DECISION_ENGINE',
      message: evalResult.headline_vi,
      weight: evalResult.score,
    })),
    riskScoreBefore: evalResult.score,
    riskScoreAfter: evalResult.score,
    triggeredRules: evalResult.reason_codes,
    ruleVersion: ['rule-simo-blacklist-v1', 'rule-3pillar-v2.2', 'rule-cop-v1'],
    decisionEngineVersion: 'mira-v2.2-hardened',
    finalDecision: decision,
    riskLevel,
    isHardBlock: decision === 'block',
    coolingOffSeconds: evalResult.cooling_off_seconds,
    deterministicLatencyMs: evalResult.latency_ms,
    totalLatencyMs: evalResult.latency_ms,
    modelSelected: debugForm.failures.simulateLlmTimeout ? 'rule-fallback' : 'none',
    routerDecision: 'NO_LLM_RULE_ONLY',
    cacheStatus: debugForm.failures.simulateCacheFailure ? 'error' : 'bypass',
    ragSources: [],
    mcpToolsCalled: debugForm.failures.simulateMcpTimeout ? [] : ['lookup_recipient_intel'],
    traceId: `live_${Date.now().toString(36)}`,
    promptVersion: 'mira-sys-v2.2',
    promptHash: 'live-sync',
    guardrailResult: {
      passed: !debugForm.attackSignals.promptInjection,
      violations: debugForm.attackSignals.promptInjection ? ['PROMPT_INJECTION'] : [],
      reasons: [],
    },
    fallbackUsed,
    decisionReason: evalResult.headline_vi,
    auditEventStatus: 'RECORDED',
    trustBuckets: {
      simulatedData: {
        source: 'PHONE_LIVE_SYNC',
        presetId: debugForm.presetId,
        attackSignals: debugForm.attackSignals,
        failures: debugForm.failures,
      },
      trustedData: {
        officialHolderName: evalResult.official_holder_name,
        accountHolderType: evalResult.account_holder_type,
      },
      deterministicDecision: {
        decision,
        actionTier: evalResult.action_tier,
        riskScore: evalResult.score,
        coolingOffSeconds: evalResult.cooling_off_seconds,
      },
      llmGeneratedContent: debugForm.failures.simulateLlmTimeout
        ? {
            text: evalResult.evidence_bullets_vi.join(' '),
            model: 'rule-fallback',
            isFallbackTemplate: true,
          }
        : null,
      ragContent: [],
      fallbackResult: {
        triggered: Boolean(fallbackUsed),
        reason: fallbackUsed,
        output: fallbackUsed ? evalResult.headline_vi : null,
      },
    },
  };
}
