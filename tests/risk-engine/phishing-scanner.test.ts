import { describe, expect, it } from 'vitest';
import {
  deobfuscateVietnameseText,
  inspectPaymentUrl,
  scanPhishingMessage,
} from '@/lib/risk-engine';

describe('MIRA V2.2 Phishing & Structural URL Scanner', () => {
  it('cho phép tên miền chính thức của MoMo (không có userinfo @)', () => {
    const res = inspectPaymentUrl('https://nhantien.momo.vn/0903888889');
    expect(res.is_official_momo).toBe(true);
    expect(res.flag).toBe('OFFICIAL_DOMAIN');
  });

  it('bắt thủ thuật giả mạo userinfo RFC 3986 (https://momo.vn@evil.com)', () => {
    const res = inspectPaymentUrl('https://momo.vn@capnhat-sinhtrac.com/login');
    expect(res.is_official_momo).toBe(false);
    expect(res.flag).toBe('BRAND_IMPERSONATION_DOMAIN');
  });

  it('bắt tên miền Punycode IDN homograph, IP trần và tệp cài đặt .apk', () => {
    expect(inspectPaymentUrl('https://xn--mm-kia.vn/xac-thuc').flag).toBe(
      'STRUCTURAL_PHISHING_URL'
    );
    expect(inspectPaymentUrl('http://103.145.99.12:8080/pay').flag).toBe(
      'STRUCTURAL_PHISHING_URL'
    );
    expect(inspectPaymentUrl('https://tai-app-cong-an.org/vneid.apk').flag).toBe(
      'STRUCTURAL_PHISHING_URL'
    );
  });

  it('giải mã chữ cố tình chèn dấu chấm/gạch và leetspeak nhưng giữ nguyên mã phòng P302', () => {
    const decoded = deobfuscateVietnameseText('C.o.n.g A.n V1en K1em S@t P302');
    expect(decoded).toContain('congan');
    expect(decoded).toContain('vien kiem sat');
    expect(decoded).toContain('p302');
  });

  it('phát hiện tin nhắn chứa STK Blacklist SIMO và từ khóa thao túng ở mức CRITICAL', () => {
    const scan = scanPhishingMessage(
      'Yeu cau chuyen tien tam giu xac minh ho so dieu tra vao STK 6666888899 ACB ngay!'
    );
    expect(scan.severity).toBe('CRITICAL');
    expect(scan.flagged_accounts.some((a) => a.account_number === '6666888899')).toBe(true);
  });
});
