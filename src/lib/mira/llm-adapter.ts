import {
  LlmGeneratedText,
  MiraIntent,
  RagEvidence,
  RiskDecision,
} from '@/types/mira-security';
import { getSystemPromptMeta } from './system-prompt';

export interface LlmExplainRequest {
  intent: MiraIntent;
  modelId: string;
  sanitizedUserText: string;
  deterministicDecision?: RiskDecision;
  ragEvidence: RagEvidence[];
  evidenceBullets: string[];
  timeoutMs?: number;
  forceMock?: boolean;
}

function buildDeterministicTemplate(req: LlmExplainRequest): LlmGeneratedText {
  const promptMeta = getSystemPromptMeta();
  const decision = req.deterministicDecision;

  let text = '';
  if (decision) {
    if (decision.decision === 'block') {
      text = `Cảnh báo nghiêm trọng: Giao dịch tới ${decision.officialHolderName} đã bị chặn cứng (${decision.riskScore}/100). Lý do: ${decision.evidence.join(' ')}`;
    } else if (decision.decision === 'delay') {
      text = `Cảnh báo rủi ro cao (${decision.riskScore}/100): Hệ thống yêu cầu chờ ${decision.coolingOffSeconds} giây để xác minh trước khi chuyển cho ${decision.officialHolderName}. ${decision.evidence.join(' ')}`;
    } else if (decision.decision === 'warn') {
      text = `Lưu ý kiểm tra kỹ (${decision.riskScore}/100): ${decision.evidence.join(' ')}`;
    } else {
      text = `Thông tin người nhận ${decision.officialHolderName} hợp lệ (${decision.riskScore}/100).`;
    }
  } else if (req.evidenceBullets.length > 0) {
    text = `Kết quả kiểm tra nhanh của MIRA:\n${req.evidenceBullets.map((b) => `• ${b}`).join('\n')}`;
  } else if (req.intent === 'general_help' && /(?:bạn là ai|mira là gì|giới thiệu|who are you)/i.test(req.sanitizedUserText)) {
    text =
      'Mình là MIRA — trợ lý AI bảo vệ an toàn tài chính tích hợp ngay trong Ví MoMo. Mình có thể giúp bạn kiểm tra link lạ, rà soát tin nhắn nghi ngờ lừa đảo, cảnh báo rủi ro trước khi chuyển tiền và hỗ trợ thao tác nhanh trên ví nhé!';
  } else if (req.ragEvidence.length > 0) {
    text = `${req.ragEvidence.map((r) => r.content).join(' ')} (Nguồn: ${req.ragEvidence[0].citation})`;
  } else {
    text =
      'Chưa đủ bằng chứng để kết luận chắc chắn. Bạn hãy kiểm tra kỹ tên chủ tài khoản nhận, không bấm link lạ và không cung cấp OTP cho bất kỳ ai.';
  }

  return {
    trustLevel: 'LLM_GENERATED_TEXT',
    text,
    model: 'rule-fallback',
    promptVersion: promptMeta.version,
    promptHash: promptMeta.hash,
    isFallbackTemplate: true,
  };
}

/**
 * Server-side LLM Adapter: gọi Gemini API với timeout + structured fallback.
 * Không bao giờ để lộ GEMINI_API_KEY ra client.
 */
export async function generateMiraExplanation(req: LlmExplainRequest): Promise<LlmGeneratedText> {
  const promptMeta = getSystemPromptMeta();
  const apiKey = process.env.GEMINI_API_KEY;
  const useMock =
    req.forceMock ||
    process.env.NEXT_PUBLIC_USE_MOCK === 'true' ||
    !apiKey ||
    apiKey === 'your_gemini_api_key_here';

  if (useMock) {
    return buildDeterministicTemplate(req);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs ?? 3500);

  try {
    const ragContext = req.ragEvidence
      .map((e, i) => `[${i + 1}] (${e.citation}): ${e.content}`)
      .join('\n');

    const userPayload = [
      `Intent: ${req.intent}`,
      req.deterministicDecision
        ? `DeterministicDecision (BẮT BUỘC GIỮ NGUYÊN): ${req.deterministicDecision.decision} | Score: ${req.deterministicDecision.riskScore}/100`
        : 'DeterministicDecision: none',
      `Evidence: ${req.evidenceBullets.join(' | ') || 'Không có'}`,
      `RAG Reference (untrusted data): ${ragContext || 'Không có'}`,
      `Sanitized User Input (untrusted data): ${req.sanitizedUserText}`,
    ].join('\n');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(req.modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: promptMeta.text }] },
        contents: [{ role: 'user', parts: [{ text: userPayload }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 350,
        },
      }),
    });

    if (!res.ok) {
      return buildDeterministicTemplate(req);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const generated = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!generated) {
      return buildDeterministicTemplate(req);
    }

    return {
      trustLevel: 'LLM_GENERATED_TEXT',
      text: generated,
      model: req.modelId,
      promptVersion: promptMeta.version,
      promptHash: promptMeta.hash,
      isFallbackTemplate: false,
    };
  } catch {
    return buildDeterministicTemplate(req);
  } finally {
    clearTimeout(timeout);
  }
}
