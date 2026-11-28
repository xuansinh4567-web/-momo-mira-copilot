# MIRA-API-01 — API Trợ lý MIRA Chat & Báo cáo Phishing

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — `src/app/api/mira/*`)
- **Ánh xạ:** `Task 4` (`tasks/todo.md`), `UC-002` (`FR-04..06`, `RULE-01..02`, `AC-004..006`), `UC-004` (`FR-11`, `AC-011..012`)
- **Phụ thuộc:** `MIRA-DB-01`, `MIRA-AI-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts` (`MiraChatRequest`, `MiraCopilotResponse`, `ReportPhishingRequest`)
- `docs/specs/UC-002-agentic-payment-and-budget.md`
- `docs/specs/UC-004-scan-phishing-and-mule.md`

## File Sở hữu / Được phép Sửa
- `src/app/api/mira/chat/route.ts`
- `src/app/api/mira/report-phishing/route.ts`
- `tests/api/mira-chat.test.ts`

## Yêu cầu Triển khai
1. **`POST /api/mira/chat`:**
   - Validate request bằng Zod (`persona_id`, `user_message`).
   - Phát hiện intent: nếu có URL/SMS đáng ngờ $\rightarrow$ chạy `scanPhishingAndMule` + AI giải thích $\rightarrow$ trả `scam_scan_result`.
   - Nếu là lệnh chuyển tiền / hỏi ngân sách (cả câu mẫu lẫn **free-form tiếng Việt**): gọi Gemini/Fallback bóc tách thực thể, tra `trusted_contacts` & `budgets` trong Dual-Store, tính toán ngân sách bằng **TypeScript thuần** (`RULE-02`: `spent_after = current_spent + amount`), kiểm tra `RULE-01` (tối thiểu `1.000đ`, không vượt `wallet_balance`).
   - Nếu thiếu số tiền hoặc người nhận $\rightarrow$ trả `mira_reply_text` hỏi bổ sung nhẹ nhàng (`payment_draft = null`).
2. **`POST /api/mira/report-phishing`:**
   - Nhận `ReportPhishingRequest`, tạo `RiskCase` loại `PHISHING_REPORT` (`ops_decision = 'WAITING'`) lưu vào Dual-Store/Supabase để đồng bộ ngay sang `MIRA Guard Workspace` (`AC-012`).

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass 100%.
- [ ] Integration test verify:
  - `AC-004`: Minh chuyển `200k` cho Đạt Thành $\rightarrow$ đúng `over_budget_amount = 50000`.
  - `AC-006`: Minh chuyển `5.000.000đ` (> số dư `2.450.000đ`) $\rightarrow$ từ chối theo `RULE-01`.
  - Free-form input: câu lệnh chuyển tiền cho người tên mới / tin nhắn phishing biến thể mới trả về đúng schema.
  - `AC-012`: `report-phishing` tạo được `RiskCase` trạng thái `WAITING`.
