// ============================================================================
// MoMo MIRA — Shared Data Contracts (src/types/mira.ts)
// Hợp đồng dữ liệu dùng chung cho cả 3 thành viên (Backend/AI + App MoMo + Guard Workspace)
// ============================================================================

export type PersonaId = 'minh_sv' | 'lan_tieuthuong' | 'hoang_vp';

export interface TrustedContact {
  name: string;
  account_number: string;
  bank_or_wallet: string;
  relation: string;
  tx_count_30d: number;
}

export interface Persona {
  id: PersonaId;
  full_name: string;
  short_label: string;
  age: number;
  occupation: string;
  avatar_emoji: string;
  wallet_balance: number;
  held_balance: number; // Số tiền đang bị phong tỏa tạm trong PENDING_HOLD (RULE-08)
  avg_tx_amount: number;
  max_historical_tx: number;
  active_hours_range: string;
  weekly_tx_count: number;
  typical_categories: string[];
  trusted_contacts: TrustedContact[];
}

export interface Budget {
  id: string;
  persona_id: PersonaId;
  category: string;
  monthly_limit: number;
  current_spent: number;
}

export type MuleRiskStatus = 'CLEAN' | 'SUSPECTED_MULE' | 'BLACKLISTED';

export interface MuleAccountIntel {
  account_number: string;
  account_holder_name: string;
  bank_or_wallet_name: string;
  risk_status: MuleRiskStatus;
  recent_incoming_victim_count: number;
  total_flagged_amount_1h: number;
  reported_scam_type: string | null;
  notes: string;
}

export interface DeviceContext {
  is_in_call: boolean;
  is_off_hours: boolean;
  is_clipboard_pasted?: boolean;
}

export type ActionTier =
  | 'SAFE'
  | 'NOTICE'
  | 'WAKE_UP_PROMPT'
  | 'CRITICAL_ESCROW_HOLD'
  | 'BLOCKED_BLACKLIST';

export interface PillarScores {
  sender: number; // 0..45
  context: number; // 0..35
  receiver: number; // -20..45
  total: number; // 0..100
  flags: string[];
}

export type TransactionStatus =
  | 'COMPLETED'
  | 'CANCELLED_BY_USER'
  | 'PENDING_HOLD'
  | 'BLOCKED_REFUNDED'
  | 'APPROVED_BY_OPS'
  | 'BLOCKED_BLACKLIST';

export interface Transaction {
  id: string;
  persona_id: PersonaId;
  recipient_name: string;
  recipient_account: string;
  amount: number;
  category: string;
  message: string;
  is_in_call: boolean;
  is_off_hours: boolean;
  pillar_scores: PillarScores;
  action_tier: ActionTier;
  status: TransactionStatus;
  created_at: string;
}

export interface BudgetImpact {
  category: string;
  monthly_limit: number;
  spent_before: number;
  spent_after: number;
  is_over_budget: boolean;
  over_budget_amount: number;
  suggestion: string | null;
}

export interface PaymentDraft {
  recipient_name: string;
  recipient_account: string;
  is_trusted_contact: boolean;
  trusted_tx_count: number;
  amount: number;
  category: string;
  note: string;
  budget_impact: BudgetImpact;
}

export interface ScamScanResult {
  risk_score: number;
  risk_level: 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';
  scam_pattern_name: string;
  detected_urls: string[]; // Render trong <code> tĩnh, TUYỆT ĐỐI không render <a> bấm được (RULE-10)
  official_domain_mismatch: boolean;
  matched_mule_account: MuleAccountIntel | null;
  red_flags: string[];
  advice: string;
}

export type MiraIntent =
  | 'PAYMENT_EXECUTION'
  | 'BUDGET_INQUIRY'
  | 'SCAM_LINK_SCAN'
  | 'GENERAL_FINANCE_HELP';

export interface MiraCopilotResponse {
  intent: MiraIntent;
  mira_reply_text: string;
  payment_draft: PaymentDraft | null;
  scam_scan_result: ScamScanResult | null;
  source: 'GEMINI' | 'FALLBACK' | 'MOCK';
}

export type RiskLevel = 'HIGH' | 'CRITICAL';
export type OpsDecision = 'WAITING' | 'APPROVED' | 'BLOCKED_AND_REFUNDED' | 'BLACKLISTED';

export type ScamPatternCode =
  | 'AUTHORITY_IMPERSONATION'
  | 'TASK_COMMISSION_SCAM'
  | 'PHISHING_BIOMETRIC_SCAM'
  | 'FRIEND_IMPERSONATION'
  | 'FAKE_MERCHANT_DEPOSIT'
  | 'INVESTMENT_FEE_SCAM'
  | 'UNUSUAL_URGENT_TRANSFER'
  | 'SAFE';

export interface UserInterventionContent {
  headline: string;
  empathy_explanation: string;
  reflection_questions: string[];
}

export interface FintechOpsBrief {
  line_1_anomaly: string;
  line_2_scam_hypothesis: string;
  line_3_network_intel: string;
  recommended_action: OpsDecision;
}

export interface RiskCase {
  id: string;
  transaction_id: string | null;
  persona_id: PersonaId;
  persona_name: string;
  case_type: 'TRANSACTION_HOLD' | 'PHISHING_REPORT';
  risk_score: number;
  risk_level: RiskLevel;
  scam_pattern_code: ScamPatternCode;
  scam_pattern_name: string;
  confidence_percent: number;
  pillar_scores: PillarScores;
  user_intervention: UserInterventionContent;
  user_answers?: Record<number, 'YES' | 'NO'>;
  ops_summary_lines: FintechOpsBrief;
  mule_intel_snapshot: MuleAccountIntel | null;
  phishing_snapshot?: ScamScanResult | null;
  amount: number;
  recipient_account: string;
  recipient_name: string;
  ops_decision: OpsDecision;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  case_id: string;
  actor: 'MIRA_AI' | 'FRAUD_OPS_SPECIALIST' | 'USER';
  action: string;
  previous_state: string;
  new_state: string;
  reason: string;
  timestamp: string;
}

export type ScenarioId =
  | 'SCENARIO_AGENTIC_PAYMENT' // 1. Minh chuyển 200k ăn lẩu (vượt ngân sách 50k)
  | 'SCENARIO_SECONDHAND_SAFE' // 2. Hoàng/Minh chuyển 6tr mua máy ảnh second-hand hợp lệ (NOTICE 35đ)
  | 'SCENARIO_FAKE_POLICE_15M' // 3. Cô Lan đang nghe điện thoại chuyển 15tr giả danh Công an (CRITICAL)
  | 'SCENARIO_PHISHING_SMS'; // 4. Quét tin nhắn giả mạo sinh trắc học + link typosquatting + STK 9988776655

export interface WorkspaceMetrics {
  protected_funds_vnd: number;
  avg_triage_seconds: number;
  neutralized_mules_count: number;
  false_positive_rate_percent: number;
}

export interface MiraAppStateSnapshot {
  personas: Record<PersonaId, Persona>;
  budgets: Budget[];
  transactions: Transaction[];
  risk_cases: RiskCase[];
  mule_accounts: Record<string, MuleAccountIntel>;
  audit_logs: AuditLog[];
  metrics: WorkspaceMetrics;
}

// ============================================================================
// Request / Response Payloads cho API & Mock Adapter
// ============================================================================

export interface MiraChatRequest {
  persona_id: PersonaId;
  user_message: string;
  device_context: DeviceContext;
}

export interface RiskEvaluateRequest {
  persona_id: PersonaId;
  recipient_name: string;
  recipient_account: string;
  amount: number;
  category?: string;
  message: string;
  device_context: DeviceContext;
}

export interface RiskEvaluateResponse {
  transaction_id: string;
  status: TransactionStatus;
  action_tier: ActionTier;
  pillar_scores: PillarScores;
  scam_pattern_code: ScamPatternCode;
  scam_pattern_name: string;
  confidence_percent: number;
  user_intervention: UserInterventionContent | null;
  ops_summary_lines: FintechOpsBrief | null;
  mule_intel_snapshot: MuleAccountIntel | null;
  risk_case: RiskCase | null;
  updated_persona: Persona;
  updated_budgets: Budget[];
  notice_message?: string;
  source: 'GEMINI' | 'FALLBACK' | 'RULE_ONLY' | 'MOCK';
}

export interface ConfirmWakeUpRequest {
  persona_id: PersonaId;
  transaction_id: string;
  user_choice: 'CANCEL' | 'PROCEED_SAFE_CONFIRM' | 'ESCALATE_OR_COERCED';
  user_answers?: Record<number, 'YES' | 'NO'>;
}

export interface ReportPhishingRequest {
  persona_id: PersonaId;
  raw_message: string;
  scan_result: ScamScanResult;
}

export interface OpsDecisionRequest {
  case_id: string;
  decision: Exclude<OpsDecision, 'WAITING'>;
  ops_note?: string;
}

export interface OpsDecisionResponse {
  risk_case: RiskCase;
  updated_persona: Persona | null;
  updated_transaction: Transaction | null;
  audit_log: AuditLog;
  metrics: WorkspaceMetrics;
}
