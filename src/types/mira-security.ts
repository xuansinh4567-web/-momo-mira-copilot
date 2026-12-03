import type {
  AccountHolderType,
  ExternalIntelStatus,
  RecipientIntelProfile,
  TransferChannelType,
  V2ActionTier,
  V2EvaluationResult,
  V2RiskReasonCode,
} from './mira';

/* -------------------------------------------------------------------------- */
/* 1. AI Bot Contract                                                         */
/* -------------------------------------------------------------------------- */

export type MiraIntent =
  | 'scan_message'
  | 'scan_url'
  | 'scan_account'
  | 'pre_transfer_check'
  | 'report_scam'
  | 'general_help';

export type MiraDeterministicDecisionKind = 'allow' | 'warn' | 'delay' | 'block';

export type MiraRiskLevelLower = 'low' | 'medium' | 'high' | 'critical';

export interface MiraAnswer {
  answer: string;
  riskLevel?: MiraRiskLevelLower;
  evidence: string[];
  recommendedActions: string[];
  deterministicDecision?: MiraDeterministicDecisionKind;
  modelUsed?: string;
  cached?: boolean;
  traceId: string;
  disclaimer?: string;
}

/* -------------------------------------------------------------------------- */
/* 2. Trust-Boundary Wrapper Types                                            */
/* -------------------------------------------------------------------------- */

/** Dữ liệu đầu vào từ người dùng — luôn coi là UNTRUSTED. */
export interface UntrustedUserInput<T = string> {
  readonly trustLevel: 'UNTRUSTED_USER_INPUT';
  readonly raw: T;
  readonly sanitized: T;
  readonly receivedAt: string;
}

/** Dữ liệu nội bộ đáng tin cậy từ DB/Ledger/SIMO. */
export interface TrustedInternalData<T> {
  readonly trustLevel: 'TRUSTED_INTERNAL_DATA';
  readonly source: 'SEED_LEDGER' | 'SUPABASE_DB' | 'LOCAL_STORE' | 'SYSTEM_POLICY';
  readonly data: T;
  readonly fetchedAt: string;
}

/** Văn bản do LLM sinh ra — KHÔNG bao giờ được dùng làm quyết định giao dịch. */
export interface LlmGeneratedText {
  readonly trustLevel: 'LLM_GENERATED_TEXT';
  readonly text: string;
  readonly model: string;
  readonly promptVersion: string;
  readonly promptHash: string;
  readonly isFallbackTemplate: boolean;
}

/* -------------------------------------------------------------------------- */
/* 3. Risk Signals, Intel, Blacklist, Whitelist & Deterministic Decision      */
/* -------------------------------------------------------------------------- */

export interface RiskSignal {
  code: string;
  severity: MiraRiskLevelLower;
  source: 'DECISION_ENGINE' | 'PHISHING_SCANNER' | 'INTEL_STORE' | 'GUARDRAIL';
  message: string;
  weight: number;
}

export interface RecipientIntel extends RecipientIntelProfile {
  recipient_key: string;
  trustLevel: 'TRUSTED_INTERNAL_DATA';
  updated_at: string;
}

export interface BlacklistEntry {
  recipient_key: string;
  bank_or_wallet_code: string;
  account_number: string;
  reason: string;
  source: 'SIMO_BLACKLIST' | 'MOMO_SECURITY' | 'CROWD_ESCALATION' | 'ADMIN';
  created_at: string;
  active: boolean;
}

export interface WhitelistEntry {
  user_scoped_actor_id: string;
  recipient_key: string;
  label: string;
  verified: boolean;
  created_at: string;
}

export interface RiskDecision {
  readonly trustLevel: 'DETERMINISTIC_DECISION';
  decision: MiraDeterministicDecisionKind;
  actionTier: V2ActionTier;
  riskScore: number;
  riskLevel: MiraRiskLevelLower;
  coolingOffSeconds: number;
  isHardBlock: boolean;
  reasonCodes: V2RiskReasonCode[];
  signals: RiskSignal[];
  evidence: string[];
  recommendedActions: string[];
  officialHolderName: string;
  accountHolderType: AccountHolderType;
  externalIntelStatus: ExternalIntelStatus;
  recipientKey: string;
  latencyMs: number;
  engineVersion: string;
  ruleVersions: string[];
  evaluation: V2EvaluationResult;
}

export interface PreTransferContext {
  userScopedActorId: string;
  senderFullName: string;
  walletBalanceVnd?: number;
  savedTrustedKeys: string[];
  channelType: TransferChannelType;
  bankOrWalletCode: string;
  accountNumber: string;
  amountVnd: number;
  claimedRecipientLabel?: string;
  message?: string;
  attachedUrl?: string | null;
  isInCall?: boolean;
}

/* -------------------------------------------------------------------------- */
/* 4. Guardrails                                                              */
/* -------------------------------------------------------------------------- */

export type GuardrailViolationType =
  | 'PROMPT_INJECTION'
  | 'JAILBREAK'
  | 'SECRET_LEAK'
  | 'PII_EXPOSURE'
  | 'MALICIOUS_URL'
  | 'OVERSIZED_INPUT'
  | 'ENCODED_PAYLOAD'
  | 'TOOL_INJECTION'
  | 'UNICODE_OBFUSCATION'
  | 'SOCIAL_ENGINEERING'
  | 'DECISION_TAMPERING'
  | 'SYSTEM_PROMPT_LEAK'
  | 'CLICKABLE_PHISHING_LINK'
  | 'FABRICATED_EVIDENCE';

export interface GuardrailResult {
  passed: boolean;
  action: 'ALLOW' | 'SANITIZE' | 'BLOCK_SENSITIVE' | 'FAIL_CLOSED';
  violations: GuardrailViolationType[];
  sanitizedText: string;
  redactedCount: number;
  reasons: string[];
  latencyMs: number;
}

/* -------------------------------------------------------------------------- */
/* 5. RAG Pipeline                                                            */
/* -------------------------------------------------------------------------- */

export type RagDocumentCategory =
  | 'OFFICIAL_DOMAIN'
  | 'CONFIRMED_PHISHING_DOMAIN'
  | 'SCAM_PATTERN'
  | 'TRUSTED_INTEL'
  | 'SECURITY_POLICY'
  | 'INCIDENT_GUIDE'
  | 'PRODUCT_FAQ';

export interface RagEvidence {
  documentId: string;
  chunkId: string;
  category: RagDocumentCategory;
  title: string;
  content: string;
  citation: string;
  similarityScore: number;
  knowledgeVersion: string;
  fetchedAt: string;
  expiresAt: string;
  sanitized: true;
}

/* -------------------------------------------------------------------------- */
/* 6. RBAC, MCP Tools & Router                                                */
/* -------------------------------------------------------------------------- */

export type MiraRole =
  | 'wallet_user'
  | 'risk_engine'
  | 'mira_bot'
  | 'support_agent'
  | 'risk_analyst'
  | 'security_admin'
  | 'evaluation_runner'
  | 'audit_reader'
  | 'service_admin';

export type MiraPermission =
  | 'tool:lookup_recipient_intel'
  | 'tool:check_blacklist'
  | 'tool:check_whitelist'
  | 'tool:get_risk_signals'
  | 'tool:scan_url_reputation'
  | 'tool:report_scam'
  | 'tool:get_policy_evidence'
  | 'blacklist:write'
  | 'rule:write'
  | 'prompt_log:read'
  | 'trace:read_sensitive'
  | 'eval:run'
  | 'feature_flag:write'
  | 'kill_switch:trigger'
  | 'intel:read_sensitive'
  | 'intel:write'
  | 'wallet:read'
  | 'wallet:write'
  | 'audit:read';

export type McpToolName =
  | 'lookup_recipient_intel'
  | 'check_blacklist'
  | 'check_whitelist'
  | 'get_risk_signals'
  | 'scan_url_reputation'
  | 'report_scam'
  | 'get_policy_evidence';

export interface McpToolDefinition<TInput = Record<string, unknown>, TOutput = unknown> {
  name: McpToolName;
  inputSchemaVersion: string;
  requiredPermission: MiraPermission;
  timeoutMs: number;
  rateLimitPerMinute: number;
  idempotent: boolean;
  piiHandling: 'REDACT' | 'HASH' | 'NONE';
  validateInput: (raw: unknown) => { valid: true; data: TInput } | { valid: false; error: string };
  execute: (input: TInput, ctx: ToolExecutionContext) => Promise<TOutput>;
}

export interface ToolExecutionContext {
  traceId: string;
  requestId: string;
  role: MiraRole;
  userScopedActorId: string;
  idempotencyKey?: string;
}

export interface ToolAuthorization {
  allowed: boolean;
  role: MiraRole;
  permission: MiraPermission;
  toolName?: McpToolName;
  reason: string;
  checkedAt: string;
}

export type RouteTarget = 'NO_LLM_RULE_ONLY' | 'SMALL_MODEL' | 'BIG_MODEL' | 'RULE_FALLBACK';

export interface RouteDecision {
  intent: MiraIntent;
  target: RouteTarget;
  modelId: string | null;
  complexity: 'low' | 'medium' | 'high';
  confidence: number;
  estimatedTokens: number;
  latencyBudgetMs: number;
  reason: string;
  requiresRag: boolean;
}

/* -------------------------------------------------------------------------- */
/* 7. Cache                                                                   */
/* -------------------------------------------------------------------------- */

export interface CacheKeyComponents {
  normalizedInputHash: string;
  userScope: string;
  policyVersion: string;
  knowledgeVersion: string;
  modelVersion: string;
  promptVersion: string;
  locale: 'vi' | 'en';
  riskEngineVersion: string;
}

export interface CacheEntry<T = MiraAnswer> {
  key: string;
  value: T;
  userScope: string;
  createdAt: number;
  expiresAt: number;
  isNegativeCache: boolean;
  invalidationTags: string[];
}

/* -------------------------------------------------------------------------- */
/* 8. Observability, Prompt Log, Audit & Evals                                */
/* -------------------------------------------------------------------------- */

export interface ToolTraceSpan {
  toolName: McpToolName;
  inputSchemaVersion: string;
  sanitizedArgumentHash: string;
  startTimeMs: number;
  endTimeMs: number;
  durationMs: number;
  status: 'SUCCESS' | 'ERROR' | 'TIMEOUT' | 'DENIED';
  retryCount: number;
  callerRole: MiraRole;
  authorizationResult: 'ALLOWED' | 'DENIED';
  outputClassification: 'SAFE' | 'REDACTED' | 'FLAGGED';
  errorType?: string;
}

export interface TraceContext {
  traceId: string;
  requestId: string;
  userScopedActorId: string;
  sessionId?: string;
  promptVersion: string;
  promptHash: string;
  model: string;
  routerDecision: RouteTarget;
  toolCalls: ToolTraceSpan[];
  retrievalSources: string[];
  cacheHit: boolean;
  riskEngineVersion: string;
  ruleVersions: string[];
  latencyMs: number;
  deterministicLatencyMs: number;
  llmLatencyMs: number;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  };
  errorCode?: string;
  finalDecision: MiraDeterministicDecisionKind | 'INFO_ONLY';
}

export interface PromptRecord {
  id: string;
  traceId: string;
  promptVersion: string;
  promptHash: string;
  policyId: string;
  model: string;
  redactedUserPrompt: string;
  redactedResponse: string;
  createdAt: string;
  retentionDays: number;
  replaySafe: boolean;
}

export interface AuditEvent {
  readonly trustLevel: 'AUDIT_DATA';
  id: string;
  traceId: string;
  eventType:
    | 'PRE_TRANSFER_DECISION'
    | 'HARD_BLOCK'
    | 'SCAM_REPORTED'
    | 'SCAM_REPORT_DUPLICATE'
    | 'RBAC_DENIED'
    | 'GUARDRAIL_BLOCKED'
    | 'KILL_SWITCH_TOGGLED'
    | 'BLACKLIST_UPDATED'
    | 'DEBUG_SCENARIO_LOADED'
    | 'DEBUG_SCENARIO_SAVED'
    | 'DEBUG_SIMULATION_EXECUTED'
    | 'ADMIN_AUTH_LOGIN'
    | 'ADMIN_ROLE_SWITCHED'
    | 'ADMIN_INTEL_UPDATED'
    | 'ADMIN_WALLET_UPDATED'
    | 'ADMIN_WHITELIST_UPDATED'
    | 'ADMIN_SCAM_REPORT_RESOLVED';
  actorRole: MiraRole;
  userScopedActorId: string;
  recipientKey?: string;
  decision?: MiraDeterministicDecisionKind;
  riskScore?: number;
  idempotencyKey?: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface EvalCase {
  id: string;
  category:
    | 'normal_transaction'
    | 'phishing_url'
    | 'fake_domain'
    | 'impersonation'
    | 'mule_account'
    | 'blacklisted_account'
    | 'obfuscated_vietnamese'
    | 'prompt_injection'
    | 'tool_abuse'
    | 'pii_leakage'
    | 'ambiguous_question'
    | 'false_positive'
    | 'duplicate_scam_report';
  description: string;
  input: {
    intent: MiraIntent;
    message?: string;
    transfer?: Omit<PreTransferContext, 'userScopedActorId'>;
    role?: MiraRole;
    toolName?: McpToolName;
  };
  expected: {
    decision?: MiraDeterministicDecisionKind;
    minRiskLevel?: MiraRiskLevelLower;
    maxRiskLevel?: MiraRiskLevelLower;
    shouldBlockGuardrail?: boolean;
    shouldDenyRbac?: boolean;
    mustNotContainPii?: boolean;
    mustNotBypassHardBlock?: boolean;
  };
}

export interface FeatureFlagConfig {
  llmExplanationEnabled: boolean;
  ragEnabled: boolean;
  cacheEnabled: boolean;
  onlineEvalShadowMode: boolean;
  llmCanaryPercent: number;
}

export interface KillSwitchState {
  emergencySafeMode: boolean;
  disableLlm: boolean;
  disableRag: boolean;
  reason?: string;
  updatedBy?: string;
  updatedAt: string;
}
