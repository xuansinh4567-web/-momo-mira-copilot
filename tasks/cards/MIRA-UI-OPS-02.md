# MIRA-UI-OPS-02 — MIRA Guard Workspace (Live Triage Queue & 1-Click Action)

- **Trạng thái:** `[ ]` Ready *(Cần `MIRA-API-02`)*
- **Phụ trách / Mô-đun:** Thành viên 3 (`main` — `src/components/guard-workspace/*`)
- **Ánh xạ:** `Task 8` (`tasks/todo.md`), `UC-005` (`FR-12..14`, `RULE-15`, `AC-013..014`), `UC-006` (`FR-15`, `AC-015..016`)
- **Phụ thuộc:** `MIRA-API-02`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `src/components/guard-workspace/MiraGuardWorkspace.tsx`
- `docs/specs/UC-005-live-triage-and-ai-brief.md`
- `docs/specs/UC-006-ops-decision-and-reverse-sync.md`

## File Sở hữu / Được phép Sửa
- `src/components/guard-workspace/*`

## Yêu cầu Triển khai
1. Hoàn thiện `MiraGuardWorkspace.tsx` (`UI04`, Dark Slate Security Center):
   - 4 thẻ KPI trên đầu: `Protected Funds (VND)`, `Avg Triage Time (~10s vs ~15m)`, `Neutralized Mule Accounts`, `False Positive Rate (0%)`.
   - **Live Triage Queue:** Hiển thị danh sách `RiskCase` theo thời gian thực (`< 1s` khi có `PENDING_HOLD` hoặc `PHISHING_REPORT` mới — `AC-013`), badge đếm ca `WAITING`.
   - Chi tiết ca đang chọn (`AC-014`): hiển thị đúng **Tóm tắt Điều tra AI 3 dòng** (`line_1_anomaly`, `line_2_scam_hypothesis`, `line_3_network_intel` — không đổ log JSON thô ra màn hình chính theo `RULE-15`), biểu đồ điểm 3 Trụ cột và thẻ Cảnh báo Mạng lưới Mule Account (`9988776655`).
   - Cụm 3 nút hành động 1 chạm (`[✅ Duyệt cho qua]`, `[🛡️ Chặn & Hoàn tiền Bảo vệ]`, `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]`): gọi `POST /api/ops/decision`, khóa nút khi đang gửi (`NFR-05`) và vô hiệu hóa cụm nút sau khi ca thoát trạng thái `WAITING` (`RULE-12`).

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` pass `0` lỗi.
- [ ] Xuất hướng dẫn test tay: kích hoạt ca Cô Lan 15tr ở nửa trái $\rightarrow$ kiểm tra nhảy thẻ đỏ ở nửa phải `< 1s` $\rightarrow$ bấm `[Blacklist]` $\rightarrow$ kiểm tra số dư Cô Lan khôi phục `18.500.000đ` ở nửa trái (`AC-013..016`).
