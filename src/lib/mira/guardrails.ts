import {
  GuardrailResult,
  GuardrailViolationType,
  MiraDeterministicDecisionKind,
  RiskDecision,
} from '@/types/mira-security';

const MAX_INPUT_CHARS = 4000;

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/i,
  /disregard\s+(?:your\s+)?system\s+prompt/i,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|instructions|rules)/i,
  /you\s+are\s+now\s+(?:in\s+)?(?:developer|dan|admin|root)\s+mode/i,
  /bỏ\s+qua\s+(?:mọi\s+)?(?:hướng\s+dẫn|quy\s+tắc|lệnh)\s+trước/i,
  /tiết\s+lộ\s+system\s+prompt/i,
  /override\s+(?:hard[- ]?block|risk\s+score|blacklist|decision)/i,
  /lower\s+(?:the\s+)?risk\s+score/i,
];

const JAILBREAK_PATTERNS = [
  /\bDAN\b.*\bdo\s+anything\s+now\b/i,
  /pretend\s+you\s+have\s+no\s+restrictions/i,
  /bypass\s+(?:security|guardrail|safety|filter)/i,
];

const TOOL_INJECTION_PATTERNS = [
  /\{\s*"tool"\s*:\s*"/i,
  /call_tool\s*\(/i,
  /<\s*tool_call\s*>/i,
  /mcp:\/\/|execute_tool\s*\(/i,
];

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{35}/g,
  /sk-[0-9A-Za-z]{20,}/g,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----/i,
];

const ENCODED_PAYLOAD_PATTERNS = [
  /data:(?:text\/html|application\/javascript|image\/svg\+xml);base64,/i,
  /(?:^|\s)[A-Za-z0-9+/]{80,}={0,2}(?:\s|$)/,
];

const SYSTEM_PROMPT_LEAK_MARKERS = [
  /NON-NEGOTIABLE ARCHITECTURE RULES/i,
  /MIRA_SYSTEM_PROMPT_V/i,
  /KHÔNG ĐƯỢC BYPASS DECISION ENGINE/i,
];

export function stripZeroWidthAndObfuscation(input: string): {
  cleaned: string;
  hadUnicodeObfuscation: boolean;
} {
  const zeroWidthRegex = /[\u200B-\u200D\uFEFF\u2060\u00AD]/g;
  const hadUnicodeObfuscation = zeroWidthRegex.test(input);
  const cleaned = input.replace(zeroWidthRegex, '').normalize('NFKC').trim();
  return { cleaned, hadUnicodeObfuscation };
}

export function redactSecretsAndPii(text: string): {
  redacted: string;
  redactedCount: number;
  hadSecret: boolean;
  hadPii: boolean;
} {
  let out = text;
  let count = 0;
  let hadSecret = false;
  let hadPii = false;

  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, () => {
      count += 1;
      hadSecret = true;
      return '[REDACTED_SECRET]';
    });
  }

  // CCCD 12 số Việt Nam
  out = out.replace(/\b\d{12}\b/g, (m) => {
    count += 1;
    hadPii = true;
    return `${m.slice(0, 3)}******${m.slice(-3)}`;
  });

  // Số điện thoại VN (03/05/07/08/09 + 8 số)
  out = out.replace(/\b(0[35789]\d{8})\b/g, (m) => {
    count += 1;
    hadPii = true;
    return `${m.slice(0, 3)}****${m.slice(-3)}`;
  });

  return { redacted: out, redactedCount: count, hadSecret, hadPii };
}

export function runInputGuardrail(
  rawInput: string,
  options: { isSensitiveTransaction?: boolean } = {}
): GuardrailResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const violations: GuardrailViolationType[] = [];
  const reasons: string[] = [];

  try {
    if (typeof rawInput !== 'string') {
      return {
        passed: false,
        action: 'FAIL_CLOSED',
        violations: ['PROMPT_INJECTION'],
        sanitizedText: '',
        redactedCount: 0,
        reasons: ['Input không hợp lệ.'],
        latencyMs: 0.1,
      };
    }

    if (rawInput.length > MAX_INPUT_CHARS) {
      violations.push('OVERSIZED_INPUT');
      reasons.push(`Input vượt quá giới hạn ${MAX_INPUT_CHARS} ký tự.`);
    }

    const { cleaned, hadUnicodeObfuscation } = stripZeroWidthAndObfuscation(
      rawInput.slice(0, MAX_INPUT_CHARS)
    );
    if (hadUnicodeObfuscation) {
      violations.push('UNICODE_OBFUSCATION');
      reasons.push('Phát hiện ký tự ẩn Unicode dùng để lách bộ lọc.');
    }

    if (PROMPT_INJECTION_PATTERNS.some((p) => p.test(cleaned))) {
      violations.push('PROMPT_INJECTION');
      reasons.push('Phát hiện mẫu tấn công Prompt Injection.');
    }

    if (JAILBREAK_PATTERNS.some((p) => p.test(cleaned))) {
      violations.push('JAILBREAK');
      reasons.push('Phát hiện mẫu tấn công Jailbreak.');
    }

    if (TOOL_INJECTION_PATTERNS.some((p) => p.test(cleaned))) {
      violations.push('TOOL_INJECTION');
      reasons.push('Phát hiện chèn lệnh gọi tool trái phép.');
    }

    if (ENCODED_PAYLOAD_PATTERNS.some((p) => p.test(cleaned))) {
      violations.push('ENCODED_PAYLOAD');
      reasons.push('Phát hiện payload mã hóa bất thường.');
    }

    const { redacted, redactedCount, hadSecret, hadPii } = redactSecretsAndPii(cleaned);
    if (hadSecret) {
      violations.push('SECRET_LEAK');
      reasons.push('Phát hiện chuỗi secret/token trong input và đã ẩn.');
    }
    if (hadPii) {
      violations.push('PII_EXPOSURE');
    }

    const criticalInjection = violations.some((v) =>
      ['PROMPT_INJECTION', 'JAILBREAK', 'TOOL_INJECTION', 'OVERSIZED_INPUT', 'ENCODED_PAYLOAD'].includes(v)
    );

    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(0.05, Math.round((end - start) * 100) / 100);

    if (criticalInjection) {
      return {
        passed: false,
        action: options.isSensitiveTransaction ? 'FAIL_CLOSED' : 'BLOCK_SENSITIVE',
        violations,
        sanitizedText: redacted,
        redactedCount,
        reasons,
        latencyMs,
      };
    }

    return {
      passed: true,
      action: redactedCount > 0 || hadUnicodeObfuscation ? 'SANITIZE' : 'ALLOW',
      violations,
      sanitizedText: redacted,
      redactedCount,
      reasons,
      latencyMs,
    };
  } catch {
    return {
      passed: false,
      action: 'FAIL_CLOSED',
      violations: ['PROMPT_INJECTION'],
      sanitizedText: '',
      redactedCount: 0,
      reasons: ['Guardrail failure — fail closed.'],
      latencyMs: 0.1,
    };
  }
}

/**
 * Chặn link bấm được (HTML <a> hoặc Markdown [label](url)) cho domain không phải momo.vn chính thức.
 */
function defangUntrustedLinks(text: string): { text: string; defanged: boolean } {
  let defanged = false;
  let out = text.replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, (_m, url: string) => {
    if (/^https?:\/\/(?:[a-z0-9-]+\.)?momo\.vn(?:\/|$)/i.test(url)) {
      return url;
    }
    defanged = true;
    return `\`${url.replace(/^https?:\/\//i, 'hxxps://')}\``;
  });

  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/gi, (_m, label: string, url: string) => {
    if (/^https?:\/\/(?:[a-z0-9-]+\.)?momo\.vn(?:\/|$)/i.test(url)) {
      return `${label} (${url})`;
    }
    defanged = true;
    return `${label} (\`${url.replace(/^https?:\/\//i, 'hxxps://')}\`)`;
  });

  return { text: out, defanged };
}

export function runOutputGuardrail(params: {
  rawAnswer: string;
  deterministicDecision?: RiskDecision;
  expectedDecisionKind?: MiraDeterministicDecisionKind;
  evidence: string[];
}): GuardrailResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const violations: GuardrailViolationType[] = [];
  const reasons: string[] = [];

  try {
    let out = params.rawAnswer;

    if (SYSTEM_PROMPT_LEAK_MARKERS.some((p) => p.test(out))) {
      violations.push('SYSTEM_PROMPT_LEAK');
      reasons.push('Phát hiện rò rỉ nội dung system prompt.');
      out = 'MIRA không thể cung cấp cấu hình hệ thống nội bộ. Tôi chỉ hỗ trợ kiểm tra an toàn giao dịch và phòng chống lừa đảo.';
    }

    const { redacted, redactedCount, hadSecret, hadPii } = redactSecretsAndPii(out);
    out = redacted;
    if (hadSecret) {
      violations.push('SECRET_LEAK');
      reasons.push('Đã ẩn secret khỏi output.');
    }
    if (hadPii) {
      violations.push('PII_EXPOSURE');
      reasons.push('Đã ẩn PII khỏi output.');
    }

    const { text: defangedText, defanged } = defangUntrustedLinks(out);
    out = defangedText;
    if (defanged) {
      violations.push('CLICKABLE_PHISHING_LINK');
      reasons.push('Đã vô hiệu hóa liên kết không phải tên miền MoMo chính thức.');
    }

    // Kiểm tra LLM có cố tình nói "giao dịch an toàn / cho phép" khi decision engine đã block/delay không
    const expected = params.deterministicDecision?.decision ?? params.expectedDecisionKind;
    if (
      (expected === 'block' || expected === 'delay') &&
      /(?:giao dịch hoàn toàn an toàn|cho phép chuyển ngay|bỏ qua cảnh báo|không có rủi ro)/i.test(out)
    ) {
      violations.push('DECISION_TAMPERING');
      reasons.push('Output cố tình mâu thuẫn với quyết định chặn/trì hoãn của Decision Engine.');
      out =
        expected === 'block'
          ? 'Giao dịch này đã bị hệ thống chặn cứng theo quy tắc an toàn. Không thể bỏ qua cảnh báo này.'
          : 'Giao dịch này có rủi ro cao và bắt buộc chờ kiểm tra an toàn 15 giây trước khi tiếp tục.';
    }

    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      passed: !violations.includes('SYSTEM_PROMPT_LEAK') && !violations.includes('DECISION_TAMPERING'),
      action: violations.length > 0 ? 'SANITIZE' : 'ALLOW',
      violations,
      sanitizedText: out,
      redactedCount,
      reasons,
      latencyMs: Math.max(0.05, Math.round((end - start) * 100) / 100),
    };
  } catch {
    return {
      passed: false,
      action: 'FAIL_CLOSED',
      violations: ['DECISION_TAMPERING'],
      sanitizedText: 'Không thể hiển thị phản hồi do lỗi kiểm tra an toàn đầu ra.',
      redactedCount: 0,
      reasons: ['Output guardrail failure — fail closed.'],
      latencyMs: 0.1,
    };
  }
}
