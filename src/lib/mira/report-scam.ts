import { buildRecipientKey, normalizeAccountNumber, normalizeBankOrWalletCode } from '@/lib/db/seed-data';
import { MiraRole, RecipientIntel } from '@/types/mira-security';
import { miraCache } from './cache';
import { intelStore } from './intel-store';
import { observability } from './observability';
import { authorize } from './rbac';

export interface ReportScamRequest {
  actorRole: MiraRole;
  userScopedActorId: string;
  bankOrWalletCode: string;
  accountNumber: string;
  reasonHint?: string;
  idempotencyKey?: string;
}

export interface ReportScamResponse {
  ok: boolean;
  duplicate: boolean;
  reportId: string;
  recipientKey: string;
  activeScamReports: number;
  externalIntelStatus: RecipientIntel['external_intel_status'];
  traceId: string;
  latencyMs: number;
  error?: string;
}

export function processReportScam(req: ReportScamRequest): ReportScamResponse {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const traceId = observability.createId('tr');

  const auth = authorize(req.actorRole, 'tool:report_scam');
  if (!auth.allowed) {
    observability.recordAudit({
      traceId,
      eventType: 'RBAC_DENIED',
      actorRole: req.actorRole,
      userScopedActorId: req.userScopedActorId,
      metadata: { action: 'report_scam' },
    });
    return {
      ok: false,
      duplicate: false,
      reportId: '',
      recipientKey: '',
      activeScamReports: 0,
      externalIntelStatus: 'CLEAN',
      traceId,
      latencyMs: 0.1,
      error: auth.reason,
    };
  }

  const bankCode = normalizeBankOrWalletCode(req.bankOrWalletCode);
  const cleanAcct = normalizeAccountNumber(req.accountNumber);
  const recipientKey = buildRecipientKey(bankCode, cleanAcct);
  const idempKey = req.idempotencyKey ?? `${req.userScopedActorId}:${recipientKey}`;
  const reportId = observability.createId('scam');

  const result = intelStore.recordScamReport({
    idempotencyKey: idempKey,
    reportId,
    bankOrWalletCode: bankCode,
    accountNumber: cleanAcct,
    reasonHint: req.reasonHint,
  });

  if (!result.duplicate) {
    miraCache.invalidateByTag(recipientKey);
  }

  observability.recordAudit({
    traceId,
    eventType: result.duplicate ? 'SCAM_REPORT_DUPLICATE' : 'SCAM_REPORTED',
    actorRole: req.actorRole,
    userScopedActorId: req.userScopedActorId,
    recipientKey,
    idempotencyKey: idempKey,
    metadata: {
      activeScamReports: result.recipientIntel.active_scam_reports,
      externalIntelStatus: result.recipientIntel.external_intel_status,
      duplicate: result.duplicate,
    },
  });

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    ok: true,
    duplicate: result.duplicate,
    reportId: intelStore.hasIdempotencyKey(idempKey)?.reportId ?? reportId,
    recipientKey,
    activeScamReports: result.recipientIntel.active_scam_reports,
    externalIntelStatus: result.recipientIntel.external_intel_status,
    traceId,
    latencyMs: Math.max(0.05, Math.round((end - start) * 100) / 100),
  };
}
