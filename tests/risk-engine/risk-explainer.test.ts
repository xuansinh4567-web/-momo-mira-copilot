import { describe, expect, it } from 'vitest';
import { evaluateThreePillars } from '@/lib/risk-engine/three-pillars';
import { explainTransferRisk } from '@/lib/risk-engine/risk-explainer';
import { findMuleIntelByAccount } from '@/lib/db/seed-data';
import type { DeviceContext, RiskEvaluationInput } from '@/types/mira';

const persona: RiskEvaluationInput['persona'] = {
  id: 'lan_tieuthuong',
  wallet_balance: 5_000_000,
  avg_tx_amount: 185_000,
  max_historical_tx: 1_500_000,
  historical_tx_count: 30,
  active_hours_range: '06:00-22:00',
  trusted_contacts: [
    { name: 'Con gái', account_number: '0903888889', bank_or_wallet_name: 'Ví MoMo', relationship: 'Gia đình' },
  ],
  adaptive_verified_whitelist: [],
};

const quiet: DeviceContext = { is_in_call: false, is_off_hours: false };

function explain(account: string, amount: number, ctx: DeviceContext, message = 'Chuyen tien') {
  const intel = findMuleIntelByAccount(account);
  const evaluation = evaluateThreePillars({
    persona,
    recipient_account: account,
    amount,
    message,
    device_context: ctx,
    mule_intel: intel,
  });
  return explainTransferRisk({
    evaluation,
    intel,
    amount,
    walletBalance: persona.wallet_balance,
    recipientName: intel?.account_holder_name ?? 'Nguoi nhan',
    recipientAccount: account,
    bankName: intel?.bank_or_wallet_name ?? 'Ví MoMo',
    message,
    deviceContext: ctx,
    priorTransfersToRecipient: 0,
  });
}

describe('explainTransferRisk', () => {
  it('giải thích tài khoản mule bằng lịch sử giao dịch của người nhận', () => {
    const result = explain('9988776655', 3_000_000, { ...quiet, is_in_call: true }, 'phuc vu dieu tra');
    expect(result.light).toBe('danger');
    const receiver = result.groups.find((g) => g.key === 'receiver')!;
    expect(receiver.status).toBe('bad');
    expect(receiver.signals.some((s) => s.text.includes('báo cáo lừa đảo'))).toBe(true);
    expect(receiver.signals.some((s) => s.text.includes('chuyển đi ngay'))).toBe(true);
    expect(result.receiver.events.length).toBeGreaterThan(0);
    expect(result.scamPattern?.title).toContain('Công an');
  });

  it('có cảnh báo sớm về người nhận cho tài khoản bị báo cáo, không có cho tài khoản sạch', () => {
    const mule = explain('9988776655', 100_000, quiet);
    expect(mule.receiverAlert?.headline).toContain('4 người báo lừa đảo');
    expect(mule.recipientStatus).toBe('SUSPECTED_MULE');
    expect(explain('6666888899', 100_000, quiet).receiverAlert?.headline).toContain('khóa');
    expect(explain('0903888889', 100_000, quiet).receiverAlert).toBeNull();
  });

  it('câu hỏi Có/Không theo kịch bản lừa đảo, có câu mặc định khi không rõ kịch bản', () => {
    const authority = explain('9988776655', 3_000_000, { ...quiet, is_in_call: true }, 'phuc vu dieu tra');
    expect(authority.challengeQuestion).toContain('Công an');
    const unknown = explain('0977123456', 4_200_000, quiet);
    expect(unknown.challengeQuestion.length).toBeGreaterThan(10);
  });

  it('tài khoản blacklist được đánh dấu đã chặn', () => {
    const result = explain('6666888899', 500_000, quiet);
    expect(result.light).toBe('blocked');
    expect(result.receiver.badge.label).toBe('Đã bị khóa');
  });

  it('người quen, số tiền nhỏ là an toàn và có lý do tích cực', () => {
    const result = explain('0903888889', 150_000, quiet);
    expect(result.light).toBe('safe');
    expect(result.groups.every((g) => g.status === 'good' || g.status === 'neutral')).toBe(true);
  });

  it('người lạ chưa có dữ liệu: nêu rõ lần đầu chuyển và tỷ lệ số dư', () => {
    const result = explain('0977123456', 4_200_000, { ...quiet, recent_call_ended_within_5m: true });
    const receiver = result.groups.find((g) => g.key === 'receiver')!;
    const amount = result.groups.find((g) => g.key === 'amount')!;
    expect(receiver.signals.some((s) => s.text.includes('Lần đầu'))).toBe(true);
    expect(amount.signals.some((s) => s.text.includes('số dư'))).toBe(true);
    expect(result.receiver.dataNote).toContain('chưa có dữ liệu');
  });
});
