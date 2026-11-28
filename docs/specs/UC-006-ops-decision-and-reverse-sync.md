# UC-006: Quyết định Xử lý 1 Chạm & Đồng bộ Hoàn tiền Ngược về Ví MoMo

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon (*Imagine the Future Workspace*) & Bản đặc tả §2.2, `GAP-06`  
**Truy vết:** `FR-15`; `RULE-08`, `RULE-09`, `RULE-12`; `AC-015`, `AC-016`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Cho phép chuyên viên Fraud Ops / SecOps trên `MIRA Guard Workspace` xử lý dứt điểm một ca cảnh báo chỉ với 1 cú click (`[Duyệt cho qua]`, `[Chặn & Hoàn tiền]`, hoặc `[Blacklist STK nhận]`) và đồng bộ kết quả ngược về màn hình Ví MoMo của khách hàng trong dưới 1 giây. |
| **Primary Actor** | Chuyên viên Fraud Ops / SecOps (thao tác trên `MIRA Guard Workspace UI04`) |
| **Secondary Actors** | Máy chủ Next.js API (`/api/ops/decision`), Kênh đồng bộ Realtime (Supabase / Dual-Store), Khung App MoMo của người dùng (`UI02`) |
| **Trigger** | Chuyên viên bấm 1 trong 3 nút quyết định trên một ca cảnh báo đang ở trạng thái `WAITING`. |
| **Scope IN** | Xác thực trạng thái ca `WAITING` (`RULE-12`), giải phóng hoặc hoàn trả số tiền đang phong tỏa (`RULE-08`), cập nhật trạng thái `BLACKLISTED` cho tài khoản đích (`RULE-09`), ghi `AuditLog`, và cập nhật tức thì giao diện Ví MoMo ở Phân hệ 1. |
| **Scope OUT** | Không bao gồm quy trình khiếu nại giấy tờ ngoại tuyến hoặc chuyển hồ sơ sang cơ quan pháp luật bên ngoài hệ thống. |

---

## 2. Preconditions

* **PRE-1:** Đang có một ca cảnh báo (`RiskCase`) ở trạng thái `WAITING` được chọn trên `MIRA Guard Workspace`. Enforce tại Bước 1.
* **PRE-2:** Giao dịch liên kết với ca cảnh báo đó đang ở trạng thái `PENDING_HOLD` với khoản tiền đang được phong tỏa tạm thời theo `RULE-08` (hoặc là ca báo cáo `PHISHING_REPORT`). Enforce tại Bước 2.

---

## 3. Postconditions

* **POST-1:** Nếu chuyên viên chọn `[🛡️ Chặn & Hoàn tiền Bảo vệ]` hoặc `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]`, giao dịch chuyển sang `BLOCKED_REFUNDED`, số dư khả dụng của Ví MoMo ở Phân hệ 1 được khôi phục nguyên vẹn 100% (VD: Cô Lan nhận lại đủ `18.500.000đ`), và màn hình Ví MoMo hiển thị thông báo bảo vệ thành công trong `< 1 giây`.
* **POST-2:** Nếu chọn `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]`, tài khoản đích (VD: `9988776655`) chuyển sang trạng thái `BLACKLISTED` trong `MuleAccountIntel`, chặn đứng mọi giao dịch tương lai tới tài khoản này (`RULE-09`).
* **POST-3:** Nếu chọn `[✅ Duyệt cho qua]`, giao dịch chuyển sang `APPROVED_BY_OPS`, khoản tiền phong tỏa được chuyển đi chính thức và màn hình Ví MoMo báo giao dịch đã hoàn tất an toàn.
* **POST-4:** Một bản ghi `AuditLog` mới được lưu lại và chỉ số *"Tổng số tiền bảo vệ thành công"* trên Header Workspace được cộng thêm tương ứng.

---

## 4. Main Flow (Happy Path — Chặn Giao dịch Lừa đảo, Hoàn tiền & Blacklist STK Nhận)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Chuyên viên Fraud Ops | Xem ca cảnh báo của Cô Lan (`15.000.000đ` chuyển tới `9988776655`, trạng thái `WAITING`) và bấm nút `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]` | Kiểm tra `PRE-1`, khóa tạm cụm nút quyết định (`disabled` theo `NFR-05`) và gửi request lên `POST /api/ops/decision`. |
| **2** | Hệ thống (Server) | Kiểm tra tính hợp lệ & Chống xử lý trùng (`RULE-12`, `RULE-08`) | Xác nhận `RiskCase.ops_decision == "WAITING"`; giải tỏa khoản phong tỏa `15.000.000đ` và khôi phục số dư ví khả dụng của Cô Lan về đúng `18.500.000đ`. |
| **3** | Hệ thống (Server) | Cập nhật Blacklist & Ghi AuditLog (`RULE-09`) | • Cập nhật `RiskCase.ops_decision = "BLACKLISTED"` và `Transaction.status = "BLOCKED_REFUNDED"`.<br>• Cập nhật `MuleAccountIntel("9988776655").risk_status = "BLACKLISTED"`.<br>• Ghi bản ghi `AuditLog` và cộng `+15.000.000đ` vào chỉ số `Protected Funds`. |
| **4** | Hệ thống (Realtime Bus) | Phát sự kiện `OPS_DECISION_RESOLVED` sang cả 2 phân hệ | • **Trên MIRA Guard Workspace (`UI04`):** Đổi nhãn ca sang `BLACKLISTED & REFUNDED` màu xanh lá/đỏ, cập nhật bộ đếm tiền bảo vệ.<br>• **Trên Khung App MoMo của Cô Lan (`UI02`):** Đóng màn hình chờ `PENDING_HOLD`, bật thẻ thông báo nổi bật: *"🛡️ Trung tâm An ninh MoMo đã chặn giao dịch lừa đảo & hoàn trả 15.000.000đ về ví của cô!"* trong `< 1 giây`. |

---

## 5. Alternate Flows

* **AF-01 — Chuyên viên bấm `[🛡️ Chặn & Hoàn tiền Bảo vệ]` (Chưa đưa STK nhận vào Blacklist vĩnh viễn):**
  * *Trigger:* Tại Bước 1, chuyên viên muốn hủy giao dịch và hoàn tiền cho khách hàng để bảo vệ an toàn nhưng cần theo dõi thêm tài khoản đích trước khi khóa vĩnh viễn.
  * *Hành động:* Thực hiện Bước 2–4 với `ops_decision = "BLOCKED_AND_REFUNDED"`, hoàn tiền 100% cho Cô Lan, giữ trạng thái tài khoản đích ở mức `SUSPECTED_MULE`.
* **AF-02 — Chuyên viên xác minh giao dịch hợp lệ và bấm `[✅ Duyệt cho qua (False Positive)]`:**
  * *Trigger:* Tại Bước 1, sau khi kiểm tra, chuyên viên xác nhận đây là giao dịch thật của khách hàng.
  * *Hành động:* Tại Bước 2–4, hệ thống cập nhật `ops_decision = "APPROVED"`, `Transaction.status = "APPROVED_BY_OPS"`, khấu trừ chính thức khoản tiền đã phong tỏa, cộng vào chi tiêu ngân sách và đẩy thông báo xanh *"✅ Giao dịch của bạn đã được xác minh an toàn và thực hiện thành công"* về màn hình Ví MoMo.

---

## 6. Exception Flows

* **EX-01 — Ca cảnh báo đã được xử lý trước đó hoặc bấm lặp nhiều lần (`RULE-12`, `RULE-08`):**
  * *Trigger:* Hai chuyên viên cùng bấm xử lý một ca hoặc người dùng click đúp vào nút `[Chặn & Hoàn tiền]`.
  * *At Step 2:* Server kiểm tra thấy `ops_decision != "WAITING"`, từ chối thực hiện hoàn tiền lần thứ hai (đảm bảo không bao giờ cộng thừa tiền vào ví khách hàng) và trả về trạng thái đã xử lý hiện hành.
  * *Recovery:* UI hiển thị trạng thái đã chốt của ca cảnh báo, các nút quyết định được ẩn hoặc khóa lại.
* **EX-02 — Lỗi mất kết nối WebSocket khi đồng bộ ngược từ Phân hệ 2 về Phân hệ 1:**
  * *Trigger:* Kênh Supabase Realtime bị ngắt tạm thời tại Bước 4.
  * *At Step 4:* Cơ chế `Dual-Store Sync` (Shared State + `BroadcastChannel` trên trình duyệt Split-Screen) đảm bảo khung App MoMo bên trái vẫn nhận được sự kiện hoàn tiền ngay lập tức mà không phụ thuộc đường truyền mạng ngoài.
  * *Recovery:* Tự động đồng bộ trong `< 200ms`.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-08** | Đảm bảo tính toàn vẹn số dư (Idempotency): Hoàn tiền đúng 1 lần duy nhất cho khoản tiền đang `PENDING_HOLD` | Bước 2; `EX-01` |
| **RULE-09** | Khi chọn `Blacklist`, tài khoản đích lập tức chuyển sang `BLACKLISTED` và bị chặn tự động ở mọi giao dịch về sau | Bước 3 |
| **RULE-12** | Chỉ cho phép ra quyết định trên ca cảnh báo đang ở trạng thái `WAITING` | Bước 1–2; `EX-01` |

---

## 8. Data Requirements

**Input và Validation:**
* `case_id`: string (bắt buộc, phải tồn tại và đang ở trạng thái `WAITING`).
* `decision`: enum `"APPROVED" | "BLOCKED_AND_REFUNDED" | "BLACKLISTED"`.
* `ops_note` (tùy chọn): string.

**Output / State:**
* Đối tượng `RiskCase` đã cập nhật, số dư `wallet_balance` mới của `Persona`, trạng thái `MuleAccountIntel` mới và bản ghi `AuditLog`.

**Sequence Diagram:** [file Mermaid](./UC-006-ops-decision-and-reverse-sync.mermaid)

```mermaid
sequenceDiagram
    actor Ops as Chuyên viên Fraud Ops
    participant WS as UI04: MIRA Guard Workspace
    participant API as Next.js Server (/api/ops/decision)
    participant DB as Dual-Store & Realtime Bus
    participant App as UI02: App MoMo (Cô Lan)

    Ops->>WS: 1. Bấm [Chặn, Hoàn tiền & Blacklist STK nhận]
    WS->>API: POST /api/ops/decision (case_id, decision: "BLACKLISTED")
    API->>DB: 2. Kiểm tra RULE-12 (WAITING) & RULE-08 (Chống hoàn tiền trùng)
    alt EX-01: Ca đã xử lý trước đó
        API-->>WS: Từ chối ghi đè, giữ nguyên trạng thái đã chốt
    else Đang ở trạng thái WAITING
        API->>DB: 3. Hoàn trả 15.000.000đ về ví Cô Lan (Số dư = 18.500.000đ)
        API->>DB: Khóa STK 9988776655 (RULE-09: BLACKLISTED) & Ghi AuditLog
        API->>DB: 4. Phát sự kiện Realtime OPS_DECISION_RESOLVED
        DB-->>WS: Cập nhật trạng thái ca thành BLACKLISTED & Cộng +15tr vào Protected Funds
        DB-->>App: Đồng bộ ngược (< 1s): Bật thông báo "Đã chặn lừa đảo & Bảo toàn 15.000.000đ!"
    end
```

**State Machine:** [file Mermaid riêng](./UC-006-ops-decision-and-reverse-sync-state.mermaid)

```mermaid
stateDiagram-v2
    [*] --> Waiting : Ca cảnh báo mới từ Phân hệ 1
    Waiting --> Approved : AF-02 (Bấm [Duyệt cho qua])
    Waiting --> BlockedAndRefunded : AF-01 (Bấm [Chặn & Hoàn tiền Bảo vệ])
    Waiting --> Blacklisted : Main Flow (Bấm [Chặn, Hoàn tiền & Blacklist STK])
    Approved --> [*] : Hoàn tất chuyển tiền & Báo an toàn về Ví MoMo
    BlockedAndRefunded --> [*] : Hoàn tiền 100% về Ví MoMo
    Blacklisted --> [*] : Hoàn tiền 100% & Khóa vĩnh viễn STK đích (RULE-09)
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-006`.

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-015** | Ca cảnh báo của `Cô Lan` đang ở trạng thái `WAITING` trên `MIRA Guard Workspace` | Chuyên viên bấm nút `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]` | Ca cảnh báo chuyển sang `BLACKLISTED`, STK `9988776655` bị khóa toàn hệ thống, và trong `< 1 giây` màn hình Ví MoMo của Cô Lan bên trái hiện thông báo xác nhận đã chặn giao dịch & hoàn trả đủ `18.500.000đ` |
| **AC-016** | Ca cảnh báo đang ở trạng thái `WAITING` trên `MIRA Guard Workspace` | Chuyên viên xác minh đây là giao dịch hợp lệ và bấm `[✅ Duyệt cho qua]` | Ca cảnh báo chuyển sang `APPROVED`, giao dịch chuyển sang `APPROVED_BY_OPS` và màn hình Ví MoMo bên trái thông báo giao dịch đã được xác minh an toàn & hoàn tất |

---

## Verification Report — UC-006

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` và `PRE-2` được kiểm tra tại Bước 1–2 trước khi cập nhật số dư.
* **🟢 Postconditions ↔ Main Flow:** `POST-1`, `POST-2`, `POST-4` được tạo tại Bước 2–4; `POST-3` được tạo tại `AF-02`.
* **🟢 Business Rules ↔ Exception Handling:** `RULE-08` và `RULE-12` được bảo vệ bởi `EX-01` (chống hoàn tiền hai lần); `RULE-09` được thực thi tại Bước 3.
* **🟢 State Transitions:** Mọi trạng thái trong `UC-006-ops-decision-and-reverse-sync-state.mermaid` đều kết thúc rõ ràng, không có orphan state.
