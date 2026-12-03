import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { authorize } from '@/lib/mira/rbac';
import { observability } from '@/lib/mira/observability';
import { MiraPermission, MiraRole, RecipientIntel } from '@/types/mira-security';
import { WalletState } from '@/types/wallet';

export const ADMIN_COOKIE_NAME = 'mira_admin_session';
export const ALLOWED_ADMIN_ROLES: readonly MiraRole[] = [
  'security_admin',
  'risk_analyst',
  'support_agent',
];

export interface AdminSession {
  role: MiraRole;
  issuedAt: number;
  expiresAt: number;
}

export function getAdminPasscode(): string {
  return process.env.MIRA_ADMIN_PASSCODE?.trim() || 'MIRA-ADMIN-2026';
}

function getSigningSecret(): string {
  return process.env.MIRA_ADMIN_SESSION_SECRET?.trim() || `mira-secret:${getAdminPasscode()}`;
}

export function isAllowedAdminRole(role: string | null | undefined): role is MiraRole {
  return Boolean(role && ALLOWED_ADMIN_ROLES.includes(role as MiraRole));
}

export function verifyPasscode(candidate: string): boolean {
  const expected = getAdminPasscode();
  const a = Buffer.from(candidate.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function signPayload(payloadB64: string): string {
  return createHmac('sha256', getSigningSecret()).update(payloadB64).digest('base64url');
}

export function createAdminSessionToken(role: MiraRole, ttlMs = 8 * 60 * 60 * 1000): string {
  const now = Date.now();
  const session: AdminSession = {
    role,
    issuedAt: now,
    exp: now + ttlMs,
    expiresAt: now + ttlMs,
  } as AdminSession & { exp: number };
  const payloadB64 = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminSession | null {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.', 2);
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AdminSession;
    if (!isAllowedAdminRole(parsed.role)) return null;
    if (typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(req?: NextRequest): Promise<AdminSession | null> {
  if (req) {
    const headerPasscode = req.headers.get('x-admin-passcode');
    const headerRole = req.headers.get('x-mira-role');
    if (headerPasscode && verifyPasscode(headerPasscode)) {
      const role = isAllowedAdminRole(headerRole) ? headerRole : 'security_admin';
      return {
        role,
        issuedAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      };
    }
    const cookieToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    return verifyAdminSessionToken(cookieToken);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export async function requireAdminSession(
  req: NextRequest,
  requiredPermission?: MiraPermission
): Promise<
  | { ok: true; session: AdminSession }
  | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: 'Chưa đăng nhập cổng quản trị /admin hoặc phiên làm việc đã hết hạn.',
    };
  }

  if (requiredPermission) {
    const auth = authorize(session.role, requiredPermission);
    if (!auth.allowed) {
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'RBAC_DENIED',
        actorRole: session.role,
        userScopedActorId: `admin:${session.role}`,
        metadata: {
          permission: requiredPermission,
          path: req.nextUrl.pathname,
        },
      });
      return {
        ok: false,
        status: 403,
        error: `Vai trò "${session.role}" không có quyền "${requiredPermission}".`,
      };
    }
  }

  return { ok: true, session };
}

export interface AdminIntelView extends Omit<
  RecipientIntel,
  | 'momo_tenure_or_first_seen_days'
  | 'momo_fan_in_60m'
  | 'on_us_cashout_ratio_15m'
  | 'off_us_60m_volume_vnd'
> {
  momo_tenure_or_first_seen_days: number | null;
  momo_fan_in_60m: number | null;
  on_us_cashout_ratio_15m: number | null;
  off_us_60m_volume_vnd: number | null;
  sensitive_masked: boolean;
}

export function presentIntelForRole(intel: RecipientIntel, role: MiraRole): AdminIntelView {
  const canReadSensitive = authorize(role, 'intel:read_sensitive').allowed;
  if (canReadSensitive) {
    return {
      ...intel,
      momo_tenure_or_first_seen_days: intel.momo_tenure_or_first_seen_days ?? null,
      momo_fan_in_60m: intel.momo_fan_in_60m ?? null,
      on_us_cashout_ratio_15m: intel.on_us_cashout_ratio_15m ?? null,
      off_us_60m_volume_vnd: intel.off_us_60m_volume_vnd ?? null,
      sensitive_masked: false,
    };
  }

  return {
    ...intel,
    momo_tenure_or_first_seen_days: null,
    momo_fan_in_60m: null,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: null,
    scam_archetype_hint: intel.scam_archetype_hint ? 'RESTRICTED' : null,
    sensitive_masked: true,
  };
}

export interface AdminWalletView {
  profile: {
    id: string;
    full_name: string;
    phone: string;
    verified_ekyc: boolean;
    tier_label: string;
  };
  wallet_balance: number | null;
  lucky_bag_balance: number | null;
  momo_xu: number | null;
  masked: boolean;
  transactions_count: number;
}

export function presentWalletForRole(wallet: WalletState, role: MiraRole): AdminWalletView {
  const canSeeBalance = authorize(role, 'intel:read_sensitive').allowed;
  if (canSeeBalance) {
    return {
      profile: { ...wallet.profile },
      wallet_balance: wallet.wallet_balance,
      lucky_bag_balance: wallet.lucky_bag_balance,
      momo_xu: wallet.momo_xu ?? null,
      masked: false,
      transactions_count: wallet.transactions.length,
    };
  }

  return {
    profile: { ...wallet.profile },
    wallet_balance: null,
    lucky_bag_balance: null,
    momo_xu: null,
    masked: true,
    transactions_count: wallet.transactions.length,
  };
}
