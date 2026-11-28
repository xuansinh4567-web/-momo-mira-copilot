# Implementation Tasks — UC-003: Chấm điểm 3 Trụ cột & Can thiệp bằng Hộp thoại Cảnh tỉnh 30 giây

**Spec:** [UC-003-behavioral-shield-and-wakeup.md](./UC-003-behavioral-shield-and-wakeup.md)  
**FR:** `FR-07`, `FR-08`, `FR-09`, `FR-10`  
**Phân công trong đội 3 người:** **Thành viên 1** (Thuật toán 3 Trụ cột & API `/api/risk/evaluate`) + **Thành viên 2** (Giao diện `Hộp thoại Cảnh tỉnh 30 giây UI03` & Màn hình `PENDING_HOLD`).

---

## Task 1 — Bộ Chấm điểm Quy tắc Giao thoa 3 Trụ cột (`Thành viên 1`)
**Spec ref:** UC-003 §4 Bước 2, §7 `RULE-03..09`; Requirement chính §5.1.

- [ ] Hiện thực hàm `evaluateThreePillars(persona, txInput, deviceContext, muleIntel)` trong `src/lib/risk-engine/three-pillars.ts`:
  - **Tầng 0 Hard Gates & Escalation Floors:** `BLACKLISTED` $\rightarrow$ chặn thẳng `100đ`; `SUSPECTED_MULE` $\rightarrow$ nâng sàn tối thiểu `80đ` (`PENDING_HOLD`); `(is_in_call || recent_call_ended_within_5m)` tới người lạ với `eval_amount >= 200k` $\rightarrow$ nâng sàn tối thiểu `65đ`; đặt `eval_amount = amount + prior_60m_untrusted_sum` & `eval_velocity_30m = prior_30m_untrusted_count + 1` (luôn tính cả lệnh đang xét); miễn trừ tiền nhỏ chỉ áp dụng khi `eval_amount < 200k` & `eval_velocity_30m < 3` & STK `CLEAN` (nếu có cờ bối cảnh mạnh mà `< 200k` giữ ở `SAFE`/`NOTICE`, không popup 30s).
  - Tính `Sender_Anomaly_Score` (`0..45đ`) trên `eval_amount`: đường cong vượt trần mượt (`1.0 < ratio <= 1.5` `+10đ`, `1.5 < ratio <= 3.0` `+18đ`, `ratio > 3.0` `+25đ`), đột biến TB / vét ví có điều kiện `>= 500k` (`+12/+20đ`), nhồi lệnh/chia nhỏ `eval_velocity_30m >= 3` (`+25đ`).
  - Tính `Context_Manipulation_Score` (`0..35đ`): `is_in_call` (`+25đ`) hoặc vừa cúp máy `<= 5p` (`+20đ`), ngoài giờ (`+15đ`), copy-paste vội/phishing (`+10đ`), từ khóa cưỡng ép (`+10đ`).
  - Tính `Receiver_Graph_Score` (`-25..45đ`): người quen / Ops whitelist (`-25đ`), người mới sạch (`+15đ`), STK `SUSPECTED_MULE` (`min(45, (15 nếu người mới) + 35)` + sàn `>= 80đ`).
- [ ] Phân loại chính xác vào 4 ngưỡng `SAFE (0-34)`, `NOTICE (35-64)`, `WAKE_UP_PROMPT (65-79)`, `CRITICAL_ESCROW_HOLD (80-100)` + `BLOCKED_BLACKLIST (100)`.
- [ ] Kiểm tra `RULE-09` (`EX-01`): nếu STK đích đã `BLACKLISTED`, trả ngay điểm `100/100` và chặn giao dịch.

## Task 2 — API `/api/risk/evaluate` & Sinh Câu hỏi Chẩn đoán Gemini (`Thành viên 1`)
**Spec ref:** UC-003 §4 Bước 3, 5, §6 `EX-03`, §7 `RULE-11`.

- [ ] Xây dựng route handler `src/app/api/risk/evaluate/route.ts`: khi tổng điểm $\ge 65$, gọi Gemini (`RiskInterventionSchema`) để sinh 2–3 câu hỏi chẩn đoán sát với kịch bản nghi ngờ và 3 dòng tóm tắt cho đội Ops.
- [ ] Cài đặt `Smart Fallback` (`EX-03`) chứa sẵn bộ câu hỏi chẩn đoán cho cả 6 kịch bản lừa đảo phổ biến (Giả danh Công an, Tuyển CTV làm nhiệm vụ, Sinh trắc học/Khóa ví, Hack FB/Deepfake, Lừa cọc mua hàng, Đầu tư sàn ảo).
- [ ] Xử lý chuyển trạng thái `PENDING_HOLD`, phong tỏa số dư (`RULE-08`) và tạo `RiskCase` đồng bộ sang Phân hệ 2.

## Task 3 — Giao diện Hộp thoại Cảnh tỉnh 30 giây (`UI03`) & Màn hình Tạm giữ (`Thành viên 2`)
**Spec ref:** UC-003 §4 Bước 4–5, §5 `AF-02..04`; Requirement chính §8 `UI03`.

- [ ] Xây dựng component `src/components/momo-app/WakeUpPromptModal.tsx` (`UI03`): hiển thị đồng hồ đếm ngược 30 giây, thanh điểm 3 Trụ cột trực quan, các câu hỏi chẩn đoán Đúng/Sai của MIRA và nút nổi bật `[🛡️ Dừng lại & Hủy giao dịch ngay]`.
- [ ] Hiển thị nhãn xanh thông tin an tâm trên phiếu chuyển tiền cho trường hợp `NOTICE (35-64đ)` khi mua đồ Second-hand hợp lệ (`AF-02`).
- [ ] Xây dựng màn hình trạng thái `PENDING_HOLD` (*"Giao dịch đang được tạm giữ bảo vệ 15 phút & xác minh bởi Trung tâm An ninh MoMo"*).

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1 & 2`)
**Spec ref:** UC-003 §10.

- [ ] Kiểm thử `AC-007`: Chuyển `6.000.000đ` mua máy ảnh Second-hand cho người mới có STK sạch, `is_in_call = false` $\rightarrow$ Điểm `35đ` (`NOTICE`), không bật popup 30s, chuyển thành công trong 1 giây.
- [ ] Kiểm thử `AC-008`: Hồ sơ Cô Lan, `is_in_call = true`, chuyển `15.000.000đ` tới `9988776655` $\rightarrow$ Điểm $\ge 80$, bật Hộp thoại Cảnh tỉnh 30 giây.
- [ ] Kiểm thử `AC-009`: Giao dịch mức `65–79đ` (STK sạch) chọn `[Không bị ai ép buộc]` $\rightarrow$ Hoàn tất ngay không giữ 15 phút.
- [ ] Kiểm thử `AC-010`: Ca Cô Lan bấm `[Có]` hoặc cố chuyển ở mức $\ge 80$ $\rightarrow$ Vào `PENDING_HOLD` và đẩy sang `MIRA Guard Workspace`.
