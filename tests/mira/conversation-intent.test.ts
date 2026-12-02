import { describe, expect, it } from 'vitest';
import { buildMiraReply } from '@/components/wallet/MiraChatModal';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { classifyIntent } from '@/lib/mira/bot';
import { classifyConversationIntent } from '@/lib/mira/conversation-intent';
import { generateMiraExplanation } from '@/lib/mira/llm-adapter';
import { parseVoiceTransferCommand } from '@/lib/mira/voice-command';

const wallet = createDefaultWalletState();

describe('MIRA A–G conversation policy', () => {
  it.each([
    'Hôm nay có khuyến mãi chuyển tiền không?',
    'Chuyển tiền ngoài ngân hàng mất bao lâu?',
    'Phí chuyển tiền bao nhiêu tiền?',
    'Cách thêm danh bạ chuyển tiền?',
    'Bạn Thành trong danh sách chuyển khoản là ai?',
    'Chuyển tiền',
    'Chuyển cho Thành',
    'Đạt Thành',
    '0903888889',
    'Lịch sử chuyển tiền của tôi',
    'Số dư ví hiện tại bao nhiêu?',
  ])('does not offer or auto-open a transfer for %s', (message) => {
    const result = buildMiraReply(message, wallet, 'vi');
    expect(result).not.toHaveProperty('autoOpenFlow');
    expect(result.message.action?.flow?.type).not.toBe('transfer');
  });

  it.each([
    'Hôm nay có khuyến mãi chuyển tiền không?',
    'Chuyển tiền ngoài ngân hàng mất bao lâu?',
    'Lịch sử chuyển tiền của tôi',
    'Không chuyển 200k cho Đạt Thành',
  ])('does not parse informational/negative input as voice consent: %s', (message) => {
    expect(parseVoiceTransferCommand(message, wallet).isTransferCommand).toBe(false);
    expect(classifyIntent(message)).not.toBe('pre_transfer_check');
  });

  it('answers FAQ topics differently and does not assert live promotion availability', () => {
    const promo = buildMiraReply('Hôm nay có khuyến mãi chuyển tiền không?', wallet, 'vi');
    const time = buildMiraReply('Chuyển tiền ngoài ngân hàng mất bao lâu?', wallet, 'vi');
    expect(promo.message.text).toContain('chưa có dữ liệu xác thực');
    expect(time.message.text).toContain('Thời gian nhận tiền');
    expect(promo.message.text).not.toBe(time.message.text);
    expect(classifyConversationIntent('Cách thêm danh bạ chuyển tiền?')).toBe('faq');
  });

  it('asks for only the missing transfer amount', () => {
    const result = buildMiraReply('Chuyển cho Đạt Thành', wallet, 'vi');
    expect(result.message.text).toContain('bao nhiêu');
    expect(result.message.text).toContain('Đạt Thành');
    expect(result.message.action).toBeUndefined();
  });

  it('asks again instead of choosing between recipients with the same given name', () => {
    const duplicateWallet = { ...wallet, recent_contacts: [
      ...wallet.recent_contacts,
      { ...wallet.recent_contacts[0], id: 'other_thanh', name: 'Nguyễn Thành', phone_or_account: '0901234000' },
    ] };
    const result = buildMiraReply('Chuyển 200k cho Thành', duplicateWallet, 'vi');
    expect(result.message.action).toBeUndefined();
    expect(result.message.text).toContain('cho ai');
  });

  it('does not invent a bank for an unknown account', () => {
    const result = parseVoiceTransferCommand('Chuyển 200k cho Anh An số 123456789123', wallet);
    expect(result.bankName).toBeUndefined();
    expect(result.readyForConfirm).toBe(false);
  });

  it('keeps general knowledge and unsupported tasks separate from wallet actions', () => {
    expect(classifyConversationIntent('Hướng dẫn thuật toán Fibonacci')).toBe('general');
    expect(classifyConversationIntent('Albert Einstein là ai?')).toBe('general');
    expect(classifyConversationIntent('Đăng nhập hộ tài khoản người khác')).toBe('unsupported');
  });

  it('uses available wallet history without proposing another transaction', () => {
    const result = buildMiraReply('Tôi đã chuyển tiền cho ai?', wallet, 'vi');
    expect(result.isGenericFallback).toBe(false);
    expect(result.message.text).toContain('giao dịch chi tiêu');
    expect(result.message.action?.flow).toBeUndefined();
  });

  it('summarizes complete transfer details and waits for explicit button consent', () => {
    const result = buildMiraReply('Chuyển 200k cho Đạt Thành nội dung trả cà phê', wallet, 'vi');
    expect(result).not.toHaveProperty('autoOpenFlow');
    expect(result.message.text).toContain('200.000');
    expect(result.message.text).toContain('Đạt Thành');
    expect(result.message.text).toContain('trả cà phê');
    expect(result.message.action?.flow).toMatchObject({ type: 'transfer', initialStep: 'confirm' });
  });

  it('explains Fibonacci in fallback without refusing general knowledge', async () => {
    const reply = await generateMiraExplanation({
      intent: 'general_help', modelId: 'rule-fallback', forceMock: true,
      sanitizedUserText: 'Thuật toán Fibonacci là gì?', ragEvidence: [], evidenceBullets: [],
    });
    expect(reply.text).toContain('tổng hai số đứng trước');
    expect(reply.text).toContain('Trợ lý AI Ví MoMo');
    expect(reply.text).not.toContain('chưa có đủ dữ liệu');
  });
});
