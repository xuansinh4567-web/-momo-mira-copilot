import { MuleAccountIntel } from '@/types/mira';
import {
  COERCIVE_KEYWORDS_NORMALIZED,
  OFFICIAL_MOMO_EFFECTIVE_DOMAINS,
  TWO_PART_PUBLIC_SUFFIXES,
} from './constants';
import { PhishingAccountMatch, PhishingDomainMatch, PhishingScanResult } from '@/types/mira';

export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectCoerciveKeywords(text?: string): string[] {
  if (!text || !text.trim()) return [];
  const normalized = normalizeVietnameseText(text);
  const matched: string[] = [];

  for (const entry of COERCIVE_KEYWORDS_NORMALIZED) {
    if (normalized.includes(entry.phrase)) {
      matched.push(entry.label);
    }
  }
  return matched;
}

export function extractEffectiveSecondLevelDomain(hostname: string): string {
  const cleanHost = hostname.toLowerCase().replace(/\.+$/, '');
  const parts = cleanHost.split('.').filter(Boolean);
  if (parts.length <= 2) return cleanHost;

  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (TWO_PART_PUBLIC_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

function isBrandLookalike(value: string): boolean {
  const lower = value.toLowerCase();
  if (lower.includes('momo')) return true;
  // Bắt biến thể typosquatting kiểu m0mo, mom0, mmomo
  return /m[o0]m[o0]|mm[o0]m[o0]|vi[-_]?momo/.test(lower);
}

const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>"')\]}]+/gi;
const BARE_DOMAIN_REGEX =
  /\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]+)*\.(?:com|vn|net|org|xyz|info|top|click|site|online|vip|cc|io)(?:\/[^\s<>"')\]}]*)?)\b/gi;
const ACCOUNT_NUMBER_REGEX = /\b\d{8,16}\b/g;

export function analyzeUrlDomain(rawUrl: string): PhishingDomainMatch {
  const cleaned = rawUrl.replace(/[.,;!?)]+$/, '');
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;

  let hostname = '';
  let fullPath = '';
  try {
    const parsed = new URL(withProtocol);
    hostname = parsed.hostname.toLowerCase();
    fullPath = `${parsed.hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
  } catch {
    hostname = cleaned.toLowerCase().split('/')[0] ?? cleaned.toLowerCase();
    fullPath = cleaned.toLowerCase();
  }

  const effectiveDomain = extractEffectiveSecondLevelDomain(hostname);
  const isOfficial = OFFICIAL_MOMO_EFFECTIVE_DOMAINS.has(effectiveDomain);

  if (isOfficial) {
    return {
      raw_url: cleaned,
      hostname,
      effective_domain: effectiveDomain,
      is_official_momo: true,
      flag: 'OFFICIAL_DOMAIN',
      reason: `Tên miền chính thức thuộc sở hữu MoMo (${effectiveDomain}).`,
    };
  }

  if (isBrandLookalike(fullPath)) {
    return {
      raw_url: cleaned,
      hostname,
      effective_domain: effectiveDomain,
      is_official_momo: false,
      flag: 'BRAND_IMPERSONATION_DOMAIN',
      reason: `Tên miền gốc "${effectiveDomain}" chứa hoặc nhái thương hiệu MoMo nhưng KHÔNG thuộc momo.vn / momo.com.vn (Typosquatting).`,
    };
  }

  return {
    raw_url: cleaned,
    hostname,
    effective_domain: effectiveDomain,
    is_official_momo: false,
    flag: 'SUSPICIOUS_URL',
    reason: `Đường dẫn ngoài hệ sinh thái MoMo (${effectiveDomain}), cần kiểm tra kỹ trước khi truy cập.`,
  };
}

export function scanPhishingMessage(
  rawText: string,
  muleIntelList: MuleAccountIntel[] = []
): PhishingScanResult {
  const text = rawText.trim();
  const seenUrls = new Set<string>();
  const urlMatches: PhishingDomainMatch[] = [];

  for (const match of text.matchAll(URL_REGEX)) {
    const cleaned = match[0].replace(/[.,;!?)]+$/, '');
    if (!seenUrls.has(cleaned.toLowerCase())) {
      seenUrls.add(cleaned.toLowerCase());
      urlMatches.push(analyzeUrlDomain(cleaned));
    }
  }

  for (const match of text.matchAll(BARE_DOMAIN_REGEX)) {
    const candidate = match[1];
    const lower = candidate.toLowerCase();
    const alreadyCovered = Array.from(seenUrls).some((existing) => existing.includes(lower));
    if (!alreadyCovered) {
      seenUrls.add(lower);
      urlMatches.push(analyzeUrlDomain(candidate));
    }
  }

  const intelMap = new Map(muleIntelList.map((item) => [item.account_number.trim(), item]));
  const flaggedAccounts: PhishingAccountMatch[] = [];
  const seenAccounts = new Set<string>();

  for (const match of text.matchAll(ACCOUNT_NUMBER_REGEX)) {
    const acct = match[0];
    if (seenAccounts.has(acct)) continue;
    const intel = intelMap.get(acct);
    if (intel && (intel.risk_status === 'SUSPECTED_MULE' || intel.risk_status === 'BLACKLISTED')) {
      seenAccounts.add(acct);
      flaggedAccounts.push({ account_number: acct, intel });
    }
  }

  const coerciveKeywords = detectCoerciveKeywords(text);
  const hasBrandImpersonation = urlMatches.some((u) => u.flag === 'BRAND_IMPERSONATION_DOMAIN');
  const hasSuspiciousUrl = urlMatches.some((u) => u.flag === 'SUSPICIOUS_URL');
  const hasFlaggedAccount = flaggedAccounts.length > 0;

  let severity: PhishingScanResult['severity'] = 'SAFE';
  if (hasBrandImpersonation || hasFlaggedAccount || (hasSuspiciousUrl && coerciveKeywords.length > 0)) {
    severity = 'CRITICAL';
  } else if (hasSuspiciousUrl || coerciveKeywords.length > 0) {
    severity = 'SUSPICIOUS';
  }

  let summaryVi = 'Không phát hiện liên kết giả mạo hay số tài khoản cảnh báo trong nội dung.';
  if (severity === 'CRITICAL') {
    const firstSpoof = urlMatches.find((u) => u.flag === 'BRAND_IMPERSONATION_DOMAIN');
    if (firstSpoof) {
      summaryVi = `CẢNH BÁO NGUY HIỂM: Phát hiện liên kết giả mạo thương hiệu MoMo (${firstSpoof.effective_domain}). Tuyệt đối không bấm mở hoặc nhập OTP/CCCD.`;
    } else if (hasFlaggedAccount) {
      summaryVi = `CẢNH BÁO NGUY HIỂM: Tin nhắn chứa STK ${flaggedAccounts[0].account_number} nằm trong danh sách cảnh báo ${flaggedAccounts[0].intel.risk_status}.`;
    } else {
      summaryVi =
        'CẢNH BÁO NGUY HIỂM: Nội dung kết hợp đường dẫn lạ và ngôn từ đe dọa/khẩn cấp điển hình của lừa đảo.';
    }
  } else if (severity === 'SUSPICIOUS') {
    summaryVi =
      'Nội dung có dấu hiệu bất thường (chứa link ngoài hoặc từ khóa thúc ép). Hãy kiểm tra kỹ trước khi thực hiện.';
  }

  return {
    severity,
    urls_found: urlMatches,
    flagged_accounts: flaggedAccounts,
    coercive_keywords_matched: coerciveKeywords,
    summary_vi: summaryVi,
    recommended_report_to_ops: severity === 'CRITICAL',
  };
}

export const scanPhishingAndMule = scanPhishingMessage;
