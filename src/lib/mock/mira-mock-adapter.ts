import {
  AuditLog,
  ConfirmWakeUpRequest,
  MiraAppStateSnapshot,
  MiraChatRequest,
  MiraCopilotResponse,
  OpsDecisionRequest,
  OpsDecisionResponse,
  ReportPhishingRequest,
  RiskCase,
  RiskEvaluateRequest,
  RiskEvaluateResponse,
  Transaction,
} from '@/types/mira';
import { createInitialSnapshot } from '@/lib/db/seed-data';

// ============================================================================
// Mock Client Adapter — Giúp Thành viên 2 & 3 code & test UI song song ở Đợt 0/1
// Trước khi nối vào /api/* + Supabase thật (chuyển NEXT_PUBLIC_USE_MOCK=false)
// ============================================================================

const STORAGE_KEY = 'momo_mira_mock_state_v1';
const CHANNEL_NAME = 'momo_mira_sync_channel';

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function loadMockState(): MiraAppStateSnapshot {
  if (typeof window === 'undefined') {
    return createInitialSnapshot();
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialSnapshot();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as MiraAppStateSnapshot;
  } catch {
    const initial = createInitialSnapshot();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

export function saveAndBroadcastMockState(state: MiraAppStateSnapshot): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: 'STATE_UPDATED', state });
    ch.close();
  }
  window.dispatchEvent(new CustomEvent('mira-state-updated', { detail: state }));
}

export function subscribeMockState(onChange: (state: MiraAppStateSnapshot) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustom = (ev: Event) => {
    const customEv = ev as CustomEvent<MiraAppStateSnapshot>;
    if (customEv.detail) onChange(customEv.detail);
  };

  const handleStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        onChange(JSON.parse(ev.newValue) as MiraAppStateSnapshot);
      } catch {
        // Bỏ qua JSON lỗi từ tab khác
      }
    }
  };

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'STATE_UPDATED' && ev.data?.state) {
        onChange(ev.data.state as MiraAppStateSnapshot);
      }
    };
  }

  window.addEventListener('mira-state-updated', handleCustom);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener('mira-state-updated', handleCustom);
    window.removeEventListener('storage', handleStorage);
    ch?.close();
  };
}

export const mockMiraAdapter = {
  resetDemo(): MiraAppStateSnapshot {
    const fresh = createInitialSnapshot();
    saveAndBroadcastMockState(fresh);
    return fresh;
  },

  chatWithMira(req: MiraChatRequest): MiraCopilotResponse {
    const state = loadMockState();
    const persona = state.personas[req.persona_id] ?? state.personas.minh_sv;
    const text = req.user_message.trim();
    const lower = text.toLowerCase();

    // 1. Quét tin nhắn / URL phishing
    const urlMatches = text.match(/https?:\/\/[^\s]+/gi) ?? [];
    const hasPhishingSignals =
      urlMatches.length > 0 ||
      lower.includes('sinh trac') ||
      lower.includes('sinh trắc') ||
      lower.includes('xacthuc') ||
      lower.includes('khoa vi') ||
      lower.includes('khóa ví') ||
      lower.includes('9988776655');

    if (hasPhishingSignals) {
      const hasOfficialMomo = urlMatches.every((u) => {
        try {
          const host = new URL(u).hostname.toLowerCase();
          return host === 'momo.vn' || host.endsWith('.momo.vn') || host === 'momo.com.vn';
        } catch {
          return false;
        }
      });
      const matchedMule = text.includes('9988776655') ? state.mule_accounts['9988776655'] : null;
      const isCritical = (!hasOfficialMomo && urlMatches.length > 0) || Boolean(matchedMule);

      return {
        intent: 'SCAM_LINK_SCAN',
        mira_reply_text: isCritical
          ? 'Cảnh báo khẩn! MIRA phát hiện dấu hiệu giả mạo thương hiệu MoMo và số tài khoản nằm trong danh sách theo dõi lừa đảo.'
          : 'MIRA đã kiểm tra đường dẫn này. Tên miền hợp lệ thuộc hệ thống chính thức của MoMo.',
        payment_draft: null,
        scam_scan_result: {
          risk_score: isCritical ? 98 : 5,
          risk_level: isCritical ? 'CRITICAL' : 'SAFE',
          scam_pattern_name: isCritical
            ? 'Giả mạo Cập nhật Sinh trắc học / Khóa ví MoMo'
            : 'Liên kết MoMo chính thức',
          detected_urls: urlMatches,
          official_domain_mismatch: !hasOfficialMomo && urlMatches.length > 0,
          matched_mule_account: matchedMule,
          red_flags: isCritical
            ? [
                ...(urlMatches.length > 0 && !hasOfficialMomo
                  ? ['Tên miền giả mạo thương hiệu (Typosquatting), không thuộc tên miền chính thức momo.vn']
                  : []),
                'Nội dung gây áp lực tâm lý ("sắp bị khóa ví", "sinh trắc học") yêu cầu chuyển phí kích hoạt',
                ...(matchedMule
                  ? [`STK nhận ${matchedMule.account_number} đang bị theo dõi Mule Account (${matchedMule.recent_incoming_victim_count} nạn nhân)`]
                  : []),
              ]
            : [],
          advice: isCritical
            ? 'Tuyệt đối KHÔNG bấm vào đường link lạ và KHÔNG chuyển tiền. Hãy gửi báo cáo ngay sang Trung tâm An ninh MIRA.'
            : 'Bạn có thể yên tâm, nhưng không bao giờ chia sẻ OTP hay mật khẩu ví cho người khác.',
        },
        source: 'MOCK',
      };
    }

    // 2. Bóc tách lệnh chuyển tiền (VD: 200k cho Đạt Thành)
    const amountMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(k|nghin|nghìn|tr|trieu|triệu|đ|d)?/);
    let parsedAmount = 200_000;
    if (amountMatch) {
      const num = parseFloat(amountMatch[1].replace(',', '.'));
      const unit = amountMatch[2] || '';
      if (unit.startsWith('tr')) parsedAmount = Math.round(num * 1_000_000);
      else if (unit === 'k' || unit.startsWith('nghin') || unit.startsWith('nghìn'))
        parsedAmount = Math.round(num * 1_000);
      else parsedAmount = num < 1000 ? num * 1000 : Math.round(num);
    }

    if (parsedAmount > persona.wallet_balance) {
      return {
        intent: 'PAYMENT_EXECUTION',
        mira_reply_text: `Số dư ví hiện tại của bạn là ${persona.wallet_balance.toLocaleString('vi-VN')}đ, chưa đủ để chuyển ${parsedAmount.toLocaleString('vi-VN')}đ. Bạn điều chỉnh lại số tiền nhỏ hơn nhé!`,
        payment_draft: null,
        scam_scan_result: null,
        source: 'MOCK',
      };
    }

    const trustedMatch =
      persona.trusted_contacts.find((c) => lower.includes(c.name.toLowerCase())) ??
      persona.trusted_contacts[0];

    const foodBudget =
      state.budgets.find((b) => b.persona_id === persona.id && b.category === 'Ăn uống') ??
      state.budgets.find((b) => b.persona_id === persona.id)!;

    const spentAfter = foodBudget.current_spent + parsedAmount;
    const isOver = spentAfter > foodBudget.monthly_limit;
    const overAmount = isOver ? spentAfter - foodBudget.monthly_limit : 0;

    return {
      intent: 'PAYMENT_EXECUTION',
      mira_reply_text: isOver
        ? `MIRA đã chuẩn bị sẵn phiếu chuyển ${parsedAmount.toLocaleString('vi-VN')}đ cho ${trustedMatch.name}. Lưu ý nhỏ: khoản này sẽ làm quỹ ${foodBudget.category} tháng này vượt hạn mức ${overAmount.toLocaleString('vi-VN')}đ.`
        : `MIRA đã tạo sẵn phiếu chuyển ${parsedAmount.toLocaleString('vi-VN')}đ cho ${trustedMatch.name}. Bạn kiểm tra lại rồi bấm xác nhận nhé!`,
      payment_draft: {
        recipient_name: trustedMatch.name,
        recipient_account: trustedMatch.account_number,
        is_trusted_contact: true,
        trusted_tx_count: trustedMatch.tx_count_30d,
        amount: parsedAmount,
        category: foodBudget.category,
        note: text.length > 60 ? 'Chuyển tiền theo yêu cầu MIRA' : text,
        budget_impact: {
          category: foodBudget.category,
          monthly_limit: foodBudget.monthly_limit,
          spent_before: foodBudget.current_spent,
          spent_after: spentAfter,
          is_over_budget: isOver,
          over_budget_amount: overAmount,
          suggestion: isOver
            ? 'Bạn có thể trích tạm 50.000đ từ quỹ Giải trí (đang còn dư 400.000đ) để cân đối tháng này.'
            : null,
        },
      },
      scam_scan_result: null,
      source: 'MOCK',
    };
  },

  evaluateTransfer(req: RiskEvaluateRequest): RiskEvaluateResponse {
    const state = deepClone(loadMockState());
    const persona = state.personas[req.persona_id] ?? state.personas.minh_sv;
    const mule = state.mule_accounts[req.recipient_account] ?? null;
    const isTrusted = persona.trusted_contacts.some(
      (c) => c.account_number === req.recipient_account
    );
    const txId = `tx_${Date.now()}`;

    // RULE-09: Chặn cứng nếu STK đã Blacklist
    if (mule?.risk_status === 'BLACKLISTED') {
      const tx: Transaction = {
        id: txId,
        persona_id: persona.id,
        recipient_name: req.recipient_name,
        recipient_account: req.recipient_account,
        amount: req.amount,
        category: req.category || 'Chuyển tiền',
        message: req.message,
        is_in_call: req.device_context.is_in_call,
        is_off_hours: req.device_context.is_off_hours,
        pillar_scores: { sender: 25, context: 20, receiver: 45, total: 100, flags: ['BLACKLISTED_RECIPIENT'] },
        action_tier: 'BLOCKED_BLACKLIST',
        status: 'BLOCKED_BLACKLIST',
        created_at: new Date().toISOString(),
      };
      state.transactions.unshift(tx);
      saveAndBroadcastMockState(state);
      return {
        transaction_id: txId,
        status: 'BLOCKED_BLACKLIST',
        action_tier: 'BLOCKED_BLACKLIST',
        pillar_scores: tx.pillar_scores,
        scam_pattern_code: 'AUTHORITY_IMPERSONATION',
        scam_pattern_name: 'Tài khoản nhận đã nằm trong Blacklist lừa đảo toàn hệ thống',
        confidence_percent: 100,
        user_intervention: null,
        ops_summary_lines: null,
        mule_intel_snapshot: mule,
        risk_case: null,
        updated_persona: persona,
        updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
        notice_message: 'Tài khoản nhận này đã bị Trung tâm An ninh MoMo khóa do liên quan đến đường dây lừa đảo.',
        source: 'MOCK',
      };
    }

    // Tính Quy tắc Giao thoa 3 Trụ cột
    const flags: string[] = [];
    let sender = 0;
    if (req.amount > persona.max_historical_tx) {
      sender += 25;
      flags.push('EXCEEDS_HISTORICAL_MAX');
    }
    if (req.amount >= 10 * persona.avg_tx_amount || req.amount >= 0.7 * persona.wallet_balance) {
      sender += 20;
      flags.push('EXTREME_AMOUNT_OR_BALANCE_DRAIN');
    }
    sender = Math.min(45, sender);

    let context = 0;
    if (req.device_context.is_in_call && !isTrusted) {
      context += 25;
      flags.push('ACTIVE_PHONE_CALL_DURING_TX');
    }
    if (req.device_context.is_off_hours && !isTrusted) {
      context += 15;
      flags.push('OFF_HOURS_ACTIVITY');
    }
    const lowerMsg = req.message.toLowerCase();
    if (/xác minh|xac minh|điều tra|dieu tra|công an|cong an|tạm giữ|tam giu|sinh trắc|nhiệm vụ/.test(lowerMsg)) {
      context += 20;
      flags.push('HIGH_RISK_MESSAGE_KEYWORDS');
    }
    context = Math.min(35, context);

    let receiver = 0;
    if (isTrusted) {
      receiver = -20;
      flags.push('TRUSTED_RECIPIENT_DISCOUNT');
    } else if (mule?.risk_status === 'SUSPECTED_MULE') {
      receiver = 45;
      flags.push('NEW_UNTRUSTED_RECIPIENT', 'SUSPECTED_MULE_OR_REPORTED_ACCOUNT');
    } else {
      receiver = 15;
      flags.push('NEW_UNTRUSTED_RECIPIENT');
    }

    const total = Math.min(100, Math.max(0, sender + context + receiver));
    const pillarScores = { sender, context, receiver, total, flags };

    // SAFE hoặc NOTICE (< 65đ): Cho qua mượt trong 1 giây!
    if (total < 65) {
      const actionTier = total < 35 ? 'SAFE' : 'NOTICE';
      persona.wallet_balance -= req.amount;
      const targetBudget = state.budgets.find(
        (b) => b.persona_id === persona.id && b.category === (req.category || '')
      );
      if (targetBudget) targetBudget.current_spent += req.amount;

      const tx: Transaction = {
        id: txId,
        persona_id: persona.id,
        recipient_name: req.recipient_name,
        recipient_account: req.recipient_account,
        amount: req.amount,
        category: req.category || 'Chuyển tiền',
        message: req.message,
        is_in_call: req.device_context.is_in_call,
        is_off_hours: req.device_context.is_off_hours,
        pillar_scores: pillarScores,
        action_tier: actionTier,
        status: 'COMPLETED',
        created_at: new Date().toISOString(),
      };
      state.transactions.unshift(tx);
      saveAndBroadcastMockState(state);

      return {
        transaction_id: txId,
        status: 'COMPLETED',
        action_tier: actionTier,
        pillar_scores: pillarScores,
        scam_pattern_code: 'SAFE',
        scam_pattern_name: actionTier === 'NOTICE' ? 'Giao dịch lớn hợp lệ (1 trụ cột)' : 'Giao dịch an toàn',
        confidence_percent: 95,
        user_intervention: null,
        ops_summary_lines: null,
        mule_intel_snapshot: mule,
        risk_case: null,
        updated_persona: persona,
        updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
        notice_message:
          actionTier === 'NOTICE'
            ? 'Tài khoản người nhận chưa có lịch sử bị báo cáo. Hãy kiểm tra kỹ hàng hóa trước khi xác nhận nhé!'
            : undefined,
        source: 'MOCK',
      };
    }

    // >= 65đ: Bật Hộp thoại Cảnh tỉnh 30 giây
    const actionTier = total >= 80 ? 'CRITICAL_ESCROW_HOLD' : 'WAKE_UP_PROMPT';
    const tx: Transaction = {
      id: txId,
      persona_id: persona.id,
      recipient_name: req.recipient_name,
      recipient_account: req.recipient_account,
      amount: req.amount,
      category: req.category || 'Chuyển tiền',
      message: req.message,
      is_in_call: req.device_context.is_in_call,
      is_off_hours: req.device_context.is_off_hours,
      pillar_scores: pillarScores,
      action_tier: actionTier,
      status: 'PENDING_HOLD',
      created_at: new Date().toISOString(),
    };
    state.transactions.unshift(tx);
    saveAndBroadcastMockState(state);

    return {
      transaction_id: txId,
      status: 'PENDING_HOLD',
      action_tier: actionTier,
      pillar_scores: pillarScores,
      scam_pattern_code: 'AUTHORITY_IMPERSONATION',
      scam_pattern_name: 'Nghi vấn Giả danh Công an / Thao túng qua cuộc gọi',
      confidence_percent: 96,
      user_intervention: {
        headline: `${persona.full_name} ơi, xin dừng lại 30 giây để MIRA bảo vệ tiền!`,
        empathy_explanation: `Giao dịch ${req.amount.toLocaleString('vi-VN')}đ cao hơn nhiều lần thói quen 30 ngày của bạn${
          req.device_context.is_in_call ? ' và đang thực hiện trong lúc giữ cuộc gọi thoại' : ''
        }.`,
        reflection_questions: [
          'Người trong điện thoại có tự xưng là Công an, Viện kiểm sát hoặc Nhân viên Ngân hàng yêu cầu chuyển tiền xác minh không?',
          'Họ có dặn bạn giữ bí mật tuyệt đối, không được tắt máy hay hỏi ý kiến người thân không?',
        ],
      },
      ops_summary_lines: {
        line_1_anomaly: `${persona.full_name} (${persona.age}t) chuyển ${req.amount.toLocaleString(
          'vi-VN'
        )}đ (vượt trần ${persona.max_historical_tx.toLocaleString('vi-VN')}đ)${
          req.device_context.is_in_call ? ' khi đang nghe cuộc gọi thoại' : ''
        }.`,
        line_2_scam_hypothesis:
          'Khớp 96% kịch bản Giả danh Cơ quan Công an ép chuyển tiền xác minh hồ sơ.',
        line_3_network_intel: mule
          ? `STK đích ${mule.account_number} (${mule.account_holder_name}) là Mule Account vừa gom ${mule.recent_incoming_victim_count} giao dịch đáng ngờ.`
          : `STK đích ${req.recipient_account} chưa từng giao dịch với khách hàng trong 30 ngày qua.`,
        recommended_action: mule ? 'BLACKLISTED' : 'BLOCKED_AND_REFUNDED',
      },
      mule_intel_snapshot: mule,
      risk_case: null,
      updated_persona: persona,
      updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
      source: 'MOCK',
    };
  },

  confirmWakeUp(req: ConfirmWakeUpRequest): RiskEvaluateResponse {
    const state = deepClone(loadMockState());
    const persona = state.personas[req.persona_id] ?? state.personas.minh_sv;
    const tx = state.transactions.find((t) => t.id === req.transaction_id);
    if (!tx) {
      throw new Error('Không tìm thấy giao dịch cần xác nhận');
    }
    const mule = state.mule_accounts[tx.recipient_account] ?? null;

    if (req.user_choice === 'CANCEL') {
      tx.status = 'CANCELLED_BY_USER';
      state.metrics.protected_funds_vnd += tx.amount;
      saveAndBroadcastMockState(state);
      return {
        transaction_id: tx.id,
        status: 'CANCELLED_BY_USER',
        action_tier: tx.action_tier,
        pillar_scores: tx.pillar_scores,
        scam_pattern_code: 'AUTHORITY_IMPERSONATION',
        scam_pattern_name: 'Người dùng đã chủ động dừng giao dịch sau Cảnh tỉnh 30s',
        confidence_percent: 96,
        user_intervention: null,
        ops_summary_lines: null,
        mule_intel_snapshot: mule,
        risk_case: null,
        updated_persona: persona,
        updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
        notice_message: `Tuyệt vời! Bạn đã tự bảo vệ an toàn ${tx.amount.toLocaleString('vi-VN')}đ.`,
        source: 'MOCK',
      };
    }

    if (req.user_choice === 'PROCEED_SAFE_CONFIRM' && tx.pillar_scores.total < 80 && !mule) {
      tx.status = 'COMPLETED';
      persona.wallet_balance -= tx.amount;
      saveAndBroadcastMockState(state);
      return {
        transaction_id: tx.id,
        status: 'COMPLETED',
        action_tier: tx.action_tier,
        pillar_scores: tx.pillar_scores,
        scam_pattern_code: 'SAFE',
        scam_pattern_name: 'Giao dịch thật được chủ ví xác nhận',
        confidence_percent: 90,
        user_intervention: null,
        ops_summary_lines: null,
        mule_intel_snapshot: null,
        risk_case: null,
        updated_persona: persona,
        updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
        source: 'MOCK',
      };
    }

    // Đẩy vào PENDING_HOLD + Phong tỏa số dư + Tạo RiskCase cho Workspace
    tx.status = 'PENDING_HOLD';
    persona.wallet_balance -= tx.amount;
    persona.held_balance += tx.amount;

    const nowIso = new Date().toISOString();
    const riskCase: RiskCase = {
      id: `case_${Date.now()}`,
      transaction_id: tx.id,
      persona_id: persona.id,
      persona_name: `${persona.full_name} (${persona.age}t)`,
      case_type: 'TRANSACTION_HOLD',
      risk_score: tx.pillar_scores.total,
      risk_level: tx.pillar_scores.total >= 80 ? 'CRITICAL' : 'HIGH',
      scam_pattern_code: 'AUTHORITY_IMPERSONATION',
      scam_pattern_name: 'Giả danh Cơ quan Công an thao túng qua điện thoại',
      confidence_percent: 96,
      pillar_scores: tx.pillar_scores,
      user_intervention: {
        headline: `${persona.full_name} ơi, xin dừng lại 30 giây để MIRA bảo vệ tiền!`,
        empathy_explanation: `Giao dịch ${tx.amount.toLocaleString('vi-VN')}đ đang tạm giữ bảo vệ 15 phút.`,
        reflection_questions: [],
      },
      user_answers: req.user_answers,
      ops_summary_lines: {
        line_1_anomaly: `${persona.full_name} (${persona.age}t) chuyển ${tx.amount.toLocaleString(
          'vi-VN'
        )}đ (vượt trần ${persona.max_historical_tx.toLocaleString('vi-VN')}đ) khi đang nghe cuộc gọi.`,
        line_2_scam_hypothesis: 'Khớp 96% kịch bản Giả danh Công an ép chuyển tiền xác minh hồ sơ.',
        line_3_network_intel: mule
          ? `STK đích ${mule.account_number} (${mule.account_holder_name}) là Mule Account vừa gom ${mule.recent_incoming_victim_count} nạn nhân.`
          : `STK đích ${tx.recipient_account} là người nhận mới hoàn toàn.`,
        recommended_action: mule ? 'BLACKLISTED' : 'BLOCKED_AND_REFUNDED',
      },
      mule_intel_snapshot: mule,
      amount: tx.amount,
      recipient_account: tx.recipient_account,
      recipient_name: tx.recipient_name,
      ops_decision: 'WAITING',
      created_at: nowIso,
      updated_at: nowIso,
    };

    state.risk_cases.unshift(riskCase);
    saveAndBroadcastMockState(state);

    return {
      transaction_id: tx.id,
      status: 'PENDING_HOLD',
      action_tier: tx.action_tier,
      pillar_scores: tx.pillar_scores,
      scam_pattern_code: riskCase.scam_pattern_code,
      scam_pattern_name: riskCase.scam_pattern_name,
      confidence_percent: riskCase.confidence_percent,
      user_intervention: null,
      ops_summary_lines: riskCase.ops_summary_lines,
      mule_intel_snapshot: mule,
      risk_case: riskCase,
      updated_persona: persona,
      updated_budgets: state.budgets.filter((b) => b.persona_id === persona.id),
      source: 'MOCK',
    };
  },

  reportPhishing(req: ReportPhishingRequest): RiskCase {
    const state = deepClone(loadMockState());
    const persona = state.personas[req.persona_id] ?? state.personas.minh_sv;
    const nowIso = new Date().toISOString();
    const mule = req.scan_result.matched_mule_account;

    const riskCase: RiskCase = {
      id: `case_phish_${Date.now()}`,
      transaction_id: null,
      persona_id: persona.id,
      persona_name: `${persona.full_name} (${persona.age}t)`,
      case_type: 'PHISHING_REPORT',
      risk_score: req.scan_result.risk_score,
      risk_level: req.scan_result.risk_score >= 80 ? 'CRITICAL' : 'HIGH',
      scam_pattern_code: 'PHISHING_BIOMETRIC_SCAM',
      scam_pattern_name: req.scan_result.scam_pattern_name,
      confidence_percent: 98,
      pillar_scores: { sender: 0, context: 35, receiver: 45, total: req.scan_result.risk_score, flags: ['BRAND_IMPERSONATION_DOMAIN'] },
      user_intervention: {
        headline: 'Báo cáo Tin nhắn & Link Phishing từ Người dùng',
        empathy_explanation: req.raw_message,
        reflection_questions: [],
      },
      ops_summary_lines: {
        line_1_anomaly: `${persona.full_name} vừa gửi báo cáo tin nhắn/link giả mạo trong khung chat MIRA.`,
        line_2_scam_hypothesis: `Phát hiện tên miền Typosquatting: ${req.scan_result.detected_urls.join(', ') || 'URL đáng ngờ'}.`,
        line_3_network_intel: mule
          ? `STK gắn kèm ${mule.account_number} (${mule.account_holder_name}) trùng khớp Mule Account.`
          : 'Đề xuất chặn tên miền và cảnh báo trên toàn hệ thống SecOps.',
        recommended_action: mule ? 'BLACKLISTED' : 'BLOCKED_AND_REFUNDED',
      },
      mule_intel_snapshot: mule,
      phishing_snapshot: req.scan_result,
      amount: 0,
      recipient_account: mule?.account_number ?? 'N/A',
      recipient_name: mule?.account_holder_name ?? 'Phishing Domain',
      ops_decision: 'WAITING',
      created_at: nowIso,
      updated_at: nowIso,
    };

    state.risk_cases.unshift(riskCase);
    saveAndBroadcastMockState(state);
    return riskCase;
  },

  submitOpsDecision(req: OpsDecisionRequest): OpsDecisionResponse {
    const state = deepClone(loadMockState());
    const riskCase = state.risk_cases.find((c) => c.id === req.case_id);
    if (!riskCase || riskCase.ops_decision !== 'WAITING') {
      throw new Error('Ca cảnh báo không tồn tại hoặc đã được xử lý trước đó (RULE-12).');
    }

    const persona = state.personas[riskCase.persona_id] ?? null;
    const tx = riskCase.transaction_id
      ? state.transactions.find((t) => t.id === riskCase.transaction_id) ?? null
      : null;

    riskCase.ops_decision = req.decision;
    riskCase.updated_at = new Date().toISOString();

    if (req.decision === 'APPROVED') {
      if (tx) tx.status = 'APPROVED_BY_OPS';
      if (persona && tx) persona.held_balance = Math.max(0, persona.held_balance - tx.amount);
    } else {
      if (tx) tx.status = 'BLOCKED_REFUNDED';
      if (persona && tx) {
        persona.held_balance = Math.max(0, persona.held_balance - tx.amount);
        persona.wallet_balance += tx.amount;
        state.metrics.protected_funds_vnd += tx.amount;
      }
      if (req.decision === 'BLACKLISTED' && riskCase.recipient_account !== 'N/A') {
        const existing = state.mule_accounts[riskCase.recipient_account];
        if (existing) {
          existing.risk_status = 'BLACKLISTED';
        } else {
          state.mule_accounts[riskCase.recipient_account] = {
            account_number: riskCase.recipient_account,
            account_holder_name: riskCase.recipient_name,
            bank_or_wallet_name: 'Ngân hàng đối tác',
            risk_status: 'BLACKLISTED',
            recent_incoming_victim_count: 1,
            total_flagged_amount_1h: riskCase.amount,
            reported_scam_type: riskCase.scam_pattern_name,
            notes: 'Khóa bởi Chuyên viên Ops từ MIRA Guard Workspace',
          };
        }
        state.metrics.neutralized_mules_count += 1;
      }
    }

    const auditLog: AuditLog = {
      id: `audit_${Date.now()}`,
      case_id: riskCase.id,
      actor: 'FRAUD_OPS_SPECIALIST',
      action: req.decision,
      previous_state: 'WAITING',
      new_state: req.decision,
      reason: req.ops_note || `Quyết định 1 chạm từ MIRA Guard Workspace: ${req.decision}`,
      timestamp: new Date().toISOString(),
    };
    state.audit_logs.unshift(auditLog);
    saveAndBroadcastMockState(state);

    return {
      risk_case: riskCase,
      updated_persona: persona,
      updated_transaction: tx,
      audit_log: auditLog,
      metrics: state.metrics,
    };
  },
};
