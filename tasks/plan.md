# Kế hoạch Triển khai & Phân chia Công việc (Implementation Plan)
## Dự án: MoMo MIRA — Intelligent Risk & Agentic Co-Pilot (Đội 3 Thành viên)

## 1. Tổng quan (Overview)
Xây dựng ứng dụng Web Full-Stack **MoMo MIRA** trên nền tảng **Next.js (App Router, TypeScript, Tailwind CSS)** kết hợp **Supabase (PostgreSQL & Realtime)** và **Google Gemini API (Structured Outputs)**. Giao diện hiển thị theo kiến trúc **Dual-View Split-Screen**:
* **Nửa trái:** Khung giả lập **Siêu ứng dụng MoMo** tích hợp trợ lý AI thế hệ mới **MIRA** (thay thế Moni cũ).
* **Nửa phải:** Bàn làm việc **MIRA Guard Workspace** dành cho đội ngũ vận hành rủi ro Fintech (Fraud Ops & SecOps).
* **Thanh trên cùng:** **Judge's Zero-Friction Bar** giúp Ban giám khảo chuyển đổi 1-Click giữa 3 Persona (*Bạn Minh, Cô Lan, Anh Hoàng*) và chạy 4 kịch bản demo mẫu không cần đăng nhập.

---

## 2. Quy ước Làm việc Nhóm trên 1 Repo GitHub Duy nhất (Git Workflow cho 3 Thành viên)

Để 3 thành viên cùng code trên **1 Repo GitHub duy nhất (`Monorepo Full-Stack`)** mà **không bao giờ bị đụng code (Merge Conflict)**, mỗi người làm việc trên nhánh (`branch`) và thư mục riêng:

| Thành viên | Nhánh Git (`Branch`) | Thư mục sở hữu chính (Không sửa chồng lên nhau) |
| :--- | :--- | :--- |
| **Thành viên 1**<br>*(AI, Risk Engine & Data Lead)* | `feat/backend-ai-risk` | • `src/types/mira.ts` & `src/lib/mock/*` (Hợp đồng dữ liệu & Mock Client Adapter)<br>• `supabase/migrations/*` & `src/lib/db/*` (SQL Migration, Realtime & Seed data 30 ngày)<br>• `src/lib/risk-engine/*` (Công thức 3 Trụ cột & Phishing URL Scanner)<br>• `src/lib/gemini/*` (Gemini Structured Output & Smart Fallback)<br>• `src/app/api/*` (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset`) |
| **Thành viên 2**<br>*(Frontend Lead: App MoMo & MIRA)* | `feat/momo-user-app` | • `src/components/momo-app/*` (Khung điện thoại MoMo `#A50064`, Thẻ Hồ sơ Hành vi 30 ngày, Khung chat MIRA, Thẻ Chuyển tiền 1 chạm, Hộp thoại Cảnh tỉnh 30 giây, Màn hình nhận hoàn tiền Realtime) |
| **Thành viên 3**<br>*(Frontend: Guard Workspace, Layout Chính & Pitching)* | `feat/guard-workspace` | • `src/app/page.tsx` (Khung Split-Screen `>= 1280px` & Tab responsive `NFR-07`)<br>• `src/components/guard-workspace/*` (Live Triage Queue, Tóm tắt AI 3 dòng, Cảnh báo Mule Account, 3 nút xử lý 1 chạm)<br>• `src/components/judge-bar/*` (Thanh chọn Persona & 4 nút Kịch bản Test 1-Click)<br>• `docs/pitch/*` (Slide 10 trang PDF, HDSD 1 trang A4 PDF, Video 3 phút) |

---

## 3. Lộ trình Triển khai theo Giai đoạn (Phased Roadmap)

### Giai đoạn 1: Khởi tạo Khung Dự án & Hợp đồng Dữ liệu (Foundation — Cả đội dùng chung)
* [x] **Task 1:** Khởi tạo Next.js (TypeScript, Tailwind CSS, Lucide Icons), định nghĩa TypeScript Interfaces tại `src/types/mira.ts`, Mock Client Adapter (`src/lib/mock/mira-mock-adapter.ts`) và khung Split-Screen `src/app/page.tsx`.
* [ ] **Task 2:** Thiết lập dữ liệu mẫu 30 ngày cho 3 Persona (*Minh, Lan, Hoàng*), file SQL Migration (`supabase/migrations/001_init_mira.sql`) *(đã xong)* + kết nối Supabase Server Client & `/api/demo/reset` *(Thành viên 1 làm tiếp ở Đợt 1)*.

### Checkpoint 1: Foundation Sẵn sàng
* [x] `npm run build` + `eslint` + `tsc` thành công, 3 thành viên pull nhánh `main` về là thấy sẵn giao diện Dual-View Split-Screen & dữ liệu mẫu 3 Persona.

### Giai đoạn 2: Xây dựng Lõi Hybrid AI & 2 Phân hệ Giao diện (Code Song song 3 Thành viên)
* [ ] **Task 3 (Thành viên 1):** Viết bộ chấm điểm **Quy tắc 3 Trụ cột (Sender + Context + Receiver)** và bộ quét tên miền Phishing bằng TypeScript thuần (`< 15ms`).
* [ ] **Task 4 (Thành viên 1):** Xây dựng API `/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision` kết nối **Google Gemini API (`gemini-2.5-flash`)** kèm tầng **Smart Fallback**.
* [ ] **Task 5 (Thành viên 2):** Xây dựng giao diện **App MoMo & Khung chat Trợ lý MIRA** (Hiển thị số dư, Thẻ Hồ sơ Hành vi 30 ngày, Chat với MIRA, Thẻ Phiếu chuyển tiền 1 chạm kèm cảnh báo ngân sách).
* [ ] **Task 6 (Thành viên 2):** Xây dựng **Hộp thoại Cảnh tỉnh 30 giây (Wake-Up Prompt)** với đồng hồ đếm ngược, câu hỏi chẩn đoán của MIRA và màn hình trạng thái **Tạm giữ Bảo vệ 15 phút** nhận phản hồi Realtime từ đội Ops.
* [ ] **Task 7 (Thành viên 3):** Xây dựng **Judge's Zero-Friction Bar** (Chuyển đổi 1-Click giữa *Bạn Minh - Cô Lan - Anh Hoàng*, công tắc `[📞 Đang nghe điện thoại]`, `[🌙 Giả lập 2h sáng]` và 4 nút chạy kịch bản mẫu).
* [ ] **Task 8 (Thành viên 3):** Xây dựng bàn làm việc **MIRA Guard Workspace** (Hàng đợi cảnh báo Realtime, Thẻ tóm tắt điều tra AI 3 dòng, Sơ đồ Mule Account `9988776655`, và 3 nút `[Duyệt cho qua]` | `[Chặn & Hoàn tiền]` | `[Blacklist]`).

### Checkpoint 2: Ghép nối End-to-End (Split-Screen Sync)
* [ ] Bấm 4 kịch bản mẫu trên Judge Bar $\rightarrow$ Luồng chạy mượt từ màn hình App MoMo bên trái sang Bàn làm việc MIRA Guard bên phải và phản hồi ngược lại trong `< 1 giây`.

### Giai đoạn 3: Triển khai Vercel & Đóng gói 4 Thành phần Nộp bài
* [ ] **Task 9 (Thành viên 1 & 2):** Deploy lên **Vercel**, cấu hình biến môi trường `GEMINI_API_KEY` & Supabase, kiểm thử trên trình duyệt ẩn danh và đóng gói file `.zip` mã nguồn chuẩn quy định.
* [ ] **Task 10 (Thành viên 3):** Hoàn thiện **Tài liệu HDSD 1 trang A4 (PDF)**, **Slide thuyết trình 10 trang (PDF)** và quay **Video Demo thực tế 3 phút (MP4)**.

---

## 4. Quản trị Rủi ro (Risks & Mitigations)

| Rủi ro | Mức độ | Giải pháp phòng vệ |
| :--- | :--- | :--- |
| Gemini API bị chậm hoặc vượt Rate Limit khi BGK chấm bài | Cao | Tích hợp sẵn `Smart Fallback Engine`: Nếu Gemini phản hồi quá `3.5 giây` hoặc lỗi quota, tự động trả về JSON chuẩn theo đúng kịch bản từ bộ suy luận nội bộ để UI không bao giờ bị treo. |
| 3 thành viên sửa chung file gây lỗi Merge Conflict | Trung bình | Khóa cứng hợp đồng dữ liệu tại `src/types/mira.ts` ngay từ Task 1; mỗi thành viên chỉ code trong thư mục component/api của riêng mình. |
| BGK không cấu hình Supabase khi chấm code `.zip` ở máy local (hoặc Vercel Serverless stateless) | Trung bình | **Trên Vercel Online:** Bắt buộc dùng Supabase PostgreSQL + Realtime (vì container Serverless không chia sẻ RAM). **Trên máy local chưa điền key Supabase:** Tự động chuyển sang Client-Side Store (`localStorage` + `BroadcastChannel`) để 2 phân hệ vẫn đồng bộ trên trình duyệt. |
