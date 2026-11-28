# MIRA-QA-01 — Playwright E2E, Free-Form AI Audit & Security Check

- **Trạng thái:** `[ ]` Ready *(Chạy sau khi merge các nhánh feature vào `main`)*
- **Phụ trách / Nhánh:** Thành viên 1, 2 & 3 (`main`)
- **Ánh xạ:** `Task 9` (phần kiểm thử) (`tasks/todo.md`), toàn bộ `AC-001..016`, `NFR-01..08`
- **Phụ thuộc:** `MIRA-UI-MOMO-01`, `MIRA-UI-MOMO-02`, `MIRA-UI-OPS-01`, `MIRA-UI-OPS-02`

## Tài liệu Tham chiếu
- `docs/specs/README.md` (`AC-001..016`)
- `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§9, §12.1)
- `Development-Agent/instructions.md`

## File Sở hữu / Được phép Sửa
- `package.json` (thêm `@playwright/test` & script `test:e2e` nếu chưa có)
- `playwright.config.ts`
- `tests/e2e/momo-mira.spec.ts`
- `Development-Agent/templates/delivery-report.md` (hoặc file report nghiệm thu)

## Yêu cầu Triển khai & Kiểm thử
1. Cài đặt Playwright và viết `tests/e2e/momo-mira.spec.ts` kiểm chứng:
   - Toàn bộ 4 kịch bản mẫu + `AC-001`..`AC-016` trên Split-Screen (`1440x900`) và kiểm tra chuyển Tab trên viewport Mobile (`390x844`).
   - **Tối thiểu 3 kịch bản nhập liệu tự do (Free-Form Input):**
     1. Câu lệnh chuyển tiền tiếng Việt tự do cho người mới/số tiền bất kỳ.
     2. Tin nhắn/URL phishing biến thể mới ngoài chuỗi mẫu.
     3. Chuyển tiền lớn hợp lệ không bị chặn oan (`Second-hand NOTICE`).
   - Kiểm tra 0 console error, 0 failed network request, chụp screenshot bằng chứng.
2. **Security & Privacy Audit:**
   - Grep toàn bộ `src/` xác nhận không có `GEMINI_API_KEY` hay `SUPABASE_SERVICE_ROLE_KEY` ở code Client (`RULE-13`).
   - Xác nhận mọi URL phishing render bằng `<code>` tĩnh (`RULE-10`).
   - Xác nhận nút bấm idempotent (`RULE-12`, `NFR-05`).

## Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build` pass toàn bộ.
- [ ] Lưu danh sách screenshot/trace E2E làm bằng chứng trong báo cáo nghiệm thu.
