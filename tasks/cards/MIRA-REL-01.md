# MIRA-REL-01 — Deploy Vercel Online & Đóng gói `.zip` Mã nguồn Chuẩn `subject.md`

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Nhánh:** Thành viên 1 & Thành viên 2 (`main`)
- **Ánh xạ:** `Task 9` (`tasks/todo.md`), `subject.md` (Sản phẩm & Mã nguồn)
- **Phụ thuộc:** `MIRA-QA-01`

## Tài liệu Tham chiếu
- `../subject.md`
- `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§14.2)
- `BA-Blueprint-Agent/governance/quality-gates.md` (Gate 5)

## Yêu cầu Triển khai
1. **Deploy Vercel:**
   - Thiết lập biến môi trường trên Vercel: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_USE_MOCK=false`.
   - Chạy SQL `supabase/migrations/001_init_mira.sql` trên Supabase project thật và verify Realtime.
   - Kiểm thử link Vercel trên trình duyệt ẩn danh: tải trang `< 2 giây`, chạy đủ 4 kịch bản mẫu + free-form AI thật + đồng bộ 2 chiều `< 1 giây`.
2. **Hoàn thiện `README.md` chuẩn `subject.md` (đủ 5 mục bắt buộc):**
   - (1) Hướng dẫn chạy local & deploy.
   - (2) Công nghệ sử dụng.
   - (3) **Danh sách Tài sản có sẵn** (bộ Seed 3 Persona 30 ngày, kho Mule Account, tài liệu đặc tả & UI tokens).
   - (4) Danh sách **Thư viện mã nguồn mở** (đối chiếu `package.json`).
   - (5) Danh sách **Công cụ AI đã dùng** (Google Gemini API, Antigravity IDE / Agents).
3. **Đóng gói file `.zip` mã nguồn:**
   - Loại bỏ `node_modules/`, `.next/`, `.env`, `.env.local`, `CLAUDE.md`, `Team_Review_Report.md`; giữ `.env.example`.

## Tiêu chí Nghiệm thu
- [ ] Link Vercel hoạt động 24/7 trên trình duyệt ẩn danh không cần đăng nhập.
- [ ] File `.zip` giải nén chạy được sạch sẽ và `README.md` có đủ 5 mục theo `subject.md`.
