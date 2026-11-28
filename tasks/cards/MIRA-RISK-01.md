# MIRA-RISK-01 — Bộ Chấm điểm 3 Trụ cột Chuẩn hóa & Quét Phishing/Mule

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
   - **Tầng 0 Hard Gates & Guardrails:**
     - Nếu STK đích có `risk_status === 'BLACKLISTED'` (`RULE-09`): trả ngay `total = 100`, `action_tier = 'BLOCKED_BLACKLIST'`.
     - **Ngưỡng miễn trừ tiền nhỏ (`MATERIALITY_MIN_VND = 200_000`):** giao dịch `< 200.000đ` tới STK sạch bỏ qua cờ vượt trần & vét ví.
     - **Sàn Cold-Start (`COLD_START_MIN_TX = 5`):** tài khoản có `< 5` giao dịch lịch sử dùng `effective_max = max(max_historical_tx, 3_000_000)` và `effective_avg = max(avg_tx_amount, 300_000)`.
   - **`Sender_Anomaly_Score (0..45đ)` trên `eval_amount = max(amount, rolling_60m_to_untrusted)` (bắt Smurfing):**
     - Đường cong vượt trần lịch sử: `1.0–1.5x` (`+10đ`), `1.5–3.0x` (`+18đ`), `> 3.0x` (`+25đ`).
     - Đột biến trung bình & vét ví có điều kiện: `>= 10x avg` hoặc (`>= 500k` & `>= 70%` ví) $\rightarrow$ `+20đ`; `>= 5x avg` hoặc (`>= 500k` & `>= 45%` ví) $\rightarrow$ `+12đ`.
     - Nhồi lệnh / chia nhỏ $\ge 3$ lần trong 30 phút tới STK lạ (`+25đ`, trần cột `45đ`).
   - **`Context_Manipulation_Score (0..35đ)`:**
     - `is_in_call === true` cho STK chưa tin cậy (`+25đ`) hoặc vừa cúp máy `<= 5 phút` (`recent_call_ended_within_5m`, `+20đ`).
     - `is_off_hours === true` (`+15đ`); dán STK vội / vừa gặp cảnh báo phishing trong 30p (`+10đ`); từ khóa cưỡng ép phụ trợ (`+10đ`, trần cột `35đ`).
   - **`Receiver_Graph_Score (-25..45đ)`:**
     - `trusted_contacts` hoặc đã được Ops duyệt trước đó (`-25đ`), người mới sạch (`+15đ`), `SUSPECTED_MULE` (`+35đ`, cộng người mới tối đa `45đ`).
   - Phân ngưỡng `ActionTier`: `0–34 SAFE`, `35–64 NOTICE`, `65–79 WAKE_UP_PROMPT`, `80–100 CRITICAL_ESCROW_HOLD`.
2. **`phishing-scanner.ts`:**
   - Trích xuất URL và STK từ tin nhắn tự do.
   - Kiểm tra Effective Second-Level Domain (`RULE-10`): bắt mọi tên miền chứa `momo` hoặc biến thể typosquatting không thuộc `momo.vn` / `momo.com.vn`.
   - Đối chiếu STK trích xuất được với `MuleAccountIntel`.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass `100%`.
- [ ] Unit test verify đầy đủ cả Happy Path lẫn Edge Cases doanh nghiệp:
  - Minh chuyển `200k` cho Đạt Thành $\rightarrow$ `SAFE (< 35đ)`.
  - Ví còn `100k`, chuyển `80k` mua đồ đêm khuya cho STK sạch $\rightarrow$ `SAFE (< 35đ)` nhờ Materiality Floor (`AC` không báo oan tiền nhỏ).
  - Giao dịch `6.000.000đ` mua máy ảnh Second-hand cho người mới sạch, không nghe máy $\rightarrow$ `NOTICE (35–64đ)` (`AC-007`).
  - Chia nhỏ 4 lệnh dưới trần trong 30p ngay sau khi cúp máy (`recent_call_ended_within_5m = true`) $\rightarrow$ `CRITICAL_ESCROW_HOLD (>= 80đ)` (bắt Smurfing & cúp máy).
  - Chuyển `50k` tới STK `BLACKLISTED` $\rightarrow$ `100đ` `BLOCKED_BLACKLIST` (`RULE-09`).
  - Cô Lan `is_in_call = true`, chuyển `15.000.000đ` tới `9988776655` $\rightarrow$ `CRITICAL_ESCROW_HOLD (>= 80đ)` (`AC-008`).
  - Thời gian chạy `evaluateThreePillars` $\le 15\text{ms}$ (`NFR-01`).
  - `scanPhishingAndMule` bắt chuẩn `momo-xacthuc-nhanh.com` + biến thể typosquatting mới (`AC-011`).
