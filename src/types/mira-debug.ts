import type {
  MiraDeterministicDecisionKind,
  MiraRiskLevelLower,
  MiraRole,
  RiskSignal,
} from './mira-security';
import type { TransferChannelType } from './mira';

export type MiraDebugPresetId =
  | 'normal_transfer'
  | 'unknown_phone'
  | 'new_recipient'
  | 'high_amount_transfer'
  | 'rapid_repeated_transfers'
  | 'night_time_transfer'
  | 'blacklisted_recipient'
  | 'whitelisted_recipient'
  | 'impersonation_recipient'
  | 'mule_account'
  | 'phishing_url'
  | 'scam_message'
  | 'prompt_injection'
  | 'duplicate_scam_report'
  | 'llm_timeout'
  | 'rag_timeout'
  | 'mcp_timeout'
  | 'cache_failure'
  | 'decision_engine_failure'
  | 'high_risk_delay'
  | 'critical_risk_hard_block';

export type DebugEntityType = 'individual' | 'business' | 'merchant' | 'unknown';
export type DebugTransferStatus = 'pending' | 'confirmed' | 'cancelled' | 'reported';
export type DebugSenderAccountStatus = 'active' | 'locked' | 'unknown';

export interface MiraDebugAttackSignals {
  suspiciousMessage: boolean;
  suspiciousUrl: boolean;
  spoofedDomain: boolean;
  impersonationContent: boolean;
  urgentTransferRequest: boolean;
  otpPinPasswordRequest: boolean;
  unicodeObfuscation: boolean;
  promptInjection: boolean;
  manyScamReports: boolean;
  muleAccountBehavior: boolean;
}

export interface MiraDebugFailureSimulation {
  simulateLlmTimeout: boolean;
  simulateRagTimeout: boolean;
  simulateMcpTimeout: boolean;
  simulateCacheFailure: boolean;
  simulateDecisionEngineFailure: boolean;
}

export interface MiraDebugFormState {
  presetId: MiraDebugPresetId | 'custom';
  scenarioName: string;
  description: string;

  sender: {
    phone: string;
    accountStatus: DebugSenderAccountStatus;
    deviceId: string;
    sessionId: string;
    sessionTxCount: number;
    senderFullName: string;
    walletBalanceVnd: number;
  };

  recipient: {
    bankOrWalletCode: string;
    accountNumber: string;
    displayName: string;
    actualName: string;
    entityType: DebugEntityType;
    isBlacklisted: boolean;
    isWhitelisted: boolean;
    riskScore: number;
    simulatedSignals: string[];
    domainOrUrl: string;
    isNewOrUnverified: boolean;
  };

  transfer: {
    amount: number;
    currency: string;
    occurredAt: string;
    timezone: string;
    dailyTransferCount: number;
    dailyTransferTotal: number;
    recentTransferCount: number;
    channel: TransferChannelType;
    note: string;
    status: DebugTransferStatus;
    isInCall: boolean;
    isOddHour: boolean;
    deviceOrLocationChanged: boolean;
  };

  content: {
    message: string;
    url: string;
    phoneNumber: string;
    accountNumber: string;
  };

  attackSignals: MiraDebugAttackSignals;
  failures: MiraDebugFailureSimulation;
}

export interface MiraDebugScenario {
  schemaVersion: '1.0';
  scenarioName: string;
  createdAt: string;
  environment: 'development' | 'test';
  syntheticData: true;
  description?: string;

  input: {
    sender: {
      phoneHash?: string;
      accountStatus?: DebugSenderAccountStatus;
      deviceId?: string;
      sessionTxCount?: number;
    };
    recipient: {
      accountHash?: string;
      bankOrWalletCode?: string;
      displayName?: string;
      actualName?: string;
      entityType?: DebugEntityType;
      isBlacklisted: boolean;
      isWhitelisted: boolean;
      riskScore?: number;
      domainOrUrl?: string;
      isNewOrUnverified?: boolean;
    };
    transfer?: {
      amount: number;
      currency: string;
      occurredAt: string;
      timezone: string;
      dailyTransferCount: number;
      dailyTransferTotal: number;
      recentTransferCount: number;
      channel?: string;
      note?: string;
      status?: DebugTransferStatus;
      isInCall: boolean;
      isOddHour?: boolean;
      deviceOrLocationChanged?: boolean;
    };
    content?: {
      message?: string;
      url?: string;
      phoneHash?: string;
      accountHash?: string;
    };
    simulatedSignals?: string[];
    attackSignals?: Partial<MiraDebugAttackSignals>;
    failures?: Partial<MiraDebugFailureSimulation>;
  };

  expected: {
    decision: MiraDeterministicDecisionKind;
    riskLevel: MiraRiskLevelLower;
    triggeredRules: string[];
    maxDeterministicLatencyMs: number;
    llmRequired: boolean;
  };
}

export interface MiraDebugPreset {
  id: MiraDebugPresetId;
  label: string;
  category: 'transfer' | 'recipient' | 'attack' | 'failure' | 'risk_tier';
  form: MiraDebugFormState;
  expected: MiraDebugScenario['expected'];
}

export type MiraDebugActionType =
  | 'apply_scenario'
  | 'run_pre_transfer'
  | 'run_content_scan'
  | 'report_scam';

export interface MiraDebugRequestPayload {
  action: MiraDebugActionType;
  actorRole?: MiraRole;
  userScopedActorId?: string;
  idempotencyKey?: string;
  form: MiraDebugFormState;
}

export interface MiraDebugResult {
  ok: boolean;
  action: MiraDebugActionType;
  executedAt: string;
  normalizedInput: {
    bankOrWalletCode: string;
    accountHash: string;
    senderPhoneHash: string;
    amountVnd: number;
    channel: TransferChannelType;
    isInCall: boolean;
    isOddHour: boolean;
    occurredAt: string;
    timezone: string;
  };
  recipientIntelligence: {
    trustLevel: 'TRUSTED_INTERNAL_DATA' | 'SIMULATED_OVERLAY';
    officialHolderName: string;
    entityType: DebugEntityType;
    externalIntelStatus: string;
    isBlacklisted: boolean;
    isWhitelisted: boolean;
    isNewOrUnverified: boolean;
    activeScamReports: number;
  };
  riskSignals: RiskSignal[];
  riskScoreBefore: number;
  riskScoreAfter: number;
  triggeredRules: string[];
  ruleVersion: string[];
  decisionEngineVersion: string;
  finalDecision: MiraDeterministicDecisionKind;
  riskLevel: MiraRiskLevelLower;
  isHardBlock: boolean;
  coolingOffSeconds: number;
  deterministicLatencyMs: number;
  totalLatencyMs: number;
  modelSelected: string;
  routerDecision: string;
  cacheStatus: 'hit' | 'miss' | 'bypass' | 'error';
  ragSources: string[];
  mcpToolsCalled: string[];
  traceId: string;
  promptVersion: string;
  promptHash: string;
  guardrailResult: {
    passed: boolean;
    violations: string[];
    reasons: string[];
  };
  fallbackUsed: string | null;
  decisionReason: string;
  auditEventStatus: 'RECORDED' | 'SKIPPED' | 'FAILED';

  // Phân tách trực quan các vùng tin cậy (Trust-Boundary Buckets)
  trustBuckets: {
    simulatedData: Record<string, unknown>;
    trustedData: Record<string, unknown>;
    deterministicDecision: Record<string, unknown>;
    llmGeneratedContent: {
      text: string;
      model: string;
      isFallbackTemplate: boolean;
    } | null;
    ragContent: Array<{ id: string; title: string; citation: string; content: string }>;
    fallbackResult: {
      triggered: boolean;
      reason: string | null;
      output: string | null;
    };
  };

  reportScamMeta?: {
    duplicate: boolean;
    reportId: string;
    activeScamReports: number;
  };
  error?: string;
}
