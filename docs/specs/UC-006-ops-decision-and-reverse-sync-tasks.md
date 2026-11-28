# Implementation Tasks — UC-006: Quyết định Xử lý 1 Chạm & Đồng bộ Hoàn tiền Ngược về Ví MoMo

**Spec:** [UC-006-ops-decision-and-reverse-sync.md](./UC-006-ops-decision-and-reverse-sync.md)  
**FR:** `FR-15`  
**Phân công trong đội 3 người:** **Thành viên 1** (API `/api/ops/decision` & Xử lý Hoàn tiền/Blacklist) + **Thành viên 3** (Cụm 3 nút hành động 1 chạm trên Workspace) + **Thành viên 2** (Màn hình nhận phản hồi Hoàn tiền Realtime trên App MoMo).

---

## Task 1 — API `/api/ops/decision` & Đảm bảo Toàn vẹn Số dư (`Thành viên 1`)
**Spec ref:** UC-006 §4 Bước 2–3, §6 `EX-01`, §7 `RULE-08`, `RULE-09`, `RULE-12`.

- [ ] Xây dựng route handler `src/app/api/ops/decision/route.ts`:
  - Kiểm tra `RULE-12` (`EX-01`): chỉ xử lý khi `RiskCase.ops_decision == "WAITING"`.
  - Nếu `BLOCKED_AND_REFUNDED` hoặc `BLACKLISTED`: hoàn trả 100% số tiền đang phong tỏa về `persona.wallet_balance` (`RULE-08`), cập nhật `Transaction.status = "BLOCKED_REFUNDED"` và cộng số tiền vào chỉ số `Protected Funds`.
  - Nếu `BLACKLISTED`: đổi trạng thái `MuleAccountIntel` của STK đích sang `"BLACKLISTED"` (`RULE-09`).
  - Nếu `APPROVED`: chuyển `Transaction.status = "APPROVED_BY_OPS"` và cộng số tiền vào `current_spent` của danh mục ngân sách.
  - Ghi bản ghi `AuditLog`.

## Task 2 — Giao diện Cụm 3 Nút Quyết định 1 Chạm trên Workspace (`Thành viên 3`)
**Spec ref:** UC-006 §4 Bước 1, 4; Requirement chính §8 `UI04`.

- [ ] Xây dựng component `src/components/guard-workspace/OpsActionButtons.tsx` gồm 3 nút:
  - `[✅ Duyệt cho qua (False Positive)]`
  - `[🛡️ Chặn & Hoàn tiền Bảo vệ]`
  - `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]`
- [ ] Khóa nút (`disabled`) ngay khi bấm và hiển thị badge trạng thái đã xử lý cùng lịch sử `AuditLog` sau khi hoàn tất.

## Task 3 — Giao diện Nhận Phản hồi Bảo vệ / Hoàn tiền Tức thì trên App MoMo (`Thành viên 2`)
**Spec ref:** UC-006 §4 Bước 4, §5 `AF-02`.

- [ ] Lắng nghe sự kiện `OPS_DECISION_RESOLVED` trên khung App MoMo (`UI02`):
  - Khi nhận kết quả `BLOCKED_AND_REFUNDED` / `BLACKLISTED`: tự động đóng màn hình chờ `PENDING_HOLD`, bật Banner Bảo vệ Thành công hiển thị số dư ví của Cô Lan đã được khôi phục nguyên vẹn `18.500.000đ` kèm lý do từ Trung tâm An ninh MoMo.
  - Khi nhận kết quả `APPROVED`: hiển thị biên lai chuyển tiền thành công.

## Task 4 — Kiểm thử Nghiệm thu (`Thành viên 1, 2 & 3`)
**Spec ref:** UC-006 §10.

- [ ] Kiểm thử `AC-015`: Bấm `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]` ở nửa phải $\rightarrow$ Trong `< 1 giây`, màn hình Ví của Cô Lan bên trái hiện thông báo hoàn tiền đủ `18.500.000đ`; thử chuyển lại cho STK `9988776655` thấy bị chặn ngay từ Bước 1 (`RULE-09`).
- [ ] Kiểm thử `AC-016`: Bấm `[✅ Duyệt cho qua]` $\rightarrow$ Màn hình Ví bên trái báo giao dịch đã được xác minh và hoàn tất.
