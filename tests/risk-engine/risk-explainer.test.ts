import { describe, expect, it } from 'vitest';
import { evaluateReceiverCentricV2 } from '@/lib/risk-engine/receiver-centric';
import { explainTransferRisk, isReceiverFlagged } from '@/lib/risk-engine/risk-explainer';
import { DEFAULT_USER_TRUSTED_KEYS, findRecipientIntel } from '@/lib/db/seed-data';

function explain(params: {
  bank: string;
  account: string;
  label: string;
  amount: number;
  message: string;
  balance?: number;
}) {
  const intel = findRecipientIntel(params.bank, params.account);
  if (!intel) throw new Error(`missing seed intel ${params.bank}:${params.account}`);
  const channel = params.bank === 'MOMO' ? 'momo' : 'bank';
  const evaluation = evaluateReceiverCentricV2({
    sender: {
      sender_full_name: 'NGUYEN NHAT MINH',
      wallet_balance_vnd: params.balance ?? 5_250_000,
      saved_trusted_keys: DEFAULT_USER_TRUSTED_KEYS,
    },
    transfer: {
      channel_type: channel === 'momo' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
      bank_or_wallet_code: params.bank,
      account_number: params.account,
      amount_vnd: params.amount,
      claimed_recipient_label: params.label,
      message: params.message,
    },
    recipient_intel: intel,
  });
  return {
    intel,
    evaluation,
    explanation: explainTransferRisk({
      evaluation,
      intel,
      channel,
      amount: params.amount,
      walletBalance: params.balance ?? 5_250_000,
      recipientLabel: params.label,
      recipientAccount: params.account,
      bankName: params.bank,
      message: params.message,
      priorTransfersToRecipient: 0,
    }),
  };
}

describe('explainTransferRisk (MIRA V2.2)', () => {
  it('giả danh Công an: nêu rõ tài khoản cá nhân, kịch bản và câu hỏi về Công an', () => {
    const { explanation } = explain({
      bank: 'MBBANK',
      account: '889900112233',
      label: 'Can bo Bo Cong An xac minh',
      amount: 2_500_000,
      message: 'Chuyen tien tam giu xac minh ho so dieu tra',
    });
    expect(['warning', 'danger']).toContain(explanation.light);
    expect(explanation.headline).toContain('tài khoản cá nhân');
    expect(explanation.groups.find((g) => g.key === 'context')?.status).toBe('bad');
    expect(explanation.scamPattern?.title).toContain('Công an');
    expect(explanation.challengeQuestion).toContain('Công an');
    expect(explanation.receiver.events.length).toBeGreaterThan(0);
    expect(explanation.engineEvidence.length).toBeGreaterThan(0);
  });

  it('đánh dấu mâu thuẫn trên các dòng chi tiết của màn Xác nhận', () => {
    const { explanation } = explain({
      bank: 'MBBANK',
      account: '889900112233',
      label: 'Can bo Bo Cong An xac minh',
      amount: 2_500_000,
      message: 'Chuyen tien tam giu xac minh ho so dieu tra',
    });
    expect(explanation.rowFlags.claimedLabel?.label).toBe('Không phải tổ chức');
    expect(explanation.rowFlags.officialHolder?.label).toBe('Tài khoản mới');
    expect(explanation.rowFlags.message?.label).toBe('Giống kịch bản lừa đảo');
    expect(explanation.topReasons.length).toBeGreaterThan(0);
    expect(explanation.topReasons.length).toBeLessThanOrEqual(3);
    expect(explanation.topReasons.every((r) => r.tone === 'bad' || r.tone === 'warn')).toBe(true);
  });

  it('ví Mule nhiệm vụ: bật cảnh báo sớm và giải thích dòng tiền gom-rút', () => {
    const { intel, explanation } = explain({
      bank: 'MOMO',
      account: '0359887766',
      label: 'Chi Tai CSKH nhiem vu TikTok',
      amount: 1_500_000,
      message: 'Nap tien lam nhiem vu nhan hoa hong',
    });
    expect(isReceiverFlagged(intel)).toBe(true);
    expect(explanation.receiverAlert?.headline).toContain('người báo lừa đảo');
    const receiver = explanation.groups.find((g) => g.key === 'receiver')!;
    expect(receiver.status).toBe('bad');
    expect(receiver.signals.some((s) => s.text.includes('Rút ra 98%'))).toBe(true);
    expect(explanation.receiver.badge.label).toBe('Bị theo dõi');
  });

  it('blacklist SIMO: chặn cứng, không cho tiếp tục', () => {
    const { explanation } = explain({
      bank: 'ACB',
      account: '6666888899',
      label: 'HOANG VAN LUAT',
      amount: 500_000,
      message: 'Chuyen khoan',
    });
    expect(explanation.light).toBe('blocked');
    expect(explanation.receiverBlocked).toBe(true);
    expect(explanation.receiver.badge.label).toBe('Danh sách đen');
  });

  it('hack Zalo trùng số người quen ở ngân hàng khác: báo không phải người quen', () => {
    const { explanation } = explain({
      bank: 'VPB',
      account: '0903888889',
      label: 'Anh Thành mượn gấp',
      amount: 2_000_000,
      message: 'Chuyen gap cho anh muon dung goi',
    });
    expect(explanation.headline).toContain('không phải tài khoản người quen');
    expect(explanation.scamPattern?.title).toContain('mượn tiền');
  });

  it('người quen trong danh bạ: an toàn, không có tín hiệu xấu', () => {
    const { intel, explanation } = explain({
      bank: 'MOMO',
      account: '0903888889',
      label: 'Đạt Thành',
      amount: 150_000,
      message: 'Tien an trua',
    });
    expect(isReceiverFlagged(intel)).toBe(false);
    expect(explanation.light).toBe('safe');
    expect(explanation.receiverAlert).toBeNull();
    expect(explanation.groups.every((g) => g.status !== 'bad')).toBe(true);
    expect(explanation.rowFlags).toEqual({ claimedLabel: null, officialHolder: null, message: null });
    expect(explanation.topReasons).toEqual([]);
  });

  it('tên thật "Phạm Hải Quân": không bị nhầm là giả danh Hải quan', () => {
    const { intel, explanation } = explain({
      bank: 'TPB',
      account: '02348877661',
      label: 'Anh Pham Hai Quan freelancer',
      amount: 1_500_000,
      message: 'Thanh toan thiet ke landing page',
    });
    expect(isReceiverFlagged(intel)).toBe(false);
    expect(explanation.groups.find((g) => g.key === 'context')?.status).not.toBe('bad');
  });
});
