import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/admin/auth';
import { observability } from '@/lib/mira/observability';

export async function GET(req: NextRequest) {
  const gate = await requireAdminSession(req, 'audit:read');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  return NextResponse.json({
    ok: true,
    role: gate.session.role,
    auditLogs: observability.getAuditLogs(100).slice().reverse(),
    traces: observability.getRecentTraces(50).slice().reverse(),
    metrics: observability.getMetrics(),
  });
}
