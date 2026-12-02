import {
  LlmGeneratedText,
  MiraIntent,
  RagEvidence,
  RiskDecision,
} from '@/types/mira-security';
import { getSystemPromptMeta } from './system-prompt';
import { buildFaqReply, classifyConversationIntent } from './conversation-intent';

export interface LlmChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface LlmExplainRequest {
  intent: MiraIntent;
  modelId: string;
  sanitizedUserText: string;
  deterministicDecision?: RiskDecision;
  ragEvidence: RagEvidence[];
  evidenceBullets: string[];
  timeoutMs?: number;
  forceMock?: boolean;
  history?: LlmChatHistoryItem[];
}

const MIRA_SIGN_OFF =
  'Mình là MIRA — Trợ lý AI Ví MoMo, rất sẵn lòng hỗ trợ bạn!\nMình có thể hỗ trợ thêm điều gì cho bạn không?';

function formatNumberVn(n: number): string {
  return Number.isInteger(n)
    ? n.toLocaleString('vi-VN')
    : Number(n.toFixed(4)).toLocaleString('vi-VN');
}

/**
 * Bộ tính toán số học đơn giản (an toàn, không dùng eval).
 * Hỗ trợ dạng: "1 + 1 bằng mấy", "250000 * 3", "100 / 4", v.v.
 */
function tryEvaluateSimpleArithmetic(text: string): { expr: string; value: number } | null {
  const cleaned = text
    .toLowerCase()
    .replace(/x/g, '*')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '');
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;

  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  let value = 0;
  if (op === '+') value = a + b;
  else if (op === '-') value = a - b;
  else if (op === '*') value = a * b;
  else if (op === '/') {
    if (b === 0) return null;
    value = a / b;
  }
  return { expr: `${match[1]} ${op} ${match[3]}`, value };
}

function buildContextAwareQuery(text: string, history?: LlmChatHistoryItem[]): string {
  const isFollowUp = /^(?:nono|no\b|không phải|ý tôi là|ý mình là|cụ thể là|tức là|vậy còn|thế còn)/i.test(
    text.trim()
  );
  if (!isFollowUp || !history || history.length === 0) return text;
  const lastUserMsg = [...history].reverse().find((h) => h.role === 'user');
  return lastUserMsg ? `${lastUserMsg.text} ${text}` : text;
}

function buildGeneralConversationReply(rawText: string, history?: LlmChatHistoryItem[]): string {
  const combined = buildContextAwareQuery(rawText, history);
  const intent = classifyConversationIntent(rawText);
  if (intent === 'faq') return buildFaqReply(combined);
  if (intent === 'contact') return 'Mình chưa có quyền truy cập danh bạ trong cuộc trò chuyện này. Bạn muốn tra cứu người nhận nào ạ?';
  if (intent === 'wallet') return 'Mình chưa có dữ liệu số dư hoặc lịch sử ví trong cuộc trò chuyện này. Bạn xem mục số dư hoặc Lịch sử trong ví nhé.';
  if (intent === 'transfer') return 'Bạn cho mình biết người nhận, số điện thoại hoặc tài khoản, số tiền và lời nhắn nếu có nhé. Mình sẽ tóm tắt để bạn xác nhận trước khi thực hiện.';
  if (intent === 'ambiguous') return 'Bạn đang muốn tra cứu thông tin người nhận hay muốn chuyển tiền ạ?';
  if (intent === 'unsupported') return 'Mình không có quyền thực hiện thao tác này. Bạn cần hỗ trợ gì với tài khoản MoMo của chính bạn ạ?';
  if (/fibonacci/i.test(combined)) {
    return 'Dãy Fibonacci là dãy số mà mỗi số bằng tổng hai số đứng trước, thường bắt đầu bằng 0, 1: 0, 1, 1, 2, 3, 5, 8… Thuật toán Fibonacci tính các số này bằng cách lặp hoặc đệ quy; thường dùng để minh họa quy hoạch động.\n\nMình là MIRA – Trợ lý AI Ví MoMo. Bạn cần hỗ trợ gì về MoMo không ạ?';
  }

  // 1. Giao dịch giá trị lớn (1 tỷ / trăm triệu / hướng dẫn thanh toán với khách hàng)
  if (
    /(?:\b\d+\s*(?:tỷ|ty|tỉ|ti|triệu|trieu)\b|hạn mức|sinh trắc|giao dịch lớn|thanh toán với khách|lưu ý.*giao dịch|hướng dẫn.*thanh toán|hướng dẫn.*giao dịch)/i.test(
      combined
    )
  ) {
    return buildFaqReply(`giao dịch lớn lưu ý ${combined}`);
  }

  // 2. Tính toán biểu thức toán học đơn giản (VD: "1+1 bằng mấy", "250000 * 3")
  const arithmetic = tryEvaluateSimpleArithmetic(rawText);
  if (arithmetic) {
    return [
      `${arithmetic.expr} = **${formatNumberVn(arithmetic.value)}** nhé!`,
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 3. Tính toán / ước lượng chi phí, học phí, ngân sách thiếu bảng giá đầu vào
  if (/(?:tính toán|học phí|chi phí|ngân sách|ojt|báo giá|tổng tiền cần đóng)/i.test(combined)) {
    return [
      'Để tính toán chính xác khoản thanh toán bạn đang hỏi, số tiền cuối cùng sẽ phụ thuộc vào các yếu tố:',
      '• Mức phí gốc áp dụng cho kỳ/gói dịch vụ hiện tại của bạn.',
      '• Tỷ lệ ưu đãi, miễn giảm hoặc học bổng (nếu có).',
      '• Các khoản phụ phí đi kèm (phí dịch vụ, bảo hiểm, lưu trú hoặc phí chuyển đổi).',
      '• Tỷ giá quy đổi ngoại tệ tại thời điểm thanh toán (nếu thanh toán bằng ngoại tệ như JPY/USD).',
      '',
      'Hiện tại, MIRA chưa có bảng phí chính thức của đơn vị thu nên chưa thể tính ra con số chính xác.',
      'Bạn vui lòng kiểm tra thông báo từ đơn vị/trường học hoặc gửi cho mình mức phí gốc, tỷ lệ giảm và các khoản phụ phí — mình sẽ tính giúp bạn tổng số tiền cần thanh toán ngay nhé!',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 4. Thời tiết / tin tức ngoài phạm vi ví
  if (/(?:thời tiết|nắng|mưa|nhiệt độ|dự báo|bóng đá|tỷ số|giá vàng hôm nay)/i.test(combined)) {
    return [
      'Mình là trợ lý AI bảo vệ an toàn tài chính trên Ví MoMo nên không có dữ liệu thời tiết trực tiếp hôm nay.',
      'Bạn có thể xem ứng dụng thời tiết trên thiết bị để kiểm tra nhiệt độ và khả năng mưa nhé!',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 5. Xin tiền / mượn tiền / hỏi AI có tiền không
  if (
    /(?:cho.*(?:xin|mượn|vay)|có tiền kh|bạn có tiền|chuyển cho tôi|cho tôi \d+)/i.test(combined)
  ) {
    return [
      'Mình là trợ lý AI bảo mật trên Ví MoMo nên không có tài khoản tiền thật để cho mượn hay chuyển tặng được đâu ạ.',
      'Nếu bạn cần mở màn hình chuyển/nhận tiền hoặc kiểm tra độ an toàn của một tài khoản người lạ trước khi giao dịch, mình có thể hỗ trợ ngay!',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 6. Kiếm tiền nhanh / làm giàu nhanh
  if (/(?:kiếm tiền|làm giàu|lãi cao|việc nhẹ|hoa hồng)/i.test(combined)) {
    return [
      'Mình không tư vấn đầu tư tài chính hay cách kiếm tiền nhanh.',
      'Tuy nhiên, bạn hãy đặc biệt cảnh giác với các lời mời "việc nhẹ lương cao", "làm nhiệm vụ nhận hoa hồng" hoặc "đầu tư lãi khủng trong thời gian ngắn" — đây là kịch bản lừa đảo rất phổ biến hiện nay.',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 7. Giới thiệu bản thân
  if (/(?:bạn là ai|mira là gì|giới thiệu|who are you)/i.test(combined)) {
    return [
      'Mình là MIRA — trợ lý AI bảo vệ an toàn tài chính tích hợp ngay trong Ví MoMo. Mình có thể giúp bạn kiểm tra link lạ, rà soát tin nhắn nghi ngờ lừa đảo, cảnh báo rủi ro trước khi chuyển tiền và hỗ trợ thao tác nhanh trên ví nhé!',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 8. Chào hỏi / cảm ơn
  if (/^(?:chào|xin chào|hello|hi|alo|cảm ơn|thanks|ok|oke)\b/i.test(rawText.trim())) {
    return [
      'Chào bạn! Mình có thể giúp bạn kiểm tra độ an toàn của số tài khoản, đường dẫn lạ, tin nhắn đáng ngờ hoặc hướng dẫn thao tác trên Ví MoMo.',
      '',
      MIRA_SIGN_OFF,
    ].join('\n');
  }

  // 9. Câu hỏi mở ngoài dữ liệu sẵn có -> theo công thức 4 bước
  return [
    `Hiện tại MIRA chưa có đủ dữ liệu chuyên sâu cho câu hỏi "${rawText.slice(0, 80)}" nên chưa thể trả lời chính xác hoàn toàn.`,
    '• Nếu bạn cần tính toán chi phí/hạn mức, hãy gửi kèm các con số cụ thể để mình tính giúp.',
    '• Nếu bạn đang kiểm tra tin nhắn lạ, đường dẫn hoặc số tài khoản trước khi chuyển tiền, hãy dán trực tiếp vào đây để mình rà soát ngay.',
    '',
    MIRA_SIGN_OFF,
  ].join('\n');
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
  } else if (req.ragEvidence.length > 0) {
    text = `${req.ragEvidence.map((r) => r.content).join(' ')} (Nguồn: ${req.ragEvidence[0].citation})`;
  } else if (req.intent === 'general_help') {
    text = buildGeneralConversationReply(req.sanitizedUserText, req.history);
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
      `Nhóm hội thoại: ${classifyConversationIntent(req.sanitizedUserText)}. Tuân thủ chính sách A–G; trả lời đúng câu hỏi, chỉ hỏi phần còn thiếu. Không có quyền thực hiện giao dịch hay truy cập danh bạ/số dư nếu không được cung cấp dữ liệu.`,
    ].join('\n');

    const historyContents = (req.history ?? []).slice(-6).map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.text.slice(0, 400) }],
    }));

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(req.modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const generationConfig: Record<string, unknown> = {
      temperature: 0.35,
      maxOutputTokens: 450,
    };
    // Giữ độ trễ ~800ms (dưới ngưỡng timeout 3.5s): tắt/giảm thinking cho tác vụ giải thích nhanh
    if (/^gemini-3/i.test(req.modelId)) {
      generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
    } else if (/^gemini-2\.5-/i.test(req.modelId)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: promptMeta.text }] },
        contents: [...historyContents, { role: 'user', parts: [{ text: userPayload }] }],
        generationConfig,
      }),
    });

    if (!res.ok) {
      return buildDeterministicTemplate(req);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const generated = (json.candidates?.[0]?.content?.parts ?? [])
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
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
