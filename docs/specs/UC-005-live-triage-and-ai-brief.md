# UC-005: Điều phối Cảnh báo Thời gian thực & Xem Tóm tắt Điều tra AI 3 dòng

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon (*Imagine the Future Workspace*) & Bản đặc tả §2.2  
**Truy vết:** `FR-12`, `FR-13`, `FR-14`; `RULE-15`; `AC-013`, `AC-014`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Giúp chuyên viên vận hành rủi ro Fintech (Fraud Ops & SecOps) nhận tức thì các ca giao dịch tạm giữ hoặc báo cáo Phishing từ Phân hệ 1 và nắm bắt toàn bộ bản chất vụ việc trong 10 giây nhờ bản **Tóm tắt Điều tra AI 3 dòng** cùng **Đồ thị Cảnh báo Tài khoản Trung gian (Mule Account)**. |
| **Primary Actor** | Chuyên viên Fraud Ops / SecOps (thao tác trên bàn làm việc `MIRA Guard Workspace UI04`) |
| **Secondary Actors** | Kênh đồng bộ Realtime (Supabase Realtime / BroadcastChannel), Kho dữ liệu `RISK_CASES` & `MuleAccountIntel` |
| **Trigger** | Một bản ghi `RiskCase` mới được tạo từ Phân hệ 1 (`UC-003` hoặc `UC-004`), hoặc chuyên viên bấm chọn một ca cảnh báo trong danh sách **Live Triage Queue**. |
| **Scope IN** | Đồng bộ danh sách ca cảnh báo thời gian thực (`< 1 giây`), hiển thị thẻ **Tóm tắt Điều tra AI 3 dòng**, hiển thị biểu đồ điểm 3 Trụ cột và thẻ cảnh báo mạng lưới Mule Account. |
| **Scope OUT** | Thao tác ra quyết định duyệt/chặn/blacklist trên ca cảnh báo được đặc tả riêng tại `UC-006`. |

---

## 2. Preconditions

* **PRE-1:** Bàn làm việc `MIRA Guard Workspace` (`UI04`) đang mở ở nửa phải màn hình Split-Screen và đã đăng ký lắng nghe kênh sự kiện `RISK_CASES`. Enforce tại Bước 1.
* **PRE-2:** Hệ thống đã nạp sẵn ít nhất 1–2 ca cảnh báo mẫu từ dữ liệu Seed để màn hình Workspace không bị trống ngay khi vừa mở trang. Enforce tại Bước 1.

---

## 3. Postconditions

* **POST-1:** Mọi ca cảnh báo mới phát sinh từ Phân hệ 1 xuất hiện ở đầu hàng đợi **Live Triage Queue** trong `< 1 giây` mà không cần tải lại trang (`NFR-03`).
* **POST-2:** Khi một ca cảnh báo được chọn, màn hình chi tiết hiển thị đầy đủ bản **Tóm tắt Điều tra AI 3 dòng** (`RULE-15`), biểu đồ 3 Trụ cột và thông tin mạng lưới tài khoản đích (`MuleAccountIntel`).

---

## 4. Main Flow (Happy Path)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Hệ thống (`UI04`) | Khởi tạo bàn làm việc `MIRA Guard Workspace` | Kiểm tra `PRE-1` & `PRE-2`, hiển thị 4 chỉ số tổng quan trên Header, danh sách **Live Triage Queue** bên trái và tự động mở chi tiết ca cảnh báo đầu tiên. |
| **2** | Hệ thống (Realtime Bus) | Phát sự kiện `NEW_RISK_CASE` khi giao dịch `15.000.000đ` của Cô Lan bị chuyển sang `PENDING_HOLD` ở Phân hệ 1 | Đẩy thẻ cảnh báo mới lên đầu **Live Triage Queue** trong `< 1 giây` với hiệu ứng nhấp nháy đỏ (`CRITICAL - 95/100`) và tự động chuyển tiêu điểm vào ca vừa tới. |
| **3** | Chuyên viên Fraud Ops | Quan sát thẻ **Tóm tắt Điều tra AI 3 dòng (`10-Second AI Case Brief`)** | Hiển thị đúng 3 dòng súc tích theo `RULE-15`:<br>• **Dòng 1 (Độ lệch hành vi):** *"Khách hàng Nữ (52t) chuyển 15.000.000đ (+4.400% so với TB 30 ngày, vượt trần 2tr) khi đang giữ cuộc gọi thoại."*<br>• **Dòng 2 (Kịch bản nghi ngờ):** *"Khớp 96% kịch bản Giả danh Cơ quan Công an ép chuyển tiền xác minh hồ sơ."*<br>• **Dòng 3 (Tình báo mạng lưới):** *"STK đích 9988776655 (NGUYEN VAN HUNG) là Mule Account vừa gom 4 giao dịch bất thường trong 45 phút qua."* |
| **4** | Chuyên viên Fraud Ops | Kiểm tra biểu đồ **Phá vỡ 3 Trụ cột** & **Sơ đồ Mạng lưới Mule Account** | Hiển thị điểm chi tiết của 3 trụ cột (`Sender: 45đ`, `Context: 35đ`, `Receiver: 45đ`), câu trả lời của khách hàng trên Hộp thoại Cảnh tỉnh và danh sách các ví nạn nhân liên quan tới STK `9988776655`. |

---

## 5. Alternate Flows

* **AF-01 — Chuyên viên chuyển đổi xem lại các ca cảnh báo khác trong hàng đợi:**
  * *Trigger:* Tại Bước 3, chuyên viên bấm chọn một ca cảnh báo khác (VD: ca báo cáo link Phishing `momo-xacthuc-nhanh.com` từ `UC-004` hoặc ca đã xử lý trước đó).
  * *Hành động:* Khung chi tiết bên phải cập nhật ngay thông tin 3 dòng tóm tắt và trạng thái của ca được chọn.

---

## 6. Exception Flows

* **EX-01 — Mất kết nối WebSocket tới Supabase Realtime:**
  * *Trigger:* Mạng chặn WebSocket hoặc đang chạy chế độ local không cấu hình Supabase.
  * *At Step 2:* Kênh `Dual-Store Sync` (sử dụng React Shared Context + `BroadcastChannel` / Polling nhẹ) tự động chuyển tiếp sự kiện `NEW_RISK_CASE` giữa nửa trái và nửa phải màn hình trong `< 200ms`.
  * *Recovery:* Tự động duy trì đồng bộ tức thì mà không làm rơi sự kiện.
* **EX-02 — Bản ghi `RiskCase` thiếu dữ liệu tóm tắt từ LLM:**
  * *Trigger:* Lỗi bất thường làm trường `ops_summary_lines` bị rỗng.
  * *At Step 3:* Hệ thống tự động dựng 3 dòng tóm tắt từ các cờ `risk_flags` và `pillar_scores` để không bao giờ hiển thị khung trống hoặc JSON thô (`RULE-15`).
  * *Recovery:* Hiển thị đầy đủ 3 dòng cho chuyên viên đọc hiểu.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-15** | Bản tóm tắt điều tra cho chuyên viên Fintech bắt buộc cô đọng trong 3 dòng chuẩn nghiệp vụ (Độ lệch hành vi, Kịch bản nghi ngờ, Tình báo mạng lưới tài khoản đích), không hiển thị log JSON thô | Bước 3; `EX-02` |

---

## 8. Data Requirements

**Input và Validation:**
* Sự kiện `RiskCase` từ kho dữ liệu hoặc `case_id` được chuyên viên chọn trên UI.

**Output / State:**
* Danh sách `RiskCase[]` sắp xếp theo thời gian mới nhất và chi tiết ca đang chọn (`ops_summary_lines`, `pillar_scores`, `mule_intel_snapshot`, `ops_decision`).

**Sequence Diagram:** [file Mermaid](./UC-005-live-triage-and-ai-brief.mermaid)

```mermaid
sequenceDiagram
    participant App as UI02/UI03: App MoMo (Phân hệ 1)
    participant Bus as Realtime Event Bus (Supabase / Dual-Store)
    participant Queue as UI04: Live Triage Queue
    actor Ops as Chuyên viên Fraud Ops

    App->>Bus: 1. Phát sự kiện NEW_RISK_CASE (Ca Cô Lan 15.000.000đ - PENDING_HOLD)
    Bus-->>Queue: 2. Đồng bộ tức thì (< 1s) sang MIRA Guard Workspace
    Queue-->>Ops: Nhảy thẻ cảnh báo ĐỎ (CRITICAL - 95/100) ở đầu hàng đợi
    Ops->>Queue: 3. Chọn xem chi tiết ca cảnh báo
    Queue-->>Ops: 4. Hiển thị Tóm tắt AI 3 dòng (RULE-15) + Biểu đồ 3 Trụ cột + Đồ thị Mule Account 9988776655
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-005`.

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-013** | Chuyên viên Fraud Ops đang mở `MIRA Guard Workspace` ở nửa phải màn hình | Một giao dịch ở Phân hệ 1 bị chuyển sang `PENDING_HOLD` (hoặc có báo cáo Phishing mới) | Thẻ cảnh báo mới tự động xuất hiện ở đầu danh sách **Live Triage Queue** trong `< 1 giây` mà không cần tải lại trang |
| **AC-014** | Có ca cảnh báo của `Cô Lan` (`15.000.000đ` chuyển tới `9988776655`) trong Live Triage Queue | Chuyên viên chọn xem chi tiết ca cảnh báo | Hiển thị rõ **Tóm tắt Điều tra AI 3 dòng** (Lý do lệch chuẩn +4.400% khi đang nghe điện thoại; Kịch bản nghi ngờ Giả danh Công an; Cảnh báo STK `9988776655` đang gom tiền từ nhiều ví) và biểu đồ điểm 3 Trụ cột |

---

## Verification Report — UC-005

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` và `PRE-2` được đảm bảo ngay tại Bước 1.
* **🟢 Postconditions ↔ Main Flow:** `POST-1` được tạo tại Bước 2; `POST-2` tại Bước 3–4.
* **🟢 Business Rules ↔ Exception Handling:** `RULE-15` áp dụng tại Bước 3 và được bảo vệ bởi `EX-02`.
