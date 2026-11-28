# MIRA-DB-01 — Vitest Setup, Dual-Store Sync & Demo Reset API

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — `src/lib/db/*`, `src/app/api/demo/*`)
- **Ánh xạ:** `Task 2` (`tasks/todo.md`), `UC-001` (`FR-03`, `RULE-14`, `AC-003`, `NFR-08`)
- **Phụ thuộc:** `MIRA-FOUND-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `src/lib/db/seed-data.ts`
- `supabase/migrations/001_init_mira.sql`
- `docs/specs/UC-001-switch-persona-and-reset.md`

## File Sở hữu / Được phép Sửa
- `package.json` (thêm `vitest`, `@vitest/coverage-v8` nếu chưa có; script `test`, `typecheck`)
- `vitest.config.ts`
- `src/lib/db/supabase-server.ts`
- `src/lib/db/dual-store.ts`
- `src/app/api/demo/state/route.ts`
- `src/app/api/demo/reset/route.ts`
- `tests/db/dual-store.test.ts`

## Yêu cầu Triển khai
1. Cài cấu hình **Vitest** (`vitest.config.ts`) và bổ sung script `typecheck` (`tsc --noEmit`) + `test` (`vitest run`) vào `package.json`.
2. Xây dựng `supabase-server.ts` (đọc `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` ở Server) và `dual-store.ts`:
   - Khi có cấu hình Supabase: đọc/ghi/upsert trực tiếp lên 6 bảng PostgreSQL.
   - Khi thiếu env Supabase (chấm local/test): tự động fallback sang In-Memory Store giữ nguyên `MiraAppStateSnapshot` từ `seed-data.ts`.
3. Triển khai `GET /api/demo/state` trả về `MiraAppStateSnapshot` hiện hành.
4. Triển khai `POST /api/demo/reset` khôi phục đồng thời số dư ví, `held_balance = 0`, `budgets`, `transactions`, `mule_accounts`, `risk_cases = []`, `audit_logs = []` về dữ liệu Seed chuẩn (`RULE-14`, `< 1s`).

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck` và `npm run lint` pass `0` lỗi.
- [ ] `tests/db/dual-store.test.ts` kiểm chứng: lấy state ban đầu đủ 3 Persona, mutate dữ liệu rồi gọi reset khôi phục chính xác 100% trong `< 1s` (`AC-003`).
- [ ] Ghi rõ cách user test tay `curl` / browser tới `/api/demo/state` và `/api/demo/reset`.
