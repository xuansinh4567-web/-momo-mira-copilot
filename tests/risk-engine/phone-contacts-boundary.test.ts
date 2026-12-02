import { describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import {
  classifyRecipientPhoneBoundary,
  getReadablePhoneContactsAsRecent,
  normalizePhoneNumber,
} from '@/lib/contacts';
import { evaluateWalletTransfer, explainTransferRisk } from '@/lib/risk-engine';
import { parseVoiceTransferCommand } from '@/lib/mira/voice-command';

describe('Phone Contacts App & Unknown Phone Boundary (MIRA V2.2)', () => {
  it('chuẩn hóa số điện thoại +84/84/khoảng trắng về dạng 0xxxxxxxxx', () => {
    expect(normalizePhoneNumber('+84 901 234 567')).toBe('0901234567');
    expect(normalizePhoneNumber('84912345678')).toBe('0912345678');
    expect(normalizePhoneNumber('0903 888 889')).toBe('0903888889');
  });

  it('không cho MoMo đọc Danh bạ điện thoại khi chưa cấp quyền (prompt / denied)', () => {
    const base = createDefaultWalletState();
    expect(base.contacts_permission_status).toBe('prompt');
    expect(getReadablePhoneContactsAsRecent(base)).toEqual([]);

    const denied = { ...base, contacts_permission_status: 'denied' as const };
    expect(getReadablePhoneContactsAsRecent(denied)).toEqual([]);

    // 0901234567 ("Mẹ Yêu") có trong Danh bạ ĐT nhưng chưa có trong lịch sử MoMo -> bị coi là cần cấp quyền / số lạ
    const boundary = classifyRecipientPhoneBoundary(denied, {
      channel: 'momo',
      account: '0901234567',
    });
    expect(boundary.status).toBe('PERMISSION_REQUIRED');
    expect(boundary.isUnknownPhone).toBe(true);
    expect(boundary.matchedPhoneContact).toBeNull();

    const evalRes = evaluateWalletTransfer(denied, {
      channel: 'momo',
      recipient_account: '0901234567',
      recipient_name: 'Mẹ Yêu',
      amount: 100_000,
      message: 'Biếu mẹ',
    });
    expect(evalRes.reason_codes).toContain('UNKNOWN_PHONE_NUMBER');
    expect(evalRes.action_tier).toBe('CAUTION_BANNER');
  });

  it('nhận diện ngay người quen khi đã cấp quyền đọc Danh bạ điện thoại (kể cả số mới thêm trong app Danh Bạ)', () => {
    const base = createDefaultWalletState();
    const granted = {
      ...base,
      contacts_permission_status: 'granted' as const,
      phone_contacts: [
        ...(base.phone_contacts ?? []),
        { id: 'pc_custom', name: 'Anh Hùng Hàng Xóm', phone: '0911223344' },
      ],
    };

    const boundary = classifyRecipientPhoneBoundary(granted, {
      channel: 'momo',
      account: '+84 911 223 344',
    });
    expect(boundary.status).toBe('IN_PHONE_CONTACTS');
    expect(boundary.isUnknownPhone).toBe(false);
    expect(boundary.matchedPhoneContact?.name).toBe('Anh Hùng Hàng Xóm');

    const evalRes = evaluateWalletTransfer(granted, {
      channel: 'momo',
      recipient_account: '0911223344',
      recipient_name: 'Anh Hùng Hàng Xóm',
      amount: 100_000,
      message: 'Gửi tiền điện',
    });
    expect(evalRes.score).toBe(0);
    expect(evalRes.action_tier).toBe('ALLOW_SMOOTHLY');
    expect(evalRes.reason_codes).toContain('VERIFIED_OR_TRUSTED_FAST_PASS');
    expect(evalRes.reason_codes).not.toContain('UNKNOWN_PHONE_NUMBER');
  });

  it('cảnh báo Số điện thoại lạ (CAUTION_BANNER ngay cả với số tiền nhỏ) khi không có trong Danh bạ ĐT và lịch sử', () => {
    const granted = {
      ...createDefaultWalletState(),
      contacts_permission_status: 'granted' as const,
    };

    const boundary = classifyRecipientPhoneBoundary(granted, {
      channel: 'momo',
      account: '0999888777',
    });
    expect(boundary.status).toBe('UNKNOWN_PHONE');
    expect(boundary.isUnknownPhone).toBe(true);

    const evalRes = evaluateWalletTransfer(granted, {
      channel: 'momo',
      recipient_account: '0999888777',
      recipient_name: 'NGUYEN VAN LA',
      amount: 100_000,
      message: 'Mua đồ thanh lý',
    });
    expect(evalRes.score).toBe(35);
    expect(evalRes.action_tier).toBe('CAUTION_BANNER');
    expect(evalRes.reason_codes).toContain('UNKNOWN_PHONE_NUMBER');

    const explanation = explainTransferRisk({
      evaluation: evalRes,
      intel: {
        bank_or_wallet_code: 'MOMO',
        account_number: '0999888777',
        official_holder_name: 'NGUYEN VAN LA',
        account_holder_type: 'INDIVIDUAL',
        is_verified_merchant: false,
        external_intel_status: 'CLEAN',
        momo_tenure_or_first_seen_days: 3,
        momo_fan_in_60m: 0,
        on_us_cashout_ratio_15m: 0,
        off_us_60m_volume_vnd: null,
        active_scam_reports: 0,
      },
      channel: 'momo',
      amount: 100_000,
      walletBalance: granted.wallet_balance,
      recipientLabel: 'NGUYEN VAN LA',
      recipientAccount: '0999888777',
      bankName: 'Ví MoMo',
      priorTransfersToRecipient: 0,
    });
    expect(explanation.light).toBe('notice');
    expect(explanation.headline).toContain('Số điện thoại lạ');
    expect(explanation.receiver.badge.label).toBe('Số điện thoại lạ');
  });

  it('hỗ trợ lệnh giọng nói MIRA chuyển tiền cho liên hệ trong Danh bạ ĐT chỉ khi đã cấp quyền', () => {
    const base = createDefaultWalletState();
    const withoutPermission = parseVoiceTransferCommand('Chuyển 200k cho Mẹ Yêu', base);
    expect(withoutPermission.readyForConfirm).toBe(false);
    expect(withoutPermission.recipientAccount).toBe('');

    const withPermission = parseVoiceTransferCommand('Chuyển 200k cho Mẹ Yêu', {
      ...base,
      contacts_permission_status: 'granted',
    });
    expect(withPermission.readyForConfirm).toBe(true);
    expect(withPermission.channel).toBe('momo');
    expect(withPermission.recipientAccount).toBe('0901234567');
    expect(withPermission.recipientName).toBe('Mẹ Yêu');
    expect(withPermission.amountVnd).toBe(200_000);
  });
});
