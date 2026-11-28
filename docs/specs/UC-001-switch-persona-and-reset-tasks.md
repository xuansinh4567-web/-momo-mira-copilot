# Implementation Tasks — UC-001: Chuyển đổi Hồ sơ Thói quen Mẫu & Khôi phục Dữ liệu Demo

**Spec:** [UC-001-switch-persona-and-reset.md](./UC-001-switch-persona-and-reset.md)  
**FR:** `FR-01`, `FR-02`, `FR-03`  
**Phân công trong đội 3 người:** **Thành viên 1** (Dữ liệu Seed & API Reset) + **Thành viên 3** (Giao diện `Judge's Zero-Friction Bar`).

---

## Task 1 — Dữ liệu Seed 30 ngày & Validation (`Thành viên 1`)
**Spec ref:** UC-001 §2, §8; Requirement chính §6.

- [ ] Định nghĩa kiểu dữ liệu `Persona`, `Budget`, `DeviceContext` trong `src/types/mira.ts` và tạo **Mock Client Adapter (`src/lib/mock/mira-mock-adapter.ts`)** để TV2 & TV3 làm UI song song trước khi ghép API thật.
- [ ] Khởi tạo dữ liệu Seed 30 ngày cho 3 hồ sơ `minh_sv` (Bạn Minh - 20t), `lan_tieuthuong` (Cô Lan - 52t), `hoang_vp` (Anh Hoàng - 32t) trong `src/lib/db/seed-data.ts` và viết file **Supabase SQL Migration (`supabase/migrations/001_init_mira.sql`)** bật Realtime cho `risk_cases` & `transactions`.
- [ ] Kiểm tra validation `persona_id` hợp lệ; nếu sai mã tự động trả về hồ sơ mặc định `minh_sv` (`EX-01`).

## Task 2 — API Khôi phục Dữ liệu Demo & Đồng bộ Supabase Realtime (`Thành viên 1`)
**Spec ref:** UC-001 §4 Bước 5, §6 `EX-03`, §7 `RULE-14`.

- [ ] Hiện thực endpoint `POST /api/demo/reset` khôi phục đồng thời số dư ví, hạn mức ngân sách đã tiêu và danh sách ca cảnh báo trên Supabase PostgreSQL (`RULE-14`).
- [ ] Đảm bảo cơ chế Client-Side Local Fallback (`EX-03`): nếu chạy local trên 1 máy chưa cấu hình biến môi trường Supabase, thực thi Reset trực tiếp trên `localStorage` + `BroadcastChannel` (lưu ý: bản Vercel bắt buộc chạy qua Supabase vì Serverless không dùng chung RAM).

## Task 3 — Giao diện Thanh Điều khiển Chấm thi `UI01` (`Thành viên 3`)
**Spec ref:** UC-001 §4 Bước 1–5; Requirement chính §8 `UI01`.

- [ ] Xây dựng component `src/components/judge-bar/JudgeZeroFrictionBar.tsx` gồm: 3 nút chọn Persona, 2 công tắc ngữ cảnh (`📞 Đang trong cuộc gọi thoại`, `🌙 Giả lập 02:15 sáng`), các nút kịch bản test 1-Click và nút `🔄 Reset dữ liệu Demo`.
- [ ] Xây dựng component `BehavioralProfileCard.tsx` trong khung App MoMo hiển thị trực quan baseline 30 ngày của Persona đang chọn.
- [ ] Khóa tạm (`disabled`) các nút kịch bản khi một kịch bản đang xử lý để chống bấm lặp (`EX-02`, `NFR-05`).

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1 & 3`)
**Spec ref:** UC-001 §10.

- [ ] Kiểm thử `AC-001`: Bấm chuyển đổi giữa *Bạn Minh*, *Cô Lan*, *Anh Hoàng* $\rightarrow$ Số dư và Thẻ Hồ sơ Hành vi 30 ngày cập nhật tức thì không cần F5.
- [ ] Kiểm thử `AC-002`: Bấm nút kịch bản mẫu 1-Click $\rightarrow$ Tự động chọn đúng Persona và bật đúng cờ `is_in_call`.
- [ ] Kiểm thử `AC-003`: Sau khi chuyển tiền thử và tạo ca cảnh báo, bấm `Reset Demo` $\rightarrow$ Cả 2 nửa màn hình quay về đúng trạng thái ban đầu trong `< 1 giây`.
