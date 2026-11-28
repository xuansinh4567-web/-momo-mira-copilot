# Verification Report — MoMo MIRA G1

**Cập nhật:** 28-11-2026, đồng bộ với [MoMo_MIRA_Requirements_v1.0.md](MoMo_MIRA_Requirements_v1.0.md).  
**Phạm vi kiểm tra:** Tài liệu yêu cầu, 6 Use Case, sơ đồ Sequence/State Mermaid, Task Breakdown và ma trận truy vết theo Phase 3 (`VERIFY`) của skill [srs-agent](https://github.com/phong-baruby/ba-skills/blob/f26e0874f5bcf6e31d26044134cc4a562cb4fadf/skills/srs-agent/SKILL.md).

**Kết luận:** Toàn bộ yêu cầu của dự án **MoMo MIRA (Intelligent Risk & Agentic Co-Pilot + MIRA Guard Workspace)** đã đạt trạng thái **Baseline G1 sẵn sàng cho Đội 3 Thành viên triển khai**. 4 quyết định nghiệp vụ & kiến trúc quan trọng nhất (`CR-001`) đã được Product Owner xác nhận (`[CONF]`), không còn câu hỏi mở nào chặn việc khởi tạo codebase.

---

## 1. Quy trình `srs-agent` Đã Thực hiện

| Bước `srs-agent` | Bằng chứng trong Repository |
|---|---|
| **READ_EXISTING** | Đọc đề bài MoMo Hackathon, bản đặc tả ý tưởng gốc và 4 phản hồi chốt nghiệp vụ của PO ngày 28-11-2026 (`CR-001`). |
| **GAP_ANALYSIS** | [Gap_Analysis.md](Gap_Analysis.md): Phân tích `AS-IS / TO-BE` trên 6 miền nghiệp vụ, phát hiện và xử lý 12 khoảng trống (`GAP-01` đến `GAP-12`). |
| **STRUCTURE** | [MoMo_MIRA_Requirements_v1.0.md](MoMo_MIRA_Requirements_v1.0.md) (7 BR, 15 FR, 15 RULE, 6 thực thể dữ liệu, 8 NFR) và [6 Use Case chi tiết](../specs/README.md) đủ 10 mục chuẩn. |
| **VERIFY** | Rà soát nhất quán logic (`PRE ↔ Flow`, `POST ↔ Flow`, `RULE ↔ EX`, `State Transitions`, `Actor`, `Scope`) dưới đây và lưu truy vết máy đọc tại [traceability.json](traceability.json). |
| **OUTPUT** | Xuất đầy đủ bộ file `docs/requirements/*` và `docs/specs/UC-001..006` (kèm `.mermaid` và `-tasks.md` riêng từng UC). |

---

## 2. Blocking Issues (Vấn đề Chặn Triển khai)

**`0` Blocking Issues về mặt Nghiệp vụ & Kiến trúc.**  
Toàn bộ các điểm có nguy cơ gây mâu thuẫn hoặc bị Ban giám khảo bắt bẻ đã được đóng tại `CR-001`:
* **`OQ-01` (Đã đóng):** Tên sản phẩm và trợ lý AI là **MoMo MIRA**, đặt trên nền giao diện App MoMo thay thế trợ lý Moni cũ.
* **`OQ-02` (Đã đóng):** Kiến trúc **Next.js Full-Stack (App Router + TypeScript + Tailwind + Supabase + Gemini API)** triển khai 1 khối trên Vercel.
* **`OQ-03` (Đã đóng):** Phân biệt giao dịch thật vs. lừa đảo bằng **Quy tắc Giao thoa 3 Trụ cột (`RULE-04..07`)** và chỉ đọc cờ hợp pháp `is_in_call` của hệ điều hành (`RULE-03`).
* **`OQ-04` (Đã đóng):** Phân công công việc cho đúng **3 thành viên** trên 3 nhánh Git độc lập.
* *(Lưu ý duy nhất `OQ-05` là việc điền khóa `GEMINI_API_KEY` và URL Supabase lên Vercel khi deploy ở Giai đoạn 3 — hoàn toàn không chặn việc code ở Giai đoạn 1 & 2 nhờ cơ chế Dual-Store & Smart Fallback).*

---

## 3. Warnings (Lưu ý Khi Lập trình & Kiểm thử)

* **Tách bạch Toán học và LLM (`RULE-02`, `RULE-04..07`):** Khi lập trình `UC-002` và `UC-003`, bắt buộc dùng hàm TypeScript thuần để cộng trừ hạn mức ngân sách và tính điểm 3 Trụ cột trước khi gọi Gemini. Không được để Gemini tự tính điểm rủi ro hay tự trừ số dư.
* **Không render URL Phishing thành thẻ bấm được (`RULE-10`, `NFR-06`):** Trong `UC-004`, mọi đường link do người dùng dán vào khung chat MIRA phải hiển thị trong thẻ `<code>` văn bản tĩnh.
* **Kiểm thử chống hoàn tiền trùng (`RULE-08`, `RULE-12`):** Trong `UC-006`, endpoint `POST /api/ops/decision` phải kiểm tra `ops_decision == "WAITING"` trước khi cộng trả lại `15.000.000đ` vào ví Cô Lan.

---

## 4. Passed — Kết quả Rà soát Logic Tài liệu

### 4.1. Preconditions ↔ Main Flow
* Mỗi Use Case trong `UC-001..006` đều có `PRE-1`, `PRE-2` và chỉ rõ bước kiểm tra tại Bước 1–2 của Main Flow trước khi thực thi ghi dữ liệu hoặc gọi Gemini API.
* Không dùng việc ẩn nút ở phía Client làm cơ chế bảo vệ duy nhất: Server kiểm tra lại số dư (`RULE-01`), trạng thái Blacklist của STK đích (`RULE-09`) và trạng thái `WAITING` của ca cảnh báo (`RULE-12`).

### 4.2. Postconditions ↔ Main Flow
* Mọi `POST` trong cả 6 Use Case đều ánh xạ trực tiếp tới Bước 3–5 của Main Flow hoặc các nhánh Alternate Flow (`AF`).
* Trạng thái giao dịch trên Ví MoMo và trạng thái ca cảnh báo trên `MIRA Guard Workspace` luôn kết thúc đồng bộ thông qua sự kiện `NEW_RISK_CASE` (`UC-003` $\rightarrow$ `UC-005`) và `OPS_DECISION_RESOLVED` (`UC-006` $\rightarrow$ `UC-002/003`).

### 4.3. Business Rules ↔ Exception Handling
* Tất cả 15 quy tắc nghiệp vụ (`RULE-01` đến `RULE-15`) đều có bước áp dụng cụ thể và luồng xử lý ngoại lệ (`EX-01..03`) kèm hướng dẫn phục hồi (`Recovery`):
  * Vi phạm số dư (`RULE-01`) $\rightarrow$ `UC-002 EX-01` & `UC-003 EX-02`.
  * Chuyển tiền tới STK đã Blacklist (`RULE-09`) $\rightarrow$ `UC-003 EX-01`.
  * Gemini API quá tải hoặc timeout (`RULE-11`) $\rightarrow$ `UC-002 EX-03`, `UC-003 EX-03`, `UC-004 EX-03` (tự động kích hoạt `Smart Rule-Based Fallback < 50ms`).
  * Mất kết nối Supabase Realtime (`NFR-03`) $\rightarrow$ `UC-001 EX-03`, `UC-005 EX-01`, `UC-006 EX-02` (tự động đồng bộ qua `Dual-Store / BroadcastChannel`).
  * Bấm lặp quyết định của Ops (`RULE-08`, `RULE-12`) $\rightarrow$ `UC-006 EX-01`.

### 4.4. State Transitions và Actor Consistency
* **Không có Orphan State:** Cả hai máy trạng thái (`UC-003-behavioral-shield-and-wakeup-state.mermaid` cho Giao dịch Ví MoMo và `UC-006-ops-decision-and-reverse-sync-state.mermaid` cho Ca Cảnh báo Workspace) đều có đường đi từ `[*]` tới các trạng thái kết thúc hợp lệ (`Completed`, `CancelledByUser`, `BlockedByBlacklist`, `Approved`, `BlockedAndRefunded`, `Blacklisted`).
* **Không kẹt giao dịch thật:** Nhánh `NOTICE (35–64đ)` cho phép giao dịch mua đồ Second-hand hợp lệ đi thẳng tới `Completed`; nhánh `WAKE_UP_PROMPT (65–79đ)` với STK nhận sạch cho phép người dùng xác nhận giao dịch thật để chuyển sang `Completed` mà không bị kẹt ở `PendingHold`.
* **Actor rõ ràng:** Mỗi Use Case có đúng 1 Primary Actor (`Ban Giám Khảo` cho `UC-001`; `Người dùng Ví MoMo` cho `UC-002..004`; `Chuyên viên Fraud Ops` cho `UC-005..006`) và cột `System Response` tách bạch rõ trách nhiệm của hệ thống.

### 4.5. Scope Consistency
* Không có bước nào trong cả 6 Use Case vi phạm `Scope OUT` (không thu âm cuộc gọi, không bắt BGK đăng ký tài khoản/nhập OTP, không kết nối cổng thanh toán ngân hàng thật).
