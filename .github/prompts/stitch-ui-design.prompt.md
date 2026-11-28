---
mode: agent
description: "Use when designing or refining UI screens, design tokens, and Dual-View Split-Screen prototypes for MoMo MIRA using Stitch MCP."
---

# Stitch UI Design & Prototyping Prompt — MoMo MIRA

Dùng prompt này để yêu cầu Agent thiết kế và sinh giao diện người dùng (UI screens / prototypes) bằng **Stitch MCP** cho hệ thống **MoMo MIRA — Intelligent Risk & Agentic Co-Pilot**, bám sát §8 (`UI01`..`UI04`) trong `docs/requirements/MoMo_MIRA_Requirements_v1.0.md`.

---

## 1. Mục tiêu & Ngôn ngữ Thiết kế (Design System)
Tạo giao diện **Dual-View Split-Screen** trên Desktop (`>= 1280px`) với 2 tông màu đối lập có chủ đích:
- **Thanh trên cùng (`UI01` — Judge's Zero-Friction Bar):** Gọn, sắc nét, cố định trên cùng, giúp BGK chuyển 1-Click giữa 3 Persona (*Bạn Minh, Cô Lan, Anh Hoàng*), bật/tắt `is_in_call`, `is_off_hours`, chạy 4 kịch bản mẫu và `Reset Demo`.
- **Nửa trái (`UI02`, `UI03` — App MoMo & Trợ lý MIRA):** Phong cách siêu ứng dụng di động Việt Nam hiện đại, màu thương hiệu MoMo **`#A50064` / `#D82D8B`**, nền sáng sạch (`#F8FAFC` / `#FFFFFF`), bo góc mềm mại, dễ đọc cho cả sinh viên lẫn người lớn tuổi (Cô Lan 52t).
- **Nửa phải (`UI04` — MIRA Guard Workspace):** Giao diện trung tâm an ninh tài chính chuyên nghiệp (**Dark Slate `#0F172A` / `#1E293B`**), thẻ cảnh báo màu sắc phân cấp (`#EF4444` Critical, `#F59E0B` High, `#10B981` Safe), tối ưu đọc hiểu trong 10 giây.

---

## 2. Quy trình Thực hiện với Stitch MCP

### Bước 1: Khởi tạo Stitch Project & Design System
- Kiểm tra hoặc gọi `StitchMCP: create_project` cho dự án MoMo MIRA.
- Thiết lập Design System đồng bộ (`create_design_system` / `create_design_system_from_design_md`):
  - **Tokens:** MoMo Primary `#A50064`, MoMo Magenta `#D82D8B`, Guard Dark `#0F172A`, Alert Red `#EF4444`, Notice Amber `#F59E0B`, Safe Emerald `#10B981`.
  - **Typography:** Inter / Be Vietnam Pro (hỗ trợ dấu tiếng Việt rõ nét, tabular-nums cho số tiền VND và đồng hồ đếm ngược 30s).

### Bước 2: Sinh 4 Cụm Giao diện Cốt lõi (`generate_screen_from_text`)
- `deviceType`: `DESKTOP` cho màn hình tổng thể Split-Screen (`UI01 + UI02 + UI04`), và `MOBILE` cho chi tiết các trạng thái bên trong khung điện thoại MoMo (`UI02`, `UI03`).
- Kiểm tra bằng `get_screen`, tạo biến thể bằng `generate_variants` và tinh chỉnh bằng `edit_screens`.

### Bước 3: Bàn giao Bằng chứng (Evidence)
- Ghi lại `projectId`, `screenId`, link xem trước và token màu vào `Development-Agent/templates/delivery-report.md` (mục Stitch Evidence) để Thành viên 2 & Thành viên 3 đối chiếu khi code Tailwind/Shadcn UI.

---

## 3. Prompt Mẫu Nhanh Cho MoMo MIRA

### Template 1: Toàn cảnh Dual-View Split-Screen (`UI01 + UI02 + UI04`)
> "Thiết kế màn hình Web Desktop Dual-View Split-Screen cho hệ thống MoMo MIRA (1440x900). Phía trên cùng là thanh Judge's Zero-Friction Bar màu trung tính gồm 3 nút chọn Persona (Bạn Minh 20t, Cô Lan 52t, Anh Hoàng 32t), 2 công tắc giả lập (Đang trong cuộc gọi thoại, Giả lập 02:15 sáng), 3 nút kịch bản test nhanh và nút Reset Demo. Nửa bên trái là khung giả lập điện thoại App MoMo màu hồng đặc trưng #A50064 hiển thị số dư ví, Thẻ Hồ sơ Hành vi 30 ngày, và khung chat Trợ lý AI MIRA với Thẻ Phiếu Chuyển Tiền 1 chạm (có thanh báo ngân sách). Nửa bên phải là bàn làm việc Dark Mode (#0F172A) MIRA Guard Workspace gồm 4 thẻ KPI trên đầu, cột Live Triage Queue bên trái và chi tiết ca cảnh báo: Tóm tắt Điều tra AI 3 dòng, biểu đồ điểm 3 Trụ cột, thẻ Cảnh báo Mule Account và 3 nút hành động 1 chạm (Duyệt cho qua, Chặn & Hoàn tiền, Blacklist STK)."

### Template 2: Hộp thoại Cảnh tỉnh 30 giây (`UI03` — Mobile App MoMo)
> "Thiết kế màn hình Mobile Modal 'MIRA Bảo Vệ Khẩn Cấp — Xin dừng lại 30 giây' đè lên giao diện chuyển tiền MoMo (#A50064). Gồm: Đồng hồ đếm ngược 30 giây dạng vòng tròn nổi bật, thanh trực quan 3 Trụ cột Rủi ro (Người gửi +45đ, Ngữ cảnh Cuộc gọi +25đ, Tài khoản nhận +35đ), lời giải thích ngắn gọn bằng tiếng Việt dễ hiểu cho người 52 tuổi, 3 câu hỏi chẩn đoán Đúng/Sai dạng thẻ bấm rõ ràng, và nút hành động chính nổi bật 'Dừng lại & Hủy giao dịch ngay'."

### Template 3: Thẻ Quét Tin nhắn Phishing & Kết quả Hoàn tiền (`UI02` — Mobile Chat MIRA)
> "Thiết kế giao diện Mobile khung chat Trợ lý AI MIRA trong App MoMo hiển thị 2 thẻ tương tác: (1) Thẻ cảnh báo Phishing mức Nghiêm trọng 98/100 bôi đỏ dấu hiệu giả mạo tên miền (hiển thị URL dạng code text tĩnh không bấm được) kèm nút 'Báo cáo lên Trung tâm An ninh MIRA'; (2) Thẻ thông báo đồng bộ ngược màu xanh/đỏ xác nhận Trung tâm An ninh MIRA đã chặn giao dịch lừa đảo và hoàn trả đủ 18.500.000đ về ví."

---

## 4. Bảng Tra cứu Tool Stitch MCP
| Tool | Mục đích |
|---|---|
| `create_project` / `list_projects` | Tạo hoặc mở dự án Stitch |
| `create_design_system` / `apply_design_system` | Thiết lập và áp dụng bộ màu MoMo `#A50064` & Guard Dark `#0F172A` |
| `generate_screen_from_text` | Sinh màn hình `UI01..UI04` từ prompt tiếng Việt |
| `get_screen` / `list_screens` | Kiểm tra chi tiết màn hình đã sinh |
| `generate_variants` / `edit_screens` | Tinh chỉnh layout Split-Screen và Mobile Modal |
