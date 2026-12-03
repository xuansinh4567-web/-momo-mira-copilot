import {
  buildRecipientKey,
  normalizeAccountNumber,
  normalizeBankOrWalletCode,
} from '@/lib/db/seed-data';
import type { AdminIntelView } from '@/lib/admin/auth';
import type { AccountHolderType, ExternalIntelStatus } from '@/types/mira';
import type { BlacklistEntry, WhitelistEntry } from '@/types/mira-security';
import type { AdminIntelOverride, WalletState } from '@/types/wallet';

export interface AdminIntelViewsBundle {
  intel: AdminIntelView[];
  blacklist: BlacklistEntry[];
  whitelist: WhitelistEntry[];
  scamReports: AdminIntelView[];
}

export interface AdminListActionPayload {
  action?:
    | 'add_blacklist'
    | 'remove_blacklist'
    | 'add_whitelist'
    | 'remove_whitelist'
    | 'resolve_report';
  bank_or_wallet_code?: string;
  account_number?: string;
  reason?: string;
  resolution?: 'ESCALATE_BLACKLIST' | 'MARK_WATCHLIST' | 'DISMISS';
}

export interface AdminIntelPatchPayload {
  bank_or_wallet_code: string;
  account_number: string;
  official_holder_name?: string;
  account_holder_type?: AccountHolderType;
  is_verified_merchant?: boolean;
  external_intel_status?: ExternalIntelStatus;
  momo_tenure_or_first_seen_days?: number;
  momo_fan_in_60m?: number;
  on_us_cashout_ratio_15m?: number | null;
  off_us_60m_volume_vnd?: number | null;
  active_scam_reports?: number;
  scam_archetype_hint?: string | null;
}

export function applyAdminIntelPatchToWallet(
  wallet: WalletState,
  patch: AdminIntelPatchPayload
): WalletState {
  const bankCode = normalizeBankOrWalletCode(patch.bank_or_wallet_code);
  const cleanAcct = normalizeAccountNumber(patch.account_number);
  const key = buildRecipientKey(bankCode, cleanAcct);
  const prevOverrides = wallet.admin_intel_overrides ?? {};
  const existing = prevOverrides[key] ?? {};
  const nextOverride: AdminIntelOverride = {
    ...existing,
    bank_or_wallet_code: bankCode,
    account_number: cleanAcct,
    ...(patch.official_holder_name !== undefined
      ? { official_holder_name: patch.official_holder_name }
      : {}),
    ...(patch.account_holder_type !== undefined
      ? { account_holder_type: patch.account_holder_type }
      : {}),
    ...(patch.is_verified_merchant !== undefined
      ? { is_verified_merchant: patch.is_verified_merchant }
      : {}),
    ...(patch.external_intel_status !== undefined
      ? { external_intel_status: patch.external_intel_status }
      : {}),
    ...(patch.momo_tenure_or_first_seen_days !== undefined
      ? { momo_tenure_or_first_seen_days: patch.momo_tenure_or_first_seen_days }
      : {}),
    ...(patch.momo_fan_in_60m !== undefined ? { momo_fan_in_60m: patch.momo_fan_in_60m } : {}),
    ...(patch.on_us_cashout_ratio_15m !== undefined
      ? { on_us_cashout_ratio_15m: patch.on_us_cashout_ratio_15m }
      : {}),
    ...(patch.off_us_60m_volume_vnd !== undefined
      ? { off_us_60m_volume_vnd: patch.off_us_60m_volume_vnd }
      : {}),
    ...(patch.active_scam_reports !== undefined
      ? { active_scam_reports: patch.active_scam_reports }
      : {}),
    ...(patch.scam_archetype_hint !== undefined
      ? { scam_archetype_hint: patch.scam_archetype_hint }
      : {}),
    updated_at: new Date().toISOString(),
  };

  const nextReports = { ...(wallet.community_scam_reports ?? {}) };
  if (patch.active_scam_reports === 0) {
    delete nextReports[key];
  }

  return {
    ...wallet,
    community_scam_reports: nextReports,
    admin_intel_overrides: {
      ...prevOverrides,
      [key]: nextOverride,
    },
  };
}

export function applyAdminListActionToWallet(
  wallet: WalletState,
  payload: AdminListActionPayload
): WalletState {
  if (!payload.action || !payload.bank_or_wallet_code || !payload.account_number) {
    return wallet;
  }

  const bankCode = normalizeBankOrWalletCode(payload.bank_or_wallet_code);
  const cleanAcct = normalizeAccountNumber(payload.account_number);
  const key = buildRecipientKey(bankCode, cleanAcct);
  const now = new Date().toISOString();
  const prevOverrides = wallet.admin_intel_overrides ?? {};
  const existing = prevOverrides[key] ?? {};
  const nextReports = { ...(wallet.community_scam_reports ?? {}) };

  if (payload.action === 'add_blacklist') {
    const reason = payload.reason?.trim() || 'ADMIN_MANUAL_BLACKLIST';
    return {
      ...wallet,
      admin_intel_overrides: {
        ...prevOverrides,
        [key]: {
          ...existing,
          bank_or_wallet_code: bankCode,
          account_number: cleanAcct,
          external_intel_status: 'SIMO_BLACKLIST',
          scam_archetype_hint: reason,
          blacklist_reason: reason,
          updated_at: now,
        },
      },
    };
  }

  if (payload.action === 'remove_blacklist') {
    return {
      ...wallet,
      admin_intel_overrides: {
        ...prevOverrides,
        [key]: {
          ...existing,
          bank_or_wallet_code: bankCode,
          account_number: cleanAcct,
          external_intel_status: 'CLEAN',
          blacklist_reason: undefined,
          updated_at: now,
        },
      },
    };
  }

  if (payload.action === 'add_whitelist') {
    const currentTrusted = wallet.trusted_keys ?? [];
    const nextTrusted = Array.from(new Set([...currentTrusted, key]));
    const nextRemoved = (wallet.removed_trusted_keys ?? []).filter((k) => k !== key);
    return {
      ...wallet,
      trusted_keys: nextTrusted,
      removed_trusted_keys: nextRemoved,
    };
  }

  if (payload.action === 'remove_whitelist') {
    const nextTrusted = wallet.trusted_keys
      ? wallet.trusted_keys.filter((k) => k !== key)
      : undefined;
    const nextRemoved = Array.from(new Set([...(wallet.removed_trusted_keys ?? []), key]));
    return {
      ...wallet,
      trusted_keys: nextTrusted,
      removed_trusted_keys: nextRemoved,
    };
  }

  if (payload.action === 'resolve_report') {
    const resolution = payload.resolution ?? 'MARK_WATCHLIST';
    if (resolution === 'ESCALATE_BLACKLIST') {
      const reason = existing.scam_archetype_hint ?? 'ADMIN_ESCALATED_SCAM_REPORT';
      return {
        ...wallet,
        admin_intel_overrides: {
          ...prevOverrides,
          [key]: {
            ...existing,
            bank_or_wallet_code: bankCode,
            account_number: cleanAcct,
            external_intel_status: 'SIMO_BLACKLIST',
            scam_archetype_hint: reason,
            blacklist_reason: reason,
            updated_at: now,
          },
        },
      };
    }

    if (resolution === 'DISMISS') {
      delete nextReports[key];
      return {
        ...wallet,
        community_scam_reports: nextReports,
        admin_intel_overrides: {
          ...prevOverrides,
          [key]: {
            ...existing,
            bank_or_wallet_code: bankCode,
            account_number: cleanAcct,
            external_intel_status: 'CLEAN',
            active_scam_reports: 0,
            blacklist_reason: undefined,
            updated_at: now,
          },
        },
      };
    }

    return {
      ...wallet,
      admin_intel_overrides: {
        ...prevOverrides,
        [key]: {
          ...existing,
          bank_or_wallet_code: bankCode,
          account_number: cleanAcct,
          external_intel_status: 'SIMO_WATCHLIST',
          updated_at: now,
        },
      },
    };
  }

  return wallet;
}

/**
 * Hợp nhất trạng thái đồng bộ trình duyệt (từ /app và các thao tác Admin gần nhất)
 * vào danh sách hiển thị của AdminConsole — đảm bảo 2-Way Sync chạy mượt 100%
 * cả trên Vercel Serverless (không bị mất trạng thái khi cold-start lambda khác).
 */
export function mergeWalletSyncIntoAdminViews(
  base: AdminIntelViewsBundle,
  wallet: WalletState
): AdminIntelViewsBundle {
  const intelMap = new Map<string, AdminIntelView>();
  for (const item of base.intel) {
    intelMap.set(item.recipient_key, { ...item });
  }

  const blacklistMap = new Map<string, BlacklistEntry>();
  for (const entry of base.blacklist) {
    blacklistMap.set(entry.recipient_key, { ...entry });
  }

  const whitelistMap = new Map<string, WhitelistEntry>();
  for (const entry of base.whitelist) {
    whitelistMap.set(entry.recipient_key, { ...entry });
  }

  const now = new Date().toISOString();

  // 1. Áp dụng các ghi đè từ Admin lưu cục bộ (Blacklist / Watchlist / Clean / Profile)
  for (const [key, ov] of Object.entries(wallet.admin_intel_overrides ?? {})) {
    const [rawBank = 'MOMO', rawAcct = ''] = key.split(':');
    const bankCode = normalizeBankOrWalletCode(ov.bank_or_wallet_code ?? rawBank);
    const cleanAcct = normalizeAccountNumber(ov.account_number ?? rawAcct);
    if (!cleanAcct) continue;

    const existing = intelMap.get(key);
    const mergedItem: AdminIntelView = existing
      ? {
          ...existing,
          ...(ov.official_holder_name !== undefined
            ? { official_holder_name: ov.official_holder_name }
            : {}),
          ...(ov.account_holder_type !== undefined
            ? { account_holder_type: ov.account_holder_type }
            : {}),
          ...(ov.is_verified_merchant !== undefined
            ? { is_verified_merchant: ov.is_verified_merchant }
            : {}),
          ...(ov.external_intel_status !== undefined
            ? { external_intel_status: ov.external_intel_status }
            : {}),
          ...(ov.momo_tenure_or_first_seen_days !== undefined
            ? { momo_tenure_or_first_seen_days: ov.momo_tenure_or_first_seen_days }
            : {}),
          ...(ov.momo_fan_in_60m !== undefined ? { momo_fan_in_60m: ov.momo_fan_in_60m } : {}),
          ...(ov.on_us_cashout_ratio_15m !== undefined
            ? { on_us_cashout_ratio_15m: ov.on_us_cashout_ratio_15m }
            : {}),
          ...(ov.off_us_60m_volume_vnd !== undefined
            ? { off_us_60m_volume_vnd: ov.off_us_60m_volume_vnd }
            : {}),
          ...(ov.active_scam_reports !== undefined
            ? { active_scam_reports: ov.active_scam_reports }
            : {}),
          ...(ov.scam_archetype_hint !== undefined
            ? { scam_archetype_hint: ov.scam_archetype_hint }
            : {}),
          updated_at: ov.updated_at ?? existing.updated_at,
        }
      : {
          trustLevel: 'TRUSTED_INTERNAL_DATA',
          recipient_key: key,
          bank_or_wallet_code: bankCode,
          account_number: cleanAcct,
          official_holder_name: ov.official_holder_name ?? 'UNKNOWN ACCOUNT',
          account_holder_type: ov.account_holder_type ?? 'INDIVIDUAL',
          is_verified_merchant: ov.is_verified_merchant ?? false,
          external_intel_status: ov.external_intel_status ?? 'CLEAN',
          momo_tenure_or_first_seen_days: ov.momo_tenure_or_first_seen_days ?? 0,
          momo_fan_in_60m: ov.momo_fan_in_60m ?? 0,
          on_us_cashout_ratio_15m: ov.on_us_cashout_ratio_15m ?? null,
          off_us_60m_volume_vnd: ov.off_us_60m_volume_vnd ?? null,
          active_scam_reports: ov.active_scam_reports ?? 0,
          scam_archetype_hint: ov.scam_archetype_hint ?? null,
          updated_at: ov.updated_at ?? now,
          sensitive_masked: false,
        };

    intelMap.set(key, mergedItem);

    if (ov.external_intel_status === 'SIMO_BLACKLIST') {
      blacklistMap.set(key, {
        recipient_key: key,
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        reason: ov.blacklist_reason ?? ov.scam_archetype_hint ?? 'ADMIN_MANUAL_BLACKLIST',
        source: 'ADMIN',
        created_at: ov.updated_at ?? now,
        active: true,
      });
    } else if (ov.external_intel_status === 'CLEAN') {
      blacklistMap.delete(key);
    }
  }

  // 2. Hợp nhất báo cáo lừa đảo mới từ Ví (/app -> /admin)
  for (const [key, localCount] of Object.entries(wallet.community_scam_reports ?? {})) {
    if (!localCount || localCount <= 0) continue;
    const [rawBank = 'MOMO', rawAcct = ''] = key.split(':');
    const bankCode = normalizeBankOrWalletCode(rawBank);
    const cleanAcct = normalizeAccountNumber(rawAcct);
    if (!cleanAcct) continue;

    const existing = intelMap.get(key);
    if (existing) {
      const mergedReports = Math.max(existing.active_scam_reports, localCount);
      const nextStatus: ExternalIntelStatus =
        existing.external_intel_status === 'SIMO_BLACKLIST'
          ? 'SIMO_BLACKLIST'
          : mergedReports >= 2
            ? 'SIMO_WATCHLIST'
            : existing.external_intel_status;
      intelMap.set(key, {
        ...existing,
        active_scam_reports: mergedReports,
        external_intel_status: nextStatus,
        scam_archetype_hint: existing.scam_archetype_hint ?? 'Báo cáo lừa đảo từ Ví MoMo (/app)',
      });
    } else {
      intelMap.set(key, {
        trustLevel: 'TRUSTED_INTERNAL_DATA',
        recipient_key: key,
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        official_holder_name: 'TÀI KHOẢN BỊ BÁO CÁO',
        account_holder_type: 'INDIVIDUAL',
        is_verified_merchant: false,
        external_intel_status: localCount >= 2 ? 'SIMO_WATCHLIST' : 'CLEAN',
        momo_tenure_or_first_seen_days: 3,
        momo_fan_in_60m: localCount,
        on_us_cashout_ratio_15m: bankCode === 'MOMO' ? 0 : null,
        off_us_60m_volume_vnd: bankCode === 'MOMO' ? null : 0,
        active_scam_reports: localCount,
        scam_archetype_hint: 'Báo cáo lừa đảo từ Ví MoMo (/app)',
        updated_at: now,
        sensitive_masked: false,
      });
    }
  }

  // 3. Hợp nhất Whitelist thêm / gỡ từ Admin
  for (const key of wallet.trusted_keys ?? []) {
    if (!whitelistMap.has(key)) {
      whitelistMap.set(key, {
        user_scoped_actor_id: 'default_user',
        recipient_key: key,
        label: 'Admin Whitelist',
        verified: true,
        created_at: now,
      });
    }
  }
  for (const key of wallet.removed_trusted_keys ?? []) {
    whitelistMap.delete(key);
  }

  const intel = Array.from(intelMap.values());
  const scamReports = intel.filter(
    (item) => item.active_scam_reports > 0 || item.external_intel_status === 'SIMO_WATCHLIST'
  );

  return {
    intel,
    blacklist: Array.from(blacklistMap.values()),
    whitelist: Array.from(whitelistMap.values()),
    scamReports,
  };
}
