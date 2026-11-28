# Danh sách Công việc Chi tiết (Task Checklist cho 3 Thành viên)

## Giai đoạn 1: Khởi tạo Nền tảng & Hợp đồng Dữ liệu (Chung)

### Task 1: Khởi tạo Next.js Full-Stack & Hợp đồng TypeScript (`src/types/mira.ts`)
- **Phụ trách:** Thành viên 1 (hoặc khởi tạo tự động bằng AI Agent)
- **Mô tả:** Khởi tạo dự án Next.js (App Router, TypeScript, Tailwind CSS) và định nghĩa đầy đủ các kiểu dữ liệu (`Persona`, `Transaction`, `Budget`, `ThreePillarScore`, `MiraCopilotResponse`, `RiskCase`) làm hợp đồng chung cho cả 3 thành viên.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] File `src/types/mira.ts` chứa đầy đủ interface cho cả Phân hệ 1 (App MoMo) và Phân hệ 2 (MIRA Guard Workspace).
  - [ ] Chạy `npm run build` không báo lỗi TypeScript.

### Task 2: Khởi tạo Dữ liệu Mẫu 30 ngày cho 3 Persona & Kho Mule Account (`persona-and-db`)
- **Phụ trách:** Thành viên 1
- **Mô tả:** Tạo bộ dữ liệu Seed 30 ngày cho *Bạn Minh (SV)*, *Cô Lan (52t)*, *Anh Hoàng (32t)*, dữ liệu hạn mức ngân sách và danh sách tài khoản nhận đáng ngờ (`9988776655 - NGUYEN VAN HUNG`), hỗ trợ đồng bộ qua Supabase Realtime và In-Memory/BroadcastChannel fallback.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Có đủ 3 Persona với các chỉ số baseline (`avg_tx_amount`, `max_historical_tx`, `active_hours_range`, `trusted_contacts`).
  - [ ] Có hàm `resetDemoData()` để khôi phục toàn bộ số dư và lịch sử về trạng thái ban đầu chỉ với 1 cú click.

---

## Giai đoạn 2: Phát triển Song song theo 3 Thành viên

### Task 3: Xây dựng Bộ Chấm điểm Quy tắc 3 Trụ cột & Quét Phishing (`hybrid-risk-engine` - Tầng 1)
- **Phụ trách:** Thành viên 1 *(AI, Risk Engine & Data Lead)*
- **Mô tả:** Viết hàm tính điểm rủi ro theo công thức **3 Trụ cột (`Sender_Anomaly_Score` + `Context_Manipulation_Score` + `Receiver_Graph_Score`)** và hàm kiểm tra tên miền giả mạo (Typosquatting như `momo-xacthuc-nhanh.com`).
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Giao dịch mua đồ Second-hand hợp lệ (1 trụ cột) luôn có tổng điểm `< 65` (`NOTICE` / `SAFE`).
  - [ ] Giao dịch bị thao túng hoặc chuyển vào tài khoản Mule ($\ge 2$ trụ cột) luôn có tổng điểm `>= 65`.
  - [ ] Thời gian tính toán Tầng 1 dưới `15ms`.

### Task 4: Xây dựng API Routes tích hợp Gemini Structured Outputs & Smart Fallback (`mira-agent-copilot`)
- **Phụ trách:** Thành viên 1 *(AI, Risk Engine & Data Lead)*
- **Mô tả:** Xây dựng `/api/mira/chat`, `/api/risk/evaluate`, và `/api/ops/decision` gọi Google Gemini API ở tầng Server (ẩn `GEMINI_API_KEY`) để bóc tách lệnh chuyển tiền, sinh câu hỏi cảnh tỉnh 30 giây và viết bản tóm tắt 3 dòng cho nhân viên Fintech.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] API luôn trả về đúng định dạng JSON Schema trong dưới `2.5 giây`.
  - [ ] Vẫn hoạt động mượt mà (nhờ Smart Fallback) ngay cả khi mất kết nối mạng hoặc hết hạn mức API key.

### Task 5: Xây dựng Khung Điện thoại App MoMo & Giao diện Chat Trợ lý MIRA (`momo-user-app-ui` - Phần 1)
- **Phụ trách:** Thành viên 2 *(Frontend Lead: App MoMo & MIRA)*
- **Mô tả:** Thiết kế khung điện thoại MoMo chuẩn màu `#A50064`, hiển thị Số dư ví, **Thẻ Hồ sơ Hành vi 30 ngày (Behavioral Profile Card)**, khung chat **Trợ lý MIRA** và **Thẻ Phiếu chuyển tiền tương tác 1 chạm** có thanh báo cáo ngân sách tháng.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Khi chọn Persona nào, giao diện Ví MoMo hiển thị đúng tên, số dư, hạn mức ngân sách và thói quen 30 ngày của Persona đó.
  - [ ] Khi chat lệnh chuyển tiền, MIRA hiển thị thẻ xác nhận chuyển tiền ngay trong khung chat.

### Task 6: Xây dựng Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime (`momo-user-app-ui` - Phần 2)
- **Phụ trách:** Thành viên 2 *(Frontend Lead: App MoMo & MIRA)*
- **Mô tả:** Thiết kế popup **Hộp thoại Cảnh tỉnh 30 giây (Wake-Up Prompt)** hiển thị độ lệch 3 trụ cột và các câu hỏi chẩn đoán của Gemini, cùng màn hình **Tạm giữ Bảo vệ 15 phút** tự động cập nhật khi nhân viên Ops bên phải bấm nút xử lý.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Giao dịch mức `65–79 điểm` (người nhận sạch, người dùng xác nhận không bị ép buộc) cho phép đi qua sau khi xác nhận.
  - [ ] Giao dịch mức `>= 80 điểm` (hoặc người dùng xác nhận đang bị giả danh Công an/thao túng) chuyển sang tạm giữ và nhận phản hồi hoàn tiền tức thì từ Phân hệ 2.

### Task 7: Xây dựng Thanh Điều khiển Chấm thi (Judge's Zero-Friction Bar)
- **Phụ trách:** Thành viên 3 *(Frontend: Guard Workspace & Pitching Lead)*
- **Mô tả:** Thiết kế thanh công cụ trên cùng cho phép Ban giám khảo chuyển đổi 1-Click giữa *Bạn Minh - Cô Lan - Anh Hoàng*, bật/tắt công tắc `[📞 Đang trong cuộc gọi thoại]`, `[🌙 Giả lập 2h sáng]` và bấm 4 nút Kịch bản Test mẫu.
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Bấm bất kỳ nút kịch bản mẫu nào cũng tự động điền dữ liệu và kích hoạt luồng demo tương ứng trong 1 chạm.

### Task 8: Xây dựng Bàn làm việc MIRA Guard Workspace (`fintech-ops-workspace`)
- **Phụ trách:** Thành viên 3 *(Frontend: Guard Workspace & Pitching Lead)*
- **Mô tả:** Thiết kế giao diện Dark Mode chuyên nghiệp cho đội Fraud Ops & SecOps gồm: Hàng đợi cảnh báo trực tiếp (Live Triage Queue), Thẻ Tóm tắt Điều tra AI 3 dòng, Biểu đồ độ lệch 3 trụ cột, Cảnh báo mạng lưới Mule Account và 3 nút quyết định 1 chạm (`[Duyệt cho qua]` | `[Chặn & Hoàn tiền]` | `[Blacklist]`).
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Khi Phân hệ 1 phát sinh ca tạm giữ hoặc báo cáo Phishing, thẻ cảnh báo xuất hiện ngay ở Phân hệ 2 không cần tải lại trang.
  - [ ] Bấm `[Chặn & Hoàn tiền + Blacklist]` ở Phân hệ 2 làm cập nhật ngay số dư và thông báo bảo vệ ở Phân hệ 1.

---

## Giai đoạn 3: Triển khai & Hoàn thiện Bộ Hồ sơ Dự thi

### Task 9: Kiểm thử Tổng thể, Deploy Vercel & Đóng gói `.zip` Mã nguồn
- **Phụ trách:** Thành viên 1 & Thành viên 2
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Link Vercel mở trực tiếp trên trình duyệt ẩn danh không lỗi, tốc độ tải `< 2 giây`.
  - [ ] File `.zip` nộp bài có đầy đủ `README.md`, `.env.example`, hoàn toàn không chứa `.env` thật.

### Task 10: Xuất bản Slide 10 trang PDF, HDSD 1 trang A4 PDF & Video Demo 3 phút
- **Phụ trách:** Thành viên 3
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  - [ ] Tài liệu HDSD đúng 1 trang A4 PDF có gắn link sản phẩm trực tuyến nổi bật.
  - [ ] Slide tối đa 10 trang PDF trình bày rõ Công thức 3 Trụ cột & Kiến trúc Dual-View.
  - [ ] Video MP4 dưới 3 phút quay trực tiếp màn hình sản phẩm đang chạy thật.
