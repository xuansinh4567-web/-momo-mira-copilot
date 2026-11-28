# UC-003: Chấm điểm 3 Trụ cột & Can thiệp bằng Hộp thoại Cảnh tỉnh 30 giây

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon (Chủ đề 3: Chống lừa đảo) & Phản hồi chốt nghiệp vụ `CR-001`  
**Truy vết:** `FR-07`, `FR-08`, `FR-09`, `FR-10`; `RULE-01`, `RULE-03..09`, `RULE-11`; `AC-007`, `AC-008`, `AC-009`, `AC-010`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Đánh giá mọi giao dịch chuyển tiền qua **Bộ Quy tắc Giao thoa 3 Trụ cột (Người Gửi + Ngữ Cảnh + Người Nhận)** để cho qua mượt mà các giao dịch thật (kể cả mua đồ Second-hand số tiền lớn) nhưng tự động bật **Hộp thoại Cảnh tỉnh 30 giây** và **Tạm giữ Bảo vệ 15 phút** khi phát hiện dấu hiệu lừa đảo/thao túng tâm lý. |
| **Primary Actor** | Người dùng Ví MoMo (thực hiện chuyển tiền trên khung App MoMo `UI02` / `UI03`) |
| **Secondary Actors** | Máy chủ Next.js API (`/api/risk/evaluate`), Google Gemini API (`RiskInterventionSchema`) + Smart Fallback, Hàng đợi `MIRA Guard Workspace` (`UC-005`) |
| **Trigger** | Người dùng bấm nút `[Xác nhận chuyển tiền]` (hoặc BGK bấm nút kịch bản mẫu `[🚨 Test Kịch bản Cô Lan bị giả danh Công an lừa 15 triệu]`). |
| **Scope IN** | Chấm điểm 3 Trụ cột bằng Code thuần (`< 15ms`), phân tầng 4 mức hành động (`SAFE`, `NOTICE`, `WAKE_UP_PROMPT`, `CRITICAL_ESCROW_HOLD`), hiển thị Hộp thoại Cảnh tỉnh 30 giây với câu hỏi chẩn đoán của Gemini, xử lý phản hồi người dùng và kích hoạt `PENDING_HOLD` đẩy sang Phân hệ 2. |
| **Scope OUT** | Không thu âm hay nghe nội dung cuộc gọi thoại (`RULE-03`); phần chuyên viên Fintech duyệt/chặn ca tạm giữ được đặc tả riêng tại `UC-005` và `UC-006`. |

---

## 2. Preconditions

* **PRE-1:** Người dùng đã chọn một Persona hợp lệ và nhập yêu cầu chuyển tiền với `amount` thỏa mãn `RULE-01` (`1000 <= amount <= wallet_balance`). Enforce tại Bước 1.
* **PRE-2:** Hệ thống có sẵn thông tin baseline 30 ngày của Persona (`avg_tx_amount`, `max_historical_tx`, `active_hours_range`, `trusted_contacts`), trạng thái telemetry thiết bị (`is_in_call`, `is_off_hours`) và kho tình báo tài khoản đích (`MuleAccountIntel`). Enforce tại Bước 2.

---

## 3. Postconditions

* **POST-1:** Nếu giao dịch thuộc mức `SAFE (0–34đ)` hoặc `NOTICE (35–64đ — Giao dịch lớn hợp lệ như mua đồ Second-hand từ người bán sạch)`, giao dịch hoàn tất ngay (`COMPLETED`), không bật hộp thoại 30 giây và không khóa tiền.
* **POST-2:** Nếu giao dịch thuộc mức `WAKE_UP_PROMPT (65–79đ)` hoặc `CRITICAL_ESCROW_HOLD (80–100đ)`, người dùng được xem Hộp thoại Cảnh tỉnh 30 giây với các câu hỏi chẩn đoán sát ngữ cảnh.
* **POST-3:** Nếu giao dịch bị đưa vào `PENDING_HOLD`, số tiền giao dịch được phong tỏa tạm thời khỏi số dư khả dụng (`RULE-08`) và một bản ghi `RiskCase` trạng thái `WAITING` được đồng bộ tức thì sang `MIRA Guard Workspace` (`UC-005`).

---

## 4. Main Flow (Happy Path — Can thiệp Kịch bản Thao túng Tâm lý / Lừa đảo)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Người dùng Ví MoMo (Cô Lan - 52t) | Bấm `[Chuyển tiền]` với số tiền `15.000.000đ` tới STK lạ `9988776655 (NGUYEN VAN HUNG)` trong lúc cờ `is_in_call = true` | Kiểm tra `PRE-1` & `RULE-09` (STK nhận đã bị Blacklist chưa); gửi payload giao dịch + telemetry thiết bị lên `POST /api/risk/evaluate`. |
| **2** | Hệ thống (Tầng 1: Code Scorer) | Chấm điểm định lượng theo **Quy tắc Giao thoa 3 Trụ cột Chuẩn hóa** (`<= 15ms`) | • **Tầng 0:** `15tr >= 200k`, không Blacklist nên đi tiếp vào 3 Trụ cột.<br>• **Trụ cột 1 (`Sender`):** `eval_amount = 15tr` vượt trần `2tr` `7.5x` (`+25đ`) + Vét 81% ví & gấp 45 lần TB (`+20đ`) = `45đ`.<br>• **Trụ cột 2 (`Context`):** Đang trong cuộc gọi thoại `is_in_call = true` (`+25đ`) + Tín hiệu từ khóa cưỡng ép (`+10đ`) = `35đ`.<br>• **Trụ cột 3 (`Receiver`):** Người nhận mới (`+15đ`) + STK `9988776655` có cờ `SUSPECTED_MULE` (`+35đ`), chặn trần cột `min(45, 15 + 35) = 45đ`.<br>$\rightarrow$ Tổng điểm quy chuẩn: **`100 / 100`** (`>= 80đ`, kích hoạt `CRITICAL_ESCROW_HOLD`). |
| **3** | Hệ thống (Tầng 2: Gemini AI) | Suy luận kịch bản & Sinh câu hỏi Cảnh tỉnh + Bản tóm tắt Ops | Gửi điểm 3 trụ cột, hồ sơ *Nữ 52 tuổi* và cờ `is_in_call = true` sang Gemini (`RiskInterventionSchema`): Gemini nhận diện kịch bản `AUTHORITY_IMPERSONATION` (96%), sinh 3 câu hỏi chẩn đoán cho Cô Lan và 3 dòng tóm tắt cho đội Ops. |
| **4** | Hệ thống (`UI03`) | Bật **Hộp thoại Cảnh tỉnh 30 giây** trên màn hình App MoMo | Hiển thị đồng hồ đếm ngược 30 giây, thanh điểm 3 Trụ cột màu đỏ, lời giải thích thân thiện của MIRA và 3 câu hỏi chẩn đoán có nút chọn `[Có]` / `[Không]` cùng nút `[🛡️ Dừng lại & Hủy giao dịch ngay]`. |
| **5** | Người dùng Ví MoMo (Cô Lan) | Đọc câu hỏi chẩn đoán và bấm chọn `[Có, người gọi tự xưng là Công an/yêu cầu giữ bí mật]` (hoặc vẫn cố bấm chuyển dưới áp lực của kẻ gian) | Theo `RULE-07`, hệ thống không cho tiền đi mà kích hoạt trạng thái **`PENDING_HOLD` (Tạm giữ Bảo vệ 15 phút)**, phong tỏa tạm `15.000.000đ` (`RULE-08`), tạo `RiskCase` mới và phát sự kiện Realtime sang `MIRA Guard Workspace` (`UC-005`). |

---

## 5. Alternate Flows

* **AF-01 — Giao dịch thường ngày, tiền nhỏ (`< 200k`) hoặc Chuyển tiền lớn cho Người thân (`SAFE: 0–34đ` — `RULE-04`):**
  * *Trigger:* Tại Bước 2, người nhận nằm trong `trusted_contacts` / `adaptive_verified_whitelist` (`S_Receiver = -25đ`), hoặc giao dịch `< 200.000đ` cho STK sạch (miễn trừ cờ vét ví/vượt trần) $\rightarrow$ Tổng điểm `< 35đ`.
  * *Hành động:* Bỏ qua Bước 3–5, thực hiện chuyển tiền thành công ngay lập tức (`COMPLETED`) trong 1 giây.
* **AF-02 — Giao dịch Mua đồ Second-hand / Pass đồ Hợp lệ từ Người bán sạch (`NOTICE: 35–64đ` — `RULE-05`):**
  * *Trigger:* Tại Bước 2, chỉ có **1 trụ cột** biến động (VD: chuyển `6.000.000đ` mua máy ảnh Sony cũ cho người mới `+15đ`, vượt trần mượt + đột biến TB `+30~38đ`, nhưng `is_in_call = false` & không vừa cúp máy `0đ`, STK người bán sạch `0đ`, lời nhắn mua bán bình thường `0đ` $\rightarrow$ Tổng điểm nằm gọn trong `35–60đ`).
  * *Hành động:* Bỏ qua Bước 3–5 (**không** bật Hộp thoại Cảnh tỉnh 30 giây, **không** khóa tiền). Hiển thị nhãn xanh thông tin an tâm trên phiếu chuyển và hoàn tất giao dịch ngay khi người dùng bấm xác nhận (`COMPLETED`).
* **AF-03 — Nạn nhân tỉnh ngộ và tự bấm `[🛡️ Dừng lại & Hủy giao dịch ngay]` trên Hộp thoại Cảnh tỉnh:**
  * *Trigger:* Tại Bước 4, sau khi đọc câu hỏi chẩn đoán của MIRA trùng khớp với lời kẻ lừa đảo trong điện thoại, Cô Lan tỉnh ngộ và bấm nút Hủy.
  * *Hành động:* Giao dịch chuyển sang `CANCELLED_BY_USER`, số dư ví `18.500.000đ` được giữ nguyên 100%, MIRA hiển thị thông báo chúc mừng Cô Lan đã tự bảo vệ tài sản an toàn.
* **AF-04 — Giao dịch Đột xuất Hợp lệ lúc Đêm khuya (`WAKE_UP_PROMPT: 65–79đ` & STK nhận sạch — `RULE-06`):**
  * *Trigger:* Tại Bước 2, tổng điểm nằm trong khoảng `65–79đ` (VD: chuyển tiền viện phí/sửa xe lúc 2h sáng cho người mới nhưng STK nhận sạch, không phải Mule Account). Tại Bước 5, người dùng khẳng định `[Không bị ai ép buộc — Đây là giao dịch thật của tôi]`.
  * *Hành động:* Hệ thống cho phép giao dịch hoàn tất ngay (`COMPLETED`) mà không tạm giữ 15 phút.

---

## 6. Exception Flows

* **EX-01 — Tài khoản Nhận đã nằm trong danh sách `BLACKLIST` của hệ thống (`RULE-09`):**
  * *Trigger:* Tại Bước 1, `recipient_account` có trạng thái `BLACKLISTED` trong `MuleAccountIntel`.
  * *At Step 1:* Hệ thống chặn đứng giao dịch ngay lập tức với điểm rủi ro `100/100` mà không cần chờ đếm ngược 30 giây; hiển thị cảnh báo đỏ: *"Tài khoản nhận này đã bị Trung tâm An ninh MoMo khóa do liên quan đến đường dây lừa đảo"*.
  * *Recovery:* Người dùng không thể chuyển tiền cho STK đen này; số dư ví được bảo toàn 100%.
* **EX-02 — Số tiền chuyển không hợp lệ hoặc vượt số dư khả dụng (`RULE-01`, `RULE-08`):**
  * *Trigger:* `amount > wallet_balance` (hoặc số dư đang bị phong tỏa bởi một giao dịch `PENDING_HOLD` trước đó).
  * *At Step 1:* Từ chối ngay tại bước kiểm tra đầu vào và báo rõ số dư khả dụng hiện tại.
  * *Recovery:* Người dùng sửa lại số tiền hoặc chờ ca `PENDING_HOLD` được giải quyết.
* **EX-03 — Gemini API timeout hoặc lỗi kết nối khi sinh câu hỏi Cảnh tỉnh 30 giây (`RULE-11`):**
  * *Trigger:* Gemini phản hồi quá `3.5 giây` tại Bước 3.
  * *At Step 3:* Tầng `Smart Rule-Based Fallback` tự động chọn bộ câu hỏi chẩn đoán và bản tóm tắt 3 dòng chuẩn tương ứng với tổ hợp cờ rủi ro (`ACTIVE_PHONE_CALL_DURING_TX`, `SUSPECTED_MULE_OR_REPORTED_ACCOUNT`, `ESCALATING_VELOCITY_PATTERN`) trong `< 50ms`.
  * *Recovery:* Tiếp tục Bước 4–5 mượt mà không gián đoạn.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-03** | Chỉ đọc cờ trạng thái cuộc gọi `is_in_call`, tuyệt đối không thu âm cuộc gọi | Bước 1–3 |
| **RULE-04** | Điểm `0–34đ` (`SAFE`): Chuyển tiền thành công ngay | Bước 2; `AF-01` |
| **RULE-05** | Điểm `35–64đ` (`NOTICE` - 1 trụ cột): Không bật hộp thoại 30s, không khóa tiền | Bước 2; `AF-02` |
| **RULE-06** | Điểm `65–79đ` (`WAKE_UP_PROMPT` & STK sạch): Bật hộp thoại 30s; nếu xác nhận không bị ép buộc thì cho qua ngay | Bước 4–5; `AF-04` |
| **RULE-07** | Điểm `80–100đ` hoặc xác nhận đang bị đe dọa: Bắt buộc chuyển sang `PENDING_HOLD` & đẩy sang Guard Workspace | Bước 5 |
| **RULE-08** | Phong tỏa số tiền khi đang `PENDING_HOLD` để chống chi tiêu kép | Bước 5; `EX-02` |
| **RULE-09** | Chặn tự động ngay từ Bước 1 nếu STK nhận đã thuộc `BLACKLIST` | Bước 1; `EX-01` |
| **RULE-11** | Kiểm tra JSON Schema & kích hoạt Smart Fallback nếu Gemini lỗi | Bước 3; `EX-03` |

---

## 8. Data Requirements

**Input và Validation:**
* `persona_id`: `"minh_sv" | "lan_tieuthuong" | "hoang_vp"`
* `recipient_account`: string (8..20 ký tự số/chữ)
* `recipient_name`: string
* `amount`: number ($\ge 1000$, $\le \text{wallet\_balance}$)
* `message`: string
* `device_context`: `{ is_in_call: boolean, recent_call_ended_within_5m?: boolean, is_off_hours: boolean, fast_paste_unverified?: boolean }`

**Output / State:**
* `pillar_scores`: `{ sender: number, context: number, receiver: number, total: number }`
* `action_tier`: `"SAFE" | "NOTICE" | "WAKE_UP_PROMPT" | "CRITICAL_ESCROW_HOLD"`
* `intervention`: đối tượng theo `RiskInterventionSchema` (gồm `user_intervention` và `fintech_ops_brief`).

**Sequence Diagram:** [file Mermaid](./UC-003-behavioral-shield-and-wakeup.mermaid)

```mermaid
sequenceDiagram
    actor User as Người dùng Ví MoMo
    participant App as UI02/UI03: App MoMo & MIRA
    participant API as Next.js Server (/api/risk/evaluate)
    participant AI as Gemini API / Smart Fallback
    participant DB as Dual-Store & Realtime Bus

    User->>App: 1. Bấm [Chuyển tiền] (Kèm cờ is_in_call / is_off_hours)
    App->>API: POST /api/risk/evaluate
    API->>DB: Kiểm tra RULE-01 (Số dư) & RULE-09 (Blacklist STK đích)
    alt EX-01: STK đích đã nằm trong Blacklist
        API-->>App: Chặn ngay lập tức (100/100) & Báo STK lừa đảo đã bị khóa
    else STK chưa bị khóa cứng
        API->>API: 2. Tính điểm 3 Trụ cột (Sender + Context + Receiver) (< 15ms)
        alt AF-01 / AF-02: Điểm < 65 (Giao dịch thường hoặc Mua đồ Second-hand hợp lệ)
            API->>DB: Lưu Transaction COMPLETED & Trừ số dư
            API-->>App: Chuyển tiền thành công ngay (1s), không bật hộp thoại 30s
        else Điểm >= 65 (Hội tụ đủ trọng số rủi ro hoặc chạm sàn Bảo vệ)
            API->>AI: 3. Sinh câu hỏi Cảnh tỉnh 30s & Tóm tắt 3 dòng cho Ops (RULE-11)
            AI-->>API: JSON RiskInterventionSchema
            API-->>App: 4. Bật Hộp thoại Cảnh tỉnh 30 giây (UI03)
            alt AF-03: Người dùng tỉnh ngộ bấm [Hủy giao dịch]
                User->>App: Bấm [Dừng lại & Hủy giao dịch]
                App-->>User: Hủy lệnh, bảo toàn 100% số dư ví
            else AF-04: Điểm 65-79 (STK sạch) & Xác nhận [Giao dịch thật, không bị ép]
                User->>App: Chọn [Không bị ép buộc - Tiếp tục]
                App->>API: Xác nhận hoàn tất (RULE-06)
                API-->>App: Giao dịch COMPLETED ngay, không giữ 15 phút
            else RULE-07: Điểm >= 80 (hoặc STK SUSPECTED_MULE) HOẶC Bấm [Có, đang bị Công an/Ngân hàng giục]
                User->>App: Chọn [Có] hoặc cố bấm chuyển ở mức Critical
                App->>API: Kích hoạt Tạm giữ Bảo vệ 15 phút
                API->>DB: 5. Lưu PENDING_HOLD, Tạo RiskCase WAITING & Phát Realtime
                API-->>App: Hiển thị màn hình "Đang tạm giữ bảo vệ & Chờ An ninh MoMo xác minh"
            end
        end
    end
```

**State Machine:** [file Mermaid riêng](./UC-003-behavioral-shield-and-wakeup-state.mermaid)

```mermaid
stateDiagram-v2
    [*] --> Evaluating : Bấm [Xác nhận chuyển tiền]
    Evaluating --> BlockedByBlacklist : EX-01 (RULE-09: STK đã Blacklist)
    Evaluating --> Completed : RULE-04/05 (Điểm < 65: Giao dịch thường / Tiền nhỏ / Mua đồ cũ hợp lệ)
    Evaluating --> WakeUpPrompt : Điểm >= 65 (Hội tụ đủ trọng số hoặc Sàn bảo vệ)
    WakeUpPrompt --> CancelledByUser : AF-03 (Tỉnh ngộ bấm Hủy)
    WakeUpPrompt --> Completed : AF-04 (RULE-06: Điểm 65-79, STK sạch & Xác nhận thật)
    WakeUpPrompt --> PendingHold : RULE-07 (Điểm >= 80 hoặc Xác nhận đang bị đe dọa)
    BlockedByBlacklist --> [*]
    Completed --> [*]
    CancelledByUser --> [*]
    PendingHold --> [*] : Chuyển sang UC-005 / UC-006
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-003` (Công thức 3 Trụ cột và cơ chế `is_in_call` đã được chốt tại `CR-001`).

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-007** | Hồ sơ `Anh Hoàng` hoặc `Bạn Minh` chuyển `6.000.000đ` mua máy ảnh Second-hand cho người nhận mới có hồ sơ sạch, `is_in_call = false`, lời nhắn *"mua may anh Sony"* | Bấm `[Xác nhận chuyển tiền]` | Điểm 3 Trụ cột chỉ tăng ở Trụ cột 1 (`35–64đ` — mức `NOTICE`); hệ thống **không** bật Hộp thoại Cảnh tỉnh 30 giây, **không** khóa tiền, chỉ hiện nhãn thông tin an tâm và cho chuyển thành công trong 1 giây |
| **AC-008** | Hồ sơ `Cô Lan` (52t, trần lịch sử `2tr`), bật `is_in_call = true`, chuyển `15.000.000đ` (vét 81% ví) cho STK lạ `9988776655` | Bấm `[Xác nhận chuyển tiền]` | Điểm 3 Trụ cột đạt `>= 80đ` (`Trụ cột 1 + Trụ cột 2 + Trụ cột 3`); hệ thống chặn chuyển tiền tức thời và bật **Hộp thoại Cảnh tỉnh 30 giây** với 2–3 câu hỏi chẩn đoán của Gemini về kịch bản Giả danh Công an/Ngân hàng |
| **AC-009** | Giao dịch có điểm rủi ro ở mức `65–79đ` (`WAKE_UP_PROMPT` — VD: chuyển tiền đột xuất lúc đêm khuya nhưng STK nhận sạch và không phải Mule Account) | Người dùng đọc Hộp thoại Cảnh tỉnh và bấm chọn `[Không bị ai ép buộc — Đây là giao dịch thật của tôi]` | Hệ thống cho phép giao dịch hoàn tất ngay (`COMPLETED`) theo `RULE-06` mà không giữ tiền 15 phút |
| **AC-010** | Hộp thoại Cảnh tỉnh 30 giây đang mở ở ca của `Cô Lan` (`risk_score >= 80`) | Cô Lan bấm `[Có, người gọi tự xưng là Công an/yêu cầu giữ bí mật]` HOẶC vẫn cố bấm tiếp tục chuyển tiền | Hệ thống chuyển giao dịch sang trạng thái `PENDING_HOLD` (Tạm giữ bảo vệ 15 phút), phong tỏa tạm `15.000.000đ` và bắn sự kiện Realtime sang `MIRA Guard Workspace` |

---

## Verification Report — UC-003

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` và `PRE-2` được kiểm tra tại Bước 1–2.
* **🟢 Postconditions ↔ Main Flow:** `POST-1` được tạo tại `AF-01/AF-02`; `POST-2` tại Bước 4; `POST-3` tại Bước 5.
* **🟢 Business Rules ↔ Exception Handling:** Đầy đủ `RULE-03..09` và `RULE-11`; `EX-01` xử lý `RULE-09`, `EX-02` xử lý `RULE-01/08`, `EX-03` xử lý `RULE-11`.
* **🟢 State Transitions:** Mọi trạng thái trong `UC-003-behavioral-shield-and-wakeup-state.mermaid` đều có điều kiện vào/ra rõ ràng, không có orphan state.
