import { NextResponse } from 'next/server';
import { processReportScam } from '@/lib/mira';
import { MiraRole } from '@/types/mira-security';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const actorRole: MiraRole =
      typeof body.actorRole === 'string' ? (body.actorRole as MiraRole) : 'wallet_user';
    const userScopedActorId =
      typeof body.userScopedActorId === 'string' && body.userScopedActorId.trim()
        ? body.userScopedActorId.trim()
        : 'wallet_user_default';
    const bankOrWalletCode =
      typeof body.bankOrWalletCode === 'string' ? body.bankOrWalletCode : 'MOMO';
    const accountNumber =
      typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';

    if (!accountNumber || accountNumber.length < 4) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu số tài khoản hợp lệ.' },
        { status: 400 }
      );
    }

    const result = processReportScam({
      actorRole,
      userScopedActorId,
      bankOrWalletCode,
      accountNumber,
      reasonHint: typeof body.reasonHint === 'string' ? body.reasonHint : undefined,
      idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 403 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Không thể xử lý báo cáo lừa đảo.' },
      { status: 400 }
    );
  }
}
