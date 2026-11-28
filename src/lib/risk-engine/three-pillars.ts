import {
  ActionTier,
  PillarBreakdown,
  RiskEvaluationInput,
  RiskEvaluationResult,
  RiskFlagCode,
  RiskLevel,
} from '@/types/mira';
import {
  COLD_START_MIN_AVG_TX,
  COLD_START_MIN_MAX_TX,
  COLD_START_MIN_TX,
  DRAIN_MIN_AMOUNT_VND,
  ESCALATION_FLOORS,
  NEW_UNTRUSTED_RECEIVER_SCORE,
  OFFICIAL_BRAND_ALERT_MSG,
  PILLAR_LIMITS,
  SCORE_THRESHOLDS,
  SMALL_AMOUNT_THRESHOLD_VND,
  SUSPECTED_MULE_SCORE_ADD,
  TRUSTED_RECEIVER_DISCOUNT,
  VELOCITY_30M_SMURF_COUNT,
} from './constants';
import { detectCoerciveKeywords } from './phishing-scanner';

function normalizeAccount(account: string): string {
  return account.replace(/\s+/g, '').trim();
}

function getNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Bộ chấm điểm Quy tắc Giao thoa 3 Trụ cột Chuẩn hóa (Enterprise-Hardened, <= 15ms).
 * Thuần TypeScript xác định (deterministic), tách biệt hoàn toàn khỏi LLM.
 */
export function evaluateThreePillars(input: RiskEvaluationInput): RiskEvaluationResult {
  const startMs = getNowMs();
  const flags: RiskFlagCode[] = [];

  const safeAmount = Math.max(0, Number.isFinite(input.amount) ? input.amount : 0);
  const recipientAcct = normalizeAccount(input.recipient_account);

  const isTrustedRecipient = input.persona.trusted_contacts.some(
    (c) => normalizeAccount(c.account_number) === recipientAcct
  );
  const isOpsVerifiedWhitelist = input.persona.adaptive_verified_whitelist.some(
    (acct) => normalizeAccount(acct) === recipientAcct
  );

  const recipientRiskStatus = input.mule_intel?.risk_status ?? 'CLEAN';

  // Tầng 0a: Cold-Start Floor cho tài khoản ít lịch sử (< 5 giao dịch)
  const txCount = Math.max(0, input.persona.historical_tx_count ?? 0);
  const isColdStart = txCount < COLD_START_MIN_TX;
  const effectiveMax = isColdStart
    ? Math.max(input.persona.max_historical_tx, COLD_START_MIN_MAX_TX)
    : Math.max(1, input.persona.max_historical_tx);
  const effectiveAvg = isColdStart
    ? Math.max(input.persona.avg_tx_amount, COLD_START_MIN_AVG_TX)
    : Math.max(1, input.persona.avg_tx_amount);

  if (isColdStart) {
    flags.push('COLD_START_FLOOR_APPLIED');
  }

  // Người nhận an toàn chỉ có hiệu lực khi STK chưa dính trạng thái nghi vấn/blacklist
  const isKnownSafeRecipient =
    (isTrustedRecipient || isOpsVerifiedWhitelist) && recipientRiskStatus === 'CLEAN';

  // Cộng dồn tiền & số lệnh trong cửa sổ chống chia nhỏ (luôn tính cả lệnh đang xét với STK chưa tin cậy)
  const prior60mSum = isKnownSafeRecipient
    ? 0
    : Math.max(0, Number.isFinite(input.prior_60m_untrusted_sum ?? 0) ? (input.prior_60m_untrusted_sum ?? 0) : 0);
  const prior30mCount = isKnownSafeRecipient
    ? 0
    : Math.max(0, Math.floor(input.prior_30m_untrusted_count ?? 0));

  const evalAmount = safeAmount + prior60mSum;
  const evalVelocity30m = isKnownSafeRecipient ? 1 : prior30mCount + 1;

  // Tầng 0b: Hard Policy Gate BLACKLISTED (RULE-09) — chặn ngay 100/100 bất kể số tiền
  if (recipientRiskStatus === 'BLACKLISTED') {
    flags.push('BLOCKED_BLACKLIST');
    const pillarScores: PillarBreakdown = {
      sender: 0,
      context: 0,
      receiver: PILLAR_LIMITS.RECEIVER_MAX,
      raw_sum: PILLAR_LIMITS.RECEIVER_MAX,
      escalation_floor: ESCALATION_FLOORS.BLACKLISTED,
      total: ESCALATION_FLOORS.BLACKLISTED,
    };

    return {
      eval_amount: evalAmount,
      eval_velocity_30m: evalVelocity30m,
      effective_avg: effectiveAvg,
      effective_max: effectiveMax,
      is_trusted_recipient: isTrustedRecipient,
      is_ops_verified_whitelist: isOpsVerifiedWhitelist,
      materiality_exempt: false,
      recipient_risk_status: recipientRiskStatus,
      pillar_scores: pillarScores,
      action_tier: 'BLOCKED_BLACKLIST',
      risk_level: 'CRITICAL',
      risk_flags: flags,
      latency_ms: Math.max(0, Number((getNowMs() - startMs).toFixed(3))),
      requires_llm_intervention: true,
      block_reason: OFFICIAL_BRAND_ALERT_MSG,
    };
  }

  // Tầng 0c: Guardrail MATERIALITY_EXEMPT (< 200k cả lệnh & 60p, < 3 lệnh/30p, STK CLEAN)
  const materialityExempt =
    evalAmount < SMALL_AMOUNT_THRESHOLD_VND &&
    evalVelocity30m < VELOCITY_30M_SMURF_COUNT &&
    recipientRiskStatus === 'CLEAN';

  if (materialityExempt) {
    flags.push('MATERIALITY_EXEMPT');
  }

  // ---------------------------------------------------------------------------
  // TRỤ CỘT 1: S_Sender (0..45) tính trên evalAmount
  // ---------------------------------------------------------------------------
  let senderRaw = 0;
  let ratio = 0;
  let drainRatio = 0;
  let isExtremeDrain = false;
  let isModerateDrain = false;

  if (!materialityExempt) {
    ratio = evalAmount / effectiveMax;
    if (ratio > 3.0) {
      senderRaw += 25;
      flags.push('EXCEEDS_HISTORICAL_MAX');
    } else if (ratio > 1.5) {
      senderRaw += 18;
      flags.push('EXCEEDS_HISTORICAL_MAX');
    } else if (ratio > 1.0) {
      senderRaw += 10;
      flags.push('EXCEEDS_HISTORICAL_MAX');
    }

    const walletBalance = Math.max(1, input.persona.wallet_balance);
    drainRatio = evalAmount / walletBalance;
    isExtremeDrain =
      evalAmount >= 10 * effectiveAvg ||
      (evalAmount >= DRAIN_MIN_AMOUNT_VND && drainRatio >= 0.7);
    isModerateDrain =
      !isExtremeDrain &&
      (evalAmount >= 5 * effectiveAvg ||
        (evalAmount >= DRAIN_MIN_AMOUNT_VND && drainRatio >= 0.45));

    if (isExtremeDrain) {
      senderRaw += 20;
      flags.push('EXTREME_AMOUNT_OR_BALANCE_DRAIN');
    } else if (isModerateDrain) {
      senderRaw += 12;
      flags.push('EXTREME_AMOUNT_OR_BALANCE_DRAIN');
    }

    if (!isKnownSafeRecipient && evalVelocity30m >= VELOCITY_30M_SMURF_COUNT) {
      senderRaw += 25;
      flags.push('STRUCTURING_OR_VELOCITY_PATTERN');
    }
  }

  const sSender = clamp(senderRaw, PILLAR_LIMITS.SENDER_MIN, PILLAR_LIMITS.SENDER_MAX);

  // ---------------------------------------------------------------------------
  // TRỤ CỘT 2: S_Context (0..35)
  // ---------------------------------------------------------------------------
  let contextRaw = 0;
  const ctx = input.device_context;
  const hasCallSignal = Boolean(ctx.is_in_call || ctx.recent_call_ended_within_5m);
  const hasCoerciveKeywords = detectCoerciveKeywords(input.message).length > 0;

  // Khi chuyển cho người quen bình thường ban ngày thì bỏ qua cuộc gọi thông thường,
  // nhưng vẫn tính tín hiệu cuộc gọi nếu kèm từ khóa cưỡng ép, ngoài giờ, phishing/dán vội hoặc vét gần hết ví (>= 85%).
  const evaluateCallSignal =
    !isKnownSafeRecipient ||
    hasCoerciveKeywords ||
    Boolean(ctx.is_off_hours || ctx.fast_paste_detected || ctx.recent_phishing_alert_30m) ||
    (evalAmount >= DRAIN_MIN_AMOUNT_VND && drainRatio >= 0.85);

  if (evaluateCallSignal && hasCallSignal) {
    contextRaw += ctx.is_in_call ? 25 : 20;
    flags.push('ACTIVE_OR_RECENT_CALL_DURING_TX');
  }

  if (ctx.is_off_hours) {
    contextRaw += 15;
    flags.push('OFF_HOURS_ACTIVITY');
  }

  if (ctx.fast_paste_detected || ctx.recent_phishing_alert_30m) {
    contextRaw += 10;
    flags.push('FAST_PASTE_OR_PHISHING');
  }

  if (hasCoerciveKeywords) {
    contextRaw += 10;
    flags.push('HIGH_RISK_MESSAGE_KEYWORDS');
  }

  const sContext = clamp(contextRaw, PILLAR_LIMITS.CONTEXT_MIN, PILLAR_LIMITS.CONTEXT_MAX);

  // ---------------------------------------------------------------------------
  // TRỤ CỘT 3: S_Receiver (-25..45) & Escalation Floors
  // ---------------------------------------------------------------------------
  let receiverRaw = 0;
  let escalationFloor = 0;

  if (isKnownSafeRecipient) {
    // Đình chỉ ưu đãi -25đ cho người quen nếu phát hiện dấu hiệu cưỡng ép/chiếm đoạt tài khoản kết hợp bất thường nặng
    const hasTrustedTakeoverRisk =
      (hasCoerciveKeywords &&
        (hasCallSignal ||
          ctx.is_off_hours ||
          ctx.fast_paste_detected ||
          ctx.recent_phishing_alert_30m ||
          ratio > 1.0)) ||
      (sSender >= 35 &&
        sContext >= 25 &&
        (hasCoerciveKeywords ||
          ctx.is_off_hours ||
          ctx.fast_paste_detected ||
          ctx.recent_phishing_alert_30m ||
          drainRatio >= 0.85));

    if (hasTrustedTakeoverRisk) {
      receiverRaw = 0;
      flags.push('TRUSTED_DISCOUNT_SUSPENDED_ON_COERCION');
    } else {
      receiverRaw = TRUSTED_RECEIVER_DISCOUNT;
      flags.push('TRUSTED_OR_OPS_VERIFIED_DISCOUNT');
    }
  } else {
    const isAlreadyTrustedButFlagged = isTrustedRecipient || isOpsVerifiedWhitelist;
    if (!isAlreadyTrustedButFlagged) {
      receiverRaw += NEW_UNTRUSTED_RECEIVER_SCORE;
      flags.push('NEW_UNTRUSTED_RECIPIENT');
    }

    if (recipientRiskStatus === 'SUSPECTED_MULE') {
      receiverRaw += SUSPECTED_MULE_SCORE_ADD;
      flags.push('SUSPECTED_MULE_OR_REPORTED_ACCOUNT');
      escalationFloor = Math.max(escalationFloor, ESCALATION_FLOORS.SUSPECTED_MULE);
    }

    // Sàn gọi điện tới người lạ: chỉ bật khi vượt ngưỡng tiền nhỏ (>= 200k) và chưa thuộc MATERIALITY_EXEMPT
    if (!materialityExempt && hasCallSignal && evalAmount >= SMALL_AMOUNT_THRESHOLD_VND) {
      flags.push('CALL_TO_UNTRUSTED_FLOOR');
      escalationFloor = Math.max(escalationFloor, ESCALATION_FLOORS.CALL_TO_UNTRUSTED);
    }

    // Sàn chống chia nhỏ nhiều lệnh né trần (Smurfing): ngay cả khi không có cờ bối cảnh
    const hasSmurfingVelocity =
      !materialityExempt && evalVelocity30m >= VELOCITY_30M_SMURF_COUNT;
    if (hasSmurfingVelocity) {
      const triggersSevereHold =
        (evalAmount >= DRAIN_MIN_AMOUNT_VND && drainRatio >= 0.7) ||
        (evalVelocity30m >= 10 && evalAmount >= DRAIN_MIN_AMOUNT_VND);
      const triggersWakeupFloor =
        triggersSevereHold ||
        ratio > 1.0 ||
        isModerateDrain ||
        isExtremeDrain ||
        (evalVelocity30m >= 5 && evalAmount >= DRAIN_MIN_AMOUNT_VND);

      if (triggersWakeupFloor) {
        flags.push('SMURFING_VELOCITY_FLOOR');
        escalationFloor = Math.max(
          escalationFloor,
          triggersSevereHold
            ? ESCALATION_FLOORS.SUSPECTED_MULE
            : ESCALATION_FLOORS.CALL_TO_UNTRUSTED
        );
      }
    }
  }

  const sReceiver = clamp(receiverRaw, PILLAR_LIMITS.RECEIVER_MIN, PILLAR_LIMITS.RECEIVER_MAX);

  // ---------------------------------------------------------------------------
  // HỢP NHẤT & PHÂN NGƯỠNG HÀNH ĐỘNG
  // ---------------------------------------------------------------------------
  const rawSum = sSender + sContext + sReceiver;
  const clampedRaw = clamp(rawSum, 0, 100);
  const total = clamp(Math.max(clampedRaw, escalationFloor), 0, 100);

  let actionTier: ActionTier = 'SAFE';
  let riskLevel: RiskLevel = 'LOW';

  if (total >= SCORE_THRESHOLDS.CRITICAL_MIN) {
    actionTier = 'CRITICAL_ESCROW_HOLD';
    riskLevel = 'CRITICAL';
  } else if (total > SCORE_THRESHOLDS.NOTICE_MAX) {
    actionTier = 'WAKE_UP_PROMPT';
    riskLevel = 'HIGH';
  } else if (total > SCORE_THRESHOLDS.SAFE_MAX) {
    actionTier = 'NOTICE';
    riskLevel = 'MEDIUM';
  }

  const pillarScores: PillarBreakdown = {
    sender: sSender,
    context: sContext,
    receiver: sReceiver,
    raw_sum: rawSum,
    escalation_floor: escalationFloor,
    total,
  };

  return {
    eval_amount: evalAmount,
    eval_velocity_30m: evalVelocity30m,
    effective_avg: effectiveAvg,
    effective_max: effectiveMax,
    is_trusted_recipient: isTrustedRecipient,
    is_ops_verified_whitelist: isOpsVerifiedWhitelist,
    materiality_exempt: materialityExempt,
    recipient_risk_status: recipientRiskStatus,
    pillar_scores: pillarScores,
    action_tier: actionTier,
    risk_level: riskLevel,
    risk_flags: flags,
    latency_ms: Math.max(0, Number((getNowMs() - startMs).toFixed(3))),
    requires_llm_intervention: total >= ESCALATION_FLOORS.CALL_TO_UNTRUSTED,
  };
}
