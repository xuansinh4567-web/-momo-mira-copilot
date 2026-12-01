import { describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { parseAmountFromText, parseVoiceTransferCommand } from '@/lib/mira/voice-command';

describe('MIRA Voice Transfer Command Parser', () => {
  it('phân tích chính xác các định dạng số tiền tiếng Việt và số nói', () => {
    expect(parseAmountFromText('Chuyển 200k cho Đạt Thành')).toBe(200_000);
    expect(parseAmountFromText('Chuyển 2 triệu rưỡi cho Minh Thư')).toBe(2_500_000);
    expect(parseAmountFromText('Gửi 1tr5 cho Trần Văn Nam')).toBe(1_500_000);
    expect(parseAmountFromText('Chuyển 500 nghìn')).toBe(500_000);
    expect(parseAmountFromText('Chuyển hai trăm ngàn cho Đạt Thành')).toBe(200_000);
    expect(parseAmountFromText('Chuyển 1.250.000đ tiền nhà')).toBe(1_250_000);
    expect(parseAmountFromText('Chuyển 2 triệu cho Chị Tư Chợ')).toBe(2_000_000);
    expect(parseAmountFromText('Chuyển 500k vào 889900112233 MB Bank', ['889900112233'])).toBe(500_000);
  });

  it('mở thẳng bước confirm khi nhận đủ người nhận trong danh bạ MoMo và số tiền hợp lệ', () => {
    const wallet = createDefaultWalletState();
    const res = parseVoiceTransferCommand('Chuyển 200k cho Đạt Thành', wallet);

    expect(res.isTransferCommand).toBe(true);
    expect(res.channel).toBe('momo');
    expect(res.recipientAccount).toBe('0903888889');
    expect(res.recipientName).toBe('Đạt Thành');
    expect(res.amountVnd).toBe(200_000);
    expect(res.readyForConfirm).toBe(true);
    expect(res.insufficientBalance).toBe(false);
    expect(res.flow).toMatchObject({
      type: 'transfer',
      mode: 'momo',
      initialStep: 'confirm',
      prefillRecipient: {
        name: 'Đạt Thành',
        phone_or_account: '0903888889',
        amount: 200_000,
      },
    });
  });

  it('trích xuất đúng ghi chú và tên riêng, không nhầm từ đệm "cho" với "Chị Tư Chợ"', () => {
    const wallet = createDefaultWalletState();

    const thuRes = parseVoiceTransferCommand(
      'Chuyển hai trăm ngàn cho Minh Thư nội dung trả tiền cà phê',
      wallet
    );
    expect(thuRes.readyForConfirm).toBe(true);
    expect(thuRes.recipientName).toBe('Minh Thư');
    expect(thuRes.amountVnd).toBe(200_000);
    expect(thuRes.note).toBe('trả tiền cà phê');
    expect(thuRes.flow.initialStep).toBe('confirm');

    const namRes = parseVoiceTransferCommand('Chuyển 1tr5 cho Nam', wallet);
    expect(namRes.readyForConfirm).toBe(true);
    expect(namRes.channel).toBe('bank');
    expect(namRes.bankName).toBe('Techcombank');
    expect(namRes.recipientName).toBe('Trần Văn Nam');
    expect(namRes.recipientAccount).toBe('19034567890011');
    expect(namRes.amountVnd).toBe(1_500_000);
    expect(namRes.flow.initialStep).toBe('confirm');

    const chiTuRes = parseVoiceTransferCommand('Chuyển 2 triệu cho Chị Tư', wallet);
    expect(chiTuRes.readyForConfirm).toBe(true);
    expect(chiTuRes.recipientName).toBe('Chị Tư Chợ');
    expect(chiTuRes.amountVnd).toBe(2_000_000);
    expect(chiTuRes.flow.initialStep).toBe('confirm');
  });

  it('nhận diện số tài khoản ngân hàng + đối chiếu chủ TK để đi thẳng bước confirm qua lá chắn MIRA', () => {
    const wallet = createDefaultWalletState();
    const res = parseVoiceTransferCommand('Chuyển 2.5 triệu vào 889900112233 MB Bank', wallet);

    expect(res.isTransferCommand).toBe(true);
    expect(res.channel).toBe('bank');
    expect(res.bankName).toBe('MB Bank');
    expect(res.recipientAccount).toBe('889900112233');
    expect(res.recipientName.length).toBeGreaterThanOrEqual(2);
    expect(res.amountVnd).toBe(2_500_000);
    expect(res.readyForConfirm).toBe(true);
    expect(res.flow.initialStep).toBe('confirm');
  });

  it('lùi về bước input khi vượt quá số dư ví hoặc thiếu thông tin bắt buộc', () => {
    const wallet = createDefaultWalletState();

    const overBalance = parseVoiceTransferCommand('Chuyển 20 triệu cho Đạt Thành', wallet);
    expect(overBalance.isTransferCommand).toBe(true);
    expect(overBalance.insufficientBalance).toBe(true);
    expect(overBalance.readyForConfirm).toBe(false);
    expect(overBalance.flow.initialStep).toBe('input');
    expect(overBalance.flow.prefillRecipient?.amount).toBe(20_000_000);

    const missingAmount = parseVoiceTransferCommand('Chuyển tiền cho Đạt Thành', wallet);
    expect(missingAmount.isTransferCommand).toBe(true);
    expect(missingAmount.amountVnd).toBeNull();
    expect(missingAmount.readyForConfirm).toBe(false);
    expect(missingAmount.flow.initialStep).toBe('input');
    expect(missingAmount.flow.prefillRecipient?.name).toBe('Đạt Thành');

    const nonTransfer = parseVoiceTransferCommand('Số dư ví của tôi còn bao nhiêu?', wallet);
    expect(nonTransfer.isTransferCommand).toBe(false);
    expect(nonTransfer.flow.initialStep).toBe('input');
  });
});
