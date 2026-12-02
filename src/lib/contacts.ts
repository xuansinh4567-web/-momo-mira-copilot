import {
  buildRecipientKey,
  DEFAULT_USER_TRUSTED_KEYS,
  normalizeAccountNumber,
  normalizeBankOrWalletCode,
} from '@/lib/db/seed-data';
import type { PhoneContact, RecentContact, WalletState } from '@/types/wallet';

export type RecipientContactBoundaryStatus =
  | 'IN_PHONE_CONTACTS'
  | 'IN_RECENT_OR_TRUSTED'
  | 'UNKNOWN_PHONE'
  | 'PERMISSION_REQUIRED'
  | 'BANK_ACCOUNT_NOT_PHONE';

export interface RecipientPhoneClassification {
  status: RecipientContactBoundaryStatus;
  isUnknownPhone: boolean;
  permissionGranted: boolean;
  normalizedAccount: string;
  matchedPhoneContact: PhoneContact | null;
  matchedRecentContact: RecentContact | null;
}

/**
 * Chuẩn hóa số điện thoại Việt Nam (bỏ khoảng trắng/gạch nối, đổi +84/84 đầu thành 0).
 */
export function normalizePhoneNumber(raw: string): string {
  const digits = String(raw ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+84') && digits.length >= 11) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`;
  }
  return digits.replace(/\+/g, '');
}

export function isPhoneLikeNumber(raw: string): boolean {
  const normalized = normalizePhoneNumber(raw);
  return /^0\d{8,10}$/.test(normalized);
}

export function isContactsPermissionGranted(wallet: WalletState): boolean {
  return wallet.contacts_permission_status === 'granted';
}

export function findPhoneContactByNumber(
  wallet: WalletState,
  phone: string
): PhoneContact | null {
  if (!isContactsPermissionGranted(wallet)) {
    return null;
  }
  const target = normalizePhoneNumber(phone);
  if (!target) return null;
  return (
    (wallet.phone_contacts ?? []).find(
      (contact) => normalizePhoneNumber(contact.phone) === target
    ) ?? null
  );
}

export function getContactInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Xác định ranh giới "Số điện thoại lạ" khi chuyển tiền qua Ví MoMo dựa trên
 * Danh bạ điện thoại (`phone_contacts` khi đã cấp quyền) và lịch sử chuyển khoản (`recent_contacts` / `trusted_keys`).
 */
export function classifyRecipientPhoneBoundary(
  wallet: WalletState,
  params: {
    channel: 'momo' | 'bank';
    bank_name?: string;
    account: string;
  }
): RecipientPhoneClassification {
  const permissionGranted = isContactsPermissionGranted(wallet);
  const rawAcct = params.account ?? '';
  const normalizedAccount =
    params.channel === 'momo'
      ? normalizePhoneNumber(rawAcct)
      : normalizeAccountNumber(rawAcct);

  if (params.channel === 'bank') {
    const bankCode = normalizeBankOrWalletCode(params.bank_name ?? 'VCB');
    const bankKey = buildRecipientKey(bankCode, normalizeAccountNumber(rawAcct));
    const matchedRecent =
      wallet.recent_contacts.find(
        (c) =>
          c.channel === 'Ngân hàng' &&
          normalizeAccountNumber(c.phone_or_account) === normalizeAccountNumber(rawAcct)
      ) ?? null;
    const trustedPool = new Set([...(wallet.trusted_keys ?? []), ...DEFAULT_USER_TRUSTED_KEYS]);
    if (matchedRecent || trustedPool.has(bankKey)) {
      return {
        status: 'IN_RECENT_OR_TRUSTED',
        isUnknownPhone: false,
        permissionGranted,
        normalizedAccount,
        matchedPhoneContact: null,
        matchedRecentContact: matchedRecent,
      };
    }
    return {
      status: 'BANK_ACCOUNT_NOT_PHONE',
      isUnknownPhone: false,
      permissionGranted,
      normalizedAccount,
      matchedPhoneContact: null,
      matchedRecentContact: null,
    };
  }

  const matchedPhoneContact = findPhoneContactByNumber(wallet, rawAcct);
  if (matchedPhoneContact) {
    return {
      status: 'IN_PHONE_CONTACTS',
      isUnknownPhone: false,
      permissionGranted,
      normalizedAccount,
      matchedPhoneContact,
      matchedRecentContact: null,
    };
  }

  const matchedRecentContact =
    wallet.recent_contacts.find(
      (c) =>
        c.channel === 'Ví MoMo' &&
        normalizePhoneNumber(c.phone_or_account) === normalizedAccount
    ) ?? null;
  const momoKey = buildRecipientKey('MOMO', normalizedAccount);
  const trustedPool = new Set([...(wallet.trusted_keys ?? []), ...DEFAULT_USER_TRUSTED_KEYS]);

  if (matchedRecentContact || trustedPool.has(momoKey)) {
    return {
      status: 'IN_RECENT_OR_TRUSTED',
      isUnknownPhone: false,
      permissionGranted,
      normalizedAccount,
      matchedPhoneContact: null,
      matchedRecentContact,
    };
  }

  return {
    status: permissionGranted ? 'UNKNOWN_PHONE' : 'PERMISSION_REQUIRED',
    isUnknownPhone: true,
    permissionGranted,
    normalizedAccount,
    matchedPhoneContact: null,
    matchedRecentContact: null,
  };
}

/**
 * Chuyển danh bạ điện thoại sang định dạng RecentContact để dùng chung trong bộ chọn / tìm kiếm giọng nói
 * (chỉ trả về dữ liệu khi MoMo đã được cấp quyền đọc Danh bạ).
 */
export function getReadablePhoneContactsAsRecent(wallet: WalletState): RecentContact[] {
  if (!isContactsPermissionGranted(wallet)) {
    return [];
  }
  return (wallet.phone_contacts ?? []).map((contact) => ({
    id: contact.id,
    name: contact.name,
    phone_or_account: normalizePhoneNumber(contact.phone) || contact.phone,
    channel: 'Ví MoMo' as const,
    avatar_bg: contact.avatar_color ? `${contact.avatar_color} text-white` : 'bg-sky-500 text-white',
    initials: getContactInitials(contact.name),
  }));
}
