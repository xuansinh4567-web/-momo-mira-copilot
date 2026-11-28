# UC-002: Chuyển tiền & Kiểm tra Ngân sách bằng Ngôn ngữ Tự nhiên qua Trợ lý MIRA

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon (Chủ đề 1: Trợ lý AI) & Bản đặc tả §2.1  
**Truy vết:** `FR-04`, `FR-05`, `FR-06`; `RULE-01`, `RULE-02`, `RULE-04`, `RULE-11`; `AC-004`, `AC-005`, `AC-006`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Cho phép người dùng Ví MoMo ra lệnh chuyển tiền kèm kiểm tra hạn mức ngân sách bằng câu tiếng Việt tự nhiên trong khung chat MIRA và hoàn tất giao dịch chỉ với 1 chạm xác nhận. |
| **Primary Actor** | Người dùng Ví MoMo (theo Persona đang chọn trên khung App MoMo `UI02`) |
| **Secondary Actors** | Máy chủ Next.js API (`/api/mira/chat`), Google Gemini API (`Structured Outputs`) + Smart Fallback, Bộ chấm điểm 3 Trụ cột (`UC-003`) |
| **Trigger** | Người dùng nhập câu lệnh thanh toán/ngân sách vào khung chat MIRA hoặc bấm nút kịch bản mẫu `[✨ Test Trợ lý MIRA chuyển tiền & kiểm tra ngân sách]`. |
| **Scope IN** | Bóc tách người nhận, số tiền, danh mục chi tiêu, lời nhắn từ câu tự nhiên; kiểm tra số dư ví & hạn mức ngân sách tháng bằng Code thuần; hiển thị Thẻ Phiếu Chuyển Tiền Tương Tác và xác nhận chuyển 1 chạm. |
| **Scope OUT** | Không kết nối ngân hàng thật để trừ tiền thật; nếu giao dịch có điểm rủi ro cao (`>= 65đ`), phần can thiệp Cảnh tỉnh 30 giây sẽ chuyển sang thực thi tại `UC-003`. |

---

## 2. Preconditions

* **PRE-1:** Đã có một Persona hợp lệ đang được chọn (mặc định `minh_sv` có số dư `2.450.000đ`, danh bạ có `Đạt Thành - 0903888889`, ngân sách mục `Ăn uống` đã tiêu `1.850.000đ / 2.000.000đ`). Enforce tại Bước 1.
* **PRE-2:** Khung chat MIRA đang sẵn sàng nhận tin nhắn (không có request chat nào đang chờ phản hồi).

---

## 3. Postconditions

* **POST-1:** Khi bóc tách lệnh hợp lệ, MIRA hiển thị đúng **Thẻ Phiếu Chuyển Tiền Tương Tác (`payment_draft`)** kèm thông tin tác động ngân sách (`budget_impact`) đã được tính chính xác bằng số học trong Code.
* **POST-2:** Khi người dùng bấm `[Xác nhận chuyển ngay]` trên giao dịch an toàn (`risk_score < 65`), số dư ví của Persona giảm đúng bằng `amount`, chi tiêu danh mục `current_spent` tăng đúng bằng `amount`, và bản ghi `Transaction` mới với trạng thái `COMPLETED` được lưu lại.

---

## 4. Main Flow (Happy Path)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Người dùng Ví MoMo | Nhập câu lệnh vào MIRA (VD: *"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành và xem tháng này còn dư bao nhiêu tiền ăn"*) | Kiểm tra `PRE-1`, gửi nội dung chat kèm `persona_id` và `device_context` lên `POST /api/mira/chat`. |
| **2** | Hệ thống (Server) | Phân tích thực thể & Kiểm tra danh bạ | Gọi Gemini Structured Output (hoặc Smart Fallback theo `RULE-11`) để bóc tách `{ recipient: "Đạt Thành", amount: 200000, category: "Ăn uống", note: "Tiền ăn lẩu" }` và ánh xạ với danh bạ quen của Persona (`0903888889`). |
| **3** | Hệ thống (Server) | Kiểm tra số dư & Tính toán ngân sách bằng Code thuần | Kiểm tra `RULE-01` (`200.000đ <= 2.450.000đ`); tính toán `RULE-02`: `spent_after = 1.850.000 + 200.000 = 2.050.000đ` (vượt hạn mức `2.000.000đ` đúng `50.000đ`). |
| **4** | Hệ thống (UI02) | Hiển thị phản hồi MIRA & Thẻ Phiếu Chuyển Tiền | Render lời nhắn tư vấn của MIRA kèm Thẻ Phiếu Chuyển Tiền điền sẵn `Đạt Thành (0903888889)`, `200.000đ`, thanh cảnh báo vàng *"Vượt ngân sách Ăn uống 50.000đ"* và nút `[Xác nhận chuyển ngay 200.000đ]`. |
| **5** | Người dùng Ví MoMo | Bấm nút `[Xác nhận chuyển ngay 200.000đ]` trên thẻ | Gọi Bộ chấm điểm 3 Trụ cột (`FR-07`): do `Đạt Thành` là người quen (`S_Receiver = -25đ`) và số tiền nhỏ, tổng điểm rủi ro `< 35đ` (`SAFE` theo `RULE-04`) $\rightarrow$ Trừ số dư ví còn `2.250.000đ`, cập nhật ngân sách và hiển thị biên lai thành công. |

---

## 5. Alternate Flows

* **AF-01 — Người dùng chỉ hỏi thông tin chi tiêu/ngân sách mà không yêu cầu chuyển tiền:**
  * *Trigger:* Tại Bước 1, người dùng hỏi *"Tháng này mình đã tiêu hết bao nhiêu tiền ăn uống rồi Mira?"*.
  * *Hành động:* Tại Bước 2, hệ thống nhận diện `intent = "BUDGET_INQUIRY"`, trả về bảng tóm tắt hạn mức ngân sách của từng danh mục mà không sinh thẻ chuyển tiền.
* **AF-02 — Người dùng bấm `[Điều chỉnh số tiền]` trên Thẻ Phiếu Chuyển Tiền:**
  * *Trigger:* Tại Bước 4, thấy cảnh báo vượt ngân sách `50.000đ`, người dùng sửa số tiền trên thẻ xuống `150.000đ` rồi bấm xác nhận.
  * *Hành động:* Hệ thống tính lại `spent_after = 2.000.000đ` (vừa khít hạn mức) và tiếp tục Bước 5.
* **AF-03 — Lệnh chuyển tiền trong khung chat có điểm rủi ro cao (`>= 65đ`):**
  * *Trigger:* Tại Bước 5, người dùng ra lệnh cho MIRA chuyển một khoản tiền lớn bất thường cho người lạ khi đang nghe điện thoại.
  * *Hành động:* Hệ thống chuyển luồng sang `UC-003` (bật Hộp thoại Cảnh tỉnh 30 giây) trước khi cho phép trừ tiền.

---

## 6. Exception Flows

* **EX-01 — Số tiền chuyển không hợp lệ hoặc vượt quá số dư ví (`RULE-01`):**
  * *Trigger:* `amount < 1000` hoặc `amount > persona.wallet_balance` (VD: Bạn Minh đòi chuyển `5.000.000đ` khi số dư chỉ có `2.450.000đ`).
  * *At Step 3:* Server chặn tạo lệnh xác nhận chuyển tiền, trả về thông báo của MIRA nêu rõ số dư hiện tại (`2.450.000đ`) không đủ và gợi ý nhập lại số tiền.
  * *Recovery:* Người dùng nhập lại câu lệnh hoặc chỉnh số tiền nhỏ hơn số dư ví.
* **EX-02 — Câu lệnh tự nhiên thiếu thông tin người nhận hoặc số tiền:**
  * *Trigger:* Người dùng chỉ gõ *"Chuyển tiền ăn trưa giúp mình"* (không có số tiền hoặc tên người nhận).
  * *At Step 2:* MIRA phản hồi hỏi lại phần thông tin còn thiếu (*"Bạn muốn chuyển bao nhiêu tiền và chuyển cho ai nhỉ?"*) mà chưa tạo thẻ chuyển tiền lỗi.
  * *Recovery:* Người dùng bổ sung tên người nhận và số tiền ở tin nhắn tiếp theo.
* **EX-03 — Gemini API phản hồi chậm quá `3.5 giây` hoặc gặp lỗi kết nối (`RULE-11`):**
  * *Trigger:* Timeout hoặc lỗi Rate Limit 429 từ dịch vụ LLM bên ngoài.
  * *At Step 2:* Tầng `Smart Rule-Based Fallback` trên Server tự động phân tích câu lệnh bằng bộ parser tiếng Việt nội bộ (nhận diện `200k`, `triệu`, tên người nhận và danh mục) để trả về đúng cấu trúc JSON `MiraCopilotResponse` trong `< 50ms`.
  * *Recovery:* Tự động hoàn tất Bước 3–5 mà người dùng không hề thấy lỗi.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-01** | Số tiền chuyển phải $\ge 1.000\text{đ}$ và $\le \text{wallet\_balance}$ | Bước 3; `EX-01` |
| **RULE-02** | Phép tính ngân sách trước/sau giao dịch (`spent_after`, `over_budget_amount`) bắt buộc tính bằng Code thuần trên Server | Bước 3 |
| **RULE-04** | Giao dịch cho người quen trong danh bạ với tổng điểm 3 Trụ cột `< 35đ` được thực thi ngay trong 1 chạm | Bước 5 |
| **RULE-11** | Kiểm tra JSON Schema đầu ra của Gemini và tự động kích hoạt Smart Fallback nếu lỗi/timeout | Bước 2; `EX-03` |

---

## 8. Data Requirements

**Input và Validation:**
* `persona_id`: string (bắt buộc).
* `user_message`: string (1..1000 ký tự, không rỗng).
* `device_context`: `{ is_in_call: boolean, is_off_hours: boolean }`.

**Output / State:**
* JSON theo chuẩn `MiraCopilotResponseSchema` (`intent`, `mira_reply_text`, `payment_draft` gồm `recipient_name`, `recipient_account`, `amount`, `category`, `budget_impact`).

**Sequence Diagram:** [file Mermaid](./UC-002-agentic-payment-and-budget.mermaid)

```mermaid
sequenceDiagram
    actor User as Người dùng Ví MoMo
    participant Chat as UI02: Khung Chat MIRA
    participant API as Next.js Server (/api/mira/chat)
    participant AI as Gemini API / Smart Fallback
    participant DB as Dual-Store (Persona & Budget)

    User->>Chat: 1. Nhập "Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành..."
    Chat->>API: POST /api/mira/chat (persona_id, user_message)
    API->>DB: Đọc thông tin Ví, Danh bạ quen & Ngân sách Ăn uống
    API->>AI: Bóc tách thực thể (Structured Output JSON)
    AI-->>API: { recipient: "Đạt Thành", amount: 200000, category: "Ăn uống" }
    API->>API: Kiểm tra RULE-01 (Số dư) & Tính RULE-02 (Ngân sách bằng Code)
    alt EX-01: Vượt số dư ví
        API-->>Chat: MIRA báo số dư không đủ & gợi ý sửa số tiền
    else Hợp lệ
        API-->>Chat: Trả lời tự nhiên + Hiển thị Thẻ Phiếu Chuyển Tiền (Cảnh báo vượt quỹ 50k)
        User->>Chat: 2. Bấm [Xác nhận chuyển ngay 200.000đ]
        Chat->>API: Xác nhận thực thi giao dịch (RULE-04: Điểm < 35 SAFE)
        API->>DB: Trừ 200k số dư ví, cộng 200k chi tiêu Ăn uống & Lưu Transaction COMPLETED
        API-->>Chat: Hiển thị biên lai chuyển tiền thành công (< 1s)
    end
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-002`.

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-004** | Đang ở hồ sơ `Bạn Minh` (quỹ Ăn uống đã tiêu `1.850.000đ / 2.000.000đ`, danh bạ có `Đạt Thành - 0903888889`) | Nhập hoặc bấm lệnh *"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành và xem tháng này còn dư bao nhiêu tiền ăn"* | MIRA trả về Thẻ Phiếu Chuyển Tiền điền sẵn `Đạt Thành`, `200.000đ`, danh mục `Ăn uống`, kèm cảnh báo màu vàng báo vượt ngân sách đúng `50.000đ` (`2.050.000đ / 2.000.000đ`) |
| **AC-005** | Thẻ Phiếu Chuyển Tiền `200.000đ` cho `Đạt Thành` (người quen, điểm rủi ro `< 35đ`) đang hiển thị trong khung chat MIRA | Bấm nút `[Xác nhận chuyển ngay 200.000đ]` | Giao dịch hoàn tất ngay (`COMPLETED`), số dư ví Bạn Minh giảm đúng `200.000đ` (còn `2.250.000đ`), quỹ Ăn uống cập nhật thành `2.050.000đ` và hiện biên lai thành công |
| **AC-006** | Người dùng nhập lệnh chuyển số tiền lớn hơn số dư ví hiện tại (VD: Bạn Minh chuyển `5.000.000đ` khi ví chỉ có `2.450.000đ`) | Gửi lệnh cho MIRA | MIRA từ chối tạo lệnh chuyển theo `RULE-01`, thông báo rõ số dư hiện tại không đủ và gợi ý điều chỉnh số tiền |

---

## Verification Report — UC-002

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` được kiểm tra tại Bước 1 trước khi gọi LLM.
* **🟢 Postconditions ↔ Main Flow:** `POST-1` được tạo tại Bước 3–4; `POST-2` được tạo tại Bước 5.
* **🟢 Business Rules ↔ Exception Handling:** `RULE-01` có `EX-01` xử lý; `RULE-02` thực thi bằng Code tại Bước 3; `RULE-11` có `EX-03` (Smart Fallback) bảo vệ.
