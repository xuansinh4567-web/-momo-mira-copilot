import { buildRecipientKey, normalizeBankOrWalletCode } from '@/lib/db/seed-data';
import { evaluateReceiverCentricV2 } from '@/lib/risk-engine';
import {
  MiraDeterministicDecisionKind,
  MiraRiskLevelLower,
  PreTransferContext,
  RiskDecision,
  RiskSignal,
} from '@/types/mira-security';
import { V2ActionTier } from '@/types/mira';
import { getKillSwitchState } from './feature-flags';
import { intelStore } from './intel-store';

export const RISK_ENGINE_VERSION = 'mira-v2.2-hardened';
export const RULE_VERSIONS = ['rule-simo-blacklist-v1', 'rule-3pillar-v2.2', 'rule-cop-v1'];

function mapActionTierToDecision(tier: V2ActionTier): MiraDeterministicDecisionKind {
  switch (tier) {
    case 'BLOCKED_BLACKLIST':
      return 'block';
    case 'CRITICAL_COOLING_OFF':
      return 'delay';
    case 'WARN_USER':
    case 'CAUTION_BANNER':
      return 'warn';
    case 'ALLOW_SMOOTHLY':
    default:
      return 'allow';
  }
}

function mapRiskLevel(level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'): MiraRiskLevelLower {
  return level.toLowerCase() as MiraRiskLevelLower;
}

function buildRecommendedActions(decision: MiraDeterministicDecisionKind, coolingOffSeconds: number): string[] {
  switch (decision) {
    case 'block':
      return [
        'Giao dịch đã bị chặn cứng để bảo vệ tài sản của bạn.',
        'Tuyệt đối không chuyển sang tài khoản khác theo lời hướng dẫn.',
        'Báo cáo lừa đảo nếu bạn đang bị hối thúc hoặc đe dọa.',
      ];
    case 'delay':
      return [
        `Bắt buộc chờ ${coolingOffSeconds || 15} giây để bình tĩnh kiểm tra lại.`,
        'Gọi điện trực tiếp cho người thân hoặc tổng đài chính thức (không qua link lạ).',
        'Hủy giao dịch ngay nếu có dấu hiệu giả danh hoặc mượn tiền gấp.',
      ];
    case 'warn':
      return [
        'Đối chiếu kỹ tên chủ tài khoản chính thức với người bạn định chuyển.',
        'Không chuyển tiền nếu người nhận yêu cầu giữ bí mật hoặc gửi link lạ.',
      ];
    case 'allow':
    default:
      return ['Thông tin người nhận hợp lệ, bạn có thể tiếp tục giao dịch.'];
  }
}

/**
 * Deterministic Decision Engine (Pure TypeScript, <= 10ms local).
 * Tuyệt đối tách biệt khỏi LLM: không một lời gọi LLM nào được phép sửa decision này.
 */
export function runPreTransferDecision(ctx: PreTransferContext): RiskDecision {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const bankCode =
    ctx.channelType === 'MOMO_ON_US' ? 'MOMO' : normalizeBankOrWalletCode(ctx.bankOrWalletCode);
  const recipientKey = buildRecipientKey(bankCode, ctx.accountNumber);

  try {
    const blacklistHit = intelStore.checkBlacklist(bankCode, ctx.accountNumber);
    const intel = intelStore.lookupRecipient(bankCode, ctx.accountNumber, ctx.claimedRecipientLabel);

    // Nếu blacklist store có entry active, ép SIMO_BLACKLIST bất kể trạng thái khác
    const effectiveIntel = blacklistHit
      ? {
          ...intel,
          external_intel_status: 'SIMO_BLACKLIST' as const,
          scam_archetype_hint: blacklistHit.reason,
        }
      : intel;

    const evaluation = evaluateReceiverCentricV2({
      sender: {
        sender_full_name: ctx.senderFullName,
        wallet_balance_vnd: ctx.walletBalanceVnd,
        saved_trusted_keys: ctx.savedTrustedKeys,
      },
      transfer: {
        channel_type: ctx.channelType,
        bank_or_wallet_code: bankCode,
        account_number: ctx.accountNumber,
        amount_vnd: ctx.amountVnd,
        claimed_recipient_label: ctx.claimedRecipientLabel,
        message: ctx.message,
        attached_url: ctx.attachedUrl,
      },
      recipient_intel: effectiveIntel,
    });

    let decision = mapActionTierToDecision(evaluation.action_tier);
    let coolingOffSeconds = evaluation.cooling_off_seconds;
    let actionTier = evaluation.action_tier;
    let riskLevel = mapRiskLevel(evaluation.risk_level);

    // Tín hiệu hợp pháp bổ sung: đang trong cuộc gọi thoại (`is_in_call: boolean`) khi chuyển khoản rủi ro
    const signals: RiskSignal[] = evaluation.reason_codes.map((code) => ({
      code,
      severity: riskLevel,
      source: 'DECISION_ENGINE',
      message: evaluation.headline_vi,
      weight: evaluation.score,
    }));

    if (ctx.isInCall && decision === 'warn' && evaluation.score >= 45) {
      decision = 'delay';
      actionTier = 'CRITICAL_COOLING_OFF';
      coolingOffSeconds = Math.max(15, coolingOffSeconds);
      riskLevel = 'high';
      signals.push({
        code: 'ACTIVE_PHONE_CALL_PRESSURE',
        severity: 'high',
        source: 'DECISION_ENGINE',
        message: 'Phát hiện người dùng đang trong cuộc gọi khi thực hiện giao dịch rủi ro.',
        weight: 20,
      });
    }

    // Kill-switch Emergency Safe Mode: thắt chặt giao dịch rủi ro trung bình-cao thành delay 15s
    const killSwitch = getKillSwitchState();
    if (killSwitch.emergencySafeMode && decision === 'warn' && evaluation.score >= 40) {
      decision = 'delay';
      actionTier = 'CRITICAL_COOLING_OFF';
      coolingOffSeconds = Math.max(15, coolingOffSeconds);
    }

    if (decision === 'delay' && coolingOffSeconds < 15) {
      coolingOffSeconds = 15;
    }

    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(0.05, Math.round((end - start) * 100) / 100);

    return {
      trustLevel: 'DETERMINISTIC_DECISION',
      decision,
      actionTier,
      riskScore: evaluation.score,
      riskLevel,
      coolingOffSeconds,
      isHardBlock: decision === 'block',
      reasonCodes: evaluation.reason_codes,
      signals,
      evidence: evaluation.evidence_bullets_vi,
      recommendedActions: buildRecommendedActions(decision, coolingOffSeconds),
      officialHolderName: evaluation.official_holder_name,
      accountHolderType: evaluation.account_holder_type,
      externalIntelStatus: effectiveIntel.external_intel_status,
      recipientKey,
      latencyMs,
      engineVersion: RISK_ENGINE_VERSION,
      ruleVersions: RULE_VERSIONS,
      evaluation,
    };
  } catch {
    // Fail-closed policy: lỗi Decision Engine phải chặn/giữ an toàn giao dịch
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      trustLevel: 'DETERMINISTIC_DECISION',
      decision: 'block',
      actionTier: 'BLOCKED_BLACKLIST',
      riskScore: 100,
      riskLevel: 'critical',
      coolingOffSeconds: 0,
      isHardBlock: true,
      reasonCodes: ['SIMO_BLACKLIST'],
      signals: [
        {
          code: 'DECISION_ENGINE_FAIL_CLOSED',
          severity: 'critical',
          source: 'DECISION_ENGINE',
          message: 'Hệ thống kiểm tra rủi ro gặp sự cố; áp dụng fail-closed để bảo vệ tài khoản.',
          weight: 100,
        },
      ],
      evidence: ['Hệ thống kiểm tra rủi ro tạm thời gián đoạn — giao dịch được chặn an toàn (fail-closed).'],
      recommendedActions: ['Vui lòng thử lại sau hoặc liên hệ hỗ trợ MoMo chính thức.'],
      officialHolderName: 'UNKNOWN',
      accountHolderType: 'INDIVIDUAL',
      externalIntelStatus: 'SIMO_BLACKLIST',
      recipientKey,
      latencyMs: Math.max(0.05, Math.round((end - start) * 100) / 100),
      engineVersion: RISK_ENGINE_VERSION,
      ruleVersions: RULE_VERSIONS,
      evaluation: {
        score: 100,
        breakdown: {
          network_flow: 0,
          profile_and_reports: 0,
          impersonation_and_cop: 0,
          raw_sum: 0,
          escalation_floor: 100,
          total: 100,
        },
        action_tier: 'BLOCKED_BLACKLIST',
        benchmark_action: 'HOLD_OR_BLOCK',
        risk_level: 'CRITICAL',
        reason_codes: ['SIMO_BLACKLIST'],
        official_holder_name: 'UNKNOWN',
        account_holder_type: 'INDIVIDUAL',
        is_trusted_key: false,
        is_same_name_self: false,
        cooling_off_seconds: 0,
        headline_vi: 'Giao dịch tạm chặn an toàn do lỗi kiểm tra rủi ro',
        evidence_bullets_vi: ['Áp dụng cơ chế fail-closed bảo vệ tài sản.'],
        requires_ai_semantic_review: false,
        latency_ms: 0.1,
      },
    };
  }
}
