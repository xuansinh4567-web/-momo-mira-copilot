# MoMo MIRA V2.2 — Tài Liệu Nghiệp Vụ Sản Phẩm (PRD Chính Thức)

## 1. Tầm Nhìn & Định Vị Theo Chủ Đề Cuộc Thi

- **Tên sản phẩm:** **MoMo MIRA** (*MoMo Intelligent Risk & Anti-Fraud Co-Pilot*)
- **Đối tượng người dùng lựa chọn:** **100% Người dùng cá nhân trên Siêu ứng dụng MoMo**.
- **Chủ đề trọng tâm:** **Trợ lý AI + An ninh mạng + Chống lừa đảo**.
- **Góc nhìn "Imagine the Future Workspace (Human Centered. AI Powered)":**
  Thay vì để người dùng đơn độc trước tội phạm mạng hoặc phải treo tiền 15–30 phút chờ nhân viên vận hành rà soát thủ công sau khi sự việc đã rồi, **AI tự động hóa hoàn toàn quy trình điều tra gian lận, đối chiếu pháp nhân và phân tích dòng tiền của đội ngũ Fintech ngay ở tầng ngầm (Backend)** — chuyển hóa năng lực chuyên gia đó thành một **Trợ lý Bảo vệ Tức thì (dưới 10ms)** nằm gọn trong tay hàng chục triệu người dùng MoMo ngay tại khoảnh khắc **10 giây trước khi tiền rời khỏi ví**.

---

## 2. Bài Toán Thực Tế Của Ví Điện Tử & Ngân Hàng Số Tại Việt Nam

Các hệ thống chấm điểm hành vi kiểu cũ thường mắc **2 sai lầm chí mạng** khi đưa vào vận hành thực tế:

1. **Báo động giả trên người dùng thật ("Cỏ lúa bằng nhau"):**
   Phạt điểm vì người dùng chuyển tiền lúc 1–2 giờ sáng, chuyển hết số dư ví để mua laptop/đóng viện phí, hoặc tự rút tiền về ngân hàng chính chủ. Hậu quả là khách hàng hợp pháp bị làm phiền liên tục, dẫn tới nhờn cảnh báo.
2. **Bỏ lọt tội phạm tinh vi ("Tài khoản Zero-day, Gõ không dấu, Lách ký tự"):**
   Tội phạm mở tài khoản rác mới tinh (`0` báo cáo trước đó), hướng dẫn nạn nhân gõ tiếng Việt không dấu (`"Can bo Bo Cong An"`, `"Vien Kiem Sat"`), chèn dấu chấm/số thay chữ (`"C.o.n.g A.n"`, `"V1en K1em S@t"`), giả tổng đài Shipper hủy thẻ hội viên tự động, dùng tên miền Punycode (`xn--`), hoặc hack Zalo người quen nhắn mượn tiền gấp.

---

## 3. Triết Lý Giải Pháp Của MoMo MIRA V2.2

1. **Tuyệt đối không phạt thói quen sinh hoạt hợp pháp của người gửi:**
   Người dùng có toàn quyền mua sắm lúc 2h sáng hay chuyển 100% số dư ví mà không bị tăng điểm rủi ro oan.
2. **Đánh thẳng vào Dữ liệu Khách quan của Tài khoản Nhận & Mâu thuẫn Giả mạo:**
   - Tận dụng đúng ranh giới dữ liệu thật của MoMo giữa **Nội mạng (`MOMO_ON_US`)** và **Liên ngân hàng (`NAPAS_OFF_US` + `SIMO` + `CoP`)**.
   - Phát hiện tức thì sự vênh nhau giữa **Nhãn người nhận / Lời nhắn** với **Tên khai sinh & Loại hình Pháp lý thật (`Cá nhân` vs `Pháp nhân`)** trả về từ ngân hàng.
3. **Trao quyền dứt khoát cho người dùng — Không giam tiền lơ lửng:**
   - Sạch (`0–34`): Đi qua mượt mà `0` giây.
   - Lưu ý nhẹ (`35–64`, từ `500.000đ`): Nhắc 1 dòng kiểm tra tên chủ tài khoản, không khóa nút.
   - Cảnh báo Giả mạo (`65–79`): Giải thích rõ bằng chứng lệch tên/giả mạo + nút **Hủy & Báo cáo lừa đảo**.
   - Nguy hiểm Cao (`80–99`): Bật màn hình Đỏ Nghiêm trọng + **Khoảng lặng bảo vệ 15 giây** bắt buộc đọc tên thật chủ tài khoản trước khi tự quyết định dừng lại hoặc chuyển tiếp.
   - Danh sách đen (`100` — `SIMO_BLACKLIST`): Chặn cứng 100%, bảo toàn nguyên vẹn số dư.

---

## 4. Ba Luồng Bảo Vệ Tự Động Hóa Cốt Lõi

### Luồng 1 — Trợ Lý AI MIRA Quét Tin Nhắn, Link Độc Hại & Kịch Bản Thao Túng
Người dùng mở nút tròn nổi **MIRA** (kiểu Siri) và dán tin nhắn/đường link đáng ngờ:
- Quét cấu trúc URL chuyên sâu: chặn thủ thuật `@` userinfo (`https://momo.vn@evil.com`), tên miền Punycode (`xn--`), IP trần + cổng lạ, tệp cài đặt độc hại `.apk/.exe`, giả subdomain `.gov.vn.`, và đuôi tên miền rác (`.icu`, `.top`, `.xyz`, `.click`).
- Giải mã văn bản lách luật và đối chiếu số tài khoản với kho dữ liệu cảnh báo SIMO & Cộng đồng.

### Luồng 2 — Khiên Xác Thực Thụ Hưởng Trước Khi Chuyển Tiền (`Pre-Transfer Shield`)
Ngay khi người dùng bấm chuyển tiền đến Ví MoMo khác hoặc Ngân hàng NAPAS:
- Hệ thống tự động hiển thị **Tên chủ tài khoản chính thức (`official_holder_name`)** và **Phân loại pháp lý (`Tài khoản Cá nhân` / `Pháp nhân Tổ chức`)**.
- Chấm điểm rủi ro trong `<= 10ms` qua 3 nhóm khách quan: **Dòng tiền Mạng lưới (`0–45`) + Hồ sơ & Tố cáo (`0–40`) + Giả mạo Pháp nhân & Lệch tên CoP (`0–35`)**.

### Luồng 3 — Lá Chắn Miễn Dịch Cộng Đồng Tự Động (`Automated AI Crowd-Immunity`)
Khi một nạn nhân phát hiện lừa đảo trên màn hình cảnh báo và bấm **"Hủy & Báo cáo tài khoản lừa đảo"**:
- Tầng Backend tự động ghi nhận tín hiệu vào kho tình báo `recipient_intel` theo thời gian thực.
- Ngay từ người dùng tiếp theo chuyển vào số tài khoản đó, điểm rủi ro tự động vọt lên ngưỡng Cảnh báo Đỏ (`>= 65` với 1 báo cáo trên TK mới, và `>= 85` kèm khóa bình tĩnh 15 giây khi có từ 2 báo cáo trở lên) — dập tắt chiến dịch lừa đảo chỉ trong vài giây hoàn toàn tự động.

---

## 5. Bằng Chứng Kiểm Chứng Thực Nghiệm (`300 / 300` Kịch Bản Thực Tế)

Thuật toán **MIRA V2.2 Hardened** đã vượt qua trọn vẹn **3 bộ kiểm thử độc lập (tổng cộng 300 kịch bản = 150 Hợp pháp + 150 Lừa đảo)** được tích hợp tự động trong `npm test`:

- **Bộ 1 (`tests/benchmark_batch1_100` — 100 ca tiếng Việt có dấu):** `50/50` Hợp pháp mượt mà, `50/50` Lừa đảo bắt gọn (`100%`).
- **Bộ 2 (`tests/fraud_stress_test_100` — 100 ca chuyển khoản NAPAS không dấu):** `50/50` Hợp pháp mượt mà, `50/50` Lừa đảo bắt gọn (`100%`).
- **Bộ 3 (`tests/adversarial_self_test_100` — 100 ca Tự phản biện Éo le nhất: chèn ký tự `C.o.n.g A.n`, tên người thật `PHAM HAI QUAN`, chiếm đoạt ví bạn thân `ATO`, công ty ma, Punycode, giả Shipper):** `50/50` Hợp pháp mượt mà (`0%` báo nhầm), `50/50` Lừa đảo bắt gọn (`100%`).
