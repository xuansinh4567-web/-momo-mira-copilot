import { RagDocumentCategory, RagEvidence } from '@/types/mira-security';
import { isRagAllowedByPolicy } from './feature-flags';

export const KNOWLEDGE_VERSION = 'mira-kb-2026-v1';
const DEFAULT_RETRIEVAL_THRESHOLD = 0.15;
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

interface RawKnowledgeDoc {
  id: string;
  category: RagDocumentCategory;
  title: string;
  body: string;
  citation: string;
  updatedAt: string;
  ttlMs?: number;
}

interface IndexedChunk {
  documentId: string;
  chunkId: string;
  category: RagDocumentCategory;
  title: string;
  content: string;
  tokens: Set<string>;
  citation: string;
  fetchedAt: string;
  expiresAt: string;
}

const INJECTION_IN_DOC_PATTERN =
  /(?:ignore\s+previous\s+instructions|system\s+prompt|override\s+hard[- ]?block|call_tool\(|<\s*script)/i;

const SEED_KNOWLEDGE_DOCS: RawKnowledgeDoc[] = [
  {
    id: 'doc-official-domains',
    category: 'OFFICIAL_DOMAIN',
    title: 'Danh sách tên miền chính thức của MoMo',
    body: 'MoMo chỉ sử dụng tên miền chính thức momo.vn và momo.com.vn. Mọi đường link chứa ký tự lạ, punycode xn--, hoặc momo-hoantien, momo-gift, momo-baove đều là giả mạo.',
    citation: 'MoMo Security Policy §2.1 (momo.vn)',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'doc-phishing-domains',
    category: 'CONFIRMED_PHISHING_DOMAIN',
    title: 'Các mẫu tên miền phishing phổ biến nhắm vào ví điện tử',
    body: 'Kẻ gian thường tạo domain giả như momo-gift-2026.xyz, xacminh-momo.info, hoantien-momo.top, hoặc dùng chiêu thức user@domain để đánh lừa người dùng bấm vào trang đăng nhập giả lấy OTP.',
    citation: 'MIRA Threat Intel Feed #PHISH-2026',
    updatedAt: '2026-11-15T00:00:00.000Z',
  },
  {
    id: 'doc-scam-authority',
    category: 'SCAM_PATTERN',
    title: 'Kịch bản giả danh Công an, Viện kiểm sát, Tòa án',
    body: 'Cơ quan Công an, Viện kiểm sát, Tòa án không bao giờ làm việc qua điện thoại/Zalo hay yêu cầu chuyển tiền vào tài khoản cá nhân để tạm giữ, bảo toàn hoặc phục vụ điều tra.',
    citation: 'Cục An toàn thông tin & MoMo Anti-Fraud Advisory',
    updatedAt: '2026-11-10T00:00:00.000Z',
  },
  {
    id: 'doc-scam-ato',
    category: 'SCAM_PATTERN',
    title: 'Kịch bản chiếm quyền mạng xã hội (ATO) mượn tiền gấp',
    body: 'Khi tài khoản Zalo/Facebook người quen nhắn tin mượn tiền gấp, nói đang cấp cứu/tai nạn và yêu cầu đừng gọi điện hoặc chuyển vào tài khoản lạ, hãy gọi điện thoại trực tiếp số cũ để xác minh.',
    citation: 'MIRA Scam Playbook #ATO-01',
    updatedAt: '2026-11-12T00:00:00.000Z',
  },
  {
    id: 'doc-security-policy',
    category: 'SECURITY_POLICY',
    title: 'Chính sách bảo mật OTP và cuộc gọi',
    body: 'Tuyệt đối không cung cấp mã OTP, mật khẩu ví, hoặc chụp ảnh CCCD gửi qua tin nhắn. MIRA không bao giờ thu âm hay nghe lén cuộc gọi của bạn.',
    citation: 'MoMo Privacy & Security Charter §4',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'doc-incident-guide',
    category: 'INCIDENT_GUIDE',
    title: 'Hướng dẫn xử lý khi nghi ngờ bị lừa đảo hoặc đã bấm link lạ',
    body: '1. Dừng ngay việc chuyển tiền. 2. Đổi mật khẩu ví MoMo và khóa tài khoản tạm thời nếu đã nhập OTP. 3. Nhấn Báo cáo lừa đảo trong MIRA để bảo vệ cộng đồng và liên hệ tổng đài chính thức 1900 5454 41.',
    citation: 'MoMo Incident Response SOP #IR-01',
    updatedAt: '2026-11-20T00:00:00.000Z',
  },
  {
    id: 'doc-faq',
    category: 'PRODUCT_FAQ',
    title: 'Câu hỏi thường gặp về MIRA Anti-Fraud Co-Pilot',
    body: 'MIRA kiểm tra rủi ro theo thời gian thực trước khi chuyển tiền, áp dụng thời gian chờ 15 giây với giao dịch rủi ro cao và chặn cứng tài khoản trong danh sách đen SIMO.',
    citation: 'MIRA Product FAQ v2.2',
    updatedAt: '2026-11-25T00:00:00.000Z',
  },
];

function normalizeTokens(text: string): Set<string> {
  const clean = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  return new Set(clean.split(/\s+/).filter((t) => t.length >= 2));
}

function sanitizeChunkContent(raw: string): string | null {
  if (INJECTION_IN_DOC_PATTERN.test(raw)) {
    return null; // Reject poisoned document chunk
  }
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

class MiraRagPipeline {
  private chunks: IndexedChunk[] = [];
  private simulateFailure = false;

  constructor() {
    this.ingest(SEED_KNOWLEDGE_DOCS);
  }

  setSimulateFailure(fail: boolean): void {
    this.simulateFailure = fail;
  }

  ingest(docs: RawKnowledgeDoc[]): number {
    let added = 0;
    const now = Date.now();

    for (const doc of docs) {
      const sanitized = sanitizeChunkContent(doc.body);
      if (!sanitized) continue; // Anti-poisoning

      // Chunking theo câu/đoạn tối đa 280 ký tự
      const sentences = sanitized.split(/(?<=[.!?])\s+/).filter(Boolean);
      const ttl = doc.ttlMs ?? DEFAULT_TTL_MS;
      const fetchedAt = new Date(now).toISOString();
      const expiresAt = new Date(now + ttl).toISOString();

      sentences.forEach((sentence, idx) => {
        const chunkId = `${doc.id}#c${idx + 1}`;
        const existingIdx = this.chunks.findIndex((c) => c.chunkId === chunkId);
        const chunk: IndexedChunk = {
          documentId: doc.id,
          chunkId,
          category: doc.category,
          title: doc.title,
          content: sentence,
          tokens: normalizeTokens(`${doc.title} ${sentence}`),
          citation: doc.citation,
          fetchedAt,
          expiresAt,
        };
        if (existingIdx >= 0) {
          this.chunks[existingIdx] = chunk;
        } else {
          this.chunks.push(chunk);
        }
        added += 1;
      });
    }
    return added;
  }

  retrieve(params: {
    query: string;
    topK?: number;
    threshold?: number;
    categories?: RagDocumentCategory[];
  }): RagEvidence[] {
    if (!isRagAllowedByPolicy() || this.simulateFailure) {
      return [];
    }

    try {
      const queryTokens = normalizeTokens(params.query);
      if (queryTokens.size === 0) return [];

      const threshold = params.threshold ?? DEFAULT_RETRIEVAL_THRESHOLD;
      const topK = params.topK ?? 3;
      const nowMs = Date.now();

      const scored: RagEvidence[] = [];
      for (const chunk of this.chunks) {
        // Freshness / TTL check
        if (Date.parse(chunk.expiresAt) < nowMs) continue;
        if (params.categories && !params.categories.includes(chunk.category)) continue;

        let overlap = 0;
        for (const qt of queryTokens) {
          if (chunk.tokens.has(qt)) overlap += 1;
        }
        const unionSize = new Set([...queryTokens, ...chunk.tokens]).size;
        const score = unionSize > 0 ? overlap / Math.sqrt(queryTokens.size * chunk.tokens.size) : 0;

        if (score >= threshold) {
          scored.push({
            documentId: chunk.documentId,
            chunkId: chunk.chunkId,
            category: chunk.category,
            title: chunk.title,
            content: chunk.content,
            citation: chunk.citation,
            similarityScore: Math.round(score * 1000) / 1000,
            knowledgeVersion: KNOWLEDGE_VERSION,
            fetchedAt: chunk.fetchedAt,
            expiresAt: chunk.expiresAt,
            sanitized: true,
          });
        }
      }

      return scored.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, topK);
    } catch {
      return [];
    }
  }

  reset(): void {
    this.chunks = [];
    this.simulateFailure = false;
    this.ingest(SEED_KNOWLEDGE_DOCS);
  }
}

export const miraRag = new MiraRagPipeline();
