import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  deserializeDebugScenario,
  isDebugPanelAllowed,
  isDebugRoleAllowed,
  serializeDebugScenario,
} from '@/lib/mira/debug-engine';
import { observability } from '@/lib/mira/observability';
import { MiraDebugFormState, MiraDebugResult } from '@/types/mira-debug';
import { MiraRole } from '@/types/mira-security';

const FIXTURE_RELATIVE_PATH = path.join('docs', 'testResult', 'momo_test.json');

function getFixtureAbsolutePath(): string {
  return path.join(process.cwd(), FIXTURE_RELATIVE_PATH);
}

export async function GET(req: Request) {
  if (!isDebugPanelAllowed()) {
    return NextResponse.json(
      { ok: false, error: 'Scenario file access is disabled in production.' },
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

  try {
    const rawText = await fs.readFile(getFixtureAbsolutePath(), 'utf-8');
    const parsed = JSON.parse(rawText) as unknown;
    const result = deserializeDebugScenario(parsed);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      path: FIXTURE_RELATIVE_PATH,
      scenario: result.scenario,
      form: result.form,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to read docs/testResult/momo_test.json';
    return NextResponse.json({ ok: false, error: msg }, { status: 404 });
  }
}

export async function POST(req: Request) {
  if (!isDebugPanelAllowed()) {
    return NextResponse.json(
      { ok: false, error: 'Scenario file write is disabled in production.' },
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

  try {
    const body = (await req.json()) as {
      form?: MiraDebugFormState;
      lastResult?: MiraDebugResult | null;
      confirmOverwrite?: boolean;
    };

    if (!body.form) {
      return NextResponse.json({ ok: false, error: 'Missing form payload.' }, { status: 400 });
    }

    const filePath = getFixtureAbsolutePath();
    let fileExists = false;
    try {
      await fs.access(filePath);
      fileExists = true;
    } catch {
      fileExists = false;
    }

    if (fileExists && !body.confirmOverwrite) {
      return NextResponse.json(
        {
          ok: false,
          requiresOverwriteConfirmation: true,
          path: FIXTURE_RELATIVE_PATH,
          message: `File ${FIXTURE_RELATIVE_PATH} đã tồn tại. Vui lòng xác nhận ghi đè.`,
        },
        { status: 409 }
      );
    }

    const scenario = serializeDebugScenario(body.form, body.lastResult);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, `${JSON.stringify(scenario, null, 2)}\n`, 'utf-8');

    observability.recordAudit({
      traceId: observability.createId('dbg_save'),
      eventType: 'DEBUG_SCENARIO_SAVED',
      actorRole: role,
      userScopedActorId: 'debug_qa_sandbox',
      metadata: { path: FIXTURE_RELATIVE_PATH, scenarioName: scenario.scenarioName },
    });

    return NextResponse.json({
      ok: true,
      path: FIXTURE_RELATIVE_PATH,
      scenario,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to save docs/testResult/momo_test.json';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
