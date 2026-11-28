# Implementation Tasks — UC-005: Điều phối Cảnh báo Thời gian thực & Xem Tóm tắt Điều tra AI 3 dòng

**Spec:** [UC-005-live-triage-and-ai-brief.md](./UC-005-live-triage-and-ai-brief.md)  
**FR:** `FR-12`, `FR-13`, `FR-14`  
**Phân công trong đội 3 người:** **Thành viên 3** (Giao diện `MIRA Guard Workspace UI04`: Live Triage Queue, Thẻ Tóm tắt AI 3 dòng & Đồ thị Mule Account) + **Thành viên 1** (Kênh đồng bộ Realtime Dual-Store).

---

## Task 1 — Kênh Đồng bộ Sự kiện Realtime Dual-Store (`Thành viên 1`)
**Spec ref:** UC-005 §4 Bước 2, §6 `EX-01`; Requirement chính §9 `NFR-03`.

- [ ] Xây dựng hook/store đồng bộ sự kiện `RISK_CASES` kết hợp Supabase Realtime và `BroadcastChannel` / Shared State (`EX-01`) để mọi ca `PENDING_HOLD` hoặc `PHISHING_REPORT` từ Phân hệ 1 đều truyền sang Phân hệ 2 trong `< 1 giây`.
- [ ] Khởi tạo sẵn 2 ca cảnh báo mẫu trong Seed Data (`PRE-2`) để màn hình Workspace có dữ liệu trực quan ngay khi mở trang.

## Task 2 — Giao diện Hàng đợi Cảnh báo `Live Triage Queue` (`Thành viên 3`)
**Spec ref:** UC-005 §4 Bước 1–2, §5 `AF-01`; Requirement chính §8 `UI04`.

- [ ] Xây dựng component `src/components/guard-workspace/LiveTriageQueue.tsx`: hiển thị danh sách ca cảnh báo theo thời gian thực, badge mức độ rủi ro (`CRITICAL` đỏ, `HIGH` cam), trạng thái (`WAITING` / `RESOLVED`) và hiệu ứng highlight khi có ca mới nhảy vào.

## Task 3 — Giao diện Tóm tắt Điều tra AI 3 dòng & Cảnh báo Mule Account (`Thành viên 3`)
**Spec ref:** UC-005 §4 Bước 3–4, §6 `EX-02`, §7 `RULE-15`.

- [ ] Xây dựng component `src/components/guard-workspace/AiCaseBriefCard.tsx` hiển thị rõ 3 dòng tóm tắt chuẩn nghiệp vụ (`RULE-15`): Độ lệch hành vi, Kịch bản nghi ngờ và Tình báo mạng lưới tài khoản đích.
- [ ] Xây dựng component `MuleAccountNetworkCard.tsx` trực quan hóa mối liên kết giữa tài khoản đích (`9988776655 - NGUYEN VAN HUNG`) với các ví nạn nhân khác trên hệ thống.

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1 & 3`)
**Spec ref:** UC-005 §10.

- [ ] Kiểm thử `AC-013`: Kích hoạt ca tạm giữ ở khung App MoMo bên trái $\rightarrow$ Thẻ cảnh báo mới xuất hiện ngay ở đầu `Live Triage Queue` bên phải trong `< 1 giây` không cần F5.
- [ ] Kiểm thử `AC-014`: Bấm vào ca cảnh báo của Cô Lan $\rightarrow$ Hiển thị đầy đủ 3 dòng tóm tắt AI, điểm 3 Trụ cột và sơ đồ Mule Account.
