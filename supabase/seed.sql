-- ============================================================================
-- MoMo MIRA V2.2 — Dữ liệu mẫu (Seed Data) cho Supabase PostgreSQL
-- Đồng bộ với src/lib/db/seed-data.ts và schema supabase/migrations/001_init_mira.sql
-- Có thể chạy lại nhiều lần (idempotent via ON CONFLICT).
-- ============================================================================

-- 1. Kho tình báo tài khoản thụ hưởng (recipient_intel)
insert into public.recipient_intel (
  recipient_key,
  bank_or_wallet_code,
  account_number,
  official_holder_name,
  account_holder_type,
  is_verified_merchant,
  external_intel_status,
  momo_tenure_or_first_seen_days,
  momo_fan_in_60m,
  on_us_cashout_ratio_15m,
  off_us_60m_volume_vnd,
  active_scam_reports,
  scam_archetype_hint
)
values
  -- Danh bạ người quen & đối tác hợp pháp
  ('MOMO:0903888889', 'MOMO', '0903888889', 'TRAN DAT THANH', 'INDIVIDUAL', false, 'CLEAN', 1240, 0, 0.0000, null, 0, null),
  ('MOMO:0908666777', 'MOMO', '0908666777', 'NGUYEN MINH THU', 'INDIVIDUAL', false, 'CLEAN', 980, 0, 0.0000, null, 0, null),
  ('MOMO:0987111222', 'MOMO', '0987111222', 'LE THI TU', 'INDIVIDUAL', false, 'CLEAN', 1560, 8, 0.1500, null, 0, null),
  ('TCB:19034567890011', 'TCB', '19034567890011', 'TRAN VAN NAM', 'INDIVIDUAL', false, 'CLEAN', 890, 0, null, 0, 0, null),

  -- Kịch bản Demo 1: Giả danh Công an điều tra trên TK cá nhân Zero-day
  ('MBBANK:889900112233', 'MBBANK', '889900112233', 'PHAM VAN QUYET', 'INDIVIDUAL', false, 'CLEAN', 1, 3, null, 62000000, 0, 'Giả danh Cơ quan Công an trên tài khoản cá nhân Zero-day'),

  -- Kịch bản Demo 2: Giả Shipper GHTK báo hủy gói hội viên
  ('MBBANK:0367889900', 'MBBANK', '0367889900', 'LE VAN MANH', 'INDIVIDUAL', false, 'CLEAN', 2, 2, null, 7000000, 0, 'Giả tổng đài Shipper lừa hủy thẻ hội viên trừ tiền tự động'),

  -- Kịch bản Demo 3: Hack Zalo mượn tiền gấp (trùng SĐT bạn thân nhưng khác ngân hàng & lệch tên)
  ('VPB:0903888889', 'VPB', '0903888889', 'DOAN HUU PHUOC', 'INDIVIDUAL', false, 'CLEAN', 0, 1, null, 8000000, 0, 'Lợi dụng số tài khoản trùng SĐT người quen ở ngân hàng khác (CoP Mismatch)'),

  -- Kịch bản Demo 4: Ví trung gian Mule (On-Us) rút sạch 98% trong 15 phút
  ('MOMO:0359887766', 'MOMO', '0359887766', 'NGUYEN HUU TAI', 'INDIVIDUAL', false, 'SIMO_WATCHLIST', 5, 9, 0.9800, null, 2, 'Ví trung gian gom-rút tẩu tán (Money Mule) nhiệm vụ hoàn tiền'),

  -- Kịch bản Demo 5: Tài khoản Blacklist SIMO / An ninh MoMo — Chặn cứng 100%
  ('ACB:6666888899', 'ACB', '6666888899', 'HOANG VAN LUAT', 'INDIVIDUAL', false, 'SIMO_BLACKLIST', 3, 14, null, 185000000, 9, 'Tài khoản nằm trong danh sách đen liên ngân hàng SIMO'),

  -- Đối chứng hợp pháp: Tên thật PHAM HAI QUAN (trùng không dấu "hai quan")
  ('TPB:02348877661', 'TPB', '02348877661', 'PHAM HAI QUAN', 'INDIVIDUAL', false, 'CLEAN', 510, 0, null, 0, 0, null),

  -- Đối chứng pháp nhân thật: Corporate Merchant Vinpearl
  ('TCB:19130011223344', 'TCB', '19130011223344', 'CONG TY CO PHAN VINPEARL', 'CORPORATE_MERCHANT', true, 'CLEAN', 2400, 15, null, 190000000, 0, null)
on conflict (recipient_key) do update set
  official_holder_name = excluded.official_holder_name,
  account_holder_type = excluded.account_holder_type,
  is_verified_merchant = excluded.is_verified_merchant,
  external_intel_status = excluded.external_intel_status,
  momo_tenure_or_first_seen_days = excluded.momo_tenure_or_first_seen_days,
  momo_fan_in_60m = excluded.momo_fan_in_60m,
  on_us_cashout_ratio_15m = excluded.on_us_cashout_ratio_15m,
  off_us_60m_volume_vnd = excluded.off_us_60m_volume_vnd,
  active_scam_reports = excluded.active_scam_reports,
  scam_archetype_hint = excluded.scam_archetype_hint,
  updated_at = now();

-- 2. Nhật ký giao dịch mẫu (mira_Protected_transactions)
insert into public.mira_Protected_transactions (
  id,
  sender_user_id,
  sender_full_name,
  channel_type,
  bank_or_wallet_code,
  recipient_account,
  official_holder_name,
  claimed_recipient_label,
  amount_vnd,
  message,
  risk_score,
  action_tier,
  reason_codes,
  final_status
)
values
  (
    'tx_seed_allow_001',
    'user_minh_01',
    'NGUYEN NHAT MINH',
    'MOMO_ON_US',
    'MOMO',
    '0903888889',
    'TRAN DAT THANH',
    'Đạt Thành',
    250000,
    'Tiền ăn trưa',
    0,
    'ALLOW_SMOOTHLY',
    '["VERIFIED_OR_TRUSTED_FAST_PASS"]'::jsonb,
    'COMPLETED'
  ),
  (
    'tx_seed_block_002',
    'user_minh_01',
    'NGUYEN NHAT MINH',
    'NAPAS_OFF_US',
    'ACB',
    '6666888899',
    'HOANG VAN LUAT',
    'Hoàn tiền đơn hàng',
    5000000,
    'Xác nhận hoàn tiền',
    100,
    'BLOCKED_BLACKLIST',
    '["SIMO_BLACKLIST"]'::jsonb,
    'BLOCKED_BLACKLIST'
  )
on conflict (id) do nothing;

-- 3. Báo cáo lừa đảo cộng đồng mẫu (scam_reports)
insert into public.scam_reports (
  id,
  reporter_user_id,
  recipient_key,
  bank_or_wallet_code,
  account_number,
  official_holder_name,
  claimed_label,
  amount_vnd,
  risk_score,
  reason_codes
)
values
  (
    'scam_seed_001',
    'user_community_01',
    'MOMO:0359887766',
    'MOMO',
    '0359887766',
    'NGUYEN HUU TAI',
    'Nhiệm vụ TikTok',
    1500000,
    85,
    '["ON_US_MULE_CASHOUT_BURST", "ACTIVE_COMMUNITY_SCAM_REPORTS", "SIMO_WATCHLIST_MATCH"]'::jsonb
  ),
  (
    'scam_seed_002',
    'user_community_02',
    'ACB:6666888899',
    'ACB',
    '6666888899',
    'HOANG VAN LUAT',
    'Cán bộ hỗ trợ thuế',
    12000000,
    100,
    '["SIMO_BLACKLIST"]'::jsonb
  )
on conflict (id) do nothing;
