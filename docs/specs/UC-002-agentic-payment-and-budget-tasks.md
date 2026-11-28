# Implementation Tasks — UC-002: Chuyển tiền & Kiểm tra Ngân sách bằng Ngôn ngữ Tự nhiên qua Trợ lý MIRA

**Spec:** [UC-002-agentic-payment-and-budget.md](./UC-002-agentic-payment-and-budget.md)  
**FR:** `FR-04`, `FR-05`, `FR-06`  
**Phân công trong đội 3 người:** **Thành viên 1** (API `/api/mira/chat`, Gemini Structured Output & Budget Calculator) + **Thành viên 2** (Giao diện Chat MIRA & Thẻ Phiếu Chuyển Tiền 1 chạm).

---

## Task 1 — Hợp đồng Dữ liệu & Hàm Tính toán Ngân sách (`Thành viên 1`)
**Spec ref:** UC-002 §7 `RULE-01`, `RULE-02`, §8.

- [ ] Định nghĩa `PaymentDraft`, `BudgetImpact` và `MiraCopilotResponse` trong `src/types/mira.ts`.
- [ ] Viết hàm `calculateBudgetImpact(persona, category, amount)` bằng TypeScript thuần (`RULE-02`) để tính chính xác `spent_before`, `spent_after`, `is_over_budget`, `over_budget_amount` và tìm danh mục còn dư để gợi ý trích bù.
- [ ] Kiểm tra `RULE-01` (`1000 <= amount <= persona.wallet_balance`) và xử lý `EX-01`.

## Task 2 — API `/api/mira/chat` tích hợp Gemini Structured Output & Smart Fallback (`Thành viên 1`)
**Spec ref:** UC-002 §4 Bước 2–3, §6 `EX-02`, `EX-03`, §7 `RULE-11`.

- [ ] Xây dựng route handler `src/app/api/mira/chat/route.ts` gọi Gemini (`gemini-2.5-flash`) với JSON Schema bắt buộc để bóc tách người nhận, số tiền, danh mục và lời nhắn từ câu tiếng Việt tự nhiên.
- [ ] Xây dựng bộ parser dự phòng `Smart Fallback` (`EX-03`, `RULE-11`) tự động nhận diện số tiền (`200k`, `15tr`, `6 triệu`), tên người nhận trong danh bạ và từ khóa danh mục trong `< 50ms` nếu Gemini timeout hoặc lỗi.

## Task 3 — Giao diện Khung Chat MIRA & Thẻ Phiếu Chuyển Tiền Tương Tác (`Thành viên 2`)
**Spec ref:** UC-002 §4 Bước 1, 4, 5; Requirement chính §8 `UI02`.

- [ ] Xây dựng giao diện khung chat **Trợ lý MIRA** trong `src/components/momo-app/MiraChatPanel.tsx` với các chip gợi ý câu lệnh nhanh.
- [ ] Xây dựng component `InteractiveTransferCard.tsx` hiển thị ngay trong luồng chat: tên & STK người nhận, nhãn *"Đã giao dịch quen"*, số tiền, thanh tiến độ ngân sách tháng (màu xanh nếu trong hạn mức, màu vàng nếu vượt hạn mức) và nút `[Xác nhận chuyển ngay]`.
- [ ] Hiển thị biên lai giao dịch thành công ngay trong khung chat sau khi bấm xác nhận (`Bước 5`).

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1 & 2`)
**Spec ref:** UC-002 §10.

- [ ] Kiểm thử `AC-004`: Chạy câu lệnh chuyển `200k` tiền ăn lẩu cho `Đạt Thành` ở hồ sơ Bạn Minh $\rightarrow$ Hiển thị đúng cảnh báo vượt ngân sách `50.000đ`.
- [ ] Kiểm thử `AC-005`: Bấm `[Xác nhận chuyển ngay]` $\rightarrow$ Số dư ví giảm `200.000đ` và hiện biên lai thành công.
- [ ] Kiểm thử `AC-006`: Nhập số tiền vượt số dư ví $\rightarrow$ MIRA chặn và thông báo số dư không đủ.
- [ ] Kiểm thử **Free-Form Input với Gemini API thật**: gõ câu lệnh tự do (số tiền/tên người nhận/danh mục không nằm trong 4 kịch bản mẫu) $\rightarrow$ MIRA vẫn bóc tách đúng thực thể JSON Schema.
