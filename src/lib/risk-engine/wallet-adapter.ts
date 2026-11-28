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
  '0987111222',
  '19034567890011',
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
    (p) =>
      p.id === wallet.profile.id ||
      normalizeAcct(p.phone) === normalizeAcct(wallet.profile.phone) ||
      (wallet.profile.id === 'momo_user_01' && p.id === 'minh_sv') ||
      p.full_name === wallet.profile.full_name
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

  const fallbackTrusted =
    wallet.profile.id === 'momo_user_01'
      ? DEFAULT_TRUSTED_ACCOUNTS
      : (matchedPersona?.trusted_contacts.map((c) => c.account_number) ?? DEFAULT_TRUSTED_ACCOUNTS);

  const trustedNums = new Set(
    (wallet.trusted_account_numbers ?? fallbackTrusted).map(normalizeAcct)
  );

  const candidatePool = [
    ...(matchedPersona?.trusted_contacts ?? []),
    ...wallet.recent_contacts.map((rc) => ({
      name: rc.name,
      account_number: rc.phone_or_account,
      bank_or_wallet_name: rc.bank_name ?? rc.channel,
      relationship: 'Người quen tin cậy',
    })),
  ];

  // Luôn tôn trọng danh sách trusted_account_numbers hiện tại của ví (kể cả khi đặt [])
  const seenTrusted = new Set<string>();
  const trustedContacts: RiskEvaluationInput['persona']['trusted_contacts'] = [];
  for (const entry of candidatePool) {
    const acct = normalizeAcct(entry.account_number);
    if (!acct || !trustedNums.has(acct) || seenTrusted.has(acct)) continue;
    seenTrusted.add(acct);
    trustedContacts.push(entry);
  }
  for (const acct of trustedNums) {
    if (!acct || seenTrusted.has(acct)) continue;
    seenTrusted.add(acct);
    trustedContacts.push({
      name: 'Liên hệ tin cậy',
      account_number: acct,
      bank_or_wallet_name: 'Ví MoMo',
      relationship: 'Danh bạ ví',
    });
  }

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

  const phishingAlertMs = wallet.last_phishing_alert_at
    ? Date.parse(wallet.last_phishing_alert_at)
    : Number.NaN;
  const recentPhishingFromWallet =
    Number.isFinite(phishingAlertMs) &&
    phishingAlertMs <= nowMs &&
    nowMs - phishingAlertMs <= 30 * 60 * 1000;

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
    device_context: {
      ...params.device_context,
      recent_phishing_alert_30m: Boolean(
        params.device_context.recent_phishing_alert_30m || recentPhishingFromWallet
      ),
    },
    mule_intel: intel,
    prior_60m_untrusted_sum: prior60mUntrustedSum,
    prior_30m_untrusted_count: prior30mUntrustedCount,
  });
}

/**
 * Ràng buộc thời gian suy xét tối thiểu trên Hộp thoại Cảnh tỉnh 30 giây:
 * không cho xác nhận tiếp tục giao dịch trước khi đếm ngược về 0.
 */
export function canConfirmWakeupPrompt(remainingSeconds: number): boolean {
  return Number.isFinite(remainingSeconds) && remainingSeconds <= 0;
}
