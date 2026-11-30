import {
  buildRecipientKey,
  findRecipientIntelByAccountOnly,
  SEED_RECIPIENT_INTEL,
} from '@/lib/db/seed-data';
import {
  PhishingAccountMatch,
  PhishingDomainMatch,
  PhishingScanResult,
  PhishingSeverity,
  RecipientIntelProfile,
} from '@/types/mira';
import {
  ALLOWLISTED_BENIGN_DOMAINS,
  LURE_MEMO_NO_ACCENT,
  OFFICIAL_MOMO_DOMAINS,
} from './constants';

export function normalizeNoAccent(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Giải mã chuỗi cố tình chèn dấu chấm/gạch/số thay chữ ("C.o.n.g A.n", "V1en K1em S@t", "C_u_c_T_h_u_e", "M0M0-B@o-Ve")
 * nhưng vẫn giữ nguyên vẹn mã phòng, biển số xe, lớp học ("P302", "59T2", "5A2", "HK1").
 */
export function deobfuscateVietnameseText(text: string): string {
  let out = normalizeNoAccent(text);
  out = out.replace(/[._\-]+/g, ' ');

  const collapsedRuns = out.replace(
    /(?:^|\s)([a-z0-9@])(?:\s+[a-z0-9@]){2,}(?=\s|$)/g,
    (match) => ' ' + match.replace(/\s+/g, '')
  );
  out = `${out} ${collapsedRuns}`;

  out = out
    .split(/\s+/)
    .map((tok) => {
      let t = tok.replace(/@/g, 'a').replace(/\$/g, 's');
      if (
        t.length >= 3 &&
        /[a-z]/.test(t) &&
        /[013]/.test(t) &&
        !/^(?:p\d+|\d+[a-z]\d+[a-z]?|[a-z]{1,2}\d{1,3})$/.test(t)
      ) {
        t = t.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e');
      }
      return t;
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return out;
}

function getEffectiveDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/\.+$/, '');
  if (clean.endsWith('.com.vn') || clean.endsWith('.net.vn') || clean.endsWith('.gov.vn')) {
    const parts = clean.split('.');
    return parts.slice(-3).join('.');
  }
  const parts = clean.split('.');
  return parts.length >= 2 ? parts.slice(-2).join('.') : clean;
}

export function isOfficialMoMoHost(hostname: string, username = ''): boolean {
  if (username) return false;
  const clean = hostname.toLowerCase().replace(/\.+$/, '');
  return OFFICIAL_MOMO_DOMAINS.some(
    (official) => clean === official || clean.endsWith(`.${official}`)
  );
}

export function isAllowlistedSafeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username) return false;
    const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
    return ALLOWLISTED_BENIGN_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function inspectPaymentUrl(rawUrl: string): PhishingDomainMatch {
  const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
    const effective = getEffectiveDomain(host);
    const fullLower = `${parsed.username}@${host}${parsed.pathname}`.toLowerCase();

    if (isOfficialMoMoHost(host, parsed.username)) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: true,
        flag: 'OFFICIAL_DOMAIN',
        reason: 'Tên miền chính thức của MoMo.',
      };
    }

    if (isAllowlistedSafeUrl(normalizedUrl)) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'OFFICIAL_DOMAIN',
        reason: 'Tên miền tiện ích phổ thông hợp lệ.',
      };
    }

    if (parsed.username) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'BRAND_IMPERSONATION_DOMAIN',
        reason: `URL dùng thủ thuật chèn "${parsed.username}@" trước tên miền lạ (${effective}) để đánh lừa thị giác.`,
      };
    }

    if (host.includes('xn--')) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'STRUCTURAL_PHISHING_URL',
        reason: `Tên miền Punycode quốc tế hóa (${host}) giả dạng mặt chữ thương hiệu.`,
      };
    }

    if (
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.startsWith('[') ||
      (parsed.port && parsed.port !== '80' && parsed.port !== '443')
    ) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'STRUCTURAL_PHISHING_URL',
        reason: `Liên kết thanh toán trỏ thẳng vào máy chủ IP trần / cổng lạ (${host}${parsed.port ? ':' + parsed.port : ''}).`,
      };
    }

    if (/\.(apk|exe|bat|scr|msi)(\?|$)/i.test(parsed.pathname)) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'STRUCTURAL_PHISHING_URL',
        reason: 'Liên kết phát tán tệp cài đặt độc hại (.apk/.exe) chiếm quyền điều khiển điện thoại.',
      };
    }

    if (/\.(gov\.vn|com\.vn|vn)\./.test(host)) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'BRAND_IMPERSONATION_DOMAIN',
        reason: `Giả mạo tên miền phụ cơ quan nhà nước/ngân hàng nhưng thực chất thuộc "${effective}".`,
      };
    }

    if (
      /m[o0]m[o0]|napas|vcb|vietcombank|bidv|techcombank|vpbank|acb|mbbank|dichvucong|phatnguoi|vneid|sinhtrac|dinhdanh|mokhoa|xacminh|xacthuc|hoantien|hoivien|baomat|ghtk|ghn/.test(
        fullLower
      )
    ) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'BRAND_IMPERSONATION_DOMAIN',
        reason: `Tên miền "${effective}" giả mạo tổ chức tài chính / dịch vụ công / đơn vị vận chuyển.`,
      };
    }

    if (/\.(icu|top|xyz|click|vip|buzz|loan|work|rest)$/.test(host)) {
      return {
        raw_url: rawUrl,
        hostname: host,
        effective_domain: effective,
        is_official_momo: false,
        flag: 'STRUCTURAL_PHISHING_URL',
        reason: `Tên miền đuôi rủi ro cao (${effective}) thường dùng cho chiến dịch phát tán link lừa đảo.`,
      };
    }

    return {
      raw_url: rawUrl,
      hostname: host,
      effective_domain: effective,
      is_official_momo: false,
      flag: 'SUSPICIOUS_URL',
      reason: `Liên kết ngoài chưa xác thực (${effective}). Tuyệt đối không nhập OTP hay mật khẩu.`,
    };
  } catch {
    return {
      raw_url: rawUrl,
      hostname: rawUrl,
      effective_domain: rawUrl,
      is_official_momo: false,
      flag: 'STRUCTURAL_PHISHING_URL',
      reason: 'Định dạng URL bất thường hoặc bị che giấu.',
    };
  }
}

export function hasMaliciousOrSpoofedUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  const match = inspectPaymentUrl(rawUrl);
  return (
    match.flag === 'BRAND_IMPERSONATION_DOMAIN' || match.flag === 'STRUCTURAL_PHISHING_URL'
  );
}

function extractUrls(text: string): string[] {
  const urlRegex =
    /(?:https?:\/\/[^\s<>"')]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com\.vn|net\.vn|gov\.vn|vn|com|net|org|top|xyz|click|vip|icu|info)(?:\/[^\s<>"')]*)?)/gi;
  const matches = text.match(urlRegex) ?? [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;!?]+$/, ''))));
}

function extractAccountNumbers(text: string): string[] {
  const matches = text.match(/\b\d{8,16}\b/g) ?? [];
  return Array.from(new Set(matches));
}

export function scanPhishingMessage(
  rawText: string,
  intelPool: RecipientIntelProfile[] = SEED_RECIPIENT_INTEL
): PhishingScanResult {
  const urls = extractUrls(rawText);
  const urlsFound: PhishingDomainMatch[] = urls.map(inspectPaymentUrl);

  const candidateAccounts = extractAccountNumbers(rawText);
  const flaggedAccounts: PhishingAccountMatch[] = [];
  for (const acct of candidateAccounts) {
    const intel = findRecipientIntelByAccountOnly(acct, intelPool);
    if (intel && (intel.external_intel_status !== 'CLEAN' || intel.active_scam_reports > 0)) {
      flaggedAccounts.push({
        account_key: buildRecipientKey(intel.bank_or_wallet_code, intel.account_number),
        account_number: acct,
        intel,
      });
    }
  }

  const deobfText = deobfuscateVietnameseText(rawText);
  const extraScamHints = [
    'khoa vi',
    'cap nhat sinh trac',
    'xac thuc tai khoan',
    'cong an dieu tra',
    'vien kiem sat',
    'hoan thue',
    'huy the hoi vien',
  ];
  const coerciveMatched = Array.from(
    new Set(
      [...LURE_MEMO_NO_ACCENT, ...extraScamHints].filter((kw) => deobfText.includes(kw))
    )
  );

  const hasMaliciousUrl = urlsFound.some(
    (u) => u.flag === 'BRAND_IMPERSONATION_DOMAIN' || u.flag === 'STRUCTURAL_PHISHING_URL'
  );
  const hasBlacklistedAccount = flaggedAccounts.some(
    (a) => a.intel.external_intel_status === 'SIMO_BLACKLIST'
  );
  const hasSuspiciousUrl = urlsFound.some((u) => u.flag === 'SUSPICIOUS_URL');
  const hasWatchlistAccount = flaggedAccounts.length > 0;

  let severity: PhishingSeverity = 'SAFE';
  if (
    hasMaliciousUrl ||
    hasBlacklistedAccount ||
    (hasWatchlistAccount && coerciveMatched.length > 0) ||
    ((hasSuspiciousUrl || candidateAccounts.length > 0) && coerciveMatched.length >= 1)
  ) {
    severity = 'CRITICAL';
  } else if (hasSuspiciousUrl || hasWatchlistAccount || coerciveMatched.length >= 1) {
    severity = 'SUSPICIOUS';
  }

  let summaryVi = 'Không phát hiện tên miền giả mạo hay tài khoản lừa đảo trong nội dung bạn gửi.';
  if (severity === 'CRITICAL') {
    summaryVi =
      'CẢNH BÁO ĐỎ TỪ MIRA AI: Phát hiện dấu hiệu lừa đảo giả mạo / chiếm đoạt tài sản! Tuyệt đối KHÔNG bấm link lạ, KHÔNG cài tệp .apk và KHÔNG chuyển tiền xác minh.';
  } else if (severity === 'SUSPICIOUS') {
    summaryVi =
      'CẢNH BÁO NGHI VẤN: Nội dung chứa dấu hiệu thúc giục tài chính hoặc tài khoản/liên kết cần kiểm chứng. Hãy xác minh lại qua tổng đài chính thức trước khi chuyển tiền.';
  }

  return {
    severity,
    urls_found: urlsFound,
    flagged_accounts: flaggedAccounts,
    coercive_keywords_matched: coerciveMatched,
    summary_vi: summaryVi,
  };
}
