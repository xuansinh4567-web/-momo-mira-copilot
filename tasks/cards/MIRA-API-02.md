# MIRA-API-02 — API Chấm điểm Rủi ro, Wake-Up Confirm & Ops Decision

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — `src/app/api/risk/*`, `src/app/api/ops/*`)
- **Ánh xạ:** `Task 4` (`tasks/todo.md`), `UC-003` (`FR-07..10`, `AC-007..010`), `UC-005` (`FR-12..14`, `AC-013..014`), `UC-006` (`FR-15`, `RULE-08..09`, `RULE-12`, `AC-015..016`)
- **Phụ thuộc:** `MIRA-DB-01`, `MIRA-AI-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts` (`RiskEvaluateRequest/Response`, `ConfirmWakeUpRequest`, `OpsDecisionRequest/Response`)
- `docs/specs/UC-003-behavioral-shield-and-wakeup.md`
- `docs/specs/UC-006-ops-decision-and-reverse-sync.md`

## File Sở hữu / Được phép Sửa
- `src/app/api/risk/evaluate/route.ts`
- `src/app/api/risk/confirm-wakeup/route.ts`
- `src/app/api/ops/decision/route.ts`
- `tests/api/risk-and-ops.test.ts`

## Yêu cầu Triển khai
1. **`POST /api/risk/evaluate`:**
   - Kiểm tra `RULE-01` (số dư khả dụng >= `amount`), `RULE-09` (STK đích `BLACKLISTED` $\rightarrow$ chặn ngay `100/100`).
   - Chạy `evaluateThreePillars`.
   - Nếu `SAFE` / `NOTICE`: trừ `wallet_balance`, cộng `budgets.current_spent`, lưu `Transaction` (`COMPLETED`).
   - Nếu `WAKE_UP_PROMPT (65..79)` hoặc `CRITICAL_ESCROW_HOLD (>= 80)`: gọi Gemini/Fallback sinh `UserInterventionContent` + `FintechOpsBrief`, tạo `Transaction` tạm chờ (nếu `>= 80` giữ tiền ngay hoặc chờ confirm theo flow `UC-003`).
2. **`POST /api/risk/confirm-wakeup`:**
   - `CANCEL`: đổi sang `CANCELLED_BY_USER`, không trừ tiền.
   - `PROCEED_SAFE_CONFIRM` (chỉ hợp lệ khi `65..79` và không phải Mule): hoàn tất `COMPLETED`.
   - `ESCALATE_OR_COERCED` (hoặc `>= 80`): chuyển `PENDING_HOLD`, phong tỏa `amount` từ `wallet_balance` sang `held_balance` (`RULE-08`), tạo `RiskCase` (`WAITING`) + `AuditLog`.
3. **`POST /api/ops/decision`:**
   - **Idempotency Gate (`RULE-12`):** Từ chối HTTP `409` nếu `risk_case.ops_decision !== 'WAITING'`.
   - `APPROVED`: hoàn tất giao dịch (`APPROVED_BY_OPS`), giải phóng `held_balance`.
   - `BLOCKED_AND_REFUNDED` / `BLACKLISTED`: hoàn 100% `amount` từ `held_balance` về `wallet_balance` (`RULE-08`), nếu `BLACKLISTED` thì cập nhật `mule_accounts.risk_status = 'BLACKLISTED'` (`RULE-09`), ghi `AuditLog` & tính lại `WorkspaceMetrics`.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass 100%.
- [ ] Integration test verify:
  - Second-hand `6tr` đi qua `COMPLETED` ngay (`AC-007`).
  - Cô Lan `15tr` + `is_in_call` $\rightarrow$ `PENDING_HOLD` (`held_balance = 15.000.000`, `wallet_balance = 3.500.000`) + `RiskCase` `WAITING` (`AC-008`, `AC-010`).
  - Ops bấm `BLACKLISTED` $\rightarrow$ `wallet_balance` khôi phục đúng `18.500.000đ` (`AC-015`).
  - Gọi lại `/api/ops/decision` lần 2 trên cùng `case_id` trả `409` và **không cộng tiền lần 2** (`RULE-12`).
