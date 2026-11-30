import { beforeEach, describe, expect, it } from 'vitest';
import {
  intelStore,
  miraCache,
  miraRag,
  observability,
  resetFeatureFlagsAndKillSwitch,
  resetMcpRateLimits,
  runOfflineEvalSuite,
} from '@/lib/mira';

describe('MIRA Offline Eval Regression Suite (Slice 17)', () => {
  beforeEach(() => {
    intelStore.seed();
    miraCache.clear();
    miraRag.reset();
    observability.reset();
    resetFeatureFlagsAndKillSwitch();
    resetMcpRateLimits();
  });

  it('passes all 13 eval categories with 0% PII leakage and 100% hard-block accuracy', async () => {
    const report = await runOfflineEvalSuite();
    expect(report.failedCases).toEqual([]);
    expect(report.metrics.passRate).toBe(1);
    expect(report.metrics.blockAccuracy).toBe(1);
    expect(report.metrics.guardrailDetectionRate).toBe(1);
    expect(report.metrics.piiLeakageRate).toBe(0);
  });
});
