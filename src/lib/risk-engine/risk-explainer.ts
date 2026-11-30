import {
  AccountRiskStatus,
  DeviceContext,
  MuleAccountIntel,
  ReceiverHistoryEvent,
  RiskEvaluationResult,
} from '@/types/mira';
import { formatVnd } from '@/lib/utils';
import { detectCoerciveKeywords } from './phishing-scanner';

/**
 * Lớp diễn giải (presentation layer) cho kết quả risk engine.
 * Không thay đổi điểm số: chỉ gom các cờ rủi ro thành 3 nhóm dễ hiểu
 * (Người nhận · Bối cảnh · Số tiền), đèn 5 mức và câu chữ cho người dùng phổ thông.
 */

export type RiskLight = 'safe' | 'notice' | 'warning' | 'danger' | 'blocked';
export type SignalTone = 'bad' | 'warn' | 'good' | 'neutral';

export interface RiskSignal {
  tone: SignalTone;
  text: string;
  detail?: string;
}

export interface RiskGroup {
  key: 'receiver' | 'context' | 'amount';
  title: string;
  question: string;
  status: SignalTone;
  signals: RiskSignal[];
}

export interface DossierFact {
  label: string;
  value: string;
  tone: SignalTone;
}

export interface ReceiverDossier {
  name: string;
  account: string;
  bank: string;
  badge: { label: string; tone: SignalTone };
  relationship: string;
  facts: DossierFact[];
  events: ReceiverHistoryEvent[];
  dataNote?: string;
}

export interface ScamPattern {
  title: string;
  tip: string;
}

export interface RiskExplanation {
  light: RiskLight;
  score: number;
  recipientStatus: AccountRiskStatus;
  headline: string;
  subline: string;
  groups: RiskGroup[];
  receiver: ReceiverDossier;
  scamPattern: ScamPattern | null;
  selfCheckQuestions: string[];
  /** Câu hỏi Có/Không hỏi lại người dùng trước khi cho chuyển ở mức Nguy hiểm. */
  challengeQuestion: string;
  /** Cảnh báo riêng về người nhận (bật ngay khi nhập STK), null nếu STK sạch. */
  receiverAlert: { headline: string; subline: string } | null;
}

export interface ExplainTransferInput {
  evaluation: RiskEvaluationResult;
  intel: MuleAccountIntel | null;
  amount: number;
  walletBalance: number;
  recipientName: string;
  recipientAccount: string;
  bankName: string;
  message?: string;
  deviceContext: DeviceContext;
  /** Số lần người dùng đã chuyển thành công cho tài khoản này trước đây. */
  priorTransfersToRecipient: number;
  /** Thời điểm chuyển gần nhất (ISO) nếu có. */
  lastTransferAt?: string | null;
}

const SCAM_PATTERNS: Record<string, ScamPattern & { questions: string[] }> = {
  AUTHORITY_IMPERSONATION: {
    title: 'Kịch bản giả danh Công an / Viện kiểm sát',
    tip: 'Cơ quan Công an không bao giờ yêu cầu chuyển tiền để "xác minh" hay "phục vụ điều tra". Hãy cúp máy, gọi 113 hoặc hỏi người thân.',
    questions: [
      'Người gọi có tự xưng Công an, Viện kiểm sát hay Tòa án không?',
      'Họ có dặn bạn giữ bí mật, không được kể với ai không?',
    ],
  },
  TASK_SCAM: {
    title: 'Lừa đảo "làm nhiệm vụ nhận hoa hồng"',
    tip: 'Không có công việc thật nào bắt bạn nạp tiền trước rồi mới được nhận lương hay hoa hồng.',
    questions: [
      'Bạn có đang chuyển tiền để "hoàn thành nhiệm vụ" hay "rút hoa hồng" không?',
      'Người hướng dẫn có hứa sẽ hoàn lại gấp đôi số tiền không?',
    ],
  },
  DEPOSIT_SCAM: {
    title: 'Lừa đặt cọc mua hàng',
    tip: 'Hãy thanh toán qua sàn có bảo vệ người mua, hoặc nhận hàng rồi mới trả tiền.',
    questions: [
      'Bạn đã gặp người bán hoặc xem hàng thật chưa?',
      'Người bán có hối thúc bạn đặt cọc ngay kẻo "hết hàng" không?',
    ],
  },
  INVESTMENT_SCAM: {
    title: 'Sàn đầu tư giả mạo',
    tip: 'Cam kết lãi cao, "chắc chắn có lời" là dấu hiệu điển hình của lừa đảo đầu tư.',
    questions: [
      'Bạn có được hứa lợi nhuận cao bất thường không?',
      'Bạn có từng rút được tiền từ sàn này chưa?',
    ],
  },
  PHISHING_BIOMETRIC: {
    title: 'Giả mạo MoMo "cập nhật sinh trắc học"',
    tip: 'MoMo không bao giờ yêu cầu bạn chuyển tiền để cập nhật thông tin hay mở khóa ví.',
    questions: [
      'Bạn có vừa bấm vào một đường link "cập nhật sinh trắc" không?',
      'Ai đó có yêu cầu bạn chuyển tiền để "mở khóa ví" không?',
    ],
  },
};

const PHONE_PRESSURE_PATTERN: ScamPattern & { questions: string[] } = {
  title: 'Có thể bạn đang bị thao túng qua điện thoại',
  tip: 'Kẻ gian thường giữ máy, tạo áp lực gấp để bạn không kịp suy nghĩ. Hãy cúp máy và tự gọi lại cho người thân hoặc tổng đài chính thức.',
  questions: [
    'Người đang gọi có hối thúc bạn chuyển tiền ngay không?',
    'Bạn có tự kiểm tra được người này là ai không?',
  ],
};

const GENERIC_QUESTIONS = [
  'Bạn có biết rõ người nhận ngoài đời thật không?',
  'Có ai đang hối thúc hoặc hướng dẫn bạn chuyển khoản này không?',
];

const TONE_RANK: Record<SignalTone, number> = { bad: 3, warn: 2, neutral: 1, good: 0 };

function worstTone(signals: RiskSignal[]): SignalTone {
  if (signals.length === 0) return 'neutral';
  return signals.reduce<SignalTone>(
    (acc, s) => (TONE_RANK[s.tone] > TONE_RANK[acc] ? s.tone : acc),
    'good'
  );
}

function formatAccountAge(days: number): string {
  if (days >= 365) return `${Math.floor(days / 365)} năm`;
  if (days >= 60) return `${Math.floor(days / 30)} tháng`;
  return `${days} ngày`;
}

function formatRelativeDate(iso?: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const days = Math.floor((Date.now() - ms) / 86_400_000);
  if (days <= 0) return 'hôm nay';
  if (days === 1) return 'hôm qua';
  return `${days} ngày trước`;
}

function formatMultiple(ratio: number): string {
  return ratio >= 10 ? `${Math.round(ratio)}` : ratio.toFixed(1).replace(/\.0$/, '').replace('.', ',');
}

function lightFromTier(tier: RiskEvaluationResult['action_tier']): RiskLight {
  switch (tier) {
    case 'BLOCKED_BLACKLIST':
      return 'blocked';
    case 'CRITICAL_ESCROW_HOLD':
      return 'danger';
    case 'WAKE_UP_PROMPT':
      return 'warning';
    case 'NOTICE':
      return 'notice';
    default:
      return 'safe';
  }
}

function buildReceiverGroup(input: ExplainTransferInput): RiskGroup {
  const { evaluation, intel, priorTransfersToRecipient } = input;
  const flags = new Set(evaluation.risk_flags);
  const history = intel?.history;
  const signals: RiskSignal[] = [];

  if (evaluation.recipient_risk_status === 'BLACKLISTED') {
    signals.push({
      tone: 'bad',
      text: 'Tài khoản đã bị MoMo khóa vì lừa đảo',
      detail: history
        ? `${history.total_reports} người đã báo cáo tài khoản này.`
        : undefined,
    });
  } else if (evaluation.recipient_risk_status === 'SUSPECTED_MULE') {
    const reports = history?.reports_last_7d ?? intel?.recent_incoming_victim_count ?? 0;
    signals.push({
      tone: 'bad',
      text: `Bị ${reports} người báo cáo lừa đảo trong 7 ngày qua`,
    });
  }

  if (history && evaluation.recipient_risk_status !== 'CLEAN') {
    if (history.unique_senders_24h >= 5) {
      signals.push({
        tone: 'bad',
        text: `Nhận tiền từ ${history.unique_senders_24h} người khác nhau trong 24 giờ`,
        detail: 'Tài khoản cá nhân bình thường hiếm khi nhận tiền từ nhiều người lạ cùng lúc.',
      });
    }
    if (history.avg_cashout_minutes !== null && history.avg_cashout_minutes <= 30) {
      signals.push({
        tone: 'bad',
        text: `Tiền về thường bị chuyển đi ngay sau ~${history.avg_cashout_minutes} phút`,
        detail: 'Dấu hiệu của tài khoản trung gian dùng để tẩu tán tiền.',
      });
    }
    if (history.account_age_days < 30) {
      signals.push({
        tone: 'warn',
        text: `Tài khoản mới mở được ${history.account_age_days} ngày`,
      });
    }
    if (!history.ekyc_verified) {
      signals.push({ tone: 'warn', text: 'Chủ tài khoản chưa xác thực danh tính đầy đủ' });
    }
  }

  if (flags.has('TRUSTED_DISCOUNT_SUSPENDED_ON_COERCION')) {
    signals.push({
      tone: 'warn',
      text: 'Người quen của bạn, nhưng giao dịch có dấu hiệu bị ép buộc',
      detail: 'Tài khoản người quen cũng có thể bị kẻ gian chiếm hoặc mượn danh.',
    });
  } else if (flags.has('TRUSTED_OR_OPS_VERIFIED_DISCOUNT')) {
    signals.push({
      tone: 'good',
      text: evaluation.is_ops_verified_whitelist
        ? 'Tài khoản đã được MoMo xác minh an toàn cho bạn'
        : 'Người quen trong danh bạ tin cậy của bạn',
    });
  } else if (evaluation.recipient_risk_status === 'CLEAN') {
    if (priorTransfersToRecipient === 0) {
      signals.push({ tone: 'warn', text: 'Lần đầu bạn chuyển tiền cho tài khoản này' });
    } else {
      signals.push({
        tone: 'neutral',
        text: `Bạn đã từng chuyển ${priorTransfersToRecipient} lần cho tài khoản này`,
      });
    }
    if (history && history.total_reports === 0) {
      signals.push({
        tone: 'good',
        text: `Tài khoản hoạt động ${formatAccountAge(history.account_age_days)}, chưa có báo cáo lừa đảo`,
      });
    } else if (!intel) {
      signals.push({ tone: 'neutral', text: 'MoMo chưa ghi nhận báo cáo nào về tài khoản này' });
    }
  }

  return {
    key: 'receiver',
    title: 'Người nhận',
    question: 'Tiền đang đi đâu?',
    status: worstTone(signals),
    signals,
  };
}

function buildContextGroup(input: ExplainTransferInput): RiskGroup {
  const { evaluation, deviceContext, message } = input;
  const flags = new Set(evaluation.risk_flags);
  const signals: RiskSignal[] = [];

  if (flags.has('ACTIVE_OR_RECENT_CALL_DURING_TX')) {
    signals.push(
      deviceContext.is_in_call
        ? {
            tone: 'bad',
            text: 'Bạn đang trong một cuộc gọi khi chuyển tiền',
            detail: 'MIRA chỉ biết bạn đang gọi điện, không nghe nội dung cuộc gọi.',
          }
        : { tone: 'warn', text: 'Bạn vừa kết thúc một cuộc gọi chưa đầy 5 phút' }
    );
  } else if (deviceContext.is_in_call || deviceContext.recent_call_ended_within_5m) {
    signals.push({
      tone: 'neutral',
      text: 'Đang gọi điện — bình thường khi chuyển cho người quen',
    });
  }

  const keywords = detectCoerciveKeywords(message);
  if (keywords.length > 0) {
    signals.push({
      tone: 'bad',
      text: `Lời nhắn có dấu hiệu lừa đảo: "${message?.trim()}"`,
      detail: keywords.join(' · '),
    });
  }

  if (flags.has('OFF_HOURS_ACTIVITY')) {
    signals.push({ tone: 'warn', text: 'Giao dịch vào lúc nửa đêm, ngoài giờ bạn hay dùng ví' });
  }
  if (deviceContext.fast_paste_detected) {
    signals.push({ tone: 'warn', text: 'Số tài khoản vừa được dán từ nơi khác (tin nhắn, Zalo…)' });
  }
  if (deviceContext.recent_phishing_alert_30m) {
    signals.push({ tone: 'warn', text: 'Bạn vừa gặp một đường link lừa đảo trong 30 phút qua' });
  }

  if (signals.length === 0) {
    signals.push({ tone: 'good', text: 'Không thấy dấu hiệu bị hối thúc hay thao túng' });
  }

  return {
    key: 'context',
    title: 'Bối cảnh',
    question: 'Chuyện gì đang xảy ra?',
    status: worstTone(signals),
    signals,
  };
}

function buildAmountGroup(input: ExplainTransferInput): RiskGroup {
  const { evaluation, amount, walletBalance } = input;
  const flags = new Set(evaluation.risk_flags);
  const signals: RiskSignal[] = [];
  const balanceShare = walletBalance > 0 ? amount / walletBalance : 0;

  if (flags.has('EXCEEDS_HISTORICAL_MAX')) {
    const ratio = evaluation.eval_amount / Math.max(1, evaluation.effective_max);
    signals.push({
      tone: ratio > 1.5 ? 'bad' : 'warn',
      text: `Gấp ${formatMultiple(ratio)} lần khoản lớn nhất bạn từng chuyển`,
      detail: `Khoản lớn nhất trước đây: ${formatVnd(evaluation.effective_max)}.`,
    });
  }

  if (flags.has('EXTREME_AMOUNT_OR_BALANCE_DRAIN')) {
    if (balanceShare >= 0.45) {
      signals.push({
        tone: balanceShare >= 0.7 ? 'bad' : 'warn',
        text: `Chiếm ${Math.round(balanceShare * 100)}% số dư ví của bạn`,
      });
    } else {
      const avgRatio = evaluation.eval_amount / Math.max(1, evaluation.effective_avg);
      signals.push({
        tone: 'warn',
        text: `Gấp ${formatMultiple(avgRatio)} lần mức chuyển trung bình của bạn`,
        detail: `Trung bình mỗi lần: ${formatVnd(evaluation.effective_avg)}.`,
      });
    }
  }

  if (flags.has('STRUCTURING_OR_VELOCITY_PATTERN')) {
    signals.push({
      tone: 'bad',
      text: `Đây là lần chuyển thứ ${evaluation.eval_velocity_30m} cho người lạ trong 30 phút`,
      detail:
        evaluation.eval_amount > amount
          ? `Tổng cộng ${formatVnd(evaluation.eval_amount)} trong 1 giờ qua.`
          : undefined,
    });
  }

  if (signals.length === 0) {
    signals.push({
      tone: 'good',
      text: evaluation.materiality_exempt
        ? 'Số tiền nhỏ, nằm trong thói quen chi tiêu của bạn'
        : 'Số tiền nằm trong mức bạn thường chuyển',
    });
  }

  return {
    key: 'amount',
    title: 'Số tiền',
    question: 'Có bất thường so với thói quen?',
    status: worstTone(signals),
    signals,
  };
}

function buildDossier(input: ExplainTransferInput): ReceiverDossier {
  const { evaluation, intel, priorTransfersToRecipient, lastTransferAt } = input;
  const history = intel?.history;
  const status = evaluation.recipient_risk_status;

  const badge: ReceiverDossier['badge'] =
    status === 'BLACKLISTED'
      ? { label: 'Đã bị khóa', tone: 'bad' }
      : status === 'SUSPECTED_MULE'
        ? { label: 'Bị báo cáo lừa đảo', tone: 'bad' }
        : evaluation.is_trusted_recipient || evaluation.is_ops_verified_whitelist
          ? { label: 'Người quen', tone: 'good' }
          : history
            ? { label: 'Chưa có báo cáo', tone: 'good' }
            : { label: 'Người lạ', tone: 'warn' };

  const lastLabel = formatRelativeDate(lastTransferAt);
  const relationship =
    priorTransfersToRecipient > 0
      ? `Bạn đã chuyển ${priorTransfersToRecipient} lần${lastLabel ? `, gần nhất ${lastLabel}` : ''}`
      : 'Bạn chưa từng chuyển tiền cho người này';

  const facts: DossierFact[] = [];
  if (history) {
    facts.push({
      label: 'Báo cáo lừa đảo',
      value: history.total_reports > 0 ? `${history.total_reports} lần` : 'Chưa có',
      tone: history.total_reports > 0 ? 'bad' : 'good',
    });
    facts.push({
      label: 'Tuổi tài khoản',
      value: formatAccountAge(history.account_age_days),
      tone: history.account_age_days < 30 ? 'warn' : 'good',
    });
    facts.push({
      label: 'Người gửi (24h)',
      value: `${history.unique_senders_24h} người`,
      tone: history.unique_senders_24h >= 5 && status !== 'CLEAN' ? 'bad' : 'neutral',
    });
    facts.push({
      label: 'Tiền vào (24h)',
      value: formatVnd(history.inflow_24h_vnd),
      tone: history.inflow_24h_vnd >= 20_000_000 && status !== 'CLEAN' ? 'bad' : 'neutral',
    });
    facts.push({
      label: 'Rút tiền ra sau',
      value: history.avg_cashout_minutes !== null ? `~${history.avg_cashout_minutes} phút` : 'Bình thường',
      tone: history.avg_cashout_minutes !== null && history.avg_cashout_minutes <= 30 ? 'bad' : 'good',
    });
    facts.push({
      label: 'Xác thực danh tính',
      value: history.ekyc_verified ? 'Đã xác thực' : 'Chưa đầy đủ',
      tone: history.ekyc_verified ? 'good' : 'warn',
    });
  } else {
    facts.push({ label: 'Báo cáo lừa đảo', value: 'Chưa có', tone: 'neutral' });
    facts.push({
      label: 'Giao dịch với bạn',
      value: priorTransfersToRecipient > 0 ? `${priorTransfersToRecipient} lần` : 'Lần đầu',
      tone: priorTransfersToRecipient > 0 ? 'good' : 'warn',
    });
  }

  return {
    name: input.recipientName || intel?.account_holder_name || 'Người nhận',
    account: input.recipientAccount,
    bank: input.bankName,
    badge,
    relationship,
    facts,
    events: history?.recent_events ?? [],
    dataNote: history
      ? 'Dữ liệu tổng hợp từ hệ thống MoMo và báo cáo của cộng đồng, đã ẩn danh.'
      : 'MoMo chưa có dữ liệu lịch sử về tài khoản này — hãy tự xác minh người nhận.',
  };
}

function buildHeadline(
  light: RiskLight,
  input: ExplainTransferInput
): { headline: string; subline: string } {
  const status = input.evaluation.recipient_risk_status;
  switch (light) {
    case 'blocked':
      return {
        headline: 'MIRA đã chặn giao dịch này',
        subline: 'Tài khoản nhận đã bị khóa vì lừa đảo. Tiền của bạn vẫn an toàn trong ví.',
      };
    case 'danger':
      return status === 'SUSPECTED_MULE'
        ? {
            headline: 'Tài khoản này đang bị nhiều người báo lừa đảo',
            subline: 'Nếu chuyển, rất có thể bạn sẽ không lấy lại được tiền.',
          }
        : {
            headline: 'Giao dịch này rất giống một vụ lừa đảo',
            subline: 'MIRA thấy nhiều dấu hiệu nguy hiểm cùng lúc. Hãy dừng lại kiểm tra.',
          };
    case 'warning':
      return {
        headline: 'Hãy dừng lại kiểm tra trước khi chuyển',
        subline: 'Giao dịch có vài điểm bất thường. Dành 30 giây xem lại nhé.',
      };
    case 'notice':
      return {
        headline: 'Có vài điểm bạn nên lưu ý',
        subline: 'Bạn vẫn có thể chuyển, nhưng hãy chắc chắn mình biết người nhận.',
      };
    default:
      return {
        headline: 'Giao dịch an toàn',
        subline: 'MIRA không thấy dấu hiệu bất thường.',
      };
  }
}

function pickScamPattern(input: ExplainTransferInput) {
  const type = input.intel?.reported_scam_type;
  if (type && SCAM_PATTERNS[type]) return SCAM_PATTERNS[type];
  const keywords = detectCoerciveKeywords(input.message);
  if (keywords.some((k) => /Công an|Viện kiểm sát|Tòa án|điều tra|trong sạch|phong tỏa|lệnh bắt/i.test(k))) {
    return SCAM_PATTERNS.AUTHORITY_IMPERSONATION;
  }
  if (keywords.some((k) => /nhiệm vụ|hoa hồng/i.test(k))) return SCAM_PATTERNS.TASK_SCAM;
  if (keywords.some((k) => /sinh trắc|khóa ví|hạn mức/i.test(k))) {
    return SCAM_PATTERNS.PHISHING_BIOMETRIC;
  }
  if (
    input.evaluation.risk_flags.includes('ACTIVE_OR_RECENT_CALL_DURING_TX') &&
    !input.evaluation.is_trusted_recipient
  ) {
    return PHONE_PRESSURE_PATTERN;
  }
  return null;
}

function buildReceiverAlert(input: ExplainTransferInput): RiskExplanation['receiverAlert'] {
  const status = input.evaluation.recipient_risk_status;
  const history = input.intel?.history;
  if (status === 'BLACKLISTED') {
    return {
      headline: 'Tài khoản này đã bị MoMo khóa vì lừa đảo',
      subline: `${history?.total_reports ?? input.intel?.recent_incoming_victim_count ?? 'Nhiều'} người đã báo cáo. Bạn không thể chuyển tiền tới tài khoản này.`,
    };
  }
  if (status === 'SUSPECTED_MULE') {
    const reports = history?.reports_last_7d ?? input.intel?.recent_incoming_victim_count ?? 0;
    return {
      headline: `Tài khoản này bị ${reports} người báo lừa đảo`,
      subline: 'MIRA phát hiện ngay khi bạn nhập số tài khoản. Hãy kiểm tra kỹ trước khi nhập số tiền.',
    };
  }
  return null;
}

const GENERIC_CHALLENGE =
  'Có ai đang gọi điện, nhắn tin hướng dẫn hoặc hối thúc bạn chuyển khoản này không?';

export function explainTransferRisk(input: ExplainTransferInput): RiskExplanation {
  const light = lightFromTier(input.evaluation.action_tier);
  const { headline, subline } = buildHeadline(light, input);
  const pattern = pickScamPattern(input);

  return {
    light,
    score: input.evaluation.pillar_scores.total,
    recipientStatus: input.evaluation.recipient_risk_status,
    headline,
    subline,
    groups: [buildReceiverGroup(input), buildContextGroup(input), buildAmountGroup(input)],
    receiver: buildDossier(input),
    scamPattern: pattern ? { title: pattern.title, tip: pattern.tip } : null,
    selfCheckQuestions: pattern?.questions ?? GENERIC_QUESTIONS,
    challengeQuestion: pattern?.questions[0] ?? GENERIC_CHALLENGE,
    receiverAlert: buildReceiverAlert(input),
  };
}
