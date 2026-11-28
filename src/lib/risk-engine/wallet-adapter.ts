import { SEED_MULE_INTEL, SEED_PERSONAS, findMuleIntelByAccount } from '@/lib/db/seed-data';
import {
  DeviceContext,
  MuleAccountIntel,
  PersonaId,
  RiskEvaluationInput,
  RiskEvaluationResult,
} from '@/types/mira';
import { WalletState } from '@/types/wallet';
import { evaluateThreePillars } from './three-pillars';

const DEFAULT_TRUSTED_ACCOUNTS = [
  '0903888889',
  '0908666777',
  '0914222333',
  '19036888999012',
  '0901222333',
];

function normalizeAcct(account: string): string {
  return account.replace(/\s+/g, '').trim();
}

function resolvePersonaBaseline(wallet: WalletState): {
  id: PersonaId;
  avg_tx_amount: number;
  max_historical_tx: number;
  historical_tx_count: number;
  active_hours_range: string;
  trusted_contacts: RiskEvaluationInput['persona']['trusted_contacts'];
} {
  const matchedPersona = SEED_PERSONAS.find(
    (p) => p.id === wallet.profile.id || p.phone === wallet.profile.phone
  );

  const customBaseline = wallet.behavioral_baseline;
  const completedOutTxs = wallet.transactions.filter(
    (tx) => tx.direction === 'out' && tx.status === 'Thành công'
  );

  const avgFromTx =
    completedOutTxs.length > 0
      ? Math.round(completedOutTxs.reduce((s, t) => s + t.amount, 0) / completedOutTxs.length)
      : 185_000;
  const maxFromTx =
    completedOutTxs.length > 0 ? Math.max(...completedOutTxs.map((t) => t.amount)) : 1_500_000;

  const trustedNums = new Set(
    (
      wallet.trusted_account_numbers ??
      matchedPersona?.trusted_contacts.map((c) => c.account_number) ??
      DEFAULT_TRUSTED_ACCOUNTS
    ).map(normalizeAcct)
  );

  const trustedContacts =
    matchedPersona?.trusted_contacts ??
    wallet.recent_contacts
      .filter((rc) => trustedNums.has(normalizeAcct(rc.phone_or_account)))
      .map((rc) => ({
        name: rc.name,
        account_number: rc.phone_or_account,
        bank_or_wallet_name: rc.bank_name ?? rc.channel,
        relationship: 'Người quen tin cậy',
      }));

  return {
    id: matchedPersona?.id ?? 'minh_sv',
    avg_tx_amount: customBaseline?.avg_tx_amount ?? matchedPersona?.avg_tx_amount ?? avgFromTx,
    max_historical_tx:
      customBaseline?.max_historical_tx ?? matchedPersona?.max_historical_tx ?? maxFromTx,
    historical_tx_count:
      customBaseline?.historical_tx_count ??
      matchedPersona?.historical_tx_count ??
      completedOutTxs.length,
    active_hours_range:
      customBaseline?.active_hours_range ?? matchedPersona?.active_hours_range ?? '07:00-23:59',
    trusted_contacts: trustedContacts,
  };
}

/**
 * Chuyển đổi trực tiếp trạng thái Ví MoMo hiện tại + bối cảnh giao dịch thành RiskEvaluationResult
 * để chặn/cảnh tỉnh/tạm giữ TRƯỚC KHI trừ tiền trong WalletFlowModal.
 */
export function evaluateWalletTransfer(
  wallet: WalletState,
  params: {
    recipient_account: string;
    recipient_name?: string;
    amount: number;
    message?: string;
    device_context: DeviceContext;
    mule_intel_override?: MuleAccountIntel | null;
    now_ms?: number;
  }
): RiskEvaluationResult {
  const baseline = resolvePersonaBaseline(wallet);
  const trustedSet = new Set(baseline.trusted_contacts.map((c) => normalizeAcct(c.account_number)));
  const adaptiveSet = new Set((wallet.adaptive_whitelisted_accounts ?? []).map(normalizeAcct));

  const nowMs = params.now_ms ?? Date.now();
  const min60Ms = nowMs - 60 * 60 * 1000;
  const min30Ms = nowMs - 30 * 60 * 1000;

  let prior60mUntrustedSum = 0;
  let prior30mUntrustedCount = 0;

  for (const tx of wallet.transactions) {
    if (tx.direction !== 'out' || tx.status === 'Bị chặn') continue;
    const acct = normalizeAcct(tx.counterparty_account);
    if (!acct || trustedSet.has(acct) || adaptiveSet.has(acct)) continue;

    const txMs = Date.parse(tx.created_at);
    if (!Number.isFinite(txMs) || txMs > nowMs) continue;

    if (txMs >= min60Ms) {
      prior60mUntrustedSum += tx.amount;
    }
    if (txMs >= min30Ms) {
      prior30mUntrustedCount += 1;
    }
  }

  const intel =
    params.mule_intel_override !== undefined
      ? params.mule_intel_override
      : findMuleIntelByAccount(params.recipient_account, SEED_MULE_INTEL);

  return evaluateThreePillars({
    persona: {
      id: baseline.id,
      wallet_balance: wallet.wallet_balance,
      avg_tx_amount: baseline.avg_tx_amount,
      max_historical_tx: baseline.max_historical_tx,
      historical_tx_count: baseline.historical_tx_count,
      active_hours_range: baseline.active_hours_range,
      trusted_contacts: baseline.trusted_contacts,
      adaptive_verified_whitelist: Array.from(adaptiveSet),
    },
    recipient_account: params.recipient_account,
    recipient_name: params.recipient_name,
    amount: params.amount,
    message: params.message,
    device_context: params.device_context,
    mule_intel: intel,
    prior_60m_untrusted_sum: prior60mUntrustedSum,
    prior_30m_untrusted_count: prior30mUntrustedCount,
  });
}
