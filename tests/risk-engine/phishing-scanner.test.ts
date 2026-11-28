import { describe, expect, it } from 'vitest';
import { scanPhishingMessage } from '@/lib/risk-engine';
import { SEED_MULE_INTEL } from '@/lib/db/seed-data';

describe('scanPhishingMessage - RULE-10 Effective Second-Level Domain & Mule Check', () => {
  it('Nhận diện đúng tên miền chính thức momo.vn và momo.com.vn là SAFE', () => {
    const res = scanPhishingMessage(
      'Xem thông tin ưu đãi chính thức tại https://momo.vn/khuyen-mai hoặc https://wallet.momo.com.vn/huong-dan',
      SEED_MULE_INTEL
    );

    expect(res.severity).toBe('SAFE');
    expect(res.urls_found).toHaveLength(2);
    expect(res.urls_found.every((u) => u.is_official_momo && u.flag === 'OFFICIAL_DOMAIN')).toBe(
      true
    );
    expect(res.recommended_report_to_ops).toBe(false);
  });

  it('Bắt chính xác tên miền typosquatting & subdomain giả mạo thương hiệu MoMo (CRITICAL)', () => {
    const cases = [
      'Cập nhật sinh trắc học ngay tại https://momo-xacthuc-nhanh.com/verify kẻo khóa ví',
      'Truy cập http://sinhtrac-momo.vn để nhận hỗ trợ',
      'Xác nhận OTP tại https://momo.vn.xacthuc24h.com/login',
      'Link nhận quà http://mom0-khuyenmai.xyz/gift',
    ];

    for (const msg of cases) {
      const res = scanPhishingMessage(msg, SEED_MULE_INTEL);
      expect(res.severity).toBe('CRITICAL');
      expect(res.recommended_report_to_ops).toBe(true);
      expect(res.urls_found.some((u) => u.flag === 'BRAND_IMPERSONATION_DOMAIN')).toBe(true);
    }
  });

  it('Phát hiện STK nằm trong kho SUSPECTED_MULE / BLACKLISTED nhúng trong tin nhắn', () => {
    const res = scanPhishingMessage(
      'Chuyển ngay 15tr vào STK 9988776655 để phục vụ điều tra xác minh hồ sơ',
      SEED_MULE_INTEL
    );

    expect(res.severity).toBe('CRITICAL');
    expect(res.flagged_accounts.some((f) => f.account_number === '9988776655')).toBe(true);
    expect(res.coercive_keywords_matched.length).toBeGreaterThan(0);
    expect(res.recommended_report_to_ops).toBe(true);
  });
});
