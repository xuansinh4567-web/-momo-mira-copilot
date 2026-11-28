---
mode: agent
description: "Use when executing a specific task code (e.g. MIRA-DB-01, MIRA-RISK-01) in Autopilot mode using BA-Blueprint-Agent and Development-Agent."
---

# Task Dispatch Prompt (MoMo MIRA Autopilot)

Thực thi trọn gói một `[MÃ-TASK]` theo chuẩn **BA-Blueprint-Agent + Development-Agent** của repository `-momo-mira-copilot`.

## Giao thức Thực thi
1. **Tra cứu thẻ nhiệm vụ:** Mở `tasks/TASK-REGISTRY.md` và đọc chi tiết `tasks/cards/<MA-TASK>.md`.
2. **BA Gate Check (Tự động):** Đối chiếu `Dependencies`, `FR`, `RULE`, `AC` trong thẻ với Baseline G1 (`docs/requirements/`, `docs/specs/`). Chỉ dừng nếu có dependency chưa hoàn tất hoặc mâu thuẫn nghiệp vụ.
3. **DEV Implementation (Autopilot):**
   - Kiểm tra nhánh/phạm vi file sở hữu của thẻ.
   - Triển khai mã nguồn sạch, tuân thủ `src/types/mira.ts` và các `RULE-01..15`.
   - Tự viết unit/integration/E2E test tương ứng và chạy `typecheck`, `lint`, `vitest` (và `playwright` nếu thẻ yêu cầu) cho đến khi pass 100%.
4. **Cập nhật & Bàn giao:**
   - Đánh dấu `[x]` vào checklist của `tasks/cards/<MA-TASK>.md` và trạng thái trong `tasks/TASK-REGISTRY.md`.
   - Trả về **Evidence chạy test + Hướng dẫn các bước để thành viên test tay** + lệnh `git commit` / `git push` (không tự push).
