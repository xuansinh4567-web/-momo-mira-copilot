import { NextResponse } from 'next/server';
import {
  observability,
  RISK_ENGINE_VERSION,
  RULE_VERSIONS,
  runInputGuardrail,
  runPreTransferDecision,
} from '@/lib/mira';
import { getSystemPromptMeta } from '@/lib/mira/system-prompt';
import { TransferChannelType } from '@/types/mira';

export async function POST(req: Request) {
  const start = Date.now();
  const traceId = observability.createId('tr');
  const requestId = observability.createId('req');
  const promptMeta = getSystemPromptMeta();

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const userScopedActorId =
      typeof body.userScopedActorId === 'string' && body.userScopedActorId.trim()
        ? body.userScopedActorId.trim()
        : 'wallet_user_default';
    const senderFullName =
      typeof body.senderFullName === 'string' ? body.senderFullName : 'NGUYEN NHAT MINH';
    const accountNumber =
      typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';
    const amountVnd = typeof body.amountVnd === 'number' ? body.amountVnd : Number(body.amountVnd);

    if (!accountNumber || !Number.isFinite(amountVnd) || amountVnd < 0) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu số tài khoản hoặc số tiền không hợp lệ.', traceId },
        { status: 400 }
      );
    }

    const claimedLabel =
      typeof body.claimedRecipientLabel === 'string' ? body.claimedRecipientLabel : '';
    const message = typeof body.message === 'string' ? body.message : '';

    // Input guardrail cho các trường text từ user
    const guard = runInputGuardrail(`${claimedLabel} ${message}`.trim(), {
      isSensitiveTransaction: true,
    });
    if (!guard.passed) {
      observability.recordAudit({
        traceId,
        eventType: 'GUARDRAIL_BLOCKED',
        actorRole: 'wallet_user',
        userScopedActorId,
        metadata: { endpoint: '/api/mira/pre-transfer', violations: guard.violations.join(',') },
      });
      return NextResponse.json(
        {
          ok: false,
          decision: 'block',
          isHardBlock: true,
          error: 'Nội dung giao dịch vi phạm chính sách an toàn (fail-closed).',
          traceId,
        },
        { status: 400 }
      );
    }

    const channelType: TransferChannelType =
      body.channelType === 'MOMO_ON_US' ? 'MOMO_ON_US' : 'NAPAS_OFF_US';

    const decision = runPreTransferDecision({
      userScopedActorId,
      senderFullName,
      walletBalanceVnd:
        typeof body.walletBalanceVnd === 'number' ? body.walletBalanceVnd : undefined,
      savedTrustedKeys: Array.isArray(body.savedTrustedKeys)
        ? (body.savedTrustedKeys.filter((k) => typeof k === 'string') as string[])
        : [],
      channelType,
      bankOrWalletCode:
        typeof body.bankOrWalletCode === 'string' ? body.bankOrWalletCode : 'VCB',
      accountNumber,
      amountVnd,
      claimedRecipientLabel: claimedLabel,
      message,
      attachedUrl: typeof body.attachedUrl === 'string' ? body.attachedUrl : null,
      isInCall: Boolean(body.isInCall),
    });

    observability.recordAudit({
      traceId,
      eventType: decision.isHardBlock ? 'HARD_BLOCK' : 'PRE_TRANSFER_DECISION',
      actorRole: 'risk_engine',
      userScopedActorId,
      recipientKey: decision.recipientKey,
      decision: decision.decision,
      riskScore: decision.riskScore,
      metadata: {
        actionTier: decision.actionTier,
        latencyMs: decision.latencyMs,
      },
    });

    observability.recordTrace({
      traceId,
      requestId,
      userScopedActorId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      model: 'none',
      routerDecision: 'NO_LLM_RULE_ONLY',
      toolCalls: [],
      retrievalSources: [],
      cacheHit: false,
      riskEngineVersion: RISK_ENGINE_VERSION,
      ruleVersions: RULE_VERSIONS,
      latencyMs: Math.max(1, Date.now() - start),
      deterministicLatencyMs: decision.latencyMs,
      llmLatencyMs: 0,
      tokenUsage: { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
      finalDecision: decision.decision,
    });

    return NextResponse.json({ ok: true, traceId, decision });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        decision: 'block',
        isHardBlock: true,
        error: 'Pre-transfer engine fail-closed.',
        traceId,
      },
      { status: 500 }
    );
  }
}
