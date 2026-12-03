import {
  buildRecipientKey,
  DEFAULT_USER_TRUSTED_KEYS,
  findRecipientIntel,
  findRecipientIntelByAccountOnly,
  normalizeAccountNumber,
  normalizeBankOrWalletCode,
  SEED_RECIPIENT_INTEL,
} from '@/lib/db/seed-data';
import {
  classifyRecipientPhoneBoundary,
  findPhoneContactByNumber,
  isContactsPermissionGranted,
  normalizePhoneNumber,
} from '@/lib/contacts';
import { RecipientIntelProfile, V2EvaluationResult } from '@/types/mira';
import { WalletState } from '@/types/wallet';
import { normalizeNoAccent } from './phishing-scanner';
import { evaluateReceiverCentricV2 } from './receiver-centric';

/**
 * Tra cứu hoặc tổng hợp thông tin tài khoản nhận chuẩn NAPAS Inquiry / MoMo Internal Ledger,
 * kết hợp trực tiếp với bộ đếm báo cáo lừa đảo thời gian thực từ cộng đồng (`community_scam_reports`).
 */
export function resolveWalletRecipientIntel(
  wallet: WalletState,
  params: {
    channel: 'momo' | 'bank';
    bank_name?: string;
    recipient_account: string;
    claimed_recipient_label?: string;
  },
  intelPool: RecipientIntelProfile[] = SEED_RECIPIENT_INTEL
): RecipientIntelProfile {
  const bankCode =
    params.channel === 'momo' ? 'MOMO' : normalizeBankOrWalletCode(params.bank_name ?? 'VCB');
  const cleanAcct = normalizeAccountNumber(params.recipient_account);
  const recipientKey = buildRecipientKey(bankCode, cleanAcct);
  const extraCommunityReports = wallet.community_scam_reports?.[recipientKey] ?? 0;

  const overrides = wallet.admin_intel_overrides ?? {};
  const exactAdminOverride = overrides[recipientKey];
  const fallbackAdminOverride =
    exactAdminOverride ??
    Object.entries(overrides).find(([overrideKey, overrideVal]) => {
      const keyAcct = overrideKey.includes(':') ? overrideKey.split(':')[1] : '';
      const valAcct = overrideVal.account_number
        ? normalizeAccountNumber(overrideVal.account_number)
        : '';
      const sameAccount = (valAcct || keyAcct) === cleanAcct && cleanAcct.length >= 4;
      if (!sameAccount) return false;
      return (
        overrideVal.external_intel_status === 'SIMO_BLACKLIST' ||
        overrideVal.external_intel_status === 'SIMO_WATCHLIST' ||
        (overrideVal.active_scam_reports ?? 0) > 0
      );
    })?.[1];

  const applyOverride = (base: RecipientIntelProfile): RecipientIntelProfile => {
    const ov = exactAdminOverride ?? fallbackAdminOverride;
    if (!ov) {
      return {
        ...base,
        active_scam_reports: base.active_scam_reports + extraCommunityReports,
      };
    }
    const baseReports =
      typeof ov.active_scam_reports === 'number'
        ? ov.active_scam_reports
        : base.active_scam_reports;
    return {
      ...base,
      ...ov,
      bank_or_wallet_code: bankCode,
      account_number: cleanAcct,
      active_scam_reports: baseReports + extraCommunityReports,
    };
  };

  const exactMatch = findRecipientIntel(bankCode, cleanAcct, intelPool);
  if (exactMatch) {
    return applyOverride(exactMatch);
  }

  // Nếu người dùng nhập 1 STK nằm trong danh sách cảnh báo SIMO/Mule mà chọn nhầm ngân hàng trên form demo
  const fallbackAlertMatch = findRecipientIntelByAccountOnly(cleanAcct, intelPool);
  if (
    fallbackAlertMatch &&
    (fallbackAlertMatch.external_intel_status !== 'CLEAN' ||
      fallbackAlertMatch.active_scam_reports > 0)
  ) {
    return applyOverride({
      ...fallbackAlertMatch,
      bank_or_wallet_code: bankCode,
      on_us_cashout_ratio_15m:
        params.channel === 'momo' ? (fallbackAlertMatch.on_us_cashout_ratio_15m ?? 0.92) : null,
      off_us_60m_volume_vnd:
        params.channel === 'bank' ? (fallbackAlertMatch.off_us_60m_volume_vnd ?? 25_000_000) : null,
    });
  }

  // Mặc định cho tài khoản lạ hoàn toàn người dùng tự gõ thử trên Simulator:
  // Nếu có trong Danh bạ điện thoại (khi đã cấp quyền) -> giữ tên gợi nhớ hợp lệ để đối chiếu CoP.
  const matchedPhoneContact =
    params.channel === 'momo'
      ? findPhoneContactByNumber(wallet, params.recipient_account)
      : null;
  const rawLabel = (params.claimed_recipient_label ?? '').trim();
  const looksLikeUpperLegalName = /^[A-ZÀ-ỸĐ\s]{5,40}$/.test(rawLabel);
  const fallbackHolderName = looksLikeUpperLegalName
    ? rawLabel.toUpperCase()
    : matchedPhoneContact
      ? normalizeNoAccent(matchedPhoneContact.name).toUpperCase()
      : 'NGUYEN VAN LA';

  return applyOverride({
    bank_or_wallet_code: bankCode,
    account_number: cleanAcct,
    official_holder_name: fallbackHolderName,
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: matchedPhoneContact ? 365 : 3,
    momo_fan_in_60m: extraCommunityReports > 0 ? 2 : 0,
    on_us_cashout_ratio_15m: params.channel === 'momo' ? 0.0 : null,
    off_us_60m_volume_vnd: params.channel === 'bank' ? 0 : null,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  });
}

export function resolveWalletTrustedKeys(wallet: WalletState): string[] {
  const removed = new Set(wallet.removed_trusted_keys ?? []);
  const fromPhoneContacts = isContactsPermissionGranted(wallet)
    ? (wallet.phone_contacts ?? [])
        .map((contact) => normalizePhoneNumber(contact.phone))
        .filter((phone) => phone.length >= 6)
        .map((phone) => buildRecipientKey('MOMO', phone))
    : [];

  if (wallet.trusted_keys) {
    return Array.from(new Set([...wallet.trusted_keys, ...fromPhoneContacts])).filter(
      (k) => !removed.has(k)
    );
  }

  const fromContacts = wallet.recent_contacts.slice(0, 4).map((c) => {
    const code = c.channel === 'Ví MoMo' ? 'MOMO' : normalizeBankOrWalletCode(c.bank_name ?? 'VCB');
    return buildRecipientKey(code, c.phone_or_account);
  });

  return Array.from(
    new Set([...DEFAULT_USER_TRUSTED_KEYS, ...fromContacts, ...fromPhoneContacts])
  ).filter((k) => !removed.has(k));
}

export function evaluateWalletTransfer(
  wallet: WalletState,
  params: {
    channel: 'momo' | 'bank';
    bank_name?: string;
    recipient_account: string;
    recipient_name?: string;
    amount: number;
    message?: string;
    attached_url?: string | null;
    recipient_intel_override?: RecipientIntelProfile;
  }
): V2EvaluationResult {
  const bankCode =
    params.channel === 'momo' ? 'MOMO' : normalizeBankOrWalletCode(params.bank_name ?? 'VCB');
  const boundary = classifyRecipientPhoneBoundary(wallet, {
    channel: params.channel,
    bank_name: params.bank_name,
    account: params.recipient_account,
  });
  const effectiveAccount =
    params.channel === 'momo' && boundary.normalizedAccount
      ? boundary.normalizedAccount
      : params.recipient_account;

  const intel =
    params.recipient_intel_override ??
    resolveWalletRecipientIntel(wallet, {
      channel: params.channel,
      bank_name: params.bank_name,
      recipient_account: effectiveAccount,
      claimed_recipient_label: params.recipient_name,
    });

  // Trích xuất URL nếu người dùng dán thẳng link vào phần lời nhắn chuyển khoản
  const urlInMessageMatch = (params.message ?? '').match(/https?:\/\/[^\s<>"')]+/i);
  const attachedUrl = params.attached_url ?? (urlInMessageMatch ? urlInMessageMatch[0] : null);
  const isUnknownPhone =
    boundary.isUnknownPhone &&
    !intel.is_verified_merchant &&
    intel.account_holder_type !== 'CORPORATE_MERCHANT';

  return evaluateReceiverCentricV2({
    sender: {
      sender_full_name: wallet.profile.full_name,
      wallet_balance_vnd: wallet.wallet_balance,
      saved_trusted_keys: resolveWalletTrustedKeys(wallet),
    },
    transfer: {
      channel_type: params.channel === 'momo' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
      bank_or_wallet_code: bankCode,
      account_number: effectiveAccount,
      amount_vnd: params.amount,
      claimed_recipient_label: params.recipient_name ?? '',
      message: params.message ?? '',
      attached_url: attachedUrl,
      is_unknown_phone: isUnknownPhone,
      phone_contact_permission_granted: boundary.permissionGranted,
    },
    recipient_intel: intel,
  });
}

export function canConfirmCoolingOff(remainingSeconds: number): boolean {
  return Number.isFinite(remainingSeconds) && remainingSeconds <= 0;
}
