import { FeatureFlagConfig, KillSwitchState } from '@/types/mira-security';

const DEFAULT_FLAGS: FeatureFlagConfig = {
  llmExplanationEnabled: true,
  ragEnabled: true,
  cacheEnabled: true,
  onlineEvalShadowMode: false,
  llmCanaryPercent: 100,
};

const DEFAULT_KILL_SWITCH: KillSwitchState = {
  emergencySafeMode: false,
  disableLlm: false,
  disableRag: false,
  updatedAt: new Date(0).toISOString(),
};

let currentFlags: FeatureFlagConfig = { ...DEFAULT_FLAGS };
let currentKillSwitch: KillSwitchState = { ...DEFAULT_KILL_SWITCH };

export function getFeatureFlags(): FeatureFlagConfig {
  return { ...currentFlags };
}

export function updateFeatureFlags(patch: Partial<FeatureFlagConfig>): FeatureFlagConfig {
  currentFlags = {
    ...currentFlags,
    ...patch,
    llmCanaryPercent:
      patch.llmCanaryPercent !== undefined
        ? Math.max(0, Math.min(100, patch.llmCanaryPercent))
        : currentFlags.llmCanaryPercent,
  };
  return getFeatureFlags();
}

export function getKillSwitchState(): KillSwitchState {
  return { ...currentKillSwitch };
}

/**
 * Kill-switch chỉ được tắt LLM/RAG hoặc bật chế độ an toàn khẩn cấp.
 * Tuyệt đối KHÔNG bao giờ tắt Deterministic Decision Engine hay Hard-Block.
 */
export function setKillSwitchState(patch: Partial<KillSwitchState>): KillSwitchState {
  currentKillSwitch = {
    ...currentKillSwitch,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  return getKillSwitchState();
}

export function resetFeatureFlagsAndKillSwitch(): void {
  currentFlags = { ...DEFAULT_FLAGS };
  currentKillSwitch = { ...DEFAULT_KILL_SWITCH };
}

export function isLlmAllowedByPolicy(): boolean {
  if (currentKillSwitch.emergencySafeMode || currentKillSwitch.disableLlm) {
    return false;
  }
  return currentFlags.llmExplanationEnabled;
}

export function isRagAllowedByPolicy(): boolean {
  if (currentKillSwitch.emergencySafeMode || currentKillSwitch.disableRag) {
    return false;
  }
  return currentFlags.ragEnabled;
}
