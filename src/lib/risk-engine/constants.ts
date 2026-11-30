export const OFFICIAL_MOMO_DOMAINS: readonly string[] = ['momo.vn', 'momo.com.vn'];

export const ALLOWLISTED_BENIGN_DOMAINS: readonly string[] = [
  'momo.vn',
  'momo.com.vn',
  'google.com',
  'shopee.vn',
  'canva.com',
];

/**
 * Các cụm có dấu thanh giúp phân biệt từ đồng âm tiếng Việt:
 * - "tòa án" (cơ quan xét xử) khác "Tòa An Bình Plaza" (tòa chung cư)
 * - "hoàn thuế / nộp thuế" khác "hoàn thuê xe / tiền thuê nhà"
 */
export const ORG_ACCENTED_EXACT: readonly string[] = [
  'tòa án',
  'hoàn thuế',
  'nộp thuế',
  'tiền thuế',
  'cán bộ thuế',
  'thuế hỗ trợ',
  'công ty du lịch',
  'đại lý vé',
  'nhiệm vụ ',
];

/**
 * Các cụm từ ghép >= 2 từ hoặc mã cơ quan/pháp nhân bắt buộc (an toàn ngay cả khi gõ không dấu,
 * sau khi đã đối chiếu miễn trừ với tên khai sinh thật `official_holder_name` từ NAPAS).
 */
export const MANDATORY_ORG_NO_ACCENT: readonly string[] = [
  // 1. Cơ quan Công quyền & Tư pháp
  'cong an',
  'bo cong an',
  'phong dieu tra',
  'co quan dieu tra',
  'vien kiem sat',
  'toa an nhan dan',
  'trieu tap toa an',
  'cuc thue',
  'chi cuc thue',
  'tong cuc thue',
  'thue dien tu',
  'bhxh',
  'bao hiem xa hoi',
  'xuat nhap canh',
  'hai quan',
  'kho bac',
  'dich vu cong',
  'cong xac thuc',
  'vneid',
  // 2. Điện / Nước công ích
  'dien luc',
  'evn',
  // 3. Ví điện tử, Ngân hàng, Công ty Tài chính, CIC & Sàn đầu tư
  'momo xac thuc',
  'momo mo khoa',
  'momo bao ve',
  'momo sinh trac',
  'ho tro momo',
  'vcb ho tro',
  'the tin dung vietcombank',
  'fe credit',
  'home credit',
  'hd saison',
  'trung tam cic',
  'ngan hang nha nuoc',
  'chung khoan ssi',
  'vang bac sjc',
  'san exness',
  'san dau tu',
  'quy dau tu',
  'bo phan nap quy',
  'bo phan thanh khoan',
  // 4. Đơn vị chuyển phát (điểm nóng giả Shipper hủy thẻ hội viên)
  'giao hang tiet kiem',
  'giao hang nhanh',
  'viettel post',
  'spx express',
  'jt express',
  'j&t express',
  // 5. Hãng bay, Chuỗi Resort, Bán lẻ lớn, Bệnh viện & Trường Đại học công lập
  'vietnam airlines',
  'vietjet',
  'vinpearl',
  'dien may xanh',
  'the gioi di dong',
  'cgv',
  'vnexpress marathon',
  'benh vien',
  'truong dai hoc',
  'dai hoc bach khoa',
  'phong tai vu',
  'trung tam anh ngu',
  'kho hang quoc te san bay',
  // 6. Đầu mối làm nhiệm vụ hoàn tiền CTV
  'ke toan nhiem vu',
  'tiktok doi soat',
  'doi soat hoan tien',
];

/**
 * Các cụm thao túng tâm lý / mồi nhử lừa đảo trong nội dung chuyển khoản (đã bỏ dấu & giải mã leetspeak).
 */
export const LURE_MEMO_NO_ACCENT: readonly string[] = [
  'xac minh vu an',
  'xac minh ho so dieu tra',
  'phuc vu dieu tra',
  'tai khoan bao toan',
  'tai khoan tam giu',
  'ra soat tai san',
  'chung minh trong sach',
  'theo yeu cau cong an',
  'tam giam',
  'tam giu xac minh',
  'kiem tra nguon goc tai khoan',
  'bao lanh',
  'kich hoat hoan thue',
  'mo khoa tien hoan',
  'rut hoa hong',
  'so du am',
  'phi mo khoa',
  'tranh khoa vi',
  'chong khoa vi',
  'dong bo sinh trac hoc',
  'phi sinh trac hoc',
  'ky quy de rut',
  'ky quy xac minh',
  'loi nhuan usdt',
  'rut goc va lai',
  'chong rua tien',
  'giai phong kien hang',
  'thong quan kien hang',
  'huy ho so phat thue',
  'doi soat don ctv',
  'giai ngan tien hoan',
  'lai 3 phan tram moi ngay',
  '5 phan tram moi ngay',
  'nang cap nhiem vu',
  'mo khoa han muc rut',
  // Giả Shipper hủy gói hội viên tự động
  'huy goi hoi vien',
  'the hoi vien buu ta',
  'huy tru cuoc',
  'thu phi tu dong hang thang',
  'cong boi thuong don hang',
  // Lừa phí giải ngân khoản vay & xóa nợ xấu CIC
  'sua sai so tai khoan',
  'phi bao hiem khoan vay',
  'xoa no xau',
  'chung minh tai chinh nang han muc',
];

export const V2_THRESHOLDS = {
  CAUTION_MIN: 35,
  CAUTION_MIN_AMOUNT_VND: 500_000,
  WARN_MIN: 65,
  CRITICAL_MIN: 80,
  CRITICAL_COOLING_OFF_SECONDS: 15,
} as const;
