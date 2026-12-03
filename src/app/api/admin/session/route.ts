import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getSessionFromRequest,
  isAllowedAdminRole,
  verifyPasscode,
} from '@/lib/admin/auth';
import { authorize } from '@/lib/mira/rbac';
import { MiraPermission, MiraRole } from '@/types/mira-security';

const ADMIN_PERMISSIONS_TO_CHECK: MiraPermission[] = [
  'tool:lookup_recipient_intel',
  'intel:read_sensitive',
  'intel:write',
  'wallet:read',
  'wallet:write',
  'blacklist:write',
  'audit:read',
  'trace:read_sensitive',
];

function getRoleCapabilities(role: MiraRole): Record<string, boolean> {
  const caps: Record<string, boolean> = {};
  for (const perm of ADMIN_PERMISSIONS_TO_CHECK) {
    caps[perm] = authorize(role, perm).allowed;
  }
  return caps;
}

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    role: session.role,
    expiresAt: session.expiresAt,
    capabilities: getRoleCapabilities(session.role),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { passcode?: string; role?: string; quickAccess?: boolean };
    if (!body.quickAccess) {
      const passcode = String(body.passcode ?? '');
      if (!verifyPasscode(passcode)) {
        return NextResponse.json(
          { ok: false, error: 'Mã truy cập Admin không đúng.' },
          { status: 401 }
        );
      }
    }

    const role: MiraRole = isAllowedAdminRole(body.role) ? body.role : 'security_admin';
    const token = createAdminSessionToken(role);
    const res = NextResponse.json({
      ok: true,
      authenticated: true,
      role,
      capabilities: getRoleCapabilities(role),
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: 'Yêu cầu đăng nhập không hợp lệ.' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Chưa đăng nhập /admin.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { role?: string };
    if (!isAllowedAdminRole(body.role)) {
      return NextResponse.json({ ok: false, error: 'Vai trò không hợp lệ.' }, { status: 400 });
    }

    const token = createAdminSessionToken(body.role);
    const res = NextResponse.json({
      ok: true,
      authenticated: true,
      role: body.role,
      capabilities: getRoleCapabilities(body.role),
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: 'Không thể chuyển vai trò.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
