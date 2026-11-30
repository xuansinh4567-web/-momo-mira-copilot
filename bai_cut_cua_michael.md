# Hướng dẫn sử dụng nhanh MIRA AI Bot & Công cụ Debug (`F1`)

Tài liệu tóm tắt cách khởi chạy dự án, sử dụng trợ lý **MIRA AI Bot** và công cụ **Debug Panel (`F1`)** để giả lập tình huống thực tế ngay trên màn hình Ví MoMo.

---

## 1. Khởi chạy nhanh dự án

### Cách A — Chạy Production bằng Docker một chạm (Cổng `3001`)
1. Mở **Docker Desktop**.
2. Nhấp đúp file `start-docker.bat` ở thư mục gốc dự án (hoặc chạy `docker compose up -d --build --wait`).
3. Trình duyệt tự mở tại: **http://localhost:3001**
> *Lưu ý:* Bản Docker chạy `NODE_ENV=production` nên bảng Debug `F1` tự động khóa theo chính sách bảo mật.

### Cách B — Chạy Development để mở Công cụ Debug `F1`
Nếu đang chạy Docker ở cổng `3001`, tắt trước rồi chạy dev server:
```bash
docker compose down
npx next dev -p 3001
```
*(Hoặc chạy cổng mặc định `3000`: `npm run dev`)*

---

## 2. Hướng dẫn dùng MIRA AI Bot trên Ví MoMo

1. **Mở trợ lý MIRA:** Bấm vào **nút tròn MIRA** nổi (có thể kéo thả tự do trên màn hình iPhone) hoặc biểu tượng trò chuyện ở góc trên bên phải.
2. **Các tình huống sử dụng chính:**
   - **Quét tin nhắn nghi ngờ lừa đảo:** Dán nội dung SMS/Zalo (ví dụ: giả danh Công an, trúng thưởng, đòi OTP) vào khung chat để MIRA phân tích dấu hiệu rủi ro.
   - **Kiểm tra đường dẫn (URL):** Gửi link lạ (ví dụ `http://momo-xacthuc.xyz/...`). MIRA luôn hiển thị link nghi ngờ dưới dạng văn bản tĩnh (`<code>`), không biến thành link bấm được.
   - **Kiểm tra trước khi chuyển tiền:** Thao tác chuyển tiền bình thường trên Ví MoMo; bộ máy Deterministic (`<= 15ms`) sẽ chấm điểm rủi ro theo 3 trụ cột và hiện:
     - **Cho phép** (giao dịch sạch)
     - **Cảnh báo** (người nhận mới / lệch tên)
     - **Tạm hoãn 15 giây (Cooling-off)** (rủi ro cao / đang trong cuộc gọi)
     - **Chặn cứng (Hard-Block)** (trùng danh sách đen SIMO / lừa đảo nghiêm trọng)
   - **Báo cáo lừa đảo (`report_scam`):** Có cơ chế chống trùng lặp (`idempotency`) giúp tăng điểm cảnh báo cộng đồng an toàn.
3. **Nguyên tắc an toàn:** Mọi quyết định chặn/hoãn được tính bằng TypeScript thuần (**Decision Engine**), AI (Gemini) chỉ đóng vai trò giải thích và tự động chuyển về mẫu câu an toàn (`rule-fallback`) khi mất mạng hoặc quá thời gian (`> 3.5s`).

---

## 3. Hướng dẫn dùng Công cụ Debug nhanh (`F1`)

> Chỉ hoạt động ở môi trường **Development / Test**.

### Bước 1: Bật bảng Debug
- Mở trình duyệt tại `http://localhost:3001` (chế độ `next dev`), nhấn phím **`F1`**.
- Màn hình tự động chia **2 cánh hai bên** (Trái: Cấu hình giả lập · Giữa: iPhone MoMo thao tác trực tiếp · Phải: Kết quả & Thao tác).
- Nhấn **`F1`**, **`Escape`**, hoặc nút **`Đóng`** để tắt (khi tắt, ví trở về trạng thái sạch bình thường).

### Bước 2: Giả lập tình huống & Biểu diễn trên iPhone
1. **Chọn nhanh kịch bản mẫu (21 tình huống):** Ở dropdown góc trên Cánh Trái (ví dụ: `Người nhận trong danh sách đen`, `Rủi ro cao — Tạm hoãn 15 giây`, `Đường dẫn giả mạo`, `Lỗi bộ máy quyết định (Fail-Closed)`, `AI phản hồi chậm (LLM Timeout)`...).
2. **Hoặc tự bật/tắt lỗi theo 3 Tab ở Cánh Trái:**
   - **`Tấn công & Lỗi`**: bật/tắt 5 lỗi hệ thống (`Lỗi bộ máy quyết định`, `LLM/RAG/MCP Timeout`, `Lỗi Cache`) và 10 tín hiệu tấn công (`Đòi OTP/PIN`, `Giả danh NV`, `Prompt Injection`, `Mule account`...).
   - **`Người gửi & Nhận`**: chỉnh SĐT, STK, tên thật/hiển thị, bật/tắt `Danh sách đen`, `Danh sách tin cậy`, `Tài khoản mới`.
   - **`Giao dịch & Tin nhắn`**: chỉnh số tiền, kênh chuyển, bật `Đang trong cuộc gọi (is_in_call)`, `Giờ khuya bất thường`, `Đổi thiết bị`, nhập tin nhắn/URL cần quét.
3. **Thử nghiệm trực tiếp trên iPhone:**
   - Bấm nút hồng **`Điền vào Điện thoại`** ở Cánh Trái → iPhone ở giữa tự mở form chuyển tiền điền sẵn thông tin, đồng thời Dynamic Island hiện pill vàng **`DEBUG`**.
   - Bấm **Tiếp tục / Xác nhận** trên iPhone → popup **Chặn cứng / Fail-Closed** hoặc **Đếm ngược 15 giây** sẽ hiện trực tiếp trên iPhone và đồng bộ kết quả sang Cánh Phải.
4. **Hoặc chạy kiểm tra trực tiếp ở Cánh Phải:**
   - `Kiểm tra chuyển tiền` · `Quét tin nhắn / URL` · `Báo cáo lừa đảo` · `Áp dụng`.

### Bước 3: Lưu & Nạp kịch bản kiểm thử
- **`Lưu kịch bản`**: Lưu thông số hiện tại (đã tự động hash/ẩn SĐT, STK, URL và loại bỏ API key) vào `docs/testResult/momo_test.json`. Nếu file đã có sẵn, hệ thống yêu cầu **Xác nhận ghi đè**.
- **`Nạp file`**: Đọc lại kịch bản từ `docs/testResult/momo_test.json`.

---

## 4. Lệnh kiểm định nhanh cho Dev / QA

```bash
npm run typecheck   # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run lint        # Kiểm tra ESLint
npm test            # Chạy toàn bộ bộ test Vitest
```
