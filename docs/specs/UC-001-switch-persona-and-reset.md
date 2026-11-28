# UC-001: Chuyển đổi Hồ sơ Thói quen Mẫu & Khôi phục Dữ liệu Demo

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon & Bản đặc tả §2.1, §4  
**Truy vết:** `FR-01`, `FR-02`, `FR-03`; `RULE-03`, `RULE-14`; `AC-001`, `AC-002`, `AC-003`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Cho phép Ban giám khảo chuyển đổi 1-Click giữa 3 hồ sơ người dùng có sẵn 30 ngày lịch sử giao dịch, bật/tắt cờ giả lập ngữ cảnh thiết bị, chạy kịch bản test mẫu hoặc khôi phục dữ liệu Demo về ban đầu trong dưới 1 giây. |
| **Primary Actor** | Ban Giám Khảo / Người kiểm thử (thao tác trên thanh `Judge's Zero-Friction Bar`) |
| **Secondary Actors** | Máy chủ Next.js API (`/api/demo/*`), Supabase PostgreSQL + Realtime (bắt buộc cho Vercel) & Client-Side Mock/Local Adapter (dự phòng khi dev UI / chạy local không cấu hình Supabase) |
| **Trigger** | Người dùng mở trang web sản phẩm hoặc bấm chọn một Persona / Công tắc thiết bị / Nút Kịch bản mẫu / Nút Reset Demo trên thanh `UI01`. |
| **Scope IN** | Nạp dữ liệu 3 Persona (`minh_sv`, `lan_tieuthuong`, `hoang_vp`), hiển thị Thẻ Hồ sơ Hành vi 30 ngày, bật/tắt cờ `is_in_call` & `is_off_hours`, kích hoạt 4 kịch bản test mẫu và Reset dữ liệu Demo. |
| **Scope OUT** | Không bao gồm chức năng đăng ký tài khoản mới, đăng nhập mật khẩu/OTP hoặc chỉnh sửa thủ công lịch sử 30 ngày của Persona. |

---

## 2. Preconditions

* **PRE-1:** Ứng dụng Web đã được khởi tạo cùng bộ dữ liệu Seed chuẩn của 3 Persona (`minh_sv`, `lan_tieuthuong`, `hoang_vp`), ngân sách danh mục và danh sách `MuleAccountIntel`. Enforce ngay khi khởi động ứng dụng tại Bước 1.
* **PRE-2:** Không có tiến trình gọi API chuyển tiền hoặc Reset nào đang chạy dở dang (nếu đang chạy, các nút trên thanh Judge Bar ở trạng thái `disabled` theo `NFR-05`).

---

## 3. Postconditions

* **POST-1:** Khi chọn Persona mới, khung App MoMo (Phân hệ 1) hiển thị chính xác 100% số dư ví, Thẻ Hồ sơ Hành vi 30 ngày (`avg_tx_amount`, `max_historical_tx`, `active_hours_range`, `trusted_contacts`), ngân sách và lịch sử chat của đúng Persona đó.
* **POST-2:** Khi bấm `Reset Demo`, toàn bộ số dư ví, ngân sách đã chi, danh sách giao dịch của cả 3 Persona và danh sách ca cảnh báo trên `MIRA Guard Workspace` (Phân hệ 2) quay về đúng trạng thái Seed ban đầu.

---

## 4. Main Flow (Happy Path)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Ban Giám Khảo | Truy cập URL sản phẩm trực tuyến | Kiểm tra `PRE-1`, nạp hồ sơ mặc định (`minh_sv` hoặc `lan_tieuthuong`), hiển thị đồng thời khung App MoMo bên trái và MIRA Guard Workspace bên phải trong `< 2 giây`. |
| **2** | Ban Giám Khảo | Bấm chọn một Persona trên thanh Judge Bar (VD: `[👵 Cô Lan (52t)]`) | Kiểm tra mã Persona hợp lệ; nạp dữ liệu ví (`18.500.000đ`), baseline 30 ngày (TB `330.000đ`, trần `2.000.000đ`, khung giờ `06:30–18:00`) và cập nhật tức thì lên khung App MoMo. |
| **3** | Ban Giám Khảo | Bật công tắc ngữ cảnh thiết bị (VD: `[📞 Đang trong cuộc gọi thoại]`) | Cập nhật cờ telemetry `is_in_call = true` trong state phiên hiện tại và hiển thị thanh trạng thái cuộc gọi màu đỏ trên đỉnh màn hình điện thoại MoMo. |
| **4** | Ban Giám Khảo | Bấm một trong 4 nút Kịch bản Test 1-Click | Tự động chuyển sang đúng Persona của kịch bản, thiết lập đúng cờ `is_in_call`/`is_off_hours` và điền/kích hoạt luồng nghiệp vụ tương ứng (`UC-002`, `UC-003` hoặc `UC-004`). |
| **5** | Ban Giám Khảo | Bấm nút `[🔄 Reset dữ liệu Demo]` sau khi thử nghiệm xong | Gọi `/api/demo/reset`, khôi phục dữ liệu cả 3 Persona, xóa các ca cảnh báo phát sinh trong phiên test, đồng bộ cả 2 phân hệ và hiển thị thông báo *"Đã khôi phục dữ liệu chuẩn"*. |

---

## 5. Alternate Flows

* **AF-01 — Tự nhập dữ liệu thủ công thay vì dùng nút Kịch bản 1-Click:** Tại Bước 4, Ban giám khảo không bấm nút kịch bản mẫu mà tự gõ câu lệnh bất kỳ vào khung chat MIRA hoặc tự nhập số tiền/số tài khoản ở màn hình Chuyển tiền $\rightarrow$ Hệ thống giữ nguyên Persona và các cờ thiết bị đang chọn ở Bước 2–3 để chuyển sang thực thi `UC-002`, `UC-003` hoặc `UC-004`.

---

## 6. Exception Flows

* **EX-01 — Mã Persona không tồn tại hoặc bị sửa sai từ Client:**
  * *Trigger:* Request gửi `persona_id` không nằm trong tập `["minh_sv", "lan_tieuthuong", "hoang_vp"]`.
  * *At Step 2:* Hệ thống từ chối mã lạ, tự động fallback về hồ sơ mặc định `minh_sv` và hiển thị thông báo nhẹ.
  * *Recovery:* Người dùng bấm chọn lại 1 trong 3 nút Persona trên giao diện.
* **EX-02 — Bấm liên tiếp nhiều nút Kịch bản 1-Click khi kịch bản trước chưa chạy xong:**
  * *Trigger:* Người dùng click đúp hoặc bấm nút kịch bản khác trong khi API đang xử lý.
  * *At Step 4–5:* Hệ thống khóa (`disabled`) các nút kịch bản trong lúc `isLoading = true` theo `NFR-05` để không sinh hai giao dịch trùng.
  * *Recovery:* Ngay khi kịch bản hiện tại trả kết quả (hoặc sau tối đa `3.5 giây`), nút tự động mở khóa trở lại.
* **EX-03 — Kết nối Supabase Cloud gặp sự cố khi bấm Reset Demo:**
  * *Trigger:* Mất kết nối tới Supabase hoặc chạy bản local không cấu hình biến môi trường Supabase.
  * *At Step 5:* Hệ thống tự động thực thi Reset trên kho dữ liệu `In-Memory / Local Store` và phát tín hiệu qua `BroadcastChannel` để giao diện 2 phân hệ vẫn khôi phục 100% không báo lỗi 500.
  * *Recovery:* Tự động xử lý minh bạch, không cần người dùng can thiệp.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-03** | Công tắc `[📞 Đang trong cuộc gọi thoại]` chỉ mô phỏng cờ trạng thái hệ điều hành `is_in_call = true/false`, không thu âm hay giả lập nghe lén nội dung cuộc gọi | Bước 3 |
| **RULE-14** | Thao tác `Reset Demo` phải khôi phục đồng bộ cả Phân hệ 1 (Ví MoMo) và Phân hệ 2 (MIRA Guard Workspace) về đúng dữ liệu Seed chuẩn | Bước 5; `EX-03` |

---

## 8. Data Requirements

**Input và Validation:**
* `persona_id`: enum `"minh_sv" | "lan_tieuthuong" | "hoang_vp"`.
* `device_context`: `{ is_in_call: boolean, is_off_hours: boolean }`.
* `scenario_id` (tùy chọn): `"SCENARIO_AGENTIC_PAYMENT" | "SCENARIO_FAKE_POLICE_15M" | "SCENARIO_PHISHING_SMS" | "SCENARIO_SECONDHAND_SAFE"`.

**Output / State:**
* Đối tượng `Persona` đầy đủ kèm danh sách `budgets`, `recent_transactions` và trạng thái `risk_cases` trên Workspace.

**Sequence Diagram:** [file Mermaid](./UC-001-switch-persona-and-reset.mermaid)

```mermaid
sequenceDiagram
    actor Judge as Ban Giám Khảo
    participant Bar as UI01: Judge Bar
    participant App as UI02: App MoMo & MIRA
    participant Ops as UI04: MIRA Guard Workspace
    participant API as Next.js Server (/api/demo)

    Judge->>Bar: 1. Mở trang web / Chọn Persona [Cô Lan (52t)]
    Bar->>API: Yêu cầu nạp dữ liệu Persona (lan_tieuthuong)
    API-->>App: Trả dữ liệu Ví (18.5tr), Baseline 30 ngày & Ngân sách
    Judge->>Bar: 2. Bật công tắc [Đang trong cuộc gọi thoại]
    Bar-->>App: Cập nhật cờ is_in_call = true & Hiện banner cuộc gọi
    Judge->>Bar: 3. Bấm [Reset dữ liệu Demo]
    Bar->>API: POST /api/demo/reset (RULE-14)
    API->>API: Khôi phục Seed Data 3 Persona & Xóa ca cảnh báo phát sinh
    API-->>App: Đồng bộ lại số dư & lịch sử gốc
    API-->>Ops: Làm mới Live Triage Queue về trạng thái chuẩn
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-001` (đã chốt toàn bộ thông số 3 Persona tại `CR-001`).

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-001** | Đang mở giao diện Split-Screen ở hồ sơ `Bạn Minh (SV)` | Bấm chọn nút `[👵 Cô Lan (52t)]` trên thanh Judge Bar | Khung App MoMo cập nhật ngay sang số dư `18.500.000đ`, Thẻ Hồ sơ Hành vi 30 ngày của Cô Lan (TB `330k`, trần `2.000.000đ`, giờ `06:30–18:00`) mà không cần tải lại trang |
| **AC-002** | Đang ở bất kỳ hồ sơ nào | Bấm nút kịch bản mẫu 1-Click `[🚨 Test Kịch bản Cô Lan bị giả danh Công an lừa 15 triệu]` | Hệ thống tự động chuyển sang hồ sơ Cô Lan, bật công tắc `[📞 Đang trong cuộc gọi thoại]` và kích hoạt ngay luồng đánh giá giao dịch `15.000.000đ` tới STK `9988776655` |
| **AC-003** | Đã chạy nhiều giao dịch thử nghiệm làm thay đổi số dư ví và phát sinh ca cảnh báo | Bấm nút `[🔄 Reset dữ liệu Demo]` | Toàn bộ số dư ví, hạn mức ngân sách của 3 Persona và danh sách ca cảnh báo trên MIRA Guard Workspace quay về trạng thái Seed chuẩn ban đầu trong `< 1 giây` |

---

## Verification Report — UC-001

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` được kiểm tra tại Bước 1; `PRE-2` được bảo vệ bởi cơ chế khóa nút chống bấm lặp ở `EX-02`.
* **🟢 Postconditions ↔ Main Flow:** `POST-1` được tạo tại Bước 2–3; `POST-2` được tạo tại Bước 5.
* **🟢 Business Rules ↔ Exception Handling:** `RULE-03` áp dụng tại Bước 3; `RULE-14` áp dụng tại Bước 5 và được bảo vệ bởi `EX-03` (Dual-Store Fallback).
