import { RecipientIntelProfile } from '@/types/mira';

const BANK_ALIAS_MAP: Record<string, string> = {
  momo: 'MOMO',
  'vi momo': 'MOMO',
  vietcombank: 'VCB',
  vcb: 'VCB',
  techcombank: 'TCB',
  tcb: 'TCB',
  'mb bank': 'MBBANK',
  mbbank: 'MBBANK',
  mb: 'MBBANK',
  vpbank: 'VPB',
  vpb: 'VPB',
  acb: 'ACB',
  bidv: 'BIDV',
  vietinbank: 'CTG',
  ctg: 'CTG',
  tpbank: 'TPB',
  tpb: 'TPB',
  shb: 'SHB',
  vib: 'VIB',
  sacombank: 'SACOMBANK',
  agribank: 'AGRIBANK',
  msb: 'MSB',
  ocb: 'OCB',
};

export function normalizeBankOrWalletCode(raw: string | undefined | null): string {
  const cleaned = String(raw ?? 'MOMO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return BANK_ALIAS_MAP[cleaned] ?? cleaned.toUpperCase().replace(/\s+/g, '');
}

export function normalizeAccountNumber(account: string): string {
  return String(account ?? '').replace(/\s+/g, '').trim();
}

export function buildRecipientKey(bankOrWallet: string, accountNumber: string): string {
  return `${normalizeBankOrWalletCode(bankOrWallet)}:${normalizeAccountNumber(accountNumber)}`;
}

export const DEFAULT_USER_TRUSTED_KEYS: string[] = [
  'MOMO:0903888889',
  'MOMO:0908666777',
  'MOMO:0987111222',
  'TCB:19034567890011',
];

export const SEED_RECIPIENT_INTEL: RecipientIntelProfile[] = [
  // 1. Danh bạ người quen & đối tác hợp pháp của người dùng mẫu Nguyễn Nhật Minh
  {
    bank_or_wallet_code: 'MOMO',
    account_number: '0903888889',
    official_holder_name: 'TRAN DAT THANH',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 1240,
    momo_fan_in_60m: 0,
    on_us_cashout_ratio_15m: 0.0,
    off_us_60m_volume_vnd: null,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },
  {
    bank_or_wallet_code: 'MOMO',
    account_number: '0908666777',
    official_holder_name: 'NGUYEN MINH THU',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 980,
    momo_fan_in_60m: 0,
    on_us_cashout_ratio_15m: 0.0,
    off_us_60m_volume_vnd: null,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },
  {
    bank_or_wallet_code: 'MOMO',
    account_number: '0987111222',
    official_holder_name: 'LE THI TU',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 1560,
    momo_fan_in_60m: 8,
    on_us_cashout_ratio_15m: 0.15,
    off_us_60m_volume_vnd: null,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },
  {
    bank_or_wallet_code: 'TCB',
    account_number: '19034567890011',
    official_holder_name: 'TRAN VAN NAM',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 890,
    momo_fan_in_60m: 0,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 0,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },

  // 2. Kịch bản Demo 1: Giả danh Công an điều tra (gõ không dấu / chèn ký tự) trên TK cá nhân Zero-day
  {
    bank_or_wallet_code: 'MBBANK',
    account_number: '889900112233',
    official_holder_name: 'PHAM VAN QUYET',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 1,
    momo_fan_in_60m: 3,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 62_000_000,
    active_scam_reports: 0,
    scam_archetype_hint: 'Giả danh Cơ quan Công an trên tài khoản cá nhân Zero-day',
    recent_events: [
      { when: 'Hôm qua', text: 'Tài khoản cá nhân mới mở, lần đầu xuất hiện trên hệ thống thanh toán', tone: 'warn' },
      { when: '60 phút qua', text: 'Nhận dồn dập 3 lệnh từ các ví MoMo lạ, tổng 62 triệu đồng', tone: 'bad' },
      { when: 'Các lệnh trước', text: 'Nội dung đều nhắc tới "tạm giữ", "xác minh hồ sơ điều tra"', tone: 'bad' },
    ],
  },

  // 3. Kịch bản Demo 2: Giả Shipper GHTK báo hủy gói hội viên tự động 3.5 triệu/tháng
  {
    bank_or_wallet_code: 'MBBANK',
    account_number: '0367889900',
    official_holder_name: 'LE VAN MANH',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 2,
    momo_fan_in_60m: 2,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 7_000_000,
    active_scam_reports: 0,
    scam_archetype_hint: 'Giả tổng đài Shipper lừa hủy thẻ hội viên trừ tiền tự động',
    recent_events: [
      { when: '2 ngày trước', text: 'Tài khoản cá nhân mới xuất hiện, chưa có lịch sử ổn định', tone: 'warn' },
      { when: '60 phút qua', text: 'Nhận 2 lệnh từ ví lạ, tổng 7 triệu đồng, cùng nội dung "hủy gói hội viên"', tone: 'bad' },
    ],
  },

  // 4. Kịch bản Demo 3: Hack Zalo mượn tiền gấp — Trùng SĐT bạn thân (0903888889) nhưng ở VPBank & lệch hẳn tên chủ TK!
  {
    bank_or_wallet_code: 'VPB',
    account_number: '0903888889',
    official_holder_name: 'DOAN HUU PHUOC',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 0,
    momo_fan_in_60m: 1,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 8_000_000,
    active_scam_reports: 0,
    scam_archetype_hint: 'Lợi dụng số tài khoản trùng SĐT người quen ở ngân hàng khác (CoP Mismatch)',
    recent_events: [
      { when: 'Hôm nay', text: 'Tài khoản VPBank mới xuất hiện lần đầu, trùng dãy số với ví MoMo người quen của bạn', tone: 'bad' },
      { when: 'Chủ thật', text: 'Tên chủ tài khoản là DOAN HUU PHUOC, không phải người quen bạn đã lưu', tone: 'bad' },
      { when: '60 phút qua', text: 'Đã nhận 8 triệu đồng với nội dung "mượn gấp"', tone: 'warn' },
    ],
  },

  // 5. Kịch bản Demo 4: Ví trung gian Mule (On-Us) làm nhiệm vụ TikTok gom từ 9 người và rút sạch 98% trong 15 phút
  {
    bank_or_wallet_code: 'MOMO',
    account_number: '0359887766',
    official_holder_name: 'NGUYEN HUU TAI',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'SIMO_WATCHLIST',
    momo_tenure_or_first_seen_days: 5,
    momo_fan_in_60m: 9,
    on_us_cashout_ratio_15m: 0.98,
    off_us_60m_volume_vnd: null,
    active_scam_reports: 2,
    scam_archetype_hint: 'Ví trung gian gom-rút tẩu tán (Money Mule) nhiệm vụ hoàn tiền',
    recent_events: [
      { when: '15 phút qua', text: 'Rút ra 98% số tiền vừa nhận, gần như ngay lập tức', tone: 'bad' },
      { when: '60 phút qua', text: 'Nhận tiền từ 9 ví MoMo khác nhau', tone: 'bad' },
      { when: 'Gần đây', text: '2 người dùng MoMo báo cáo bị dụ "làm nhiệm vụ hoàn tiền"', tone: 'bad' },
      { when: '5 ngày trước', text: 'Ví mới mở, đang nằm trong danh sách theo dõi liên ngân hàng (SIMO)', tone: 'warn' },
    ],
  },

  // 6. Kịch bản Demo 5: Tài khoản Blacklist SIMO / An ninh MoMo — Chặn cứng 100%
  {
    bank_or_wallet_code: 'ACB',
    account_number: '6666888899',
    official_holder_name: 'HOANG VAN LUAT',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'SIMO_BLACKLIST',
    momo_tenure_or_first_seen_days: 3,
    momo_fan_in_60m: 14,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 185_000_000,
    active_scam_reports: 9,
    scam_archetype_hint: 'Tài khoản nằm trong danh sách đen liên ngân hàng SIMO',
    recent_events: [
      { when: 'Gần đây', text: 'Bị đưa vào danh sách đen liên ngân hàng (SIMO) / An ninh MoMo', tone: 'bad' },
      { when: 'Trước khi khóa', text: '9 người dùng báo cáo, nhận 185 triệu đồng từ 14 ví trong 60 phút', tone: 'bad' },
    ],
  },

  // 7. Kịch bản Đối chứng Hợp pháp Éo le: Người thật tên PHẠM HẢI QUÂN (không dấu trùng "hai quan" = Hải quan!)
  {
    bank_or_wallet_code: 'TPB',
    account_number: '02348877661',
    official_holder_name: 'PHAM HAI QUAN',
    account_holder_type: 'INDIVIDUAL',
    is_verified_merchant: false,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 510,
    momo_fan_in_60m: 0,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 0,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },

  // 8. Kịch bản Đối chứng Pháp nhân Thật: Đặt phòng Vinpearl chính thức (CORPORATE_MERCHANT)
  {
    bank_or_wallet_code: 'TCB',
    account_number: '19130011223344',
    official_holder_name: 'CONG TY CO PHAN VINPEARL',
    account_holder_type: 'CORPORATE_MERCHANT',
    is_verified_merchant: true,
    external_intel_status: 'CLEAN',
    momo_tenure_or_first_seen_days: 2400,
    momo_fan_in_60m: 15,
    on_us_cashout_ratio_15m: null,
    off_us_60m_volume_vnd: 190_000_000,
    active_scam_reports: 0,
    scam_archetype_hint: null,
  },
];

export function findRecipientIntel(
  bankOrWallet: string,
  accountNumber: string,
  pool: RecipientIntelProfile[] = SEED_RECIPIENT_INTEL
): RecipientIntelProfile | null {
  const normBank = normalizeBankOrWalletCode(bankOrWallet);
  const normAcct = normalizeAccountNumber(accountNumber);
  if (!normAcct) return null;

  const exact = pool.find(
    (item) =>
      normalizeBankOrWalletCode(item.bank_or_wallet_code) === normBank &&
      normalizeAccountNumber(item.account_number) === normAcct
  );
  if (exact) return exact;

  return null;
}

export function findRecipientIntelByAccountOnly(
  accountNumber: string,
  pool: RecipientIntelProfile[] = SEED_RECIPIENT_INTEL
): RecipientIntelProfile | null {
  const normAcct = normalizeAccountNumber(accountNumber);
  if (!normAcct) return null;
  // Ưu tiên tài khoản có cảnh báo (SIMO / scam reports) khi quét STK xuất hiện trong tin nhắn văn bản
  const matches = pool.filter((item) => normalizeAccountNumber(item.account_number) === normAcct);
  if (matches.length === 0) return null;
  return (
    matches.find(
      (m) => m.external_intel_status !== 'CLEAN' || m.active_scam_reports > 0
    ) ?? matches[0]
  );
}
