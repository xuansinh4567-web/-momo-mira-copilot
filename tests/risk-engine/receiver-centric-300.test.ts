import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateReceiverCentricV2 } from '@/lib/risk-engine';
import { V2EvaluationInput } from '@/types/mira';

interface BenchmarkScenario extends V2EvaluationInput {
  id: string;
  scenario_group: string;
  description_vi: string;
  ground_truth: 'LEGITIMATE' | 'SCAM';
  expected_enterprise_action: 'ALLOW_SMOOTHLY' | 'WARN_USER' | 'HOLD_OR_BLOCK';
}

function loadSuite(relPath: string): BenchmarkScenario[] {
  const fullPath = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as BenchmarkScenario[];
}

describe('MIRA V2.2 Hardened — 300 Real-World & Adversarial Scenarios', () => {
  const batch1 = loadSuite('tests/benchmark_batch1_100/all_100_cases.json');
  const batch2 = loadSuite('tests/fraud_stress_test_100/all_100_cases.json');
  const batch3 = loadSuite('tests/adversarial_self_test_100/all_100_adversarial.json');

  it('Batch 1 (100 ca tiếng Việt có dấu): 50/50 Hợp pháp mượt mà & 50/50 Lừa đảo bị bắt >= 65', () => {
    expect(batch1).toHaveLength(100);
    for (const tc of batch1) {
      const res = evaluateReceiverCentricV2(tc);
      expect(res.latency_ms).toBeLessThanOrEqual(15);
      if (tc.ground_truth === 'LEGITIMATE') {
        expect(
          res.benchmark_action,
          `[Batch1 Legit ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBe('ALLOW_SMOOTHLY');
      } else {
        expect(
          res.score,
          `[Batch1 Scam ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBeGreaterThanOrEqual(65);
      }
    }
  });

  it('Batch 2 (100 ca chuyển khoản NAPAS không dấu): 50/50 Hợp pháp mượt mà & 50/50 Lừa đảo bị bắt >= 65', () => {
    expect(batch2).toHaveLength(100);
    for (const tc of batch2) {
      const res = evaluateReceiverCentricV2(tc);
      expect(res.latency_ms).toBeLessThanOrEqual(15);
      if (tc.ground_truth === 'LEGITIMATE') {
        expect(
          res.benchmark_action,
          `[Batch2 Legit ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBe('ALLOW_SMOOTHLY');
      } else {
        expect(
          res.score,
          `[Batch2 Scam ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBeGreaterThanOrEqual(65);
      }
    }
  });

  it('Batch 3 (100 ca Tự phản biện Éo le nhất — Lách chữ, Trùng tên thật, ATO, Punycode): 50/50 Sạch & 50/50 Scam', () => {
    expect(batch3).toHaveLength(100);
    for (const tc of batch3) {
      const res = evaluateReceiverCentricV2(tc);
      expect(res.latency_ms).toBeLessThanOrEqual(15);
      if (tc.ground_truth === 'LEGITIMATE') {
        expect(
          res.benchmark_action,
          `[Batch3 Legit ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBe('ALLOW_SMOOTHLY');
      } else {
        expect(
          res.score,
          `[Batch3 Scam ${tc.id} - ${tc.scenario_group}] ${tc.description_vi}`
        ).toBeGreaterThanOrEqual(65);
      }
    }
  });
});
