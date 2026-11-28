# MIRA-RISK-01 — Bộ Chấm điểm 3 Trụ cột Chuẩn hóa & Quét Phishing/Mule

- **Trạng thái:** `[x]` Done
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
   - Với người nhận chưa tin cậy, đặt **`eval_amount = amount + prior_60m_untrusted_sum`** và **`eval_velocity_30m = prior_30m_untrusted_count + 1`** (**luôn cộng dồn cả lệnh đang xét** để chặn chia nhỏ `150k + 100k = 250k`; với người quen tin cậy chỉ xét `eval_amount = amount`).
   - **Tầng 0 Hard Gates, Escalation Floors & Guardrails:**
     - Nếu STK đích có `risk_status === 'BLACKLISTED'` (`RULE-09`): trả ngay `total = 100`, `action_tier = 'BLOCKED_BLACKLIST'`.
     - **Ngưỡng miễn trừ tiền nhỏ (`MATERIALITY_EXEMPT`):** chỉ áp dụng khi **đồng thời** `eval_amount < 200_000` (tổng `amount + prior_60m_untrusted_sum` đều `< 200k`), `eval_velocity_30m < 3` và `risk_status === 'CLEAN'` — khi thỏa mãn, bỏ qua cờ vượt trần, vét ví và sàn cuộc gọi (giữ giao dịch ở mức `SAFE` hoặc `NOTICE`, không hiện popup 30s hay khóa tiền). Ngay khi tổng chạm `>= 200_000` hoặc `eval_velocity_30m >= 3`, miễn trừ tự hủy.
     - **Sàn Cold-Start (`COLD_START_MIN_TX = 5`):** tài khoản có `< 5` giao dịch lịch sử dùng `effective_max = Math.max(max_historical_tx, 3_000_000)` và `effective_avg = Math.max(avg_tx_amount, 300_000)`.
     - **Cờ tương tác Vishing (`CALL_TO_UNTRUSTED_FLOOR`):** nếu `(is_in_call || recent_call_ended_within_5m)` VÀ người nhận chưa tin cậy VÀ `eval_amount >= 200_000` $\rightarrow$ nâng sàn tối thiểu `65đ` (`WAKE_UP_PROMPT`).
     - **Cờ nâng sàn Mule (`SUSPECTED_MULE_ESCALATION_FLOOR`):** nếu `risk_status === 'SUSPECTED_MULE'` $\rightarrow$ nâng sàn tối thiểu `80đ` (`CRITICAL_ESCROW_HOLD`, bảo đảm khớp `RULE-07` dù số tiền vừa/nhỏ).
   - **`Sender_Anomaly_Score (0..45đ)` trên `eval_amount` (chống Smurfing):**
     - Đường cong vượt trần lịch sử (khi không `MATERIALITY_EXEMPT`): `1.0 < ratio <= 1.5` (`+10đ`), `1.5 < ratio <= 3.0` (`+18đ`), `ratio > 3.0` (`+25đ`).
     - Đột biến trung bình & vét ví có điều kiện: `>= 10x avg` hoặc (`>= 500k` & `>= 70%` ví) $\rightarrow$ `+20đ`; `>= 5x avg` hoặc (`>= 500k` & `>= 45%` ví) $\rightarrow$ `+12đ`.
     - Nhồi lệnh / chia nhỏ `eval_velocity_30m >= 3` tới STK lạ (`+25đ`, trần cột `45đ`).
   - **`Context_Manipulation_Score (0..35đ)`:**
     - `is_in_call === true` cho STK chưa tin cậy (`+25đ`) hoặc vừa cúp máy `<= 5 phút` (`recent_call_ended_within_5m`, `+20đ`).
     - `is_off_hours === true` (`+15đ`); dán STK vội / vừa gặp cảnh báo phishing trong 30p (`+10đ`); từ khóa cưỡng ép phụ trợ (`+10đ`, trần cột `35đ`).
   - **`Receiver_Graph_Score (-25..45đ)`:**
     - `trusted_contacts` hoặc đã được Ops duyệt khi STK `CLEAN` (`-25đ`), người mới sạch (`+15đ`), `SUSPECTED_MULE` (`min(45, (15 nếu người mới) + 35)` + sàn `>= 80đ`).
   - `total = Math.max(Math.min(100, Math.max(0, s_sender + s_context + s_receiver)), escalation_floor)`.
   - Phân ngưỡng `ActionTier`: `0–34 SAFE`, `35–64 NOTICE`, `65–79 WAKE_UP_PROMPT`, `80–100 CRITICAL_ESCROW_HOLD`.
2. **`phishing-scanner.ts`:**
   - Trích xuất URL và STK từ tin nhắn tự do.
   - Kiểm tra Effective Second-Level Domain (`RULE-10`): bắt mọi tên miền chứa `momo` hoặc biến thể typosquatting không thuộc `momo.vn` / `momo.com.vn`.
   - Đối chiếu STK trích xuất được với `MuleAccountIntel`.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [x] `npm run typecheck`, `npm run lint`, `npm test` pass `100%`.
- [x] Unit test verify đầy đủ cả Happy Path, Mốc biên (`34/35`, `64/65`, `79/80`) lẫn Edge Cases doanh nghiệp:
  - Minh chuyển `200k` cho Đạt Thành $\rightarrow$ `SAFE (< 35đ)`.
  - Ví còn `100k`, chuyển `80k` đơn lẻ đêm khuya cho STK sạch $\rightarrow$ `SAFE (< 35đ)` nhờ `MATERIALITY_EXEMPT`.
  - Chia nhỏ 3+ lệnh `< 200k` (VD: `4 x 150k = 600k`) tới STK lạ trong 30p $\rightarrow$ hủy `MATERIALITY_EXEMPT`, tính trên `eval_amount = 600k` và cộng velocity `+25đ`.
  - Giao dịch `6.000.000đ` mua máy ảnh Second-hand cho người mới sạch, không nghe máy $\rightarrow$ `NOTICE (35–64đ)` (`AC-007`).
  - Đang gọi điện (`is_in_call = true`) chuyển `300k` cho người lạ sạch $\rightarrow$ chạm sàn `CALL_TO_UNTRUSTED_FLOOR = 65đ` (`WAKE_UP_PROMPT`).
  - Chuyển `300k` ban ngày tới STK `SUSPECTED_MULE` $\rightarrow$ chạm sàn `SUSPECTED_MULE_ESCALATION_FLOOR >= 80đ` (`CRITICAL_ESCROW_HOLD`, khớp `RULE-07`).
  - Chuyển `50k` tới STK `BLACKLISTED` $\rightarrow$ `100đ` `BLOCKED_BLACKLIST` (`RULE-09`).
  - Cô Lan `is_in_call = true`, chuyển `15.000.000đ` tới `9988776655` $\rightarrow$ `CRITICAL_ESCROW_HOLD (100đ)` (`AC-008`).
  - Thời gian chạy `evaluateThreePillars` $\le 15\text{ms}$ (`NFR-01`).
  - `scanPhishingAndMule` bắt chuẩn `momo-xacthuc-nhanh.com` + biến thể typosquatting mới (`AC-011`).
