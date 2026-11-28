# MIRA-RISK-01 — Bộ Chấm điểm Quy tắc Giao thoa 3 Trụ cột & Quét Phishing/Mule

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — `src/lib/risk-engine/*`)
- **Ánh xạ:** `Task 3` (`tasks/todo.md`), `UC-003` (`FR-07`, `FR-08`, `RULE-03..09`, `AC-007`, `AC-008`), `UC-004` (`FR-11`, `RULE-10`, `AC-011`)
- **Phụ thuộc:** `MIRA-FOUND-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§5.1, §5.2)
- `docs/02-CAPABILITY-MAP-AND-SPEC.md` (§5)

## File Sở hữu / Được phép Sửa
- `src/lib/risk-engine/three-pillars.ts`
- `src/lib/risk-engine/phishing-scanner.ts`
- `src/lib/risk-engine/constants.ts`
- `tests/risk-engine/three-pillars.test.ts`
- `tests/risk-engine/phishing-scanner.test.ts`

## Yêu cầu Triển khai
1. **`three-pillars.ts` (TypeScript thuần, `<= 15ms`, không gọi LLM):**
   - `Sender_Anomaly_Score (0..45đ)`: vượt `max_historical_tx` (`+25đ`), `>= 10 * avg_tx_amount` hoặc `>= 0.7 * wallet_balance` (`+20đ`), nhồi lệnh tăng dần $\ge 3$ lần trong 30 phút (`+25đ`, trần cột 45đ).
   - `Context_Manipulation_Score (0..35đ)`: `is_in_call === true` cho người lạ (`+25đ`), `is_off_hours === true` (`+15đ`), từ khóa nhạy cảm (*công an, xác minh, điều tra, tạm giữ, sinh trắc, nhiệm vụ, phí rút gốc*) (`+20đ`, trần cột 35đ).
   - `Receiver_Graph_Score (-20..45đ)`: người quen trong `trusted_contacts` (`-20đ`), người mới sạch (`+15đ`), `SUSPECTED_MULE` (`+35đ` cộng người mới tối đa 45đ).
   - Nếu STK đích có `risk_status === 'BLACKLISTED'` (`RULE-09`): trả ngay `total = 100`, `action_tier = 'BLOCKED_BLACKLIST'`.
   - Phân ngưỡng `ActionTier`: `0–34 SAFE`, `35–64 NOTICE`, `65–79 WAKE_UP_PROMPT`, `80–100 CRITICAL_ESCROW_HOLD`.
2. **`phishing-scanner.ts`:**
   - Trích xuất URL và STK từ tin nhắn tự do.
   - Kiểm tra Effective Second-Level Domain (`RULE-10`): bắt mọi tên miền chứa `momo` hoặc biến thể typosquatting không thuộc `momo.vn` / `momo.com.vn`.
   - Đối chiếu STK trích xuất được với `MuleAccountIntel`.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass 100%.
- [ ] Unit test verify:
  - Minh chuyển `200k` cho Đạt Thành $\rightarrow$ `SAFE (< 35đ)`.
  - Hoàng/Minh chuyển `6.000.000đ` mua máy ảnh Second-hand cho người mới sạch, không nghe máy $\rightarrow$ `NOTICE (35–64đ)`, không kích hoạt `WAKE_UP_PROMPT` (`AC-007`).
  - Giao dịch đột xuất đêm khuya cho STK sạch $\rightarrow$ `WAKE_UP_PROMPT (65–79đ)`.
  - Cô Lan `is_in_call = true`, chuyển `15.000.000đ` tới `9988776655` $\rightarrow$ `CRITICAL_ESCROW_HOLD (>= 80đ)` (`AC-008`).
  - Thời gian chạy `evaluateThreePillars` $\le 15\text{ms}$ (`NFR-01`).
  - `scanPhishingAndMule` bắt chuẩn `momo-xacthuc-nhanh.com` + biến thể typosquatting mới (`AC-011`).
