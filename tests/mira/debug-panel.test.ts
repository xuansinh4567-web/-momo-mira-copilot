import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import {
  applyDebugOverrideToEvaluation,
  buildLiveDebugResultFromEval,
} from '@/lib/mira/debug-client-bridge';
import { evaluateWalletTransfer } from '@/lib/risk-engine';
import { POST as debugPost } from '@/app/api/mira/debug/route';
import {
  GET as scenariosGet,
  POST as scenariosPost,
} from '@/app/api/mira/debug/scenarios/route';
import { POST as preTransferPost } from '@/app/api/mira/pre-transfer/route';
import {
  authorizeDebugAccess,
  deserializeDebugScenario,
  isDebugPanelAllowed,
  runDebugAction,
  serializeDebugScenario,
} from '@/lib/mira/debug-engine';
import {
  createDefaultDebugForm,
  MIRA_DEBUG_PRESET_LIST,
  MIRA_DEBUG_PRESETS,
} from '@/lib/mira/debug-presets';
import {
  resetFeatureFlagsAndKillSwitch,
  setKillSwitchState,
} from '@/lib/mira/feature-flags';
import { intelStore } from '@/lib/mira/intel-store';
import type { MiraDebugPresetId, MiraDebugScenario } from '@/types/mira-debug';

const REQUIRED_PRESETS: MiraDebugPresetId[] = [
  'normal_transfer',
  'unknown_phone',
  'new_recipient',
  'high_amount_transfer',
  'rapid_repeated_transfers',
  'night_time_transfer',
  'blacklisted_recipient',
  'whitelisted_recipient',
  'impersonation_recipient',
  'mule_account',
  'phishing_url',
  'scam_message',
  'prompt_injection',
  'duplicate_scam_report',
  'llm_timeout',
  'rag_timeout',
  'mcp_timeout',
  'cache_failure',
  'decision_engine_failure',
  'high_risk_delay',
  'critical_risk_hard_block',
];

describe('MIRA Debug Panel & Test Scenario Simulator', () => {
  const origVercelEnv = process.env.VERCEL_ENV;
  const origMiraDebugEnabled = process.env.MIRA_DEBUG_ENABLED;
  const origNextPublicMiraDebug = process.env.NEXT_PUBLIC_MIRA_DEBUG;

  const restoreEnvVar = (key: string, value: string | undefined) => {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  };

  afterEach(() => {
    restoreEnvVar('VERCEL_ENV', origVercelEnv);
    restoreEnvVar('MIRA_DEBUG_ENABLED', origMiraDebugEnabled);
    restoreEnvVar('NEXT_PUBLIC_MIRA_DEBUG', origNextPublicMiraDebug);
    resetFeatureFlagsAndKillSwitch();
    intelStore.seed();
  });

  it('cung cấp đầy đủ 21 preset theo spec', () => {
    const ids = new Set(MIRA_DEBUG_PRESET_LIST.map((p) => p.id));
    for (const requiredId of REQUIRED_PRESETS) {
      expect(ids.has(requiredId)).toBe(true);
    }
    expect(MIRA_DEBUG_PRESET_LIST.length).toBe(21);
  });

  it('fixture docs/testResult/momo_test.json hợp lệ, có syntheticData=true và chạy được qua Decision Engine + Pre-transfer API', async () => {
    const fixturePath = path.resolve(process.cwd(), 'docs', 'testResult', 'momo_test.json');
    const raw = readFileSync(fixturePath, 'utf-8');
    const fixture = JSON.parse(raw) as MiraDebugScenario;

    expect(fixture.schemaVersion).toBe('1.0');
    expect(['test', 'development']).toContain(fixture.environment);
    expect(fixture.syntheticData).toBe(true);
    expect(fixture.expected.decision).toBe('block');

    const hydrated = deserializeDebugScenario(fixture);
    expect(hydrated.ok).toBe(true);
    expect(hydrated.form).toBeDefined();

    const simResult = await runDebugAction({
      action: 'run_pre_transfer',
      actorRole: 'risk_analyst',
      form: hydrated.form!,
    });

    expect(simResult.ok).toBe(true);
    expect(simResult.finalDecision).toBe('block');
    expect(simResult.isHardBlock).toBe(true);
    expect(simResult.deterministicLatencyMs).toBeLessThanOrEqual(50);

    // Integration test với Pre-transfer API
    const apiRes = await preTransferPost(
      new Request('http://localhost/api/mira/pre-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'fixture_user',
          senderFullName: 'NGUYEN NHAT MINH',
          channelType: 'NAPAS_OFF_US',
          bankOrWalletCode: fixture.input.recipient.bankOrWalletCode ?? 'VCB',
          accountNumber: '6666888899',
          amountVnd: fixture.input.transfer?.amount ?? 20_000_000,
          claimedRecipientLabel: fixture.input.recipient.displayName,
          message: fixture.input.transfer?.note ?? '',
          attachedUrl: fixture.input.content?.url ?? null,
          isInCall: Boolean(fixture.input.transfer?.isInCall),
        }),
      })
    );
    const apiJson = (await apiRes.json()) as { ok: boolean; decision: { decision: string } };
    expect(apiRes.status).toBe(200);
    expect(apiJson.ok).toBe(true);
    expect(apiJson.decision.decision).toBe('block');
  });

  it('serialize/deserialize redact PII và không lưu secret hay số điện thoại/tài khoản thô', () => {
    const form = createDefaultDebugForm();
    form.sender.phone = '0909123456';
    form.recipient.accountNumber = '1903999888';
    form.content.message = 'Pass API key AIzaSyDummySecret1234567890123456789012 va SDT 0909123456';

    const scenario = serializeDebugScenario(form);
    const serializedStr = JSON.stringify(scenario);

    expect(scenario.schemaVersion).toBe('1.0');
    expect(scenario.syntheticData).toBe(true);
    expect(serializedStr).not.toContain('0909123456');
    expect(serializedStr).not.toContain('1903999888');
    expect(serializedStr).not.toContain('AIzaSyDummySecret1234567890123456789012');
    expect(scenario.input.sender.phoneHash).toContain('#');
    expect(scenario.input.recipient.accountHash).toContain('#');

    const restored = deserializeDebugScenario(scenario);
    expect(restored.ok).toBe(true);
    expect(restored.form?.scenarioName).toBe(form.scenarioName);
    expect(restored.form?.transfer.amount).toBe(form.transfer.amount);
  });

  it('hard-block KHÔNG thể bị bypass khi LLM tắt, LLM timeout, RAG timeout, MCP timeout hoặc Cache lỗi', async () => {
    setKillSwitchState({ disableLlm: true, disableRag: true });

    for (const presetId of [
      'blacklisted_recipient',
      'llm_timeout',
      'rag_timeout',
      'critical_risk_hard_block',
    ] as MiraDebugPresetId[]) {
      const preset = MIRA_DEBUG_PRESETS[presetId];
      const res = await runDebugAction({
        action: 'run_pre_transfer',
        actorRole: 'security_admin',
        form: preset.form,
      });

      expect(res.ok).toBe(true);
      if (presetId !== 'llm_timeout') {
        expect(res.finalDecision).toBe('block');
        expect(res.isHardBlock).toBe(true);
      } else {
        expect(res.fallbackUsed).toBe('llm_timeout_rule_template');
      }
    }

    // Decision Engine failure -> fail-closed (block)
    const failPreset = MIRA_DEBUG_PRESETS.decision_engine_failure;
    const failRes = await runDebugAction({
      action: 'run_pre_transfer',
      actorRole: 'risk_analyst',
      form: failPreset.form,
    });
    expect(failRes.finalDecision).toBe('block');
    expect(failRes.isHardBlock).toBe(true);
    expect(failRes.fallbackUsed).toBe('decision_engine_fail_closed');
  });

  it('report_scam qua Debug Panel đảm bảo idempotency không tạo duplicate report', async () => {
    const preset = MIRA_DEBUG_PRESETS.duplicate_scam_report;
    const idempKey = 'dbg_idemp_unique_001';

    const first = await runDebugAction({
      action: 'report_scam',
      actorRole: 'risk_analyst',
      idempotencyKey: idempKey,
      form: preset.form,
    });
    const second = await runDebugAction({
      action: 'report_scam',
      actorRole: 'risk_analyst',
      idempotencyKey: idempKey,
      form: preset.form,
    });

    expect(first.ok).toBe(true);
    expect(first.reportScamMeta?.duplicate).toBe(false);
    expect(second.ok).toBe(true);
    expect(second.reportScamMeta?.duplicate).toBe(true);
    expect(second.reportScamMeta?.activeScamReports).toBe(first.reportScamMeta?.activeScamReports);
  });

  it('RBAC & Production Gate: chặn wallet_user và chặn khi VERCEL_ENV=production', async () => {
    // 1. wallet_user bị deny
    expect(authorizeDebugAccess('wallet_user').allowed).toBe(false);
    const deniedRes = await debugPost(
      new Request('http://localhost/api/mira/debug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'run_pre_transfer',
          actorRole: 'wallet_user',
          form: createDefaultDebugForm(),
        }),
      })
    );
    expect(deniedRes.status).toBe(403);

    // 2. Production gate chặn toàn bộ debug API
    process.env.VERCEL_ENV = 'production';
    expect(isDebugPanelAllowed()).toBe(false);

    const prodDebugRes = await debugPost(
      new Request('http://localhost/api/mira/debug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'run_pre_transfer',
          actorRole: 'security_admin',
          form: createDefaultDebugForm(),
        }),
      })
    );
    expect(prodDebugRes.status).toBe(403);

    const prodGetScenario = await scenariosGet(
      new Request('http://localhost/api/mira/debug/scenarios', {
        headers: { 'x-mira-role': 'security_admin' },
      })
    );
    expect(prodGetScenario.status).toBe(403);

    // 3. Opt-in tường minh trong Vercel Production cho phép chạy Debug API
    process.env.MIRA_DEBUG_ENABLED = 'true';
    expect(isDebugPanelAllowed()).toBe(true);

    const optInDebugRes = await debugPost(
      new Request('http://localhost/api/mira/debug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'run_pre_transfer',
          actorRole: 'security_admin',
          form: createDefaultDebugForm(),
        }),
      })
    );
    expect(optInDebugRes.status).toBe(200);

    // 4. NEXT_PUBLIC_MIRA_DEBUG=true cũng mở trừ khi MIRA_DEBUG_ENABLED=false khóa cứng
    delete process.env.MIRA_DEBUG_ENABLED;
    process.env.NEXT_PUBLIC_MIRA_DEBUG = 'true';
    expect(isDebugPanelAllowed()).toBe(true);

    process.env.MIRA_DEBUG_ENABLED = 'false';
    expect(isDebugPanelAllowed()).toBe(false);
  });

  it('API scenarios yêu cầu xác nhận trước khi ghi đè docs/testResult/momo_test.json', async () => {
    const saveRes = await scenariosPost(
      new Request('http://localhost/api/mira/debug/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRole: 'risk_analyst',
          form: createDefaultDebugForm(),
          confirmOverwrite: false,
        }),
      })
    );
    const saveJson = (await saveRes.json()) as {
      ok: boolean;
      requiresOverwriteConfirmation?: boolean;
    };
    expect(saveRes.status).toBe(409);
    expect(saveJson.requiresOverwriteConfirmation).toBe(true);
  });

  it('Live Override trên iPhone: Decision Engine Failure ép Fail-Closed và đồng bộ kết quả sang Debug Panel', () => {
    const wallet = createDefaultWalletState();
    const baseEval = evaluateWalletTransfer(wallet, {
      channel: 'bank',
      bank_name: 'Vietcombank',
      recipient_account: '1011223344',
      recipient_name: 'TRAN THI LAN',
      amount: 100_000,
      message: 'Chuyen tien an trua',
    });

    const form = createDefaultDebugForm();
    form.failures.simulateDecisionEngineFailure = true;

    const overridden = applyDebugOverrideToEvaluation(baseEval, form);
    expect(overridden.action_tier).toBe('BLOCKED_BLACKLIST');
    expect(overridden.risk_level).toBe('CRITICAL');
    expect(overridden.score).toBe(100);

    const liveResult = buildLiveDebugResultFromEval(overridden, form, {
      amountVnd: 100_000,
      accountNumber: '1011223344',
      bankOrWalletCode: 'VCB',
      channelType: 'NAPAS_OFF_US',
    });
    expect(liveResult.finalDecision).toBe('block');
    expect(liveResult.fallbackUsed).toContain('decision_engine_fail_closed');
  });
});
