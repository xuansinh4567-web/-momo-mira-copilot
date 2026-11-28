# MIRA-FOUND-01 — Foundation Next.js, Contracts, Seed 30 ngày & App Ví MoMo Giả Lập

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — Foundation chung)
- **Ánh xạ:** `Task 1` & phần nền `Task 2` (`tasks/todo.md`), `UC-001` (`FR-01`)
- **Phụ thuộc:** Không

## Tài liệu Tham chiếu
- `AGENTS.md` (§3 — Định hướng App Ví MoMo giả lập iPhone 17 Pro Max & nút MIRA kiểu Siri)
- `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§6)
- `docs/02-CAPABILITY-MAP-AND-SPEC.md` (§3, §4)

## File Sở hữu / Được phép Sửa
- `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`
- `src/types/mira.ts`
- `src/lib/db/seed-data.ts`
- `supabase/migrations/001_init_mira.sql`
- `src/lib/mock/mira-mock-adapter.ts`
- `src/components/wallet/*` & `src/components/momo-app/*` (nền tảng App Ví MoMo giả lập tỷ lệ iPhone 17 Pro Max, giao diện MoMo sáng hiện đại, nút chat AI tròn MIRA kéo thả phong cách Apple Siri có micro thoại)
- `src/app/page.tsx` & khung shell cho `src/components/judge-bar/*`, `src/components/guard-workspace/*`

## Yêu cầu Triển khai
1. Khởi tạo Next.js (App Router, TypeScript strict, Tailwind CSS, Lucide Icons / Shadcn UI), `.env.example` giữ `NEXT_PUBLIC_USE_MOCK=false`.
2. Tạo `src/types/mira.ts` chứa đầy đủ hợp đồng dữ liệu dùng chung (`Persona`, `Budget`, `MuleAccountIntel`, `Transaction`, `RiskCase`, `AuditLog`, `MiraCopilotResponse`, `RiskEvaluateResponse`, `OpsDecisionResponse`, ...).
3. Tạo `src/lib/db/seed-data.ts` (30 ngày lịch sử cho *Bạn Minh*, *Cô Lan*, *Anh Hoàng* + kho `MuleAccountIntel` gồm `9988776655`) và `supabase/migrations/001_init_mira.sql` (6 bảng + Realtime publication).
4. Dựng **nền tảng App Ví MoMo giả lập** (tỷ lệ iPhone 17 Pro Max, giao diện sáng MoMo `#A50064`, nút chat AI tròn MIRA kéo thả phong cách Apple Siri có micro thoại) cùng Mock Adapter (`mira-mock-adapter.ts`) và bố cục Split-Screen (`src/app/page.tsx`) để cả đội phát triển song song.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run build`, `npm run lint`, và `npx tsc --noEmit` pass `0` lỗi.
- [ ] Mở `http://localhost:3000` thấy khung App Ví MoMo giả lập iPhone 17 Pro Max + nút MIRA kéo thả + 3 Persona mẫu hoạt động trên Mock Adapter.
