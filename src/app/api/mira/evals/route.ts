import { NextResponse } from 'next/server';
import { authorize, observability, runOfflineEvalSuite } from '@/lib/mira';
import { MiraRole } from '@/types/mira-security';

export async function GET(req: Request) {
  const roleHeader = (req.headers.get('x-mira-role') ?? 'wallet_user') as MiraRole;
  const auth = authorize(roleHeader, 'eval:run');
  if (!auth.allowed) {
    return NextResponse.json({ ok: false, error: auth.reason }, { status: 403 });
  }

  const report = await runOfflineEvalSuite();
  const metrics = observability.getMetrics();
  return NextResponse.json({ ok: true, report, metrics });
}
