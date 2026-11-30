export type PersonaId = 'minh_sv' | 'lan_tieuthuong' | 'hoang_vp';

export type AccountRiskStatus = 'CLEAN' | 'SUSPECTED_MULE' | 'BLACKLISTED';

export type ActionTier =
  | 'SAFE'
  | 'NOTICE'
  | 'WAKE_UP_PROMPT'
  | 'CRITICAL_ESCROW_HOLD'
  | 'BLOCKED_BLACKLIST';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TransactionStatus =
  | 'COMPLETED'
  | 'CANCELLED_BY_USER'
  | 'PENDING_HOLD'
  | 'BLOCKED_REFUNDED'
  | 'APPROVED_BY_OPS'
  | 'BLOCKED_BLACKLIST';

export type OpsDecision = 'WAITING' | 'APPROVED' | 'BLOCKED_AND_REFUNDED' | 'BLACKLISTED';

export type CaseType = 'TRANSACTION_HOLD' | 'PHISHING_REPORT';

export type AuditActor = 'MIRA_AI' | 'FRAUD_OPS_SPECIALIST' | 'USER';

export type RiskFlagCode =
  | 'BLOCKED_BLACKLIST'
  | 'MATERIALITY_EXEMPT'
  | 'COLD_START_FLOOR_APPLIED'
  | 'CALL_TO_UNTRUSTED_FLOOR'
  | 'SUSPECTED_MULE_OR_REPORTED_ACCOUNT'
  | 'EXCEEDS_HISTORICAL_MAX'
  | 'EXTREME_AMOUNT_OR_BALANCE_DRAIN'
  | 'STRUCTURING_OR_VELOCITY_PATTERN'
  | 'SMURFING_VELOCITY_FLOOR'
  | 'ACTIVE_OR_RECENT_CALL_DURING_TX'
  | 'OFF_HOURS_ACTIVITY'
  | 'FAST_PASTE_OR_PHISHING'
  | 'HIGH_RISK_MESSAGE_KEYWORDS'
  | 'NEW_UNTRUSTED_RECIPIENT'
  | 'TRUSTED_OR_OPS_VERIFIED_DISCOUNT'
  | 'TRUSTED_DISCOUNT_SUSPENDED_ON_COERCION';

export interface TrustedContact {
  name: string;
  account_number: string;
  bank_or_wallet_name: string;
  relationship: string;
}

export interface PersonaProfile {
  id: PersonaId;
  full_name: string;
  phone: string;
  age: number;
  occupation: string;
  avatar: string;
  wallet_balance: number;
  held_balance: number;
  avg_tx_amount: number;
  max_historical_tx: number;
  historical_tx_count: number;
  active_hours_range: string;
  weekly_tx_count: number;
  trusted_contacts: TrustedContact[];
  adaptive_verified_whitelist: string[];
}

export type BudgetCategory =
  | 'Ăn uống'
  | 'Di chuyển'
  | 'Hóa đơn & Chợ'
  | 'Mua sắm'
  | 'Giải trí';

export interface BudgetItem {
  id: string;
  persona_id: PersonaId;
  category: BudgetCategory;
  monthly_limit: number;
  current_spent: number;
}

/** Một sự kiện trong dòng thời gian gần đây của tài khoản nhận (hiển thị cho người dùng). */
export interface ReceiverHistoryEvent {
  /** Nhãn thời gian tương đối, ví dụ "45 phút trước". */
  when: string;
  text: string;
  tone: 'bad' | 'warn' | 'neutral' | 'good';
}

/**
 * Hồ sơ lịch sử giao dịch của tài khoản nhận (góc nhìn hệ thống MoMo, đã ẩn danh hóa).
 * Dữ liệu mẫu phục vụ demo; ngoài thực tế lấy từ sổ cái + kho báo cáo lừa đảo.
 */
export interface ReceiverHistoryProfile {
  account_age_days: number;
  ekyc_verified: boolean;
  total_reports: number;
  reports_last_7d: number;
  /** Số người gửi khác nhau trong 24h qua. */
  unique_senders_24h: number;
  /** Tổng tiền nhận vào trong 24h qua (VND). */
  inflow_24h_vnd: number;
  /** Tiền về thường bị chuyển đi sau bao nhiêu phút (null nếu không có dấu hiệu rút nhanh). */
  avg_cashout_minutes: number | null;
  /** Số giao dịch hai chiều ổn định với người khác (tín hiệu tốt). */
  regular_counterparties?: number;
  recent_events: ReceiverHistoryEvent[];
}

export interface MuleAccountIntel {
  account_number: string;
  account_holder_name: string;
  bank_or_wallet_name: string;
  risk_status: AccountRiskStatus;
  recent_incoming_victim_count: number;
  reported_scam_type: string | null;
  notes: string;
  history?: ReceiverHistoryProfile;
}

export interface DeviceContext {
  is_in_call: boolean;
  recent_call_ended_within_5m?: boolean;
  is_off_hours: boolean;
  fast_paste_detected?: boolean;
  recent_phishing_alert_30m?: boolean;
  current_hour_24h?: number;
}

export interface PillarBreakdown {
  sender: number;
  context: number;
  receiver: number;
  raw_sum: number;
  escalation_floor: number;
  total: number;
}

export interface RiskEvaluationInput {
  persona: Pick<
    PersonaProfile,
    | 'id'
    | 'wallet_balance'
    | 'avg_tx_amount'
    | 'max_historical_tx'
    | 'historical_tx_count'
    | 'active_hours_range'
    | 'trusted_contacts'
    | 'adaptive_verified_whitelist'
  >;
  recipient_account: string;
  recipient_name?: string;
  amount: number;
  message?: string;
  device_context: DeviceContext;
  mule_intel?: MuleAccountIntel | null;
  /** Tổng số tiền các giao dịch TRƯỚC ĐÓ (chưa tính lệnh đang xét) tới STK chưa tin cậy trong 60 phút gần nhất. */
  prior_60m_untrusted_sum?: number;
  /** Số lượng giao dịch TRƯỚC ĐÓ (chưa tính lệnh đang xét) tới STK chưa tin cậy trong 30 phút gần nhất. */
  prior_30m_untrusted_count?: number;
}

export interface RiskEvaluationResult {
  eval_amount: number;
  eval_velocity_30m: number;
  effective_avg: number;
  effective_max: number;
  is_trusted_recipient: boolean;
  is_ops_verified_whitelist: boolean;
  materiality_exempt: boolean;
  recipient_risk_status: AccountRiskStatus;
  pillar_scores: PillarBreakdown;
  action_tier: ActionTier;
  risk_level: RiskLevel;
  risk_flags: RiskFlagCode[];
  latency_ms: number;
  requires_llm_intervention: boolean;
  block_reason?: string;
}

export type PhishingSeverity = 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';

export interface PhishingDomainMatch {
  raw_url: string;
  hostname: string;
  effective_domain: string;
  is_official_momo: boolean;
  flag: 'OFFICIAL_DOMAIN' | 'BRAND_IMPERSONATION_DOMAIN' | 'SUSPICIOUS_URL';
  reason: string;
}

export interface PhishingAccountMatch {
  account_number: string;
  intel: MuleAccountIntel;
}

export interface PhishingScanResult {
  severity: PhishingSeverity;
  urls_found: PhishingDomainMatch[];
  flagged_accounts: PhishingAccountMatch[];
  coercive_keywords_matched: string[];
  summary_vi: string;
  recommended_report_to_ops: boolean;
}

export interface TransactionRecord {
  id: string;
  persona_id: PersonaId;
  recipient_name: string;
  recipient_account: string;
  bank_or_wallet_name?: string;
  amount: number;
  category: string;
  message: string;
  is_in_call: boolean;
  is_off_hours: boolean;
  pillar_scores: PillarBreakdown;
  action_tier: ActionTier;
  status: TransactionStatus;
  created_at: string;
}

export interface OpsSummaryLines {
  line_1_anomaly: string;
  line_2_scam_hypothesis: string;
  line_3_network_intel: string;
  recommended_action: 'APPROVE_SAFE' | 'HOLD_FOR_REVIEW' | 'BLOCK_REFUND_AND_BLACKLIST';
}

export interface RiskCaseRecord {
  id: string;
  transaction_id: string | null;
  persona_id: PersonaId;
  case_type: CaseType;
  risk_score: number;
  risk_level: Extract<RiskLevel, 'HIGH' | 'CRITICAL'>;
  scam_pattern_code: string;
  scam_pattern_name: string;
  confidence_percent: number;
  risk_flags: RiskFlagCode[];
  wake_up_questions: string[];
  user_answers: Record<string, boolean | string> | null;
  ops_summary_lines: OpsSummaryLines;
  mule_intel_snapshot: MuleAccountIntel | null;
  amount_vnd: number;
  ops_decision: OpsDecision;
  created_at: string;
  resolved_at: string | null;
}

export interface AuditLogRecord {
  id: string;
  case_id: string;
  actor: AuditActor;
  action: string;
  previous_state: string;
  new_state: string;
  reason: string;
  timestamp: string;
}

export interface BudgetImpactSummary {
  category: BudgetCategory | string;
  monthly_limit: number;
  spent_before: number;
  spent_after: number;
  is_over_budget: boolean;
  over_budget_amount: number;
  suggestion: string;
}

export interface MiraCopilotResponse {
  intent: 'PAYMENT_EXECUTION' | 'BUDGET_INQUIRY' | 'SCAM_LINK_SCAN' | 'GENERAL_FINANCE_HELP';
  mira_reply_text: string;
  payment_draft: {
    recipient_name: string;
    recipient_account: string;
    bank_or_wallet_name?: string;
    is_trusted_contact: boolean;
    amount: number;
    category: string;
    note: string;
    budget_impact: BudgetImpactSummary | null;
  } | null;
  scam_scan_result: PhishingScanResult | null;
}

export interface RiskInterventionResponse {
  scam_pattern_code: string;
  scam_pattern_name: string;
  confidence_percent: number;
  user_intervention: {
    headline: string;
    empathy_explanation: string;
    reflection_questions: string[];
  };
  fintech_ops_brief: OpsSummaryLines;
  source: 'gemini' | 'fallback';
}
