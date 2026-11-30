# MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec)

## 1. Ranh Giới Dữ Liệu Thực Tế Của Doanh Nghiệp (`On-Us` vs `Off-Us`)

Để triển khai được trong môi trường ngân hàng & ví điện tử thật, công thức V2.2 phân tách minh bạch hai kênh thanh toán theo đúng dữ liệu mà MoMo sở hữu hợp pháp:

| Trường dữ liệu | Nội mạng (`MOMO_ON_US`) | Liên ngân hàng (`NAPAS_OFF_US`) | Nguồn dữ liệu thực tế |
| :--- | :--- | :--- | :--- |
| `official_holder_name` | Có | Có | Sổ cái MoMo / Truy vấn tên thụ hưởng NAPAS 24/7 (`CoP`) |
| `account_holder_type` | `INDIVIDUAL` / `CORPORATE_MERCHANT` | `INDIVIDUAL` / `CORPORATE_MERCHANT` | Hồ sơ eKYC MoMo / Phân loại tài khoản doanh nghiệp NAPAS |
| `momo_tenure_or_first_seen_days` | Tuổi đời ví MoMo | Số ngày từ lần đầu STK nhận tiền từ hệ sinh thái MoMo | Kho lịch sử giao dịch nội bộ MoMo |
| `momo_fan_in_60m` | Số ví chuyển vào trong 60p | Số ví MoMo khác nhau chuyển ra STK này trong 60p | Đồ thị giao dịch thời gian thực MoMo |
| `on_us_cashout_ratio_15m` | **Có (`0.0` đến `1.0`)** | **`null` (Không nhìn thấy bên trong bank ngoài)** | Sổ cái ví nội bộ MoMo |
| `off_us_60m_volume_vnd` | `null` | **Có (Tổng tiền từ MoMo đổ ra STK này trong 60p)** | Cổng chuyển mạch MoMo -> NAPAS |
| `external_intel_status` | `CLEAN` / `SIMO_WATCHLIST` / `SIMO_BLACKLIST` | `CLEAN` / `SIMO_WATCHLIST` / `SIMO_BLACKLIST` | Cảnh báo liên ngân hàng NHNN (SIMO) & An ninh MoMo |
| `active_scam_reports` | Số lượt báo cáo lừa đảo | Số lượt báo cáo lừa đảo | Hệ thống Miễn dịch Cộng đồng MoMo |

---

## 2. Hai Cổng Lọc Trước Khi Chấm Điểm (`Policy Gates`)

### Gate 1 — Chặn Cứng Danh Sách Đen (`SIMO_BLACKLIST`)
- Nếu `external_intel_status === 'SIMO_BLACKLIST'` -> Trả về ngay `score = 100` (`BLOCKED_BLACKLIST`), không trừ tiền người dùng.

### Gate 2 — Luồng Xanh 0 Giây (`Fast-Pass = 0 điểm`)
Áp dụng khi tài khoản nhận hoàn toàn sạch (`external_intel_status === 'CLEAN'`, `active_scam_reports === 0`, không đính kèm URL giả mạo, không chứa mồi nhử lừa đảo/tài khoản tạm giữ Công an) VÀ thuộc 1 trong 4 diện:
1. Đối tác thương mại xác thực (`is_verified_merchant === true`).
2. Pháp nhân doanh nghiệp / cơ quan nhà nước hoạt động lâu năm (`account_holder_type === 'CORPORATE_MERCHANT'` và `days > 90`).
3. Danh bạ tin cậy đúng cặp `<KÊNH>:<SỐ_TK>` (`is_trusted_key === true`) **và không có dấu hiệu bị hack chiếm quyền mượn tiền hàng loạt (`Trusted ATO Guard`)**.
4. Tự chuyển về tài khoản ngân hàng đứng tên chính chủ (`isSameNameSelf === true` và `momo_fan_in_60m === 0`).

---

## 3. Công Thức 3 Nhóm Tín Hiệu Khách Quan (`0` đến `99` điểm)

### Nhóm A — Dòng Tiền Mạng Lưới & Dấu Hiệu Mule (`0` đến `45` điểm)
- **Trường hợp `MOMO_ON_US` (Đo trực tiếp hành vi gom-rút tẩu tán):**
  - `cashout_15m >= 0.80`: `+25đ`; nếu `fan_in_60m >= 4` cộng thêm `+20đ` (tổng `45đ`), nếu `fan_in_60m >= 2` cộng thêm `+15đ` (`40đ`).
  - `0.50 <= cashout_15m < 0.80`: `+15đ`; nếu `fan_in_60m >= 2` cộng thêm `+10đ` (`25đ`).
  - Tiểu thương lâu năm (`days > 90`, sạch 100%) nhận tiền hàng từ 10–15 khách nhưng giữ tiền trong ví (`cashout < 0.50`) -> **`0đ` (không bao giờ báo nhầm)**.
- **Trường hợp `NAPAS_OFF_US` (Đo tốc độ gom tiền từ nhiều ví MoMo ra tài khoản lạ):**
  - `fan_in_60m >= 4` và `off_us_60m_volume_vnd >= 15.000.000đ` (trên TK mới `<= 90 ngày`, hoặc có cờ nghi vấn, hoặc đột biến `>= 30.000.000đ`): `+35đ`.
  - TK mới/có cờ nghi vấn nhận từ `>= 2` ví với tổng `>= 3.000.000đ`: `+20đ` (dưới 3tr: `+15đ`).

### Nhóm B — Tuổi Đời Thụ Hưởng & Tố Cáo Cộng Đồng (`0` đến `40` điểm)
- Tài khoản mới xuất hiện `<= 15 ngày`: `+15đ` (`16–90 ngày`: `+5đ`; `> 90 ngày`: `0đ`).
- Thuộc `SIMO_WATCHLIST` hoặc có `>= 2` báo cáo lừa đảo: `+25đ`.
- Vừa có `1` báo cáo lừa đảo đầu tiên: `+20đ`.

### Nhóm C — Mâu Thuẫn Giả Mạo Pháp Nhân, Lệch Tên `CoP` & Link Độc Hại (`0` đến `35` điểm)
1. **Giả mạo Cơ quan Công quyền / Ngân hàng / Đơn vị Vận chuyển / Hãng bay / Bệnh viện / Đại học trên Tài khoản Cá nhân (`+30đ`):**
   - Quét song song cụm có dấu chính xác (`tòa án`, `hoàn thuế`, `nộp thuế`) và cụm ghép không dấu đã giải mã lách chữ (`cong an`, `vien kiem sat`, `cuc thue`, `bao hiem xa hoi`, `xuat nhap canh`, `vneid`, `giao hang tiet kiem`, `ghn`, `viettel post`, `fe credit`, `home credit`, `trung tam cic`, `vinpearl`, `vietnam airlines`, `benh vien`, `truong dai hoc`...).
   - **Quy tắc Miễn trừ Tên Khai sinh Pháp lý (`Legal KYC Name Exemption`):** Nếu từ khóa trùng đúng tên thật của chủ tài khoản trên NAPAS (ví dụ anh `PHAM HAI QUAN` chứa `"hai quan"`, anh `NGUYEN CONG AN` chứa `"cong an"`), hệ thống nhận biết đây là tên người thật và **không báo giả mạo**.
2. **Quét Cấu trúc URL Độc hại (`+30đ`):**
   - Bắt thủ thuật `@` userinfo, Punycode `xn--`, địa chỉ IP trần / cổng lạ, tệp `.apk/.exe`, giả subdomain `.gov.vn.`, và đuôi tên miền rác (`.icu`, `.top`, `.xyz`, `.click`).
3. **Trùng Dãy Số Tài Khoản Người Quen Nhưng Ở Kênh Ngân Hàng Khác (`+25đ`):**
   - Khi dãy số trùng với một liên hệ trong `saved_trusted_keys` ở ngân hàng khác và chủ tài khoản khác tên người gửi.
4. **Lệch Tên Thụ Hưởng `CoP` (`Confirmation of Payee` — `+25đ`):**
   - Đối chiếu danh xưng + tên riêng (`Anh Tuấn`, `Chị Mai`, `Bac si Hung`...) hoặc ngữ cảnh khẩn cấp chuyển hộ/cấp cứu/đừng gọi điện với tên thật `official_holder_name` từ NAPAS (miễn trừ cho giao dịch quán ăn/tiệm nhỏ `< 1.000.000đ`).
5. **Ngữ Cảnh Thao Túng Lừa Đảo (`+25đ`):**
   - Bắt các kịch bản xác minh điều tra, tài khoản bảo toàn/tạm giữ, hủy thẻ hội viên shipper tự động, phí sửa sai số tài khoản vay, xóa nợ xấu CIC, rút hoa hồng nhiệm vụ.

---

## 4. Ngưỡng Sàn Bảo Vệ Cứng (`Escalation Floors`) & Phân Tầng Xử Lý

- **Floor `65` (`WARN_USER` — Cảnh báo Giả mạo & Rủi ro):**
  Kích hoạt ngay khi có 1 trong các bằng chứng: Giả mạo cơ quan/tổ chức trên TK cá nhân; URL độc hại; Trùng số TK người quen khác ngân hàng; Lệch tên `CoP` trên TK mới (`<= 15 ngày`) từ `1.000.000đ`; Ngữ cảnh thao túng trên TK cá nhân/mới; hoặc TK mới (`<= 30 ngày` / `fan_in >= 2`) đã có ít nhất `1` báo cáo lừa đảo.
- **Floor `85` (`CRITICAL_COOLING_OFF` — Cảnh báo Đỏ + Khoảng lặng 15 giây):**
  Kích hoạt khi: Ví Mule On-Us gom-rút tẩu tán `>= 80%`; TK Off-Us gom đột biến `>= 15.000.000đ` từ `>= 4` người kèm cờ xấu; Có `>= 2` báo cáo lừa đảo hoặc `SIMO_WATCHLIST`; Chiếm đoạt ví người quen (`Trusted ATO`); hoặc **Lừa đảo Zero-day (`<= 3 ngày`) giá trị lớn (`>= 15.000.000đ`)**.

```text
Điểm cuối cùng = min(99, max(Nhóm_A + Nhóm_B + Nhóm_C, Floor))   (với SIMO_BLACKLIST = 100)
```

| Điểm số | Phân tầng hành động (`V2ActionTier`) | Trải nghiệm trên Ví MoMo |
| :---: | :--- | :--- |
| `0 – 34` *(hoặc `< 500k` dưới `65`)* | `ALLOW_SMOOTHLY` | Chuyển tiền mượt mà tức thì (`0` giây). |
| `35 – 64` *(từ `500.000đ`)* | `CAUTION_BANNER` | Hiện 1 dòng lưu ý kiểm tra tên chủ TK trên màn xác nhận, không khóa nút. |
| `65 – 79` | `WARN_USER` | Bật màn hình Cảnh báo phân tích bằng chứng + nút **Hủy & Báo cáo lừa đảo**. |
| `80 – 99` | `CRITICAL_COOLING_OFF` | Bật màn hình Đỏ Nghiêm trọng + **Khóa đếm ngược 15s** bắt buộc đọc tên thật chủ TK trước khi mở khóa. |
| `100` | `BLOCKED_BLACKLIST` | Chặn cứng 100% tài khoản danh sách đen SIMO, giữ nguyên số dư ví. |
