import { NextRequest, NextResponse } from 'next/server';
import { presentWalletForRole, requireAdminSession } from '@/lib/admin/auth';
import { walletMirror } from '@/lib/admin/wallet-mirror';
import { observability } from '@/lib/mira/observability';
import { WalletState } from '@/types/wallet';

export async function GET(req: NextRequest) {
  const gate = await requireAdminSession(req, 'wallet:read');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  return NextResponse.json({
    ok: true,
    role: gate.session.role,
    wallet: presentWalletForRole(walletMirror.getState(), gate.session.role),
  });
}

export async function POST(req: NextRequest) {
  const gate = await requireAdminSession(req, 'wallet:read');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  try {
    const body = (await req.json()) as Partial<WalletState>;
    const synced = walletMirror.syncFromClient(body);
    return NextResponse.json({
      ok: true,
      wallet: presentWalletForRole(synced, gate.session.role),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Không thể đồng bộ dữ liệu ví từ trình duyệt.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAdminSession(req, 'wallet:write');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  try {
    const body = (await req.json()) as {
      wallet_balance?: number;
      lucky_bag_balance?: number;
      momo_xu?: number;
      verified_ekyc?: boolean;
      tier_label?: string;
      full_name?: string;
    };

    const before = walletMirror.getState();
    const after = walletMirror.updateFromAdmin(body);

    observability.recordAudit({
      traceId: observability.createId('adm'),
      eventType: 'ADMIN_WALLET_UPDATED',
      actorRole: gate.session.role,
      userScopedActorId: `admin:${gate.session.role}`,
      metadata: {
        balanceBefore: before.wallet_balance,
        balanceAfter: after.wallet_balance,
        luckyBagBefore: before.lucky_bag_balance,
        luckyBagAfter: after.lucky_bag_balance,
        ekycBefore: before.profile.verified_ekyc,
        ekycAfter: after.profile.verified_ekyc,
      },
    });

    return NextResponse.json({
      ok: true,
      wallet: presentWalletForRole(after, gate.session.role),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Không thể cập nhật thông tin ví.' },
      { status: 400 }
    );
  }
}
