import {
  MiraIntent,
  MiraRiskLevelLower,
  RouteDecision,
} from '@/types/mira-security';
import { isLlmAllowedByPolicy } from './feature-flags';

export interface RouterInput {
  intent: MiraIntent;
  messageLength: number;
  deterministicConfidence: number;
  riskLevel?: MiraRiskLevelLower;
  latencyBudgetMs?: number;
  hasUrl?: boolean;
  hasAmbiguity?: boolean;
}

/**
 * Model mặc định khi không cấu hình env. gemini-2.5-* đã ngừng cấp cho key mới (Google trả 404),
 * nên mặc định dùng gemini-3.5-flash-lite. Đọc env lúc runtime để đổi model không cần sửa code.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function getSmallModelId(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function getBigModelId(): string {
  return process.env.GEMINI_BIG_MODEL?.trim() || getSmallModelId();
}

/**
 * Deterministic Router: phân loại request trước khi gọi model.
 * Không dùng LLM để quyết định routing critical-path.
 */
export function routeMiraRequest(input: RouterInput): RouteDecision {
  const latencyBudgetMs = input.latencyBudgetMs ?? 3500;
  const estimatedTokens = Math.min(2000, Math.ceil(input.messageLength / 3) + 250);

  // Pre-transfer & report_scam critical path: NEVER block on LLM
  if (input.intent === 'pre_transfer_check' || input.intent === 'report_scam') {
    return {
      intent: input.intent,
      target: 'NO_LLM_RULE_ONLY',
      modelId: null,
      complexity: 'low',
      confidence: 1,
      estimatedTokens: 0,
      latencyBudgetMs: Math.min(latencyBudgetMs, 50),
      reason: 'Critical-path giao dịch dùng 100% Deterministic Decision Engine.',
      requiresRag: false,
    };
  }

  // Nếu LLM bị tắt qua kill-switch hoặc feature flag -> Rule fallback
  if (!isLlmAllowedByPolicy()) {
    return {
      intent: input.intent,
      target: 'RULE_FALLBACK',
      modelId: null,
      complexity: 'low',
      confidence: input.deterministicConfidence,
      estimatedTokens: 0,
      latencyBudgetMs: 50,
      reason: 'LLM disabled by feature flag or kill-switch.',
      requiresRag: false,
    };
  }

  // Nếu budget quá thấp (< 400ms) -> không gọi LLM
  if (latencyBudgetMs < 400) {
    return {
      intent: input.intent,
      target: 'NO_LLM_RULE_ONLY',
      modelId: null,
      complexity: 'low',
      confidence: input.deterministicConfidence,
      estimatedTokens: 0,
      latencyBudgetMs,
      reason: 'Latency budget < 400ms, ưu tiên rule engine.',
      requiresRag: false,
    };
  }

  // Nếu rule engine đã rất chắc chắn (>= 0.92) cho scan đơn giản và không có ambiguity
  if (
    (input.intent === 'scan_url' || input.intent === 'scan_account') &&
    input.deterministicConfidence >= 0.92 &&
    !input.hasAmbiguity
  ) {
    return {
      intent: input.intent,
      target: 'NO_LLM_RULE_ONLY',
      modelId: null,
      complexity: 'low',
      confidence: input.deterministicConfidence,
      estimatedTokens: 0,
      latencyBudgetMs: 50,
      reason: 'Rule engine đã đủ bằng chứng xác thực (>= 0.92).',
      requiresRag: true,
    };
  }

  // Câu hỏi phức tạp, ambiguity cao, hoặc scan message nhiều ngữ cảnh -> Big Model
  if (
    input.hasAmbiguity ||
    input.messageLength > 500 ||
    (input.riskLevel === 'high' && input.deterministicConfidence < 0.75)
  ) {
    return {
      intent: input.intent,
      target: 'BIG_MODEL',
      modelId: getBigModelId(),
      complexity: 'high',
      confidence: input.deterministicConfidence,
      estimatedTokens,
      latencyBudgetMs,
      reason: 'Ngữ cảnh phức tạp hoặc độ mơ hồ cao, dùng model lớn để diễn giải.',
      requiresRag: true,
    };
  }

  // Mặc định: Small cheap model cho FAQ, tóm tắt ngắn, giải thích thông thường
  return {
    intent: input.intent,
    target: 'SMALL_MODEL',
    modelId: getSmallModelId(),
    complexity: 'medium',
    confidence: input.deterministicConfidence,
    estimatedTokens,
    latencyBudgetMs,
    reason: `Dùng small model (${getSmallModelId()}) để giải thích ngắn gọn kèm RAG.`,
    requiresRag: true,
  };
}
