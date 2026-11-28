# Implementation Tasks — UC-004: Quét Tin nhắn, Đường link Phishing & Tra cứu Tài khoản Trung gian

**Spec:** [UC-004-scan-phishing-and-mule.md](./UC-004-scan-phishing-and-mule.md)  
**FR:** `FR-11`  
**Phân công trong đội 3 người:** **Thành viên 1** (Bộ phân tích Tên miền Typosquatting & Tra cứu STK Mule) + **Thành viên 2** (Thẻ Cảnh báo An ninh Mạng trong khung chat MIRA).

---

## Task 1 — Bộ Quét Tên miền Phishing & Trích xuất STK (`Thành viên 1`)
**Spec ref:** UC-004 §4 Bước 2, §7 `RULE-10`.

- [ ] Viết hàm `scanMessageForPhishingAndMule(rawText)` trong `src/lib/risk-engine/phishing-scanner.ts`:
  - Trích xuất mọi URL trong văn bản bằng Regex an toàn.
  - Kiểm tra `RULE-10`: Phát hiện các tên miền chứa `momo`, `vietcombank`, `sinhtrac`, `xacthuc` nhưng không thuộc miền chính thức `momo.vn` / `momo.com.vn`.
  - Trích xuất chuỗi số tài khoản/số điện thoại và đối chiếu với kho `MuleAccountIntel` (VD: `9988776655`).

## Task 2 — Tích hợp Kết quả Quét vào `/api/mira/chat` & Báo cáo SecOps (`Thành viên 1`)
**Spec ref:** UC-004 §4 Bước 3, 5, §6 `EX-03`, §7 `RULE-11`.

- [ ] Khi `intent == "SCAM_LINK_SCAN"` (hoặc phát hiện URL/từ khóa phishing trong tin nhắn gửi cho MIRA), trả về đối tượng `scam_scan_result` đầy đủ kèm giải thích từng dấu hiệu lừa đảo từ Gemini / Smart Fallback (`EX-03`).
- [ ] Hỗ trợ tạo `RiskCase` loại `PHISHING_REPORT` khi người dùng bấm nút báo cáo lên Trung tâm An ninh MIRA (`Bước 5`).

## Task 3 — Giao diện Thẻ Cảnh báo An ninh Mạng (`Thành viên 2`)
**Spec ref:** UC-004 §4 Bước 4–5, §6 `EX-02`; Requirement chính §9 `NFR-06`.

- [ ] Xây dựng component `src/components/momo-app/PhishingAlertCard.tsx` hiển thị trong khung chat MIRA:
  - Điểm nguy hiểm (`98/100 - CRITICAL`), danh sách các dấu hiệu giả mạo bôi đỏ.
  - Hiển thị URL giả mạo bằng thẻ `<code>` tĩnh, tuyệt đối không render thành thẻ `<a href>` bấm được (`RULE-10`, `NFR-06`).
  - Nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]` có khóa chống bấm lặp (`EX-02`).

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1 & 2`)
**Spec ref:** UC-004 §10.

- [ ] Kiểm thử `AC-011`: Dán tin nhắn giả mạo sinh trắc học chứa `https://momo-xacthuc-nhanh.com` và STK `9988776655` $\rightarrow$ Bắt đúng cả lỗi Typosquatting lẫn STK Mule Account, URL không bấm được.
- [ ] Kiểm thử `AC-012`: Bấm nút báo cáo trên thẻ $\rightarrow$ Ca báo cáo Phishing xuất hiện ngay bên `MIRA Guard Workspace`.
- [ ] Kiểm thử **Free-Form Phishing Input với Gemini API thật**: dán tin nhắn biến thể mới (VD: giả mạo nhận quà/hoàn tiền kèm link lạ không thuộc kịch bản mẫu) $\rightarrow$ MIRA vẫn phân tích đúng dấu hiệu lừa đảo.
