import { describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { canConfirmCoolingOff, evaluateWalletTransfer } from '@/lib/risk-engine';

describe('MIRA V2.2 Wallet Adapter & Crowd-Immunity', () => {
  it('cho qua mượt 0/100 khi chuyển cho bạn đồng nghiệp trong danh bạ tin cậy (kể cả lúc đêm khuya vét ví)', () => {
    const wallet = createDefaultWalletState();
    const res = evaluateWalletTransfer(wallet, {
      channel: 'momo',
      recipient_account: '0903888889',
      recipient_name: 'Đạt Thành',
      amount: 5_000_000,
      message: 'Trả tiền mua đồ hộ',
    });

    expect(res.score).toBe(0);
    expect(res.action_tier).toBe('ALLOW_SMOOTHLY');
  });

  it('bắt cứng khi số tài khoản trùng SĐT bạn thân (0903888889) nhưng ở ngân hàng khác & chủ TK khác hẳn', () => {
    const wallet = createDefaultWalletState();
    const res = evaluateWalletTransfer(wallet, {
      channel: 'bank',
      bank_name: 'VPBank',
      recipient_account: '0903888889',
      recipient_name: 'Anh Thành mượn gấp',
      amount: 2_000_000,
      message: 'Chuyen gap cho anh muon dung goi',
    });

    expect(res.score).toBeGreaterThanOrEqual(65);
    expect(res.reason_codes).toContain('CROSS_CHANNEL_ACCOUNT_COLLISION');
    expect(res.official_holder_name).toBe('DOAN HUU PHUOC');
  });

  it('miễn trừ thông minh cho người thật tên PHẠM HẢI QUÂN (không bắt nhầm thành giả Hải quan)', () => {
    const wallet = createDefaultWalletState();
    const res = evaluateWalletTransfer(wallet, {
      channel: 'bank',
      bank_name: 'TPBank',
      recipient_account: '02348877661',
      recipient_name: 'Anh Pham Hai Quan freelancer',
      amount: 1_500_000,
      message: 'Thanh toan thiet ke web',
    });

    expect(res.score).toBe(0);
    expect(res.action_tier).toBe('ALLOW_SMOOTHLY');
    expect(res.official_holder_name).toBe('PHAM HAI QUAN');
  });

  it('tự động nâng cấp bảo vệ cộng đồng (Crowd-Immunity) khi người dùng bấm Báo cáo lừa đảo cho 1 STK lạ', () => {
    const baseWallet = createDefaultWalletState();

    // Lần đầu gặp STK hoàn toàn mới, tên khớp bình thường -> chỉ 15đ (ALLOW_SMOOTHLY)
    const beforeReport = evaluateWalletTransfer(baseWallet, {
      channel: 'bank',
      bank_name: 'Vietcombank',
      recipient_account: '998811223344',
      recipient_name: 'NGUYEN VAN LA',
      amount: 800_000,
      message: 'Mua hang online',
    });
    expect(beforeReport.action_tier).toBe('ALLOW_SMOOTHLY');

    // Sau khi 1 người dùng bấm "Báo cáo lừa đảo", hệ thống tự động kích hoạt WARN_USER (>= 65)
    const after1Report = evaluateWalletTransfer(
      {
        ...baseWallet,
        community_scam_reports: { 'VCB:998811223344': 1 },
      },
      {
        channel: 'bank',
        bank_name: 'Vietcombank',
        recipient_account: '998811223344',
        recipient_name: 'NGUYEN VAN LA',
        amount: 800_000,
        message: 'Mua hang online',
      }
    );
    expect(after1Report.score).toBeGreaterThanOrEqual(65);
    expect(after1Report.action_tier).toBe('WARN_USER');

    // Sau khi có >= 2 người báo cáo, tự động đẩy lên CRITICAL_COOLING_OFF (>= 85) kèm khóa đếm ngược 15s!
    const after2Reports = evaluateWalletTransfer(
      {
        ...baseWallet,
        community_scam_reports: { 'VCB:998811223344': 2 },
      },
      {
        channel: 'bank',
        bank_name: 'Vietcombank',
        recipient_account: '998811223344',
        recipient_name: 'NGUYEN VAN LA',
        amount: 800_000,
        message: 'Mua hang online',
      }
    );
    expect(after2Reports.score).toBeGreaterThanOrEqual(85);
    expect(after2Reports.action_tier).toBe('CRITICAL_COOLING_OFF');
    expect(after2Reports.cooling_off_seconds).toBe(15);
  });

  it('khóa nút xác nhận khi thời gian đếm ngược bình tĩnh chưa về 0', () => {
    expect(canConfirmCoolingOff(15)).toBe(false);
    expect(canConfirmCoolingOff(1)).toBe(false);
    expect(canConfirmCoolingOff(0)).toBe(true);
  });
});
