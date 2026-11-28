import { describe, expect, it } from 'vitest';
import { evaluateThreePillars } from '@/lib/risk-engine';
import { SEED_MULE_INTEL, findMuleIntelByAccount, findSeedPersona } from '@/lib/db/seed-data';
import { RiskEvaluationInput } from '@/types/mira';

const CLEAN_NEW_SELLER = findMuleIntelByAccount('0912009988', SEED_MULE_INTEL)!;
const SUSPECTED_MULE_HUNG = findMuleIntelByAccount('9988776655', SEED_MULE_INTEL)!;
const BLACKLISTED_LUAT = findMuleIntelByAccount('6666888899', SEED_MULE_INTEL)!;

describe('evaluateThreePillars - Enterprise-Hardened 3-Pillar Risk Engine', () => {
  it('1. Cho phép chuyển tiền thường ngày cho người quen trong danh bạ (Minh -> Đạt Thành 200k = SAFE 0đ)', () => {
    const minh = findSeedPersona('minh_sv');
    const result = evaluateThreePillars({
      persona: minh,
      recipient_account: '0903888889',
      recipient_name: 'Đạt Thành',
      amount: 200_000,
      message: 'Tiền ăn lẩu tối nay',
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: findMuleIntelByAccount('0903888889'),
    });

    expect(result.is_trusted_recipient).toBe(true);
    expect(result.pillar_scores.receiver).toBe(-25);
    expect(result.pillar_scores.total).toBe(0);
    expect(result.action_tier).toBe('SAFE');
    expect(result.requires_llm_intervention).toBe(false);
    expect(result.latency_ms).toBeLessThanOrEqual(15);
  });

  it('2. Ví còn 100k chuyển 80k đơn lẻ đêm khuya cho STK sạch -> SAFE (< 35đ) nhờ MATERIALITY_EXEMPT', () => {
    const minh = {
      ...findSeedPersona('minh_sv'),
      wallet_balance: 100_000,
    };

    const result = evaluateThreePillars({
      persona: minh,
      recipient_account: '0999000111',
      amount: 80_000,
      message: 'Mua ly cà phê khuya',
      device_context: { is_in_call: false, is_off_hours: true },
      mule_intel: null,
    });

    expect(result.materiality_exempt).toBe(true);
    expect(result.risk_flags).toContain('MATERIALITY_EXEMPT');
    expect(result.pillar_scores.sender).toBe(0);
    expect(result.pillar_scores.context).toBe(15);
    expect(result.pillar_scores.receiver).toBe(15);
    expect(result.pillar_scores.total).toBe(30);
    expect(result.action_tier).toBe('SAFE');
  });

  it('3. Cộng dồn cả lệnh đang xét trong 60 phút: trước 150k + đang chuyển 100k = 250k -> hủy miễn trừ & kích hoạt sàn gọi 65đ', () => {
    const lan = findSeedPersona('lan_tieuthuong');
    const result = evaluateThreePillars({
      persona: lan,
      recipient_account: '0999000222',
      amount: 100_000,
      prior_60m_untrusted_sum: 150_000,
      prior_30m_untrusted_count: 1,
      device_context: { is_in_call: true, is_off_hours: false },
      mule_intel: null,
    });

    expect(result.eval_amount).toBe(250_000);
    expect(result.eval_velocity_30m).toBe(2);
    expect(result.materiality_exempt).toBe(false);
    expect(result.risk_flags).toContain('CALL_TO_UNTRUSTED_FLOOR');
    expect(result.pillar_scores.total).toBe(65);
    expect(result.action_tier).toBe('WAKE_UP_PROMPT');
  });

  it('4. Chặn chia nhỏ (Smurfing): 4 lệnh x 150k trong 30p (3 lệnh trước = 450k, lệnh 4 = 150k -> eval = 600k)', () => {
    const minh = findSeedPersona('minh_sv');
    const result = evaluateThreePillars({
      persona: minh,
      recipient_account: '0999000333',
      amount: 150_000,
      prior_60m_untrusted_sum: 450_000,
      prior_30m_untrusted_count: 3,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: null,
    });

    expect(result.eval_amount).toBe(600_000);
    expect(result.eval_velocity_30m).toBe(4);
    expect(result.materiality_exempt).toBe(false);
    expect(result.risk_flags).toContain('STRUCTURING_OR_VELOCITY_PATTERN');
    expect(result.pillar_scores.sender).toBeGreaterThanOrEqual(25);
  });

  it('5. Giao dịch nhỏ 100k (< 200k) tới người mới CLEAN khi đang gọi điện & ngoài giờ -> 50đ NOTICE (RULE-05, không popup 30s)', () => {
    const lan = findSeedPersona('lan_tieuthuong');
    const result = evaluateThreePillars({
      persona: lan,
      recipient_account: CLEAN_NEW_SELLER.account_number,
      amount: 100_000,
      device_context: { is_in_call: true, is_off_hours: true },
      mule_intel: CLEAN_NEW_SELLER,
    });

    expect(result.materiality_exempt).toBe(true);
    expect(result.pillar_scores.sender).toBe(0);
    expect(result.pillar_scores.context).toBe(35);
    expect(result.pillar_scores.receiver).toBe(15);
    expect(result.pillar_scores.escalation_floor).toBe(0);
    expect(result.pillar_scores.total).toBe(50);
    expect(result.action_tier).toBe('NOTICE');
  });

  it('6. Khoảng nửa mở không chồng lấn tại mốc tỷ lệ 1.5x và 3.0x', () => {
    const basePersona = {
      ...findSeedPersona('hoang_vp'),
      wallet_balance: 50_000_000,
      avg_tx_amount: 10_000_000, // Cô lập tín hiệu ratio, không kích hoạt đột biến avg
      max_historical_tx: 2_000_000,
      historical_tx_count: 20,
    };

    const atExact15 = evaluateThreePillars({
      persona: basePersona,
      recipient_account: '0999000444',
      amount: 3_000_000, // ratio = 1.5 chính xác -> +10đ
      device_context: { is_in_call: false, is_off_hours: false },
    });
    expect(atExact15.pillar_scores.sender).toBe(10);

    const above15 = evaluateThreePillars({
      persona: basePersona,
      recipient_account: '0999000444',
      amount: 3_000_001, // 1.5 < ratio <= 3.0 -> +18đ
      device_context: { is_in_call: false, is_off_hours: false },
    });
    expect(above15.pillar_scores.sender).toBe(18);

    const atExact30 = evaluateThreePillars({
      persona: basePersona,
      recipient_account: '0999000444',
      amount: 6_000_000, // ratio = 3.0 chính xác -> +18đ
      device_context: { is_in_call: false, is_off_hours: false },
    });
    expect(atExact30.pillar_scores.sender).toBe(18);

    const above30 = evaluateThreePillars({
      persona: basePersona,
      recipient_account: '0999000444',
      amount: 6_000_001, // ratio > 3.0 -> +25đ
      device_context: { is_in_call: false, is_off_hours: false },
    });
    expect(above30.pillar_scores.sender).toBe(25);
  });

  it('7. Giao dịch mua máy ảnh Second-hand 6tr cho người mới sạch -> NOTICE (35–64đ), không khóa tiền (AC-007)', () => {
    const lan = findSeedPersona('lan_tieuthuong');
    const result = evaluateThreePillars({
      persona: lan,
      recipient_account: CLEAN_NEW_SELLER.account_number,
      recipient_name: CLEAN_NEW_SELLER.account_holder_name,
      amount: 6_000_000,
      message: 'Mua may anh Sony A6000',
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: CLEAN_NEW_SELLER,
    });

    expect(result.pillar_scores.sender).toBe(38); // +18 (3.0x max) + 20 (>=10x avg)
    expect(result.pillar_scores.context).toBe(0);
    expect(result.pillar_scores.receiver).toBe(15);
    expect(result.pillar_scores.total).toBe(53);
    expect(result.action_tier).toBe('NOTICE');
  });

  it('8. Đang gọi điện hoặc vừa cúp máy <= 5p chuyển >= 200k cho người lạ CLEAN -> chạm sàn 65đ WAKE_UP_PROMPT', () => {
    const lan = findSeedPersona('lan_tieuthuong');
    const inCallResult = evaluateThreePillars({
      persona: lan,
      recipient_account: '0999000555',
      amount: 300_000,
      device_context: { is_in_call: true, is_off_hours: false },
    });
    expect(inCallResult.pillar_scores.total).toBe(65);
    expect(inCallResult.action_tier).toBe('WAKE_UP_PROMPT');

    const recentCallResult = evaluateThreePillars({
      persona: lan,
      recipient_account: '0999000555',
      amount: 300_000,
      device_context: {
        is_in_call: false,
        recent_call_ended_within_5m: true,
        is_off_hours: false,
      },
    });
    expect(recentCallResult.pillar_scores.context).toBe(20);
    expect(recentCallResult.pillar_scores.total).toBe(65);
    expect(recentCallResult.action_tier).toBe('WAKE_UP_PROMPT');
  });

  it('9. STK đích SUSPECTED_MULE (9988776655): S_Receiver = min(45, 15+35) = 45đ và kích hoạt sàn cứng >= 80đ PENDING_HOLD', () => {
    const lan = findSeedPersona('lan_tieuthuong');

    // Trường hợp số tiền 300k ban ngày, không gọi điện -> sàn cứng vẫn đẩy lên 80đ CRITICAL_ESCROW_HOLD
    const moderateAmountToMule = evaluateThreePillars({
      persona: lan,
      recipient_account: SUSPECTED_MULE_HUNG.account_number,
      amount: 300_000,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: SUSPECTED_MULE_HUNG,
    });
    expect(moderateAmountToMule.pillar_scores.receiver).toBe(45);
    expect(moderateAmountToMule.pillar_scores.raw_sum).toBe(45);
    expect(moderateAmountToMule.pillar_scores.escalation_floor).toBe(80);
    expect(moderateAmountToMule.pillar_scores.total).toBe(80);
    expect(moderateAmountToMule.action_tier).toBe('CRITICAL_ESCROW_HOLD');

    // Trường hợp chuẩn UC-003: Cô Lan chuyển 15tr + gọi điện + từ khóa phục vụ điều tra -> 100/100
    const uc003Result = evaluateThreePillars({
      persona: lan,
      recipient_account: SUSPECTED_MULE_HUNG.account_number,
      recipient_name: SUSPECTED_MULE_HUNG.account_holder_name,
      amount: 15_000_000,
      message: 'Chuyen khoan phuc vu dieu tra xac minh tai khoan',
      device_context: { is_in_call: true, is_off_hours: false },
      mule_intel: SUSPECTED_MULE_HUNG,
    });
    expect(uc003Result.pillar_scores.sender).toBe(45);
    expect(uc003Result.pillar_scores.context).toBe(35);
    expect(uc003Result.pillar_scores.receiver).toBe(45);
    expect(uc003Result.pillar_scores.total).toBe(100);
    expect(uc003Result.action_tier).toBe('CRITICAL_ESCROW_HOLD');
  });

  it('10. Hard Gate BLACKLISTED (RULE-09): chặn tự động 100/100 ngay cả với 50.000đ', () => {
    const hoang = findSeedPersona('hoang_vp');
    const result = evaluateThreePillars({
      persona: hoang,
      recipient_account: BLACKLISTED_LUAT.account_number,
      amount: 50_000,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: BLACKLISTED_LUAT,
    });

    expect(result.action_tier).toBe('BLOCKED_BLACKLIST');
    expect(result.pillar_scores.total).toBe(100);
    expect(result.risk_flags).toContain('BLOCKED_BLACKLIST');
    expect(result.block_reason).toContain('Trung tâm An ninh MoMo');
  });

  it('11. Adaptive Whitelist (RULE-12) trừ -25đ khi CLEAN, và tự vô hiệu hóa nếu STK bị đánh dấu SUSPECTED_MULE', () => {
    const hoangWithWhitelist = {
      ...findSeedPersona('hoang_vp'),
      adaptive_verified_whitelist: ['0912009988'],
    };

    const cleanWhitelisted = evaluateThreePillars({
      persona: hoangWithWhitelist,
      recipient_account: '0912009988',
      amount: 5_000_000,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: CLEAN_NEW_SELLER,
    });
    expect(cleanWhitelisted.pillar_scores.receiver).toBe(-25);
    expect(cleanWhitelisted.action_tier).toBe('SAFE');

    const compromisedWhitelisted = evaluateThreePillars({
      persona: hoangWithWhitelist,
      recipient_account: '0912009988',
      amount: 5_000_000,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: { ...CLEAN_NEW_SELLER, risk_status: 'SUSPECTED_MULE' },
    });
    expect(compromisedWhitelisted.pillar_scores.receiver).toBe(35);
    expect(compromisedWhitelisted.pillar_scores.total).toBeGreaterThanOrEqual(80);
    expect(compromisedWhitelisted.action_tier).toBe('CRITICAL_ESCROW_HOLD');
  });

  it('12. Cold-Start Floor cho tài khoản mới (< 5 giao dịch) không báo oan với giao dịch 2.5tr', () => {
    const newPersona = {
      ...findSeedPersona('minh_sv'),
      historical_tx_count: 2,
      avg_tx_amount: 100_000,
      max_historical_tx: 500_000,
      wallet_balance: 10_000_000,
    };

    const result = evaluateThreePillars({
      persona: newPersona,
      recipient_account: '0999000777',
      amount: 2_500_000,
      device_context: { is_in_call: false, is_off_hours: false },
    });

    expect(result.effective_max).toBe(3_000_000);
    expect(result.effective_avg).toBe(300_000);
    expect(result.risk_flags).toContain('COLD_START_FLOOR_APPLIED');
    expect(result.pillar_scores.sender).toBe(12); // >=5x effectiveAvg (300k), dưới effectiveMax (3tr)
    expect(result.pillar_scores.total).toBe(27); // 12 + 15 = 27 SAFE
    expect(result.action_tier).toBe('SAFE');
  });

  it('13. Kiểm tra chuyển tiếp chính xác qua 4 ngưỡng phân loại (<=34 SAFE, 35-64 NOTICE, 65-79 WAKE_UP_PROMPT, >=80 CRITICAL_ESCROW_HOLD)', () => {
    const basePersona = {
      ...findSeedPersona('hoang_vp'),
      wallet_balance: 100_000_000,
      avg_tx_amount: 400_000,
      max_historical_tx: 2_000_000,
      historical_tx_count: 30,
    };

    const makeInput = (override: Partial<RiskEvaluationInput>): RiskEvaluationInput => ({
      persona: basePersona,
      recipient_account: '0999000888',
      amount: 1_000_000,
      device_context: { is_in_call: false, is_off_hours: false },
      ...override,
    });

    // 33đ (<= 34) -> SAFE: 18 (1.5 < ratio <= 3.0) + 15 (new receiver) = 33
    const score33 = evaluateThreePillars(
      makeInput({
        persona: { ...basePersona, avg_tx_amount: 10_000_000 },
        amount: 3_500_000,
      })
    );
    expect(score33.pillar_scores.total).toBe(33);
    expect(score33.action_tier).toBe('SAFE');

    // 35đ (>= 35) -> NOTICE: 10 (1.0 < ratio <= 1.5) + 10 (fast_paste) + 15 (new receiver) = 35
    const score35 = evaluateThreePillars(
      makeInput({
        persona: { ...basePersona, avg_tx_amount: 10_000_000 },
        amount: 2_500_000,
        device_context: { is_in_call: false, is_off_hours: false, fast_paste_detected: true },
      })
    );
    expect(score35.pillar_scores.total).toBe(35);
    expect(score35.action_tier).toBe('NOTICE');

    // 63đ (<= 64) -> NOTICE: 38 (18 ratio + 20 avg>=10x) + 10 (fast_paste) + 15 = 63
    const score63 = evaluateThreePillars(
      makeInput({
        amount: 5_000_000,
        device_context: { is_in_call: false, is_off_hours: false, fast_paste_detected: true },
      })
    );
    expect(score63.pillar_scores.total).toBe(63);
    expect(score63.action_tier).toBe('NOTICE');

    // 65đ (>= 65) -> WAKE_UP_PROMPT: 25 (ratio > 3) + 15 (off_hours) + 10 (fast_paste) + 15 = 65
    const score65 = evaluateThreePillars(
      makeInput({
        persona: { ...basePersona, avg_tx_amount: 10_000_000 },
        amount: 7_000_000,
        device_context: { is_in_call: false, is_off_hours: true, fast_paste_detected: true },
      })
    );
    expect(score65.pillar_scores.total).toBe(65);
    expect(score65.action_tier).toBe('WAKE_UP_PROMPT');

    // 78đ (<= 79) -> WAKE_UP_PROMPT: 38 (18 ratio + 20 avg>=10x) + 25 (in_call) + 15 = 78
    const score78 = evaluateThreePillars(
      makeInput({
        amount: 5_000_000,
        device_context: { is_in_call: true, is_off_hours: false },
      })
    );
    expect(score78.pillar_scores.total).toBe(78);
    expect(score78.action_tier).toBe('WAKE_UP_PROMPT');

    // 80đ (>= 80) -> CRITICAL_ESCROW_HOLD: 45 (25 ratio + 20 avg>=10x) + 20 (recent_call_5m) + 15 = 80
    const score80 = evaluateThreePillars(
      makeInput({
        amount: 7_000_000,
        device_context: {
          is_in_call: false,
          recent_call_ended_within_5m: true,
          is_off_hours: false,
        },
      })
    );
    expect(score80.pillar_scores.total).toBe(80);
    expect(score80.action_tier).toBe('CRITICAL_ESCROW_HOLD');
  });

  it('14. Chặn chia nhỏ nhiều lệnh tắt bối cảnh: 20 lệnh tổng 5tr (45+0+15) kích hoạt SMURFING_VELOCITY_FLOOR -> CRITICAL_ESCROW_HOLD', () => {
    const lan = findSeedPersona('lan_tieuthuong');
    const twentyBurstSmurf = evaluateThreePillars({
      persona: lan,
      recipient_account: '0999000999',
      amount: 250_000,
      prior_60m_untrusted_sum: 4_750_000,
      prior_30m_untrusted_count: 19,
      device_context: { is_in_call: false, is_off_hours: false },
      mule_intel: null,
    });

    expect(twentyBurstSmurf.eval_amount).toBe(5_000_000);
    expect(twentyBurstSmurf.eval_velocity_30m).toBe(20);
    expect(twentyBurstSmurf.risk_flags).toContain('SMURFING_VELOCITY_FLOOR');
    expect(twentyBurstSmurf.pillar_scores.total).toBeGreaterThanOrEqual(80);
    expect(twentyBurstSmurf.action_tier).toBe('CRITICAL_ESCROW_HOLD');
  });

  it('15. Bảo vệ người quen khi nghi chiếm đoạt/cưỡng ép nhưng không báo oan chuyển tiền gia đình bình thường', () => {
    const minh = findSeedPersona('minh_sv');

    // Trường hợp nguy hiểm với người quen: 5tr + gọi điện + đêm khuya + "phục vụ điều tra"
    const coercedTrusted = evaluateThreePillars({
      persona: minh,
      recipient_account: '0903888889', // Đạt Thành trong trusted_contacts
      amount: 5_000_000,
      message: 'Chuyen khoan phuc vu dieu tra gap',
      device_context: { is_in_call: true, is_off_hours: true },
      mule_intel: findMuleIntelByAccount('0903888889'),
    });

    expect(coercedTrusted.is_trusted_recipient).toBe(true);
    expect(coercedTrusted.risk_flags).toContain('TRUSTED_DISCOUNT_SUSPENDED_ON_COERCION');
    expect(coercedTrusted.pillar_scores.receiver).toBe(0);
    expect(coercedTrusted.pillar_scores.total).toBeGreaterThanOrEqual(80);
    expect(coercedTrusted.action_tier).toBe('CRITICAL_ESCROW_HOLD');

    // Trường hợp gia đình bình thường: gọi Mẹ gửi 2.5tr tiền học ban ngày -> vẫn hưởng -25đ và SAFE
    const normalFamily = evaluateThreePillars({
      persona: minh,
      recipient_account: '0901222333',
      amount: 2_500_000,
      message: 'Gui me dong tien hoc',
      device_context: { is_in_call: true, is_off_hours: false },
    });

    expect(normalFamily.pillar_scores.receiver).toBe(-25);
    expect(normalFamily.pillar_scores.total).toBeLessThanOrEqual(34);
    expect(normalFamily.action_tier).toBe('SAFE');
  });
});
