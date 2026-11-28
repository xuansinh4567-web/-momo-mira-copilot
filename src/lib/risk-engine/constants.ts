export const COLD_START_MIN_TX = 5;
export const COLD_START_MIN_MAX_TX = 3_000_000;
export const COLD_START_MIN_AVG_TX = 300_000;

export const SMALL_AMOUNT_THRESHOLD_VND = 200_000;
export const VELOCITY_30M_SMURF_COUNT = 3;
export const DRAIN_MIN_AMOUNT_VND = 500_000;

export const PILLAR_LIMITS = {
  SENDER_MIN: 0,
  SENDER_MAX: 45,
  CONTEXT_MIN: 0,
  CONTEXT_MAX: 35,
  RECEIVER_MIN: -25,
  RECEIVER_MAX: 45,
} as const;

export const ESCALATION_FLOORS = {
  CALL_TO_UNTRUSTED: 65,
  SUSPECTED_MULE: 80,
  BLACKLISTED: 100,
} as const;

export const SCORE_THRESHOLDS = {
  SAFE_MAX: 34,
  NOTICE_MAX: 64,
  WAKE_UP_MAX: 79,
  CRITICAL_MIN: 80,
} as const;

export const TRUSTED_RECEIVER_DISCOUNT = -25;
export const NEW_UNTRUSTED_RECEIVER_SCORE = 15;
export const SUSPECTED_MULE_SCORE_ADD = 35;

export const OFFICIAL_MOMO_EFFECTIVE_DOMAINS = new Set(['momo.vn', 'momo.com.vn']);

export const TWO_PART_PUBLIC_SUFFIXES = new Set([
  'com.vn',
  'net.vn',
  'org.vn',
  'edu.vn',
  'gov.vn',
  'biz.vn',
  'info.vn',
  'co.uk',
  'org.uk',
  'gov.uk',
  'com.au',
  'co.jp',
  'com.sg',
]);

/**
 * Từ khóa cưỡng ép/kịch bản lừa đảo phổ biến (so khớp sau khi bỏ dấu tiếng Việt).
 */
export const COERCIVE_KEYWORDS_NORMALIZED: readonly { phrase: string; label: string }[] = [
  { phrase: 'cong an', label: 'Giả danh Công an' },
  { phrase: 'vien kiem sat', label: 'Giả danh Viện kiểm sát' },
  { phrase: 'toa an', label: 'Giả danh Tòa án' },
  { phrase: 'bo cong an', label: 'Giả danh Bộ Công an' },
  { phrase: 'phuc vu dieu tra', label: 'Ép chuyển tiền điều tra' },
  { phrase: 'xac minh trong sach', label: 'Lừa chuyển tiền chứng minh trong sạch' },
  { phrase: 'xac minh tai san', label: 'Lừa xác minh tài sản' },
  { phrase: 'phong toa tai san', label: 'Đe dọa phong tỏa tài sản' },
  { phrase: 'giu bi mat tuyet doi', label: 'Cô lập nạn nhân giữ bí mật' },
  { phrase: 'giu bi mat', label: 'Yêu cầu giữ bí mật' },
  { phrase: 'lenh bat khan cap', label: 'Đe dọa lệnh bắt khẩn cấp' },
  { phrase: 'hoa hong nhiem vu', label: 'Lừa đảo nhiệm vụ CTV' },
  { phrase: 'lam nhiem vu', label: 'Dụ làm nhiệm vụ tăng hoa hồng' },
  { phrase: 'cap nhat sinh trac', label: 'Phishing cập nhật sinh trắc học' },
  { phrase: 'khoa vi sau', label: 'Đe dọa khóa ví khẩn cấp' },
  { phrase: 'nang han muc vip', label: 'Lừa đảo nâng hạn mức' },
];

export const OFFICIAL_BRAND_ALERT_MSG =
  'Tài khoản nhận này đã bị Trung tâm An ninh MoMo khóa do liên quan đến hoạt động lừa đảo';
