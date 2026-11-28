# MIRA-UI-OPS-01 — Judge's Zero-Friction Bar & Split-Screen Sync Layout

- **Trạng thái:** `[ ]` Ready *(Cần `MIRA-DB-01`)*
- **Phụ trách / Mô-đun:** Thành viên 3 (`main` — `src/components/judge-bar/*`, `src/app/page.tsx`)
- **Ánh xạ:** `Task 7` (`tasks/todo.md`), `UC-001` (`AC-001..003`), `NFR-05`, `NFR-07`
- **Phụ thuộc:** `MIRA-DB-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `src/components/judge-bar/JudgeZeroFrictionBar.tsx`
- `src/app/page.tsx`
- `docs/specs/UC-001-switch-persona-and-reset.md`

## File Sở hữu / Được phép Sửa
- `src/components/judge-bar/*`
- `src/app/page.tsx`

## Yêu cầu Triển khai
1. Hoàn thiện `JudgeZeroFrictionBar.tsx` (`UI01`):
   - 3 nút chọn nhanh Persona (*Bạn Minh 20t*, *Cô Lan 52t*, *Anh Hoàng 32t*) cập nhật tức thì không cần F5 (`AC-001`).
   - 2 công tắc ngữ cảnh thiết bị: `📞 Đang trong cuộc gọi thoại` (`is_in_call`) và `🌙 Giả lập 02:15 sáng` (`is_off_hours`).
   - 4 nút Kịch bản Test 1-Click (`ScenarioId`) tự động chọn đúng Persona, bật cờ ngữ cảnh và kích hoạt luồng demo kèm khóa nút (`disabled`) chống bấm lặp (`NFR-05`, `AC-002`).
   - Nút `[🔄 Reset dữ liệu Demo]` gọi `POST /api/demo/reset` (khi `NEXT_PUBLIC_USE_MOCK=false`) hoặc `mockMiraAdapter.resetDemo()`, khôi phục cả 2 nửa màn hình trong `< 1s` (`AC-003`).
2. Hoàn thiện `src/app/page.tsx`:
   - Bố cục Split-Screen mượt trên Desktop (`>= 1280px`) và thanh chuyển Tab gọn trên màn hình nhỏ (`NFR-07`).
   - Kết nối kênh lắng nghe **Supabase Realtime** (kèm fallback polling/`BroadcastChannel` khi local) để cập nhật state 2 nửa màn hình trong `< 1s`.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` pass `0` lỗi.
- [ ] Xuất hướng dẫn test tay: chuyển Persona (`AC-001`), chạy 4 nút kịch bản 1-Click (`AC-002`), bấm `Reset Demo` (`AC-003`) trên Desktop & Mobile viewport.
