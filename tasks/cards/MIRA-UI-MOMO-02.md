# MIRA-UI-MOMO-02 — Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime

- **Trạng thái:** `[ ]` Ready *(Cần `MIRA-API-02`)*
- **Phụ trách / Mô-đun:** Thành viên 2 (`main` — `src/components/momo-app/*`)
- **Ánh xạ:** `Task 6` (`tasks/todo.md`), `UC-003` (`AC-007..010`), `UC-006` (`AC-015..016`)
- **Phụ thuộc:** `MIRA-API-02`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `src/components/momo-app/WakeUpPromptModal.tsx`
- `src/components/momo-app/MomoPhoneShell.tsx`
- `docs/specs/UC-003-behavioral-shield-and-wakeup.md`
- `docs/specs/UC-006-ops-decision-and-reverse-sync.md`

## File Sở hữu / Được phép Sửa
- `src/components/momo-app/*`

## Yêu cầu Triển khai
1. Hoàn thiện `WakeUpPromptModal.tsx` (`UI03`):
   - Đồng hồ đếm ngược 30 giây trực quan (`tabular-nums`), hiển thị phân rã 3 Trụ cột (`sender`, `context`, `receiver`).
   - Hiển thị 2–3 câu hỏi chẩn đoán với nút chọn `[Có]` / `[Không]`.
   - Gọi `POST /api/risk/confirm-wakeup`: cho đi qua nếu mức `65–79` và chọn `[Không bị ai ép buộc]` (`AC-009`), chuyển sang `PENDING_HOLD` nếu `>= 80` hoặc chọn `[Có]` (`AC-010`), hủy ngay nếu chọn `[🛡️ Dừng lại & Hủy giao dịch ngay]`.
2. Hiển thị nhãn thông tin an tâm cho nhánh `NOTICE (35–64đ)` (VD: mua máy ảnh Second-hand `6tr`, đi qua trong 1 giây không bật popup 30s — `AC-007`).
3. Màn hình/Banner trạng thái `PENDING_HOLD` và **đồng bộ ngược tức thì (`< 1s`)**: ngay khi `RiskCase` chuyển sang `APPROVED`, `BLOCKED_AND_REFUNDED` hoặc `BLACKLISTED`, cập nhật ngay số dư khả dụng và banner xác nhận bảo vệ/hoàn tiền trên màn hình MoMo (`AC-015`, `AC-016`).

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` pass `0` lỗi.
- [ ] Verify nút `[Xác nhận chuyển]` & nút trong modal có debounce/loading (`NFR-05`).
- [ ] Xuất hướng dẫn test tay các luồng `AC-007`, `AC-008`, `AC-009`, `AC-010`, `AC-015`, `AC-016`.
