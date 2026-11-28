import { describe, expect, it } from 'vitest';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { canConfirmWakeupPrompt, evaluateWalletTransfer } from '@/lib/risk-engine';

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

  it('Tôn trọng danh sách tin cậy tùy chỉnh kể cả khi trusted_account_numbers = []', () => {
    const emptyTrustWallet = {
      ...createDefaultWalletState(),
      trusted_account_numbers: [],
    };
    const resEmpty = evaluateWalletTransfer(emptyTrustWallet, {
      recipient_account: '0903888889', // Đạt Thành trong seed nhưng đã xóa khỏi whitelist ví
      recipient_name: 'Đạt Thành',
      amount: 200_000,
      device_context: { is_in_call: false, is_off_hours: false },
      now_ms: Date.parse('2026-11-28T14:00:00+07:00'),
    });

    expect(resEmpty.is_trusted_recipient).toBe(false);
    expect(resEmpty.pillar_scores.receiver).toBe(15);
    expect(resEmpty.pillar_scores.total).toBe(15);

    const customTrustWallet = {
      ...createDefaultWalletState(),
      trusted_account_numbers: ['0999888777'],
    };
    const resCustom = evaluateWalletTransfer(customTrustWallet, {
      recipient_account: '0999888777',
      amount: 500_000,
      device_context: { is_in_call: false, is_off_hours: false },
      now_ms: Date.parse('2026-11-28T14:00:00+07:00'),
    });
    expect(resCustom.is_trusted_recipient).toBe(true);
    expect(resCustom.pillar_scores.receiver).toBe(-25);
    expect(resCustom.pillar_scores.total).toBe(0);
  });

  it('Tự động nối cảnh báo phishing gần đây từ WalletState và các cờ ngữ cảnh đầy đủ', () => {
    const nowMs = Date.parse('2026-11-28T15:00:00+07:00');
    const walletWithRecentPhishing = {
      ...createDefaultWalletState(),
      last_phishing_alert_at: new Date(nowMs - 10 * 60 * 1000).toISOString(),
    };

    const res = evaluateWalletTransfer(walletWithRecentPhishing, {
      recipient_account: '0999444555',
      amount: 3_000_000,
      device_context: {
        is_in_call: false,
        recent_call_ended_within_5m: true,
        is_off_hours: false,
        fast_paste_detected: true,
      },
      now_ms: nowMs,
    });

    expect(res.risk_flags).toContain('ACTIVE_OR_RECENT_CALL_DURING_TX');
    expect(res.risk_flags).toContain('FAST_PASTE_OR_PHISHING');
    expect(res.pillar_scores.context).toBe(30); // +20 recent_call_5m + 10 phishing/paste
    expect(res.pillar_scores.total).toBeGreaterThanOrEqual(80);
  });

  it('Khóa xác nhận sớm trong suốt thời gian đếm ngược 30 giây', () => {
    expect(canConfirmWakeupPrompt(30)).toBe(false);
    expect(canConfirmWakeupPrompt(1)).toBe(false);
    expect(canConfirmWakeupPrompt(0)).toBe(true);
  });
});
