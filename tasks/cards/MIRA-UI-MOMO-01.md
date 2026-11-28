# MIRA-UI-MOMO-01 — Giao diện App MoMo, Chat MIRA & Thẻ Phishing An toàn

- **Trạng thái:** `[ ]` Ready *(Cần `MIRA-API-01` khi chuyển `NEXT_PUBLIC_USE_MOCK=false`)*
- **Phụ trách / Mô-đun:** Thành viên 2 (`main` — `src/components/wallet/*`, `src/components/momo-app/*`)
- **Ánh xạ:** `Task 5` (`tasks/todo.md`), `UC-002` (`AC-004..006`), `UC-004` (`AC-011..012`), `NFR-05`, `NFR-06`
- **Phụ thuộc:** `MIRA-API-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts`
- `src/components/momo-app/MomoPhoneShell.tsx`
- `docs/specs/UC-002-agentic-payment-and-budget.md`
- `docs/specs/UC-004-scan-phishing-and-mule.md`

## File Sở hữu / Được phép Sửa
- `src/components/momo-app/*`

## Yêu cầu Triển khai
1. Tách hoặc hoàn thiện các module trong `src/components/momo-app/` (giữ màu thương hiệu MoMo `#A50064` / `#D82D8B`):
   - Thẻ Hồ sơ Hành vi 30 ngày (`BehavioralProfileCard`): hiển thị số dư ví, `held_balance` (nếu có), `avg_tx_amount`, `max_historical_tx`, `active_hours_range` và tiến độ ngân sách tháng.
   - Khung chat MIRA: gửi tin nhắn tiếng Việt tự do tới `POST /api/mira/chat` (khi `NEXT_PUBLIC_USE_MOCK=false`), hiển thị **Thẻ Phiếu Chuyển Tiền 1 chạm** với thanh cảnh báo ngân sách màu vàng dịu khi vượt hạn mức (`AC-004`).
   - Thẻ Cảnh báo Phishing (`AC-011`, `AC-012`): render **tất cả URL đáng ngờ bằng thẻ `<code>` văn bản tĩnh** (tuyệt đối không render `<a>`), hiển thị thông tin Mule Account và nút `[🚨 Báo cáo lên Trung tâm An ninh MIRA]` gọi `POST /api/mira/report-phishing`.
2. Áp dụng trạng thái `disabled + loading` trên các nút gửi/xác nhận để chống bấm lặp (`NFR-05`).

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` pass `0` lỗi.
- [ ] Kiểm tra bằng code/test không tồn tại thẻ `<a href=...>` bọc `detected_urls` (`RULE-10`, `NFR-06`).
- [ ] Xuất hướng dẫn test tay trên khung MoMo trái: chat chuyển `200k` cho Đạt Thành (`AC-004`, `AC-005`), chat quá số dư (`AC-006`), dán SMS lừa đảo sinh trắc học (`AC-011`, `AC-012`).
