import { NextResponse } from 'next/server';
import {
  isDebugPanelAllowed,
  isDebugRoleAllowed,
  MIRA_DEBUG_PRESET_LIST,
  runDebugAction,
} from '@/lib/mira/debug-engine';
import { MiraDebugRequestPayload } from '@/types/mira-debug';
import { MiraRole } from '@/types/mira-security';

export async function GET(req: Request) {
  if (!isDebugPanelAllowed()) {
    return NextResponse.json(
      { ok: false, error: 'Debug panel is disabled outside development/test.' },
      { status: 403 }
    );
  }

  const role = (req.headers.get('x-mira-role') as MiraRole | null) ?? 'risk_analyst';
  if (!isDebugRoleAllowed(role)) {
    return NextResponse.json(
      { ok: false, error: `RBAC denied for role "${role}".` },
      { status: 403 }
    );
  }

  return NextResponse.json({
    ok: true,
    presets: MIRA_DEBUG_PRESET_LIST.map((p) => ({
      id: p.id,
      label: p.label,
      category: p.category,
      expected: p.expected,
    })),
  });
}

export async function POST(req: Request) {
  if (!isDebugPanelAllowed()) {
    return NextResponse.json(
      { ok: false, error: 'Debug panel is disabled outside development/test.' },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as Partial<MiraDebugRequestPayload>;
    const headerRole = req.headers.get('x-mira-role') as MiraRole | null;
    const actorRole: MiraRole = headerRole ?? body.actorRole ?? 'risk_analyst';

    if (!isDebugRoleAllowed(actorRole)) {
      return NextResponse.json(
        { ok: false, error: `RBAC denied: role "${actorRole}" cannot execute debug actions.` },
        { status: 403 }
      );
    }

    if (!body.action || !body.form) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields: action and form.' },
        { status: 400 }
      );
    }

    const result = await runDebugAction({
      action: body.action,
      actorRole,
      userScopedActorId: body.userScopedActorId ?? 'debug_qa_sandbox',
      idempotencyKey: body.idempotencyKey,
      form: body.form,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Debug execution failed.';
    const status = msg.startsWith('RBAC denied') ? 403 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
