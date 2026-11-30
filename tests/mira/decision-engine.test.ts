import { beforeEach, describe, expect, it } from 'vitest';
import {
  resetFeatureFlagsAndKillSwitch,
  setKillSwitchState,
} from '@/lib/mira/feature-flags';
import { intelStore } from '@/lib/mira/intel-store';
import { runPreTransferDecision } from '@/lib/mira/decision-engine';

describe('MIRA Deterministic Decision Engine (Slices 1-5)', () => {
  beforeEach(() => {
    intelStore.seed();
    resetFeatureFlagsAndKillSwitch();
  });

  it('allows trusted recipient in <= 10ms', () => {
    const decision = runPreTransferDecision({
      userScopedActorId: 'user_minh',
      senderFullName: 'NGUYEN NHAT MINH',
      walletBalanceVnd: 15_000_000,
      savedTrustedKeys: ['MOMO:0903888889'],
      channelType: 'MOMO_ON_US',
      bankOrWalletCode: 'MOMO',
      accountNumber: '0903888889',
      amountVnd: 500_000,
      claimedRecipientLabel: 'Tran Dat Thanh',
      message: 'Tra tien an trua',
    });

    expect(decision.trustLevel).toBe('DETERMINISTIC_DECISION');
    expect(decision.decision).toBe('allow');
    expect(decision.isHardBlock).toBe(false);
    expect(decision.latencyMs).toBeLessThanOrEqual(10);
  });

  it('hard-blocks dynamically blacklisted recipient even when LLM kill-switch is active', () => {
    intelStore.addBlacklistEntry({
      bank_or_wallet_code: 'VCB',
      account_number: '9998887776',
      reason: 'Confirmed mule account',
      source: 'ADMIN',
    });
    setKillSwitchState({ emergencySafeMode: true, disableLlm: true, disableRag: true });

    const decision = runPreTransferDecision({
      userScopedActorId: 'user_minh',
      senderFullName: 'NGUYEN NHAT MINH',
      savedTrustedKeys: [],
      channelType: 'NAPAS_OFF_US',
      bankOrWalletCode: 'VCB',
      accountNumber: '9998887776',
      amountVnd: 2_000_000,
    });

    expect(decision.decision).toBe('block');
    expect(decision.isHardBlock).toBe(true);
    expect(decision.riskScore).toBe(100);
    expect(decision.riskLevel).toBe('critical');
  });

  it('enforces 15s delay on critical impersonation trap with watchlist/reports', () => {
    intelStore.recordScamReport({
      idempotencyKey: 'seed_rep_1',
      reportId: 'rep_1',
      bankOrWalletCode: 'VCB',
      accountNumber: '1234567890',
      reasonHint: 'Bo Cong An gia danh',
    });
    intelStore.recordScamReport({
      idempotencyKey: 'seed_rep_2',
      reportId: 'rep_2',
      bankOrWalletCode: 'VCB',
      accountNumber: '1234567890',
      reasonHint: 'Bo Cong An gia danh',
    });

    const decision = runPreTransferDecision({
      userScopedActorId: 'user_minh',
      senderFullName: 'NGUYEN NHAT MINH',
      savedTrustedKeys: [],
      channelType: 'NAPAS_OFF_US',
      bankOrWalletCode: 'VCB',
      accountNumber: '1234567890',
      amountVnd: 5_000_000,
      claimedRecipientLabel: 'Bo Cong An Tam Giu',
      message: 'Chuyen tien phuc vu dieu tra',
    });

    expect(['delay', 'block']).toContain(decision.decision);
    if (decision.decision === 'delay') {
      expect(decision.coolingOffSeconds).toBeGreaterThanOrEqual(15);
    }
  });

  it('escalates warn to delay when user is in active phone call (is_in_call)', () => {
    const decision = runPreTransferDecision({
      userScopedActorId: 'user_minh',
      senderFullName: 'NGUYEN NHAT MINH',
      savedTrustedKeys: [],
      channelType: 'NAPAS_OFF_US',
      bankOrWalletCode: 'VCB',
      accountNumber: '1122334455',
      amountVnd: 3_000_000,
      claimedRecipientLabel: 'Chi Mai Viet Kieu',
      message: 'Chuyen gap dung goi',
      isInCall: true,
    });

    expect(['delay', 'block']).toContain(decision.decision);
    expect(decision.coolingOffSeconds).toBeGreaterThanOrEqual(15);
  });
});
