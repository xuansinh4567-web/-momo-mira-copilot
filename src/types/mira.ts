export type TransferChannelType = 'MOMO_ON_US' | 'NAPAS_OFF_US';

export type AccountHolderType = 'INDIVIDUAL' | 'CORPORATE_MERCHANT';

export type ExternalIntelStatus = 'CLEAN' | 'SIMO_WATCHLIST' | 'SIMO_BLACKLIST';

export type V2ActionTier =
  | 'ALLOW_SMOOTHLY'
  | 'CAUTION_BANNER'
  | 'WARN_USER'
  | 'CRITICAL_COOLING_OFF'
  | 'BLOCKED_BLACKLIST';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type V2RiskReasonCode =
  | 'SIMO_BLACKLIST'
  | 'VERIFIED_OR_TRUSTED_FAST_PASS'
  | 'ESTABLISHED_CORPORATE_FAST_PASS'
  | 'ON_US_MULE_CASHOUT_BURST'
  | 'OFF_US_HIGH_VOLUME_BURST'
  | 'ZERO_DAY_OR_NEW_RECIPIENT'
  | 'ACTIVE_COMMUNITY_SCAM_REPORTS'
  | 'SIMO_WATCHLIST_MATCH'
  | 'ENTITY_IMPERSONATION_ON_INDIVIDUAL'
  | 'STATE_ESCROW_COERCION_TRAP'
  | 'CROSS_CHANNEL_ACCOUNT_COLLISION'
  | 'COP_PAYEE_NAME_MISMATCH'
  | 'SCAM_COERCION_LURE_SEMANTICS'
  | 'MALICIOUS_OR_SPOOFED_URL'
  | 'TRUSTED_ACCOUNT_ATO_ANOMALY'
  | 'ZERO_DAY_HIGH_TICKET_ESCALATION'
  | 'UNKNOWN_PHONE_NUMBER';

/** Một sự kiện trong dòng thời gian gần đây của tài khoản nhận (hiển thị cho người dùng, chỉ để diễn giải). */
export interface ReceiverHistoryEvent {
  /** Nhãn thời gian tương đối, ví dụ "45 phút trước". */
  when: string;
  text: string;
  tone: 'bad' | 'warn' | 'neutral' | 'good';
}

export interface RecipientIntelProfile {
  bank_or_wallet_code: string;
  account_number: string;
  official_holder_name: string;
  account_holder_type: AccountHolderType;
  is_verified_merchant: boolean;
  external_intel_status: ExternalIntelStatus;
  momo_tenure_or_first_seen_days: number;
  momo_fan_in_60m: number;
  on_us_cashout_ratio_15m: number | null;
  off_us_60m_volume_vnd: number | null;
  active_scam_reports: number;
  scam_archetype_hint?: string | null;
  /** Dòng thời gian hoạt động gần đây (dữ liệu mẫu demo), không tham gia chấm điểm. */
  recent_events?: ReceiverHistoryEvent[];
}

export interface V2SenderContext {
  sender_full_name: string;
  wallet_balance_vnd?: number;
  tx_hour_24?: number;
  /** Danh sách khóa tin cậy chuẩn hóa dạng `<BANK_OR_MOMO>:<ACCOUNT_NUMBER>` */
  saved_trusted_keys: string[];
}

export interface V2TransferPayload {
  channel_type: TransferChannelType;
  bank_or_wallet_code: string;
  account_number: string;
  amount_vnd: number;
  claimed_recipient_label?: string;
  message?: string;
  attached_url?: string | null;
  /** Cờ xác định SĐT lạ (chỉ đặt khi đánh giá qua lớp adapter Ví + Danh bạ điện thoại) */
  is_unknown_phone?: boolean;
  /** MoMo đã được người dùng cấp quyền đọc Danh bạ điện thoại hay chưa */
  phone_contact_permission_granted?: boolean;
}

export interface V2EvaluationInput {
  sender: V2SenderContext;
  transfer: V2TransferPayload;
  recipient_intel: RecipientIntelProfile;
}

export interface V2ScoreBreakdown {
  network_flow: number;
  profile_and_reports: number;
  impersonation_and_cop: number;
  raw_sum: number;
  escalation_floor: number;
  total: number;
}

export interface V2EvaluationResult {
  score: number;
  breakdown: V2ScoreBreakdown;
  action_tier: V2ActionTier;
  /** Ánh xạ tương thích chuẩn benchmark doanh nghiệp (`ALLOW_SMOOTHLY` | `CAUTION_PASS_1S` | `WARN_USER` | `HOLD_OR_BLOCK`) */
  benchmark_action: 'ALLOW_SMOOTHLY' | 'CAUTION_PASS_1S' | 'WARN_USER' | 'HOLD_OR_BLOCK';
  risk_level: RiskLevel;
  reason_codes: V2RiskReasonCode[];
  official_holder_name: string;
  account_holder_type: AccountHolderType;
  is_trusted_key: boolean;
  is_same_name_self: boolean;
  is_unknown_phone?: boolean;
  cooling_off_seconds: number;
  headline_vi: string;
  evidence_bullets_vi: string[];
  requires_ai_semantic_review: boolean;
  latency_ms: number;
}

export type PhishingSeverity = 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';

export interface PhishingDomainMatch {
  raw_url: string;
  hostname: string;
  effective_domain: string;
  is_official_momo: boolean;
  flag:
    | 'OFFICIAL_DOMAIN'
    | 'BRAND_IMPERSONATION_DOMAIN'
    | 'STRUCTURAL_PHISHING_URL'
    | 'SUSPICIOUS_URL';
  reason: string;
}

export interface PhishingAccountMatch {
  account_key: string;
  account_number: string;
  intel: RecipientIntelProfile;
}

export interface PhishingScanResult {
  severity: PhishingSeverity;
  urls_found: PhishingDomainMatch[];
  flagged_accounts: PhishingAccountMatch[];
  coercive_keywords_matched: string[];
  summary_vi: string;
}

export interface ScamReportRecord {
  id: string;
  reporter_user_id: string;
  recipient_key: string;
  bank_or_wallet_code: string;
  account_number: string;
  official_holder_name: string;
  claimed_label: string;
  amount_vnd: number;
  risk_score: number;
  reason_codes: V2RiskReasonCode[];
  created_at: string;
}
