import {
  ReceiverHistoryEvent,
  RecipientIntelProfile,
  V2ActionTier,
  V2EvaluationResult,
  V2RiskReasonCode,
} from '@/types/mira';
import { formatVnd } from '@/lib/utils';
import { deobfuscateVietnameseText } from './phishing-scanner';

/**
 * Lớp diễn giải (presentation layer) cho kết quả MIRA V2.2 Receiver-Centric.
 * KHÔNG thay đổi điểm số hay hành động của engine: chỉ gom mã lý do thành 3 nhóm dễ hiểu
 * (Người nhận · Bối cảnh · Số tiền), đèn 5 mức, hồ sơ người nhận và câu chữ cho người dùng phổ thông.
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
  /** Tên chủ tài khoản chính thức (NAPAS / MoMo). */
  name: string;
  /** Tên người dùng tự nhập, để đối chiếu. */
  claimedLabel: string;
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
  headline: string;
  subline: string;
  groups: RiskGroup[];
  receiver: ReceiverDossier;
  scamPattern: ScamPattern | null;
  /** Bằng chứng gốc do engine V2.2 sinh ra (hiển thị ở lớp chi tiết). */
  engineEvidence: string[];
  /** Câu hỏi Có/Không trước khi cho chuyển ở mức Nguy hiểm. "Có" = dấu hiệu đang bị lừa. */
  challengeQuestion: string;
  /** Người nhận bị chặn cứng (danh sách đen). */
  receiverBlocked: boolean;
  /** Cảnh báo riêng về người nhận (bật ngay khi nhập STK), null nếu không có dấu hiệu xấu. */
  receiverAlert: { headline: string; subline: string } | null;
  /** Tối đa 3 lý do nặng nhất, ưu tiên mỗi nhóm một lý do (dùng cho thẻ tóm tắt và popup). */
  topReasons: RiskSignal[];
  /** Nhãn đánh dấu trực tiếp trên các dòng chi tiết của màn Xác nhận. */
  rowFlags: RowFlags;
}

export interface RowTag {
  label: string;
  tone: SignalTone;
}

export interface RowFlags {
  /** Dòng "Tên bạn nhập": lệch với chủ tài khoản thật / mạo danh tổ chức. */
  claimedLabel: RowTag | null;
  /** Dòng "Chủ TK chính thức": tài khoản mới, bị báo cáo, SIMO... */
  officialHolder: RowTag | null;
  /** Dòng "Lời nhắn": nội dung giống kịch bản lừa đảo / có link giả. */
  message: RowTag | null;
}

export interface ExplainTransferInput {
  evaluation: V2EvaluationResult;
  intel: RecipientIntelProfile;
  channel: 'momo' | 'bank';
  amount: number;
  walletBalance: number;
  /** Tên gợi nhớ / người nhận do người dùng nhập. */
  recipientLabel: string;
  recipientAccount: string;
  bankName: string;
  message?: string;
  /** Số lần người dùng đã chuyển thành công cho tài khoản này trước đây. */
  priorTransfersToRecipient: number;
  lastTransferAt?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Kịch bản lừa đảo & câu hỏi hỏi lại                                          */
/* -------------------------------------------------------------------------- */

type PatternKey = 'authority' | 'org' | 'ato' | 'mule' | 'shipper' | 'url' | 'generic_pressure';

const PATTERNS: Record<PatternKey, ScamPattern & { challenge: string }> = {
  authority: {
    title: 'Kịch bản giả danh Công an / Viện kiểm sát',
    tip: 'Cơ quan Công an không bao giờ yêu cầu chuyển tiền vào "tài khoản tạm giữ" hay để "phục vụ điều tra". Hãy cúp máy, gọi 113 hoặc hỏi người thân.',
    challenge: 'Người liên lạc với bạn có tự xưng là Công an, Viện kiểm sát hoặc Tòa án không?',
  },
  org: {
    title: 'Giả danh tổ chức / doanh nghiệp',
    tip: 'Tổ chức thật luôn nhận tiền qua tài khoản pháp nhân đứng tên công ty, không phải tài khoản cá nhân.',
    challenge: 'Bạn được yêu cầu chuyển tiền qua điện thoại hoặc tin nhắn, không phải trên website chính thức?',
  },
  ato: {
    title: 'Hack tài khoản mạng xã hội để mượn tiền',
    tip: 'Hãy gọi điện trực tiếp (không qua Zalo/Messenger) cho người quen để xác nhận trước khi chuyển.',
    challenge: 'Người mượn tiền chỉ nhắn tin, chưa nghe máy hoặc gọi video xác nhận với bạn?',
  },
  mule: {
    title: 'Ví trung gian gom tiền lừa đảo',
    tip: 'Không có công việc thật nào bắt bạn chuyển tiền trước để "làm nhiệm vụ" hay nhận hoa hồng.',
    challenge: 'Bạn đang chuyển tiền để làm nhiệm vụ, nhận hoa hồng hoặc rút tiền thưởng?',
  },
  shipper: {
    title: 'Giả shipper / tổng đài báo hủy gói dịch vụ',
    tip: 'Đơn vị giao hàng và tổng đài thật không bao giờ yêu cầu chuyển tiền để hủy gói hội viên.',
    challenge: 'Có người gọi báo bạn bị trừ tiền gói hội viên và hướng dẫn chuyển khoản để hủy?',
  },
  url: {
    title: 'Đường link giả mạo',
    tip: 'Không bấm link lạ yêu cầu đăng nhập, "cập nhật sinh trắc" hay "nhận hoàn tiền". MoMo chỉ dùng tên miền momo.vn.',
    challenge: 'Bạn chuyển khoản này theo hướng dẫn từ một đường link được gửi qua tin nhắn?',
  },
  generic_pressure: {
    title: 'Dấu hiệu bị hối thúc chuyển tiền',
    tip: 'Kẻ gian thường tạo áp lực gấp để bạn không kịp suy nghĩ. Hãy dừng lại và tự xác minh người nhận.',
    challenge: 'Có ai đang gọi điện, nhắn tin hướng dẫn hoặc hối thúc bạn chuyển khoản này không?',
  },
};

const DEFAULT_CHALLENGE = PATTERNS.generic_pressure.challenge;

/* -------------------------------------------------------------------------- */
/* Tiện ích                                                                    */
/* -------------------------------------------------------------------------- */

const TONE_RANK: Record<SignalTone, number> = { bad: 3, warn: 2, neutral: 1, good: 0 };

function worstTone(signals: RiskSignal[]): SignalTone {
  if (signals.length === 0) return 'neutral';
  return signals.reduce<SignalTone>(
    (acc, s) => (TONE_RANK[s.tone] > TONE_RANK[acc] ? s.tone : acc),
    'good'
  );
}

function formatAccountAge(days: number): string {
  if (days <= 0) return 'Hôm nay';
  if (days >= 365) return `${Math.floor(days / 365)} năm`;
  if (days >= 60) return `${Math.floor(days / 30)} tháng`;
  return `${days} ngày`;
}

function formatMillions(vnd: number): string {
  return `${(vnd / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} triệu`;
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

function lightFromTier(tier: V2ActionTier): RiskLight {
  switch (tier) {
    case 'BLOCKED_BLACKLIST':
      return 'blocked';
    case 'CRITICAL_COOLING_OFF':
      return 'danger';
    case 'WARN_USER':
      return 'warning';
    case 'CAUTION_BANNER':
      return 'notice';
    default:
      return 'safe';
  }
}

function isMuleBurst(intel: RecipientIntelProfile): boolean {
  return intel.momo_fan_in_60m >= 3 && (intel.on_us_cashout_ratio_15m ?? 0) >= 0.8;
}

/* -------------------------------------------------------------------------- */
/* 3 nhóm tín hiệu                                                             */
/* -------------------------------------------------------------------------- */

function buildReceiverGroup(input: ExplainTransferInput, codes: Set<V2RiskReasonCode>): RiskGroup {
  const { evaluation, intel, priorTransfersToRecipient } = input;
  const signals: RiskSignal[] = [];
  const days = intel.momo_tenure_or_first_seen_days;

  if (codes.has('SIMO_BLACKLIST')) {
    signals.push({
      tone: 'bad',
      text: 'Nằm trong danh sách đen lừa đảo liên ngân hàng (SIMO)',
      detail:
        intel.active_scam_reports > 0
          ? `${intel.active_scam_reports} người dùng đã báo cáo tài khoản này.`
          : undefined,
    });
  }
  if (codes.has('SIMO_WATCHLIST_MATCH')) {
    signals.push({ tone: 'bad', text: 'Đang bị theo dõi nghi gian lận liên ngân hàng (SIMO)' });
  }
  if (codes.has('ACTIVE_COMMUNITY_SCAM_REPORTS') || (codes.has('SIMO_WATCHLIST_MATCH') && intel.active_scam_reports > 0)) {
    signals.push({
      tone: 'bad',
      text: `Bị ${intel.active_scam_reports} người dùng MoMo báo cáo lừa đảo`,
    });
  }
  if (codes.has('ON_US_MULE_CASHOUT_BURST')) {
    signals.push({
      tone: 'bad',
      text: `Nhận tiền từ ${intel.momo_fan_in_60m} ví khác nhau trong 60 phút`,
    });
    signals.push({
      tone: 'bad',
      text: `Rút ra ${Math.round((intel.on_us_cashout_ratio_15m ?? 0) * 100)}% tiền vừa nhận chỉ trong 15 phút`,
      detail: 'Dấu hiệu của ví trung gian dùng để tẩu tán tiền lừa đảo.',
    });
  }
  if (codes.has('OFF_US_HIGH_VOLUME_BURST')) {
    signals.push({
      tone: 'bad',
      text: `Vừa nhận dồn dập ${intel.momo_fan_in_60m} lệnh, tổng ${formatMillions(intel.off_us_60m_volume_vnd ?? 0)} trong 60 phút`,
      detail: 'Tài khoản cá nhân bình thường hiếm khi nhận tiền từ nhiều ví lạ cùng lúc.',
    });
  }
  if (codes.has('CROSS_CHANNEL_ACCOUNT_COLLISION')) {
    signals.push({
      tone: 'bad',
      text: 'Trùng số với người quen của bạn nhưng ở ngân hàng khác',
      detail: `Chủ tài khoản thật là ${intel.official_holder_name}.`,
    });
  }
  if (codes.has('ZERO_DAY_OR_NEW_RECIPIENT')) {
    signals.push({
      tone: 'warn',
      text: days <= 0 ? 'Tài khoản mới xuất hiện lần đầu hôm nay' : `Tài khoản mới xuất hiện ${days} ngày`,
    });
  }

  if (codes.has('VERIFIED_OR_TRUSTED_FAST_PASS')) {
    signals.push({
      tone: 'good',
      text: evaluation.is_trusted_key
        ? 'Người quen trong danh bạ tin cậy của bạn'
        : intel.is_verified_merchant
          ? 'Đơn vị bán hàng đã được MoMo xác thực'
          : 'Tài khoản chính chủ của bạn',
    });
  }
  if (codes.has('ESTABLISHED_CORPORATE_FAST_PASS')) {
    signals.push({
      tone: 'good',
      text: `Pháp nhân hoạt động ${formatAccountAge(days)}, chưa có báo cáo`,
    });
  }

  if (!signals.some((s) => s.tone === 'bad' || s.tone === 'good')) {
    signals.push(
      priorTransfersToRecipient > 0
        ? { tone: 'neutral', text: `Bạn đã từng chuyển ${priorTransfersToRecipient} lần cho tài khoản này` }
        : { tone: 'neutral', text: 'Lần đầu bạn chuyển tiền cho tài khoản này' }
    );
    if (days > 90 && intel.active_scam_reports === 0) {
      signals.push({
        tone: 'good',
        text: `Tài khoản hoạt động ${formatAccountAge(days)}, chưa có báo cáo lừa đảo`,
      });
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

function buildContextGroup(input: ExplainTransferInput, codes: Set<V2RiskReasonCode>): RiskGroup {
  const { intel, recipientLabel, message } = input;
  const signals: RiskSignal[] = [];

  if (codes.has('STATE_ESCROW_COERCION_TRAP')) {
    signals.push({
      tone: 'bad',
      text: 'Yêu cầu chuyển vào "tài khoản tạm giữ" đứng tên cá nhân',
      detail: `Công an / Viện kiểm sát không bao giờ dùng tài khoản cá nhân (${intel.official_holder_name}).`,
    });
  }
  if (codes.has('ENTITY_IMPERSONATION_ON_INDIVIDUAL')) {
    signals.push({
      tone: 'bad',
      text: `Bạn ghi "${recipientLabel}" nhưng đây là tài khoản cá nhân`,
      detail: `Chủ tài khoản thật: ${intel.official_holder_name}.`,
    });
  }
  if (codes.has('COP_PAYEE_NAME_MISMATCH')) {
    signals.push({
      tone: 'bad',
      text: `Tên bạn nhập không khớp chủ tài khoản thật (${intel.official_holder_name})`,
      detail: `Bạn ghi: "${recipientLabel}".`,
    });
  }
  if (codes.has('TRUSTED_ACCOUNT_ATO_ANOMALY')) {
    signals.push({
      tone: 'bad',
      text: 'Tài khoản người quen có dấu hiệu bị chiếm để mượn tiền',
      detail: 'Hãy gọi điện trực tiếp cho người quen để xác nhận.',
    });
  }
  if (codes.has('SCAM_COERCION_LURE_SEMANTICS')) {
    signals.push({
      tone: 'bad',
      text: `Lời nhắn giống kịch bản lừa đảo: "${(message ?? '').trim()}"`,
    });
  }
  if (codes.has('MALICIOUS_OR_SPOOFED_URL')) {
    signals.push({ tone: 'bad', text: 'Có đường link giả mạo trong lời nhắn' });
  }

  if (signals.length === 0) {
    signals.push({ tone: 'good', text: 'Tên người nhận và nội dung không có dấu hiệu giả mạo' });
  }

  return {
    key: 'context',
    title: 'Bối cảnh',
    question: 'Tên và nội dung có khớp?',
    status: worstTone(signals),
    signals,
  };
}

function buildAmountGroup(input: ExplainTransferInput, codes: Set<V2RiskReasonCode>): RiskGroup {
  const { amount, walletBalance } = input;
  const signals: RiskSignal[] = [];
  const share = walletBalance > 0 ? amount / walletBalance : 0;

  if (codes.has('ZERO_DAY_HIGH_TICKET_ESCALATION')) {
    // Engine kích hoạt khi số tiền của bạn >= 15 triệu HOẶC tài khoản mới đã nhận >= 15 triệu trong 60 phút
    const inflow = input.intel.off_us_60m_volume_vnd ?? 0;
    signals.push(
      amount >= 15_000_000
        ? { tone: 'bad', text: `Số tiền lớn (${formatVnd(amount)}) chuyển tới tài khoản vừa mới xuất hiện` }
        : {
            tone: 'bad',
            text: `Tài khoản vừa xuất hiện đã nhận ${formatMillions(inflow)} trong 60 phút`,
            detail: 'Tiền lớn đổ dồn vào tài khoản mới là dấu hiệu gom tiền lừa đảo.',
          }
    );
  }
  // Chỉ để người dùng cân nhắc: engine V2.2 không phạt theo % số dư
  if (share >= 0.7 && amount >= 500_000) {
    signals.push({
      tone: 'warn',
      text: `Chiếm ${Math.round(share * 100)}% số dư ví của bạn`,
      detail: 'Chỉ để bạn cân nhắc, MIRA không chặn vì lý do này.',
    });
  }
  if (signals.length === 0) {
    signals.push({ tone: 'good', text: 'Số tiền không có dấu hiệu bất thường' });
  }

  return {
    key: 'amount',
    title: 'Số tiền',
    question: 'Có gì đáng lưu ý?',
    status: worstTone(signals),
    signals,
  };
}

/* -------------------------------------------------------------------------- */
/* Hồ sơ người nhận                                                            */
/* -------------------------------------------------------------------------- */

function buildDossier(input: ExplainTransferInput, codes: Set<V2RiskReasonCode>): ReceiverDossier {
  const { evaluation, intel, channel, priorTransfersToRecipient, lastTransferAt } = input;
  const days = intel.momo_tenure_or_first_seen_days;
  const isCorporate = intel.account_holder_type === 'CORPORATE_MERCHANT';

  const badge: ReceiverDossier['badge'] =
    intel.external_intel_status === 'SIMO_BLACKLIST'
      ? { label: 'Danh sách đen', tone: 'bad' }
      : intel.external_intel_status === 'SIMO_WATCHLIST'
        ? { label: 'Bị theo dõi', tone: 'bad' }
        : intel.active_scam_reports > 0
          ? { label: 'Bị báo cáo', tone: 'bad' }
          : codes.has('CROSS_CHANNEL_ACCOUNT_COLLISION')
            ? { label: 'Không phải người quen', tone: 'bad' }
            : evaluation.is_trusted_key
              ? { label: 'Người quen', tone: 'good' }
              : intel.is_verified_merchant || codes.has('ESTABLISHED_CORPORATE_FAST_PASS')
                ? { label: 'Pháp nhân xác thực', tone: 'good' }
                : days <= 15
                  ? { label: 'Tài khoản mới', tone: 'warn' }
                  : { label: 'Chưa có báo cáo', tone: 'neutral' };

  const lastLabel = formatRelativeDate(lastTransferAt);
  const relationship =
    priorTransfersToRecipient > 0
      ? `Bạn đã chuyển ${priorTransfersToRecipient} lần${lastLabel ? `, gần nhất ${lastLabel}` : ''}`
      : 'Bạn chưa từng chuyển tiền cho người này';

  const facts: DossierFact[] = [
    {
      label: 'Báo cáo lừa đảo',
      value: intel.active_scam_reports > 0 ? `${intel.active_scam_reports} lần` : 'Chưa có',
      tone: intel.active_scam_reports > 0 ? 'bad' : 'good',
    },
    {
      label: 'Tuổi tài khoản',
      value: formatAccountAge(days),
      tone: days <= 15 ? 'bad' : days <= 90 ? 'warn' : 'good',
    },
    {
      label: 'Người gửi (60 phút)',
      value: `${intel.momo_fan_in_60m} ví`,
      tone: intel.momo_fan_in_60m >= 3 && !isCorporate ? 'bad' : 'neutral',
    },
  ];

  if (channel === 'momo') {
    const ratio = intel.on_us_cashout_ratio_15m ?? 0;
    facts.push({
      label: 'Rút ra trong 15 phút',
      value: `${Math.round(ratio * 100)}%`,
      tone: ratio >= 0.8 ? 'bad' : ratio >= 0.5 ? 'warn' : 'good',
    });
  } else {
    const vol = intel.off_us_60m_volume_vnd ?? 0;
    facts.push({
      label: 'Tiền vào (60 phút)',
      value: vol > 0 ? formatMillions(vol) : '0đ',
      tone: vol >= 15_000_000 && !isCorporate ? 'bad' : 'neutral',
    });
  }

  facts.push({
    label: 'Danh sách SIMO',
    value:
      intel.external_intel_status === 'SIMO_BLACKLIST'
        ? 'Danh sách đen'
        : intel.external_intel_status === 'SIMO_WATCHLIST'
          ? 'Đang theo dõi'
          : 'Sạch',
    tone: intel.external_intel_status === 'CLEAN' ? 'good' : 'bad',
  });
  facts.push({
    label: 'Loại tài khoản',
    value: isCorporate ? 'Pháp nhân' : 'Cá nhân',
    tone: 'neutral',
  });

  return {
    name: intel.official_holder_name,
    claimedLabel: input.recipientLabel,
    account: input.recipientAccount,
    bank: input.bankName,
    badge,
    relationship,
    facts,
    events: intel.recent_events ?? [],
    dataNote:
      intel.recent_events && intel.recent_events.length > 0
        ? 'Dữ liệu tổng hợp từ hệ thống MoMo, NAPAS/SIMO và báo cáo cộng đồng (dữ liệu mẫu demo).'
        : 'Tên chủ tài khoản được đối chiếu tự động. Hãy chắc chắn đúng người bạn muốn chuyển.',
  };
}

/* -------------------------------------------------------------------------- */
/* Tiêu đề, kịch bản & cảnh báo sớm                                            */
/* -------------------------------------------------------------------------- */

function pickPattern(input: ExplainTransferInput, codes: Set<V2RiskReasonCode>): PatternKey | null {
  const text = deobfuscateVietnameseText(`${input.recipientLabel} ${input.message ?? ''}`);
  const authorityWords = /cong an|vien kiem sat|toa an|dieu tra|tam giu|bao toan/.test(text);

  if (codes.has('STATE_ESCROW_COERCION_TRAP') || (codes.has('ENTITY_IMPERSONATION_ON_INDIVIDUAL') && authorityWords)) {
    return 'authority';
  }
  if (codes.has('CROSS_CHANNEL_ACCOUNT_COLLISION') || codes.has('TRUSTED_ACCOUNT_ATO_ANOMALY')) return 'ato';
  if (codes.has('COP_PAYEE_NAME_MISMATCH') && /muon|vay|gap|dung goi/.test(text)) return 'ato';
  if (/hoi vien|shipper|giao hang|tong dai/.test(text)) return 'shipper';
  if (codes.has('ENTITY_IMPERSONATION_ON_INDIVIDUAL')) return 'org';
  if (codes.has('MALICIOUS_OR_SPOOFED_URL')) return 'url';
  if (
    codes.has('ON_US_MULE_CASHOUT_BURST') ||
    codes.has('OFF_US_HIGH_VOLUME_BURST') ||
    /nhiem vu|hoa hong/.test(text)
  ) {
    return 'mule';
  }
  if (codes.has('SCAM_COERCION_LURE_SEMANTICS') || codes.has('COP_PAYEE_NAME_MISMATCH')) {
    return 'generic_pressure';
  }
  return null;
}

function buildHeadline(
  light: RiskLight,
  input: ExplainTransferInput,
  codes: Set<V2RiskReasonCode>
): { headline: string; subline: string } {
  const { intel } = input;
  if (light === 'blocked') {
    return {
      headline: 'MIRA đã chặn giao dịch này',
      subline: 'Tài khoản nhận nằm trong danh sách đen lừa đảo. Tiền của bạn vẫn an toàn trong ví.',
    };
  }
  if (light === 'safe') {
    return { headline: 'Giao dịch an toàn', subline: 'MIRA không thấy dấu hiệu bất thường.' };
  }
  if (light === 'notice') {
    return {
      headline: 'Kiểm tra kỹ tên chủ tài khoản trước khi chuyển',
      subline: `Chủ tài khoản thật là ${intel.official_holder_name}. Hãy chắc chắn đúng người bạn muốn chuyển.`,
    };
  }

  const strong = light === 'danger';
  if (codes.has('STATE_ESCROW_COERCION_TRAP') || codes.has('ENTITY_IMPERSONATION_ON_INDIVIDUAL')) {
    return {
      headline: 'Đây là tài khoản cá nhân, không phải cơ quan hay tổ chức',
      subline: `Tiền sẽ vào tài khoản của ${intel.official_holder_name}. Cơ quan, tổ chức thật không nhận tiền như vậy.`,
    };
  }
  if (codes.has('CROSS_CHANNEL_ACCOUNT_COLLISION') || codes.has('TRUSTED_ACCOUNT_ATO_ANOMALY')) {
    return {
      headline: 'Đây không phải tài khoản người quen của bạn',
      subline: `Chủ tài khoản thật là ${intel.official_holder_name}. Hãy gọi điện xác nhận trước khi chuyển.`,
    };
  }
  if (
    codes.has('ACTIVE_COMMUNITY_SCAM_REPORTS') ||
    codes.has('SIMO_WATCHLIST_MATCH') ||
    codes.has('ON_US_MULE_CASHOUT_BURST')
  ) {
    return {
      headline: 'Tài khoản này đang bị báo cáo lừa đảo',
      subline: 'Nếu chuyển, rất có thể bạn sẽ không lấy lại được tiền.',
    };
  }
  if (codes.has('COP_PAYEE_NAME_MISMATCH')) {
    return {
      headline: 'Tên người nhận không khớp với chủ tài khoản',
      subline: `Bạn ghi "${input.recipientLabel}", nhưng tài khoản thuộc về ${intel.official_holder_name}.`,
    };
  }
  return strong
    ? {
        headline: 'Giao dịch này rất giống một vụ lừa đảo',
        subline: 'MIRA thấy nhiều dấu hiệu nguy hiểm cùng lúc. Hãy dừng lại kiểm tra.',
      }
    : {
        headline: 'Hãy dừng lại kiểm tra trước khi chuyển',
        subline: 'Giao dịch có vài điểm bất thường. Dành ít phút xem lại nhé.',
      };
}

/** Có nên bật popup ngay khi vừa nhập STK hay không (dựa trên dữ liệu khách quan của người nhận). */
export function isReceiverFlagged(intel: RecipientIntelProfile): boolean {
  return (
    intel.external_intel_status !== 'CLEAN' ||
    intel.active_scam_reports > 0 ||
    isMuleBurst(intel)
  );
}

function buildReceiverAlert(intel: RecipientIntelProfile): RiskExplanation['receiverAlert'] {
  if (intel.external_intel_status === 'SIMO_BLACKLIST') {
    return {
      headline: 'Tài khoản này nằm trong danh sách đen lừa đảo',
      subline: 'MIRA phát hiện ngay khi bạn nhập số tài khoản. Bạn không thể chuyển tiền tới tài khoản này.',
    };
  }
  if (intel.active_scam_reports > 0) {
    return {
      headline: `Tài khoản này bị ${intel.active_scam_reports} người báo lừa đảo`,
      subline: 'MIRA phát hiện ngay khi bạn nhập số tài khoản. Hãy kiểm tra kỹ trước khi nhập số tiền.',
    };
  }
  if (intel.external_intel_status === 'SIMO_WATCHLIST') {
    return {
      headline: 'Tài khoản này đang bị theo dõi nghi lừa đảo',
      subline: 'Tài khoản nằm trong danh sách theo dõi liên ngân hàng (SIMO). Hãy kiểm tra kỹ trước khi chuyển.',
    };
  }
  if (isMuleBurst(intel)) {
    return {
      headline: 'Ví này đang gom tiền từ nhiều người rồi rút ngay',
      subline: 'Đây là dấu hiệu của ví trung gian lừa đảo. Hãy kiểm tra kỹ trước khi chuyển.',
    };
  }
  return null;
}

function pickTopReasons(groups: RiskGroup[], limit = 3): RiskSignal[] {
  const rank = (s: RiskSignal) => (s.tone === 'bad' ? 0 : 1);
  const risky = groups.map((g) =>
    g.signals.filter((s) => s.tone === 'bad' || s.tone === 'warn').sort((a, b) => rank(a) - rank(b))
  );
  const picked = risky.map((list) => list[0]).filter(Boolean).sort((a, b) => rank(a) - rank(b));
  const rest = risky.flatMap((list) => list.slice(1)).sort((a, b) => rank(a) - rank(b));
  return [...picked, ...rest].slice(0, limit);
}

function buildRowFlags(codes: Set<V2RiskReasonCode>, dossier: ReceiverDossier): RowFlags {
  const claimedLabel: RowTag | null =
    codes.has('STATE_ESCROW_COERCION_TRAP') || codes.has('ENTITY_IMPERSONATION_ON_INDIVIDUAL')
      ? { label: 'Không phải tổ chức', tone: 'bad' }
      : codes.has('COP_PAYEE_NAME_MISMATCH') || codes.has('CROSS_CHANNEL_ACCOUNT_COLLISION')
        ? { label: 'Không khớp chủ TK', tone: 'bad' }
        : null;

  const officialHolder: RowTag | null =
    dossier.badge.tone === 'bad' || dossier.badge.tone === 'warn' ? dossier.badge : null;

  const message: RowTag | null = codes.has('MALICIOUS_OR_SPOOFED_URL')
    ? { label: 'Có link giả mạo', tone: 'bad' }
    : codes.has('SCAM_COERCION_LURE_SEMANTICS') || codes.has('STATE_ESCROW_COERCION_TRAP')
      ? { label: 'Giống kịch bản lừa đảo', tone: 'bad' }
      : null;

  return { claimedLabel, officialHolder, message };
}

export function explainTransferRisk(input: ExplainTransferInput): RiskExplanation {
  const codes = new Set(input.evaluation.reason_codes);
  const light = lightFromTier(input.evaluation.action_tier);
  const { headline, subline } = buildHeadline(light, input, codes);
  const patternKey = pickPattern(input, codes);
  const pattern = patternKey ? PATTERNS[patternKey] : null;
  const groups = [
    buildReceiverGroup(input, codes),
    buildContextGroup(input, codes),
    buildAmountGroup(input, codes),
  ];
  const receiver = buildDossier(input, codes);

  return {
    light,
    score: input.evaluation.score,
    headline,
    subline,
    groups,
    receiver,
    topReasons: pickTopReasons(groups),
    rowFlags: buildRowFlags(codes, receiver),
    scamPattern: pattern ? { title: pattern.title, tip: pattern.tip } : null,
    engineEvidence: input.evaluation.evidence_bullets_vi,
    challengeQuestion: pattern?.challenge ?? DEFAULT_CHALLENGE,
    receiverBlocked: input.intel.external_intel_status === 'SIMO_BLACKLIST',
    receiverAlert: buildReceiverAlert(input.intel),
  };
}
