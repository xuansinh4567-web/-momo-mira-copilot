# UC-004: Quét Tin nhắn, Đường link Phishing & Tra cứu Tài khoản Trung gian

**Version:** 1.0 — 28-11-2026  
**Status:** Baseline G1 (Đã xác nhận qua CR-001)  
**Requirement chính:** [MIRA-REQ-G1 v1.0](../requirements/MoMo_MIRA_Requirements_v1.0.md)  
**Nguồn nghiệp vụ:** Đề bài MoMo Hackathon (Chủ đề 2: An ninh mạng & Chủ đề 3: Chống lừa đảo) & Bản đặc tả §2.1  
**Truy vết:** `FR-11`; `RULE-10`, `RULE-11`; `AC-011`, `AC-012`.

---

## 1. Overview

| Trường | Nội dung |
|---|---|
| **Goal** | Giúp người dùng Ví MoMo kiểm tra tức thì mọi tin nhắn SMS/Zalo, đường link URL hoặc số tài khoản đáng ngờ ngay trong khung chat MIRA để phát hiện tên miền giả mạo (Typosquatting) và tài khoản trung gian (Mule Account) trước khi bấm link hoặc chuyển tiền. |
| **Primary Actor** | Người dùng Ví MoMo (thao tác trong khung chat MIRA `UI02`) |
| **Secondary Actors** | Máy chủ Next.js API (`/api/mira/chat`), Bộ phân tích Tên miền Phishing & Kho `MuleAccountIntel`, Google Gemini API + Smart Fallback, Hàng đợi `MIRA Guard Workspace` (`UC-005`) |
| **Trigger** | Người dùng dán một đoạn tin nhắn/URL/STK đáng ngờ vào khung chat MIRA hoặc bấm nút kịch bản mẫu `[🔗 Test Quét tin nhắn giả mạo Sinh trắc học & Link Phishing]`. |
| **Scope IN** | Bóc tách URL và số tài khoản từ văn bản; kiểm tra tên miền nhái thương hiệu MoMo/Ngân hàng (`RULE-10`); tra cứu chéo STK trong `MuleAccountIntel`; hiển thị Thẻ Cảnh báo An ninh Mạng và cho phép gửi báo cáo sang `MIRA Guard Workspace`. |
| **Scope OUT** | Không tự động truy cập (crawl) ra ngoài internet vào trang web độc hại thật để đảm bảo an toàn SSRF và tốc độ phản hồi dưới 2 giây. |

---

## 2. Preconditions

* **PRE-1:** Khung chat MIRA trên giao diện App MoMo (`UI02`) đang mở và sẵn sàng nhận văn bản. Enforce tại Bước 1.
* **PRE-2:** Hệ thống đã nạp danh sách tên miền chính thức (`momo.vn`, `momo.com.vn`) và danh sách tài khoản theo dõi `MuleAccountIntel`. Enforce tại Bước 2.

---

## 3. Postconditions

* **POST-1:** Người dùng nhận được **Thẻ Kết quả Quét An ninh Mạng** hiển thị rõ mức độ nguy hiểm (`SAFE` / `SUSPICIOUS` / `CRITICAL`), danh sách từng dấu hiệu giả mạo và đường link được hiển thị dưới dạng văn bản tĩnh không thể bấm nhầm (`RULE-10`, `NFR-06`).
* **POST-2:** Nếu người dùng bấm `[🚨 Báo cáo lên Trung tâm An ninh MIRA]`, một bản ghi `RiskCase` loại `PHISHING_REPORT` được tạo và đồng bộ ngay sang `MIRA Guard Workspace` (`UC-005`).

---

## 4. Main Flow (Happy Path)

| Bước | Actor | Hành động | System Response |
|---|---|---|---|
| **1** | Người dùng Ví MoMo | Dán tin nhắn đáng ngờ vào MIRA (VD: *"[MoMo-TB] Tai khoan sap bi khoa do chua cap nhat sinh trac hoc. Truy cap https://momo-xacthuc-nhanh.com hoac chuyen 50.000d phi duy tri ve STK 9988776655"*) | Kiểm tra `PRE-1`, gửi văn bản lên `POST /api/mira/chat`. |
| **2** | Hệ thống (Code Analyzer) | Bóc tách URL & Tra cứu chéo STK Trung gian (`< 10ms`) | • Trích xuất URL `https://momo-xacthuc-nhanh.com` $\rightarrow$ Phát hiện tên miền gốc `momo-xacthuc-nhanh.com` chứa từ khóa thương hiệu `momo` nhưng không thuộc `momo.vn` (`BRAND_IMPERSONATION_DOMAIN` theo `RULE-10`).<br>• Trích xuất STK `9988776655` $\rightarrow$ Phát hiện trùng khớp với tài khoản `SUSPECTED_MULE` trong `MuleAccountIntel`. |
| **3** | Hệ thống (Gemini AI) | Đối chiếu kịch bản lừa đảo & Sinh giải thích chi tiết | Kết hợp cờ tên miền giả + cờ STK Mule với Gemini (`RULE-11`) để phân loại kịch bản `PHISHING_BIOMETRIC_SCAM` (Điểm nguy hiểm: `98/100 - CRITICAL`) và giải thích rõ từng dấu hiệu lừa đảo. |
| **4** | Hệ thống (`UI02`) | Hiển thị Thẻ Cảnh báo An ninh Mạng trong khung chat MIRA | Render thẻ cảnh báo đỏ gồm: Điểm nguy hiểm `98/100`, URL hiển thị trong thẻ `<code>` tĩnh (không bấm được), 3 dấu hiệu giả mạo bôi đỏ và nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]`. |
| **5** | Người dùng Ví MoMo | Bấm nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]` | Tạo `RiskCase` loại `PHISHING_REPORT` (kèm URL giả mạo và STK `9988776655`), phát sự kiện Realtime sang `MIRA Guard Workspace` (`UC-005`) và thông báo cảm ơn người dùng đã đóng góp bảo vệ cộng đồng. |

---

## 5. Alternate Flows

* **AF-01 — Người dùng dán đường link chính thống của MoMo (`https://momo.vn/...`):**
  * *Trigger:* Tại Bước 1, URL thuộc đúng tên miền `momo.vn` và tin nhắn không chứa yêu cầu chuyển tiền vào tài khoản cá nhân lạ.
  * *Hành động:* Tại Bước 2–4, hệ thống trả về Thẻ Xác nhận An toàn màu xanh (`SAFE - 05/100`): *"Đây là tên miền chính thức của MoMo. Tuy nhiên, nhớ không bao giờ cung cấp mã OTP/mật khẩu cho bất kỳ ai nhé!"*.

---

## 6. Exception Flows

* **EX-01 — Văn bản dán vào không chứa URL, số tài khoản hay nội dung rõ ràng:**
  * *Trigger:* Người dùng gửi chuỗi ký tự ngẫu nhiên hoặc quá ngắn.
  * *At Step 2:* MIRA phản hồi hướng dẫn người dùng dán đầy đủ nội dung tin nhắn SMS/Zalo hoặc đường link cần kiểm tra.
  * *Recovery:* Người dùng dán lại nội dung tin nhắn cần quét.
* **EX-02 — Người dùng bấm lặp nhiều lần vào nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]`:**
  * *Trigger:* Click đúp vào nút báo cáo trên cùng một thẻ kết quả.
  * *At Step 5:* Nút chuyển ngay sang trạng thái `disabled` với nhãn `[✅ Đã gửi báo cáo lên SecOps]` (`NFR-05`) để không tạo nhiều `RiskCase` trùng lặp.
  * *Recovery:* Không cần thao tác lại.
* **EX-03 — Gemini API phản hồi chậm hoặc lỗi kết nối (`RULE-11`):**
  * *Trigger:* Timeout quá `3.5 giây` tại Bước 3.
  * *At Step 3:* Tầng `Smart Rule-Based Fallback` sử dụng trực tiếp kết quả phân tích tên miền và STK Mule ở Bước 2 để sinh báo cáo cảnh báo đầy đủ trong `< 50ms`.
  * *Recovery:* Tự động hiển thị Thẻ Cảnh báo tại Bước 4.

---

## 7. Business Rules

| Rule ID | Mô tả và Xử lý khi Vi phạm | Áp dụng tại Bước / Handler |
|---|---|---|
| **RULE-10** | Phát hiện tên miền giả mạo thương hiệu (`momo` ngoài `momo.vn`) và bắt buộc hiển thị dưới dạng văn bản tĩnh không bấm được (`NFR-06`) | Bước 2, Bước 4 |
| **RULE-11** | Kiểm tra JSON Schema đầu ra của Gemini và kích hoạt Smart Fallback nếu lỗi/timeout | Bước 3; `EX-03` |

---

## 8. Data Requirements

**Input và Validation:**
* `raw_text`: string (nội dung tin nhắn SMS/Zalo hoặc URL).
* `persona_id`: string.

**Output / State:**
* `scam_scan_result`: `{ risk_score: number, risk_level: "SAFE" | "SUSPICIOUS" | "CRITICAL", detected_urls: string[], is_typosquatting: boolean, matched_mule_account: string | null, red_flags: string[], advice: string }`.

**Sequence Diagram:** [file Mermaid](./UC-004-scan-phishing-and-mule.mermaid)

```mermaid
sequenceDiagram
    actor User as Người dùng Ví MoMo
    participant Chat as UI02: Khung Chat MIRA
    participant API as Next.js Server (/api/mira/chat)
    participant AI as Gemini API / Smart Fallback
    participant DB as Dual-Store & Realtime Bus

    User->>Chat: 1. Dán tin nhắn SMS giả mạo Sinh trắc học + Link + STK 9988776655
    Chat->>API: POST /api/mira/chat (raw_text)
    API->>API: 2. Phân tích tên miền Typosquatting (RULE-10) & Trích xuất STK
    API->>DB: Tra cứu chéo STK 9988776655 trong MuleAccountIntel
    DB-->>API: Khớp tài khoản SUSPECTED_MULE (4 nạn nhân trước đó)
    API->>AI: 3. Tổng hợp giải thích dấu hiệu lừa đảo (RULE-11)
    AI-->>API: Kết quả CRITICAL (98/100) + Danh sách dấu hiệu giả mạo
    API-->>Chat: 4. Hiển thị Thẻ Cảnh báo ĐỎ (URL dạng <code> tĩnh không bấm được)
    User->>Chat: 5. Bấm [Báo cáo lên Trung tâm An ninh MIRA]
    Chat->>API: Gửi báo cáo Phishing/Mule
    API->>DB: Tạo RiskCase (PHISHING_REPORT) & Phát sự kiện Realtime sang Phân hệ 2
    API-->>Chat: Đổi trạng thái nút thành [Đã gửi báo cáo lên SecOps]
```

---

## 9. Open Questions

Không còn câu hỏi mở chặn `UC-004`.

---

## 10. Notes và Acceptance Criteria

| Mã | Given | When | Then |
|---|---|---|---|
| **AC-011** | Người dùng đang mở khung chat MIRA | Dán tin nhắn giả mạo: *"[MoMo-TB] Tai khoan sap bi khoa do chua cap nhat sinh trac hoc. Truy cap https://momo-xacthuc-nhanh.com hoac chuyen 50k ve STK 9988776655"* | MIRA trả về Thẻ Cảnh báo Nghiêm trọng (`CRITICAL`), chỉ rõ tên miền giả mạo thương hiệu (`momo-xacthuc-nhanh.com` $\neq$ `momo.vn`), hiển thị URL dưới dạng văn bản tĩnh không bấm được và cảnh báo STK `9988776655` là tài khoản trung gian đáng ngờ |
| **AC-012** | Thẻ Cảnh báo kết quả quét Phishing đang hiển thị trong khung chat MIRA | Người dùng bấm nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]` | Hệ thống tạo một `RiskCase` loại `PHISHING_REPORT` và đồng bộ tức thì sang hàng đợi của `MIRA Guard Workspace` ở nửa phải màn hình |

---

## Verification Report — UC-004

* **🟢 Preconditions ↔ Main Flow:** `PRE-1` và `PRE-2` được kiểm tra tại Bước 1–2.
* **🟢 Postconditions ↔ Main Flow:** `POST-1` được tạo tại Bước 4; `POST-2` được tạo tại Bước 5.
* **🟢 Business Rules ↔ Exception Handling:** `RULE-10` áp dụng tại Bước 2 & 4; `RULE-11` được bảo vệ bởi `EX-03`.
