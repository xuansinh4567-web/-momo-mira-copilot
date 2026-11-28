import {
  AuditLog,
  Budget,
  MiraAppStateSnapshot,
  MuleAccountIntel,
  Persona,
  PersonaId,
  RiskCase,
  Transaction,
} from '@/types/mira';

export function createInitialPersonas(): Record<PersonaId, Persona> {
  return {
    minh_sv: {
      id: 'minh_sv',
      full_name: 'Nguyễn Nhật Minh',
      short_label: 'Bạn Minh (SV, 20t)',
      age: 20,
      occupation: 'Sinh viên Đại học',
      avatar_emoji: '🎓',
      wallet_balance: 2_450_000,
      held_balance: 0,
      avg_tx_amount: 75_000,
      max_historical_tx: 450_000,
      active_hours_range: '11:00–13:00 & 19:00–22:30',
      weekly_tx_count: 14,
      typical_categories: ['Ăn uống', 'Di chuyển', 'Giải trí'],
      trusted_contacts: [
        {
          name: 'Đạt Thành',
          account_number: '0903888889',
          bank_or_wallet: 'Ví MoMo',
          relation: 'Bạn cùng lớp',
          tx_count_30d: 8,
        },
        {
          name: 'Quán Cơm Tấm Bụi',
          account_number: '0901234567',
          bank_or_wallet: 'MoMo Merchant',
          relation: 'Quán ăn quen',
          tx_count_30d: 12,
        },
        {
          name: 'Grab Việt Nam',
          account_number: '0909000111',
          bank_or_wallet: 'Ví MoMo',
          relation: 'Di chuyển hàng ngày',
          tx_count_30d: 10,
        },
      ],
    },
    lan_tieuthuong: {
      id: 'lan_tieuthuong',
      full_name: 'Nguyễn Thị Lan',
      short_label: 'Cô Lan (Tiểu thương, 52t)',
      age: 52,
      occupation: 'Nội trợ & Tiểu thương chợ',
      avatar_emoji: '👵',
      wallet_balance: 18_500_000,
      held_balance: 0,
      avg_tx_amount: 330_000,
      max_historical_tx: 2_000_000,
      active_hours_range: '06:30–18:00',
      weekly_tx_count: 9,
      typical_categories: ['Hóa đơn & Chợ', 'Gia đình'],
      trusted_contacts: [
        {
          name: 'Chị Tư Mối Rau',
          account_number: '0987111222',
          bank_or_wallet: 'Ví MoMo',
          relation: 'Mối nhập hàng quen',
          tx_count_30d: 14,
        },
        {
          name: 'Con gái Thảo',
          account_number: '0933444555',
          bank_or_wallet: 'Ví MoMo',
          relation: 'Người thân',
          tx_count_30d: 6,
        },
        {
          name: 'Điện lực EVN HCMC',
          account_number: 'EVNHCMC01',
          bank_or_wallet: 'Hóa đơn MoMo',
          relation: 'Tiện ích hàng tháng',
          tx_count_30d: 2,
        },
      ],
    },
    hoang_vp: {
      id: 'hoang_vp',
      full_name: 'Trần Minh Hoàng',
      short_label: 'Anh Hoàng (Văn phòng, 32t)',
      age: 32,
      occupation: 'Trưởng nhóm Kinh doanh',
      avatar_emoji: '💼',
      wallet_balance: 42_000_000,
      held_balance: 0,
      avg_tx_amount: 1_850_000,
      max_historical_tx: 12_000_000,
      active_hours_range: '08:00–21:30',
      weekly_tx_count: 11,
      typical_categories: ['Mua sắm', 'Gia đình & Học phí'],
      trusted_contacts: [
        {
          name: 'Minh Thư (Vợ)',
          account_number: '0908666777',
          bank_or_wallet: 'Ví MoMo',
          relation: 'Gia đình',
          tx_count_30d: 9,
        },
        {
          name: 'Thẻ tín dụng Techcombank',
          account_number: 'TCB_CC_8821',
          bank_or_wallet: 'Techcombank',
          relation: 'Thanh toán thẻ',
          tx_count_30d: 2,
        },
        {
          name: 'Trường Mầm non Sunrise',
          account_number: 'SUNRISE_EDU',
          bank_or_wallet: 'Học phí MoMo',
          relation: 'Học phí con',
          tx_count_30d: 1,
        },
      ],
    },
  };
}

export function createInitialBudgets(): Budget[] {
  return [
    {
      id: 'bdg_minh_food',
      persona_id: 'minh_sv',
      category: 'Ăn uống',
      monthly_limit: 2_000_000,
      current_spent: 1_850_000,
    },
    {
      id: 'bdg_minh_move',
      persona_id: 'minh_sv',
      category: 'Di chuyển',
      monthly_limit: 500_000,
      current_spent: 310_000,
    },
    {
      id: 'bdg_minh_fun',
      persona_id: 'minh_sv',
      category: 'Giải trí',
      monthly_limit: 600_000,
      current_spent: 200_000,
    },
    {
      id: 'bdg_lan_market',
      persona_id: 'lan_tieuthuong',
      category: 'Hóa đơn & Chợ',
      monthly_limit: 8_000_000,
      current_spent: 4_850_000,
    },
    {
      id: 'bdg_lan_family',
      persona_id: 'lan_tieuthuong',
      category: 'Gia đình',
      monthly_limit: 4_000_000,
      current_spent: 1_900_000,
    },
    {
      id: 'bdg_hoang_shop',
      persona_id: 'hoang_vp',
      category: 'Mua sắm',
      monthly_limit: 15_000_000,
      current_spent: 8_200_000,
    },
    {
      id: 'bdg_hoang_family',
      persona_id: 'hoang_vp',
      category: 'Gia đình & Học phí',
      monthly_limit: 12_000_000,
      current_spent: 7_500_000,
    },
  ];
}

export function createInitialMuleAccounts(): Record<string, MuleAccountIntel> {
  return {
    '9988776655': {
      account_number: '9988776655',
      account_holder_name: 'NGUYEN VAN HUNG',
      bank_or_wallet_name: 'Ngân hàng Á Châu (ACB)',
      risk_status: 'SUSPECTED_MULE',
      recent_incoming_victim_count: 4,
      total_flagged_amount_1h: 58_000_000,
      reported_scam_type: 'Giả danh Công an / Phishing Sinh trắc học',
      notes: 'Tài khoản mở mới 12 ngày, vừa nhận tiền dồn dập từ 4 ví ở nhiều tỉnh thành trong 45 phút qua.',
    },
    '1029384756': {
      account_number: '1029384756',
      account_holder_name: 'TRAN HOANG NAM',
      bank_or_wallet_name: 'Techcombank',
      risk_status: 'SUSPECTED_MULE',
      recent_incoming_victim_count: 3,
      total_flagged_amount_1h: 14_500_000,
      reported_scam_type: 'Lừa tiền cọc mua đồ Second-hand ảo',
      notes: 'Bị 3 người dùng báo cáo nhận tiền đặt cọc máy ảnh/điện thoại rồi chặn liên lạc.',
    },
    '8877665544': {
      account_number: '8877665544',
      account_holder_name: 'LE MINH TUAN',
      bank_or_wallet_name: 'MB Bank',
      risk_status: 'BLACKLISTED',
      recent_incoming_victim_count: 7,
      total_flagged_amount_1h: 112_000_000,
      reported_scam_type: 'Tuyển CTV chốt đơn hoàn tiền Telegram',
      notes: 'Đã bị Trung tâm An ninh MoMo khóa vĩnh viễn trên toàn hệ thống.',
    },
    '0918222333': {
      account_number: '0918222333',
      account_holder_name: 'PHAM QUOC BAO',
      bank_or_wallet_name: 'Ví MoMo',
      risk_status: 'CLEAN',
      recent_incoming_victim_count: 0,
      total_flagged_amount_1h: 0,
      reported_scam_type: null,
      notes: 'Tài khoản cá nhân hoạt động ổn định 4 năm, chưa từng phát sinh báo cáo lừa đảo.',
    },
  };
}

export function createInitialTransactions(): Transaction[] {
  const baseMs = Date.parse('2026-11-28T13:00:00.000Z');
  const h = (hoursAgo: number) => new Date(baseMs - hoursAgo * 3600_000).toISOString();

  return [
    {
      id: 'tx_seed_minh_1',
      persona_id: 'minh_sv',
      recipient_name: 'Quán Cơm Tấm Bụi',
      recipient_account: '0901234567',
      amount: 55_000,
      category: 'Ăn uống',
      message: 'Cơm sườn bì chả trưa',
      is_in_call: false,
      is_off_hours: false,
      pillar_scores: { sender: 0, context: 0, receiver: -20, total: 0, flags: ['TRUSTED_RECIPIENT_DISCOUNT'] },
      action_tier: 'SAFE',
      status: 'COMPLETED',
      created_at: h(5),
    },
    {
      id: 'tx_seed_minh_2',
      persona_id: 'minh_sv',
      recipient_name: 'Đạt Thành',
      recipient_account: '0903888889',
      amount: 85_000,
      category: 'Ăn uống',
      message: 'Chia tiền trà sữa nhóm',
      is_in_call: false,
      is_off_hours: false,
      pillar_scores: { sender: 0, context: 0, receiver: -20, total: 0, flags: ['TRUSTED_RECIPIENT_DISCOUNT'] },
      action_tier: 'SAFE',
      status: 'COMPLETED',
      created_at: h(26),
    },
    {
      id: 'tx_seed_lan_1',
      persona_id: 'lan_tieuthuong',
      recipient_name: 'Chị Tư Mối Rau',
      recipient_account: '0987111222',
      amount: 420_000,
      category: 'Hóa đơn & Chợ',
      message: 'Trả tiền rau củ sáng nay',
      is_in_call: false,
      is_off_hours: false,
      pillar_scores: { sender: 0, context: 0, receiver: -20, total: 0, flags: ['TRUSTED_RECIPIENT_DISCOUNT'] },
      action_tier: 'SAFE',
      status: 'COMPLETED',
      created_at: h(8),
    },
    {
      id: 'tx_seed_lan_2',
      persona_id: 'lan_tieuthuong',
      recipient_name: 'Điện lực EVN HCMC',
      recipient_account: 'EVNHCMC01',
      amount: 950_000,
      category: 'Hóa đơn & Chợ',
      message: 'Thanh toán tiền điện tháng 11',
      is_in_call: false,
      is_off_hours: false,
      pillar_scores: { sender: 0, context: 0, receiver: -20, total: 0, flags: ['TRUSTED_RECIPIENT_DISCOUNT'] },
      action_tier: 'SAFE',
      status: 'COMPLETED',
      created_at: h(52),
    },
    {
      id: 'tx_seed_hoang_1',
      persona_id: 'hoang_vp',
      recipient_name: 'Thẻ tín dụng Techcombank',
      recipient_account: 'TCB_CC_8821',
      amount: 4_200_000,
      category: 'Mua sắm',
      message: 'Thanh toán sao kê thẻ tháng 11',
      is_in_call: false,
      is_off_hours: false,
      pillar_scores: { sender: 0, context: 0, receiver: -20, total: 0, flags: ['TRUSTED_RECIPIENT_DISCOUNT'] },
      action_tier: 'SAFE',
      status: 'COMPLETED',
      created_at: h(14),
    },
  ];
}

export function createInitialRiskCases(): RiskCase[] {
  const baseMs = Date.parse('2026-11-28T13:00:00.000Z');
  const m = (minsAgo: number) => new Date(baseMs - minsAgo * 60_000).toISOString();

  return [
    {
      id: 'case_seed_blacklisted_1',
      transaction_id: null,
      persona_id: 'minh_sv',
      persona_name: 'Nguyễn Nhật Minh (20t)',
      case_type: 'TRANSACTION_HOLD',
      risk_score: 92,
      risk_level: 'CRITICAL',
      scam_pattern_code: 'TASK_COMMISSION_SCAM',
      scam_pattern_name: 'Tuyển CTV chốt đơn hoàn tiền Telegram',
      confidence_percent: 97,
      pillar_scores: {
        sender: 45,
        context: 15,
        receiver: 45,
        total: 92,
        flags: [
          'ESCALATING_VELOCITY_PATTERN',
          'OFF_HOURS_ACTIVITY',
          'SUSPECTED_MULE_OR_REPORTED_ACCOUNT',
        ],
      },
      user_intervention: {
        headline: 'Minh ơi, dừng lại 30 giây kiểm tra nhiệm vụ hoàn tiền!',
        empathy_explanation:
          'Bạn vừa chuyển liên tiếp 3 lệnh tăng dần lúc đêm khuya tới tài khoản đang bị nhiều sinh viên khác báo cáo lừa đảo.',
        reflection_questions: [
          'Bạn có đang nạp tiền để làm nhiệm vụ chốt đơn và bị báo lỗi phải nộp thêm để rút gốc không?',
        ],
      },
      ops_summary_lines: {
        line_1_anomaly:
          'Sinh viên 20t chuyển nhồi 3 lệnh tăng dần (100k → 800k → 3.500.000đ) lúc 01:40 sáng.',
        line_2_scam_hypothesis:
          'Khớp 97% kịch bản Tuyển CTV làm nhiệm vụ hoàn tiền trên Telegram.',
        line_3_network_intel:
          'STK 8877665544 (LE MINH TUAN) đã gom 112tr từ 7 nạn nhân và đã được đưa vào Blacklist.',
        recommended_action: 'BLACKLISTED',
      },
      mule_intel_snapshot: createInitialMuleAccounts()['8877665544'],
      amount: 3_500_000,
      recipient_account: '8877665544',
      recipient_name: 'LE MINH TUAN',
      ops_decision: 'BLACKLISTED',
      created_at: m(95),
      updated_at: m(90),
    },
  ];
}

export function createInitialAuditLogs(): AuditLog[] {
  return [
    {
      id: 'audit_seed_1',
      case_id: 'case_seed_blacklisted_1',
      actor: 'FRAUD_OPS_SPECIALIST',
      action: 'BLACKLIST_AND_REFUND',
      previous_state: 'WAITING',
      new_state: 'BLACKLISTED',
      reason: 'Xác nhận STK 8877665544 thuộc mạng lưới lừa đảo tuyển CTV Telegram; hoàn tiền bảo vệ 3.500.000đ.',
      timestamp: '2026-11-28T11:30:00.000Z',
    },
  ];
}

export function createInitialSnapshot(): MiraAppStateSnapshot {
  return {
    personas: createInitialPersonas(),
    budgets: createInitialBudgets(),
    transactions: createInitialTransactions(),
    risk_cases: createInitialRiskCases(),
    mule_accounts: createInitialMuleAccounts(),
    audit_logs: createInitialAuditLogs(),
    metrics: {
      protected_funds_vnd: 3_500_000,
      avg_triage_seconds: 9.4,
      neutralized_mules_count: 1,
      false_positive_rate_percent: 0,
    },
  };
}
