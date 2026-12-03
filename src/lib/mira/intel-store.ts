import {
  buildRecipientKey,
  DEFAULT_USER_TRUSTED_KEYS,
  normalizeAccountNumber,
  normalizeBankOrWalletCode,
  SEED_RECIPIENT_INTEL,
} from '@/lib/db/seed-data';
import {
  BlacklistEntry,
  RecipientIntel,
  WhitelistEntry,
} from '@/types/mira-security';
import { RecipientIntelProfile } from '@/types/mira';

class InMemoryIntelStore {
  private intelMap = new Map<string, RecipientIntel>();
  private blacklistMap = new Map<string, BlacklistEntry>();
  private whitelistMap = new Map<string, Set<string>>();
  private idempotencyReportKeys = new Map<string, { reportId: string; createdAt: string }>();

  constructor() {
    this.seed();
  }

  seed(): void {
    this.intelMap.clear();
    this.blacklistMap.clear();
    this.whitelistMap.clear();
    this.idempotencyReportKeys.clear();

    const now = new Date().toISOString();
    for (const profile of SEED_RECIPIENT_INTEL) {
      const key = buildRecipientKey(profile.bank_or_wallet_code, profile.account_number);
      this.intelMap.set(key, {
        ...profile,
        recipient_key: key,
        trustLevel: 'TRUSTED_INTERNAL_DATA',
        updated_at: now,
      });

      if (profile.external_intel_status === 'SIMO_BLACKLIST') {
        this.blacklistMap.set(key, {
          recipient_key: key,
          bank_or_wallet_code: normalizeBankOrWalletCode(profile.bank_or_wallet_code),
          account_number: normalizeAccountNumber(profile.account_number),
          reason: profile.scam_archetype_hint ?? 'SIMO_BLACKLIST',
          source: 'SIMO_BLACKLIST',
          created_at: now,
          active: true,
        });
      }
    }

    const defaultSet = new Set(DEFAULT_USER_TRUSTED_KEYS);
    this.whitelistMap.set('default_user', defaultSet);
  }

  lookupRecipient(
    bankOrWalletCode: string,
    accountNumber: string,
    claimedLabel?: string
  ): RecipientIntel {
    const bankCode = normalizeBankOrWalletCode(bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(accountNumber);
    const key = buildRecipientKey(bankCode, cleanAcct);

    const exact = this.intelMap.get(key);
    if (exact) {
      return { ...exact };
    }

    // Fallback: tìm theo STK nếu trùng STK cảnh báo SIMO/Mule khác kênh
    for (const entry of this.intelMap.values()) {
      if (
        entry.account_number === cleanAcct &&
        (entry.external_intel_status !== 'CLEAN' || entry.active_scam_reports > 0)
      ) {
        return {
          ...entry,
          bank_or_wallet_code: bankCode,
          recipient_key: key,
        };
      }
    }

    const rawLabel = (claimedLabel ?? '').trim();
    const looksLikeUpperLegalName = /^[A-ZÀ-ỸĐ\s]{5,40}$/.test(rawLabel);

    return {
      recipient_key: key,
      bank_or_wallet_code: bankCode,
      account_number: cleanAcct,
      official_holder_name: looksLikeUpperLegalName ? rawLabel.toUpperCase() : 'NGUYEN VAN LA',
      account_holder_type: 'INDIVIDUAL',
      is_verified_merchant: false,
      external_intel_status: 'CLEAN',
      momo_tenure_or_first_seen_days: 3,
      momo_fan_in_60m: 0,
      on_us_cashout_ratio_15m: bankCode === 'MOMO' ? 0 : null,
      off_us_60m_volume_vnd: bankCode !== 'MOMO' ? 0 : null,
      active_scam_reports: 0,
      scam_archetype_hint: null,
      trustLevel: 'TRUSTED_INTERNAL_DATA',
      updated_at: new Date().toISOString(),
    };
  }

  checkBlacklist(bankOrWalletCode: string, accountNumber: string): BlacklistEntry | null {
    const key = buildRecipientKey(bankOrWalletCode, accountNumber);
    const entry = this.blacklistMap.get(key);
    if (entry && entry.active) {
      return { ...entry };
    }
    // Check account number collision across blacklisted entries
    const cleanAcct = normalizeAccountNumber(accountNumber);
    for (const item of this.blacklistMap.values()) {
      if (item.active && item.account_number === cleanAcct) {
        return { ...item };
      }
    }
    return null;
  }

  addBlacklistEntry(entry: Omit<BlacklistEntry, 'recipient_key' | 'created_at' | 'active'>): BlacklistEntry {
    const bankCode = normalizeBankOrWalletCode(entry.bank_or_wallet_code);
    const cleanAcct = normalizeAccountNumber(entry.account_number);
    const key = buildRecipientKey(bankCode, cleanAcct);
    const now = new Date().toISOString();

    const record: BlacklistEntry = {
      recipient_key: key,
      bank_or_wallet_code: bankCode,
      account_number: cleanAcct,
      reason: entry.reason,
      source: entry.source,
      created_at: now,
      active: true,
    };
    this.blacklistMap.set(key, record);

    const existing = this.intelMap.get(key);
    if (existing) {
      this.intelMap.set(key, {
        ...existing,
        external_intel_status: 'SIMO_BLACKLIST',
        updated_at: now,
      });
    } else {
      this.intelMap.set(key, {
        recipient_key: key,
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        official_holder_name: 'BLACKLISTED_ACCOUNT',
        account_holder_type: 'INDIVIDUAL',
        is_verified_merchant: false,
        external_intel_status: 'SIMO_BLACKLIST',
        momo_tenure_or_first_seen_days: 1,
        momo_fan_in_60m: 10,
        on_us_cashout_ratio_15m: bankCode === 'MOMO' ? 0.99 : null,
        off_us_60m_volume_vnd: bankCode !== 'MOMO' ? 100_000_000 : null,
        active_scam_reports: 5,
        scam_archetype_hint: entry.reason,
        trustLevel: 'TRUSTED_INTERNAL_DATA',
        updated_at: now,
      });
    }
    return record;
  }

  checkWhitelist(
    userScopedActorId: string,
    bankOrWalletCode: string,
    accountNumber: string,
    extraTrustedKeys: string[] = []
  ): WhitelistEntry | null {
    const key = buildRecipientKey(bankOrWalletCode, accountNumber);
    const userSet = this.whitelistMap.get(userScopedActorId);
    const normalizedExtra = extraTrustedKeys.map((k) => {
      const [b, a] = k.split(':');
      return buildRecipientKey(b ?? 'MOMO', a ?? '');
    });

    if (userSet?.has(key) || normalizedExtra.includes(key)) {
      return {
        user_scoped_actor_id: userScopedActorId,
        recipient_key: key,
        label: 'Trusted Contact',
        verified: true,
        created_at: new Date().toISOString(),
      };
    }

    const intel = this.intelMap.get(key);
    if (intel?.is_verified_merchant) {
      return {
        user_scoped_actor_id: userScopedActorId,
        recipient_key: key,
        label: intel.official_holder_name,
        verified: true,
        created_at: intel.updated_at,
      };
    }
    return null;
  }

  hasIdempotencyKey(key: string): { reportId: string; createdAt: string } | null {
    return this.idempotencyReportKeys.get(key) ?? null;
  }

  recordScamReport(params: {
    idempotencyKey: string;
    reportId: string;
    bankOrWalletCode: string;
    accountNumber: string;
    reasonHint?: string;
  }): { duplicate: boolean; recipientIntel: RecipientIntel } {
    const existingIdemp = this.idempotencyReportKeys.get(params.idempotencyKey);
    const bankCode = normalizeBankOrWalletCode(params.bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(params.accountNumber);
    const recipientKey = buildRecipientKey(bankCode, cleanAcct);

    if (existingIdemp) {
      return {
        duplicate: true,
        recipientIntel: this.lookupRecipient(bankCode, cleanAcct),
      };
    }

    const now = new Date().toISOString();
    this.idempotencyReportKeys.set(params.idempotencyKey, {
      reportId: params.reportId,
      createdAt: now,
    });

    const current = this.lookupRecipient(bankCode, cleanAcct);
    const nextReports = current.active_scam_reports + 1;
    const nextStatus =
      nextReports >= 5
        ? 'SIMO_BLACKLIST'
        : nextReports >= 2 && current.external_intel_status === 'CLEAN'
          ? 'SIMO_WATCHLIST'
          : current.external_intel_status;

    const updated: RecipientIntel = {
      ...current,
      active_scam_reports: nextReports,
      external_intel_status: nextStatus,
      scam_archetype_hint: params.reasonHint ?? current.scam_archetype_hint ?? 'CROWD_SCAM_REPORT',
      updated_at: now,
    };
    this.intelMap.set(recipientKey, updated);

    if (nextStatus === 'SIMO_BLACKLIST') {
      this.blacklistMap.set(recipientKey, {
        recipient_key: recipientKey,
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        reason: 'Auto-escalated from crowd scam reports (>= 5)',
        source: 'CROWD_ESCALATION',
        created_at: now,
        active: true,
      });
    }

    return {
      duplicate: false,
      recipientIntel: updated,
    };
  }

  getAllIntelProfiles(): RecipientIntelProfile[] {
    return Array.from(this.intelMap.values());
  }

  listAllIntel(): RecipientIntel[] {
    return Array.from(this.intelMap.values()).map((item) => ({ ...item }));
  }

  upsertRecipientIntel(
    input: Partial<RecipientIntelProfile> & {
      bank_or_wallet_code: string;
      account_number: string;
    }
  ): RecipientIntel {
    const bankCode = normalizeBankOrWalletCode(input.bank_or_wallet_code);
    const cleanAcct = normalizeAccountNumber(input.account_number);
    const key = buildRecipientKey(bankCode, cleanAcct);
    const now = new Date().toISOString();
    const existing = this.intelMap.get(key) ?? this.lookupRecipient(bankCode, cleanAcct);

    const updated: RecipientIntel = {
      ...existing,
      ...input,
      bank_or_wallet_code: bankCode,
      account_number: cleanAcct,
      recipient_key: key,
      trustLevel: 'TRUSTED_INTERNAL_DATA',
      updated_at: now,
    };

    this.intelMap.set(key, updated);

    if (updated.external_intel_status === 'SIMO_BLACKLIST') {
      this.blacklistMap.set(key, {
        recipient_key: key,
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        reason: updated.scam_archetype_hint ?? 'ADMIN_BLACKLIST',
        source: 'ADMIN',
        created_at: now,
        active: true,
      });
    } else if (this.blacklistMap.has(key)) {
      const currentBl = this.blacklistMap.get(key)!;
      this.blacklistMap.set(key, { ...currentBl, active: false });
    }

    return { ...updated };
  }

  listBlacklist(): BlacklistEntry[] {
    return Array.from(this.blacklistMap.values())
      .filter((item) => item.active)
      .map((item) => ({ ...item }));
  }

  removeBlacklistEntry(bankOrWalletCode: string, accountNumber: string): boolean {
    const bankCode = normalizeBankOrWalletCode(bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(accountNumber);
    const key = buildRecipientKey(bankCode, cleanAcct);
    const existing = this.blacklistMap.get(key);
    if (!existing || !existing.active) return false;

    this.blacklistMap.set(key, { ...existing, active: false });
    const intel = this.intelMap.get(key);
    if (intel && intel.external_intel_status === 'SIMO_BLACKLIST') {
      this.intelMap.set(key, {
        ...intel,
        external_intel_status: 'CLEAN',
        updated_at: new Date().toISOString(),
      });
    }
    return true;
  }

  listWhitelist(userScopedActorId = 'default_user'): WhitelistEntry[] {
    const userSet = this.whitelistMap.get(userScopedActorId);
    if (!userSet) return [];
    const now = new Date().toISOString();
    return Array.from(userSet).map((key) => ({
      user_scoped_actor_id: userScopedActorId,
      recipient_key: key,
      label: this.intelMap.get(key)?.official_holder_name ?? 'Trusted Contact',
      verified: true,
      created_at: now,
    }));
  }

  addWhitelistEntry(
    userScopedActorId: string,
    bankOrWalletCode: string,
    accountNumber: string
  ): WhitelistEntry {
    const bankCode = normalizeBankOrWalletCode(bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(accountNumber);
    const key = buildRecipientKey(bankCode, cleanAcct);
    let userSet = this.whitelistMap.get(userScopedActorId);
    if (!userSet) {
      userSet = new Set<string>();
      this.whitelistMap.set(userScopedActorId, userSet);
    }
    userSet.add(key);
    return {
      user_scoped_actor_id: userScopedActorId,
      recipient_key: key,
      label: this.intelMap.get(key)?.official_holder_name ?? 'Trusted Contact',
      verified: true,
      created_at: new Date().toISOString(),
    };
  }

  removeWhitelistEntry(
    userScopedActorId: string,
    bankOrWalletCode: string,
    accountNumber: string
  ): boolean {
    const bankCode = normalizeBankOrWalletCode(bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(accountNumber);
    const key = buildRecipientKey(bankCode, cleanAcct);
    const userSet = this.whitelistMap.get(userScopedActorId);
    if (!userSet) return false;
    return userSet.delete(key);
  }

  resolveScamReport(
    bankOrWalletCode: string,
    accountNumber: string,
    resolution: 'ESCALATE_BLACKLIST' | 'MARK_WATCHLIST' | 'DISMISS'
  ): RecipientIntel | null {
    const bankCode = normalizeBankOrWalletCode(bankOrWalletCode);
    const cleanAcct = normalizeAccountNumber(accountNumber);
    const key = buildRecipientKey(bankCode, cleanAcct);
    const current = this.intelMap.get(key) ?? this.lookupRecipient(bankCode, cleanAcct);

    const now = new Date().toISOString();
    if (resolution === 'ESCALATE_BLACKLIST') {
      this.addBlacklistEntry({
        bank_or_wallet_code: bankCode,
        account_number: cleanAcct,
        reason: current.scam_archetype_hint ?? 'ADMIN_ESCALATED_SCAM_REPORT',
        source: 'ADMIN',
      });
      return { ...this.intelMap.get(key)! };
    }

    const updated: RecipientIntel = {
      ...current,
      external_intel_status: resolution === 'MARK_WATCHLIST' ? 'SIMO_WATCHLIST' : 'CLEAN',
      active_scam_reports: resolution === 'DISMISS' ? 0 : current.active_scam_reports,
      updated_at: now,
    };
    this.intelMap.set(key, updated);
    return { ...updated };
  }
}

const globalForMira = globalThis as typeof globalThis & {
  __miraIntelStore?: InMemoryIntelStore;
};

export const intelStore =
  globalForMira.__miraIntelStore ?? (globalForMira.__miraIntelStore = new InMemoryIntelStore());
