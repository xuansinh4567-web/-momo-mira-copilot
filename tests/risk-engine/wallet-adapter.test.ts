import { describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { evaluateWalletTransfer } from '@/lib/risk-engine';

describe('evaluateWalletTransfer - Pre-Transfer Wallet Integration', () => {
  it('Chặn tự động STK trong Blacklist (6666888899) ngay trong luồng ví trước khi trừ tiền', () => {
    const wallet = createDefaultWalletState();
    const res = evaluateWalletTransfer(wallet, {
      recipient_account: '6666888899',
      recipient_name: 'HOANG VAN LUAT',
      amount: 100_000,
      device_context: { is_in_call: false, is_off_hours: false },
      now_ms: Date.parse('2026-11-28T14:00:00+07:00'),
    });

    expect(res.action_tier).toBe('BLOCKED_BLACKLIST');
    expect(res.pillar_scores.total).toBe(100);
  });

  it('Tạm giữ 15 phút (CRITICAL_ESCROW_HOLD) khi chuyển tới Mule Account 9988776655', () => {
    const wallet = createDefaultWalletState();
    const res = evaluateWalletTransfer(wallet, {
      recipient_account: '9988776655',
      recipient_name: 'NGUYEN VAN HUNG',
      amount: 3_000_000,
      message: 'Chuyen tien phuc vu dieu tra',
      device_context: { is_in_call: true, is_off_hours: false },
      now_ms: Date.parse('2026-11-28T14:00:00+07:00'),
    });

    expect(res.action_tier).toBe('CRITICAL_ESCROW_HOLD');
    expect(res.pillar_scores.total).toBeGreaterThanOrEqual(80);
  });

  it('Cộng dồn giao dịch chia nhỏ trong 60p từ lịch sử ví và không auto-trust người mới trong recent_contacts', () => {
    const wallet = createDefaultWalletState();
    const nowMs = Date.parse('2026-11-28T14:30:00+07:00');
    wallet.recent_contacts = [
      {
        id: 'rc_stranger',
        name: 'Người mới quen',
        phone_or_account: '0999111222',
        channel: 'Ví MoMo',
        avatar_bg: 'bg-pink-500',
        initials: 'NM',
      },
      ...wallet.recent_contacts,
    ];
    wallet.transactions = [
      {
        id: 'CK_PREV_1',
        title: 'Chuyển đến Người mới quen',
        counterparty: 'Người mới quen',
        counterparty_account: '0999111222',
        direction: 'out',
        category: 'Chuyển tiền',
        amount: 150_000,
        fee: 0,
        note: 'Dot 1',
        source_label: 'Ví MoMo',
        status: 'Thành công',
        created_at: new Date(nowMs - 10 * 60 * 1000).toISOString(),
      },
      {
        id: 'CK_BLOCKED_IGNORE',
        title: 'Giao dịch bị chặn không tính vào tổng',
        counterparty: 'Đối tượng chặn',
        counterparty_account: '6666888899',
        direction: 'out',
        category: 'Chuyển tiền',
        amount: 5_000_000,
        fee: 0,
        note: 'Blocked',
        source_label: 'Ví MoMo',
        status: 'Bị chặn',
        created_at: new Date(nowMs - 5 * 60 * 1000).toISOString(),
      },
      ...wallet.transactions,
    ];

    const res = evaluateWalletTransfer(wallet, {
      recipient_account: '0999111222',
      recipient_name: 'Người mới quen',
      amount: 100_000,
      device_context: { is_in_call: true, is_off_hours: false },
      now_ms: nowMs,
    });

    expect(res.is_trusted_recipient).toBe(false);
    expect(res.eval_amount).toBe(250_000);
    expect(res.materiality_exempt).toBe(false);
    expect(res.action_tier).toBe('WAKE_UP_PROMPT');
  });
});
