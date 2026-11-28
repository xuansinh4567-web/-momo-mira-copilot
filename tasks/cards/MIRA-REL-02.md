# MIRA-REL-02 — HDSD 1 trang A4 PDF, Slide <= 10 trang PDF & Video <= 3 phút MP4

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 3 (`main` — `docs/pitch/*`)
- **Ánh xạ:** `Task 10` (`tasks/todo.md`), `subject.md` (Thành phần bài nộp)
- **Phụ thuộc:** `MIRA-REL-01`

## Tài liệu Tham chiếu
- `../subject.md`
- `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§14.2)
- `docs/01-TAI-LIEU-NGHIEP-VU-PRD.md`

## File Sở hữu / Được phép Sửa
- `docs/pitch/*`

## Yêu cầu Triển khai
1. **Tài liệu HDSD (`<= 1` trang A4, PDF):**
   - Đặt link sản phẩm trực tuyến trên Vercel nổi bật ở đầu trang.
   - Hướng dẫn Ban giám khảo dùng `Judge's Zero-Friction Bar` (3 Persona + 4 kịch bản 1-Click + test nhập liệu tự do), không cần tạo tài khoản.
2. **Slide Mô tả (`<= 10` trang, PDF):**
   - Nêu rõ bài toán, **đối tượng người dùng kép** (Khách hàng Ví MoMo & Đội ngũ Fraud Ops/SecOps), giải pháp **Quy tắc Giao thoa 3 Trụ cột** (không nghe lén cuộc gọi, không chặn nhầm giao dịch Second-hand) và kiến trúc Dual-View Hybrid AI.
   - Rà soát kỹ lỗi chính tả/số liệu trước khi xuất PDF (vì slide không được sửa sau khi nộp cho vòng chung kết).
3. **Video Giới thiệu (`<= 3` phút, MP4):**
   - Quay trực tiếp màn hình sản phẩm đang chạy thật trên link Vercel (không dùng slide tĩnh), đi qua đủ 4 luồng nghiệp vụ + đồng bộ ngược `< 1 giây`, tổng thời lượng `< 03:00`.

## Tiêu chí Nghiệm thu
- [ ] Đủ 3 file đúng định dạng & giới hạn (`A4 <= 1 trang PDF`, `Slide <= 10 trang PDF`, `Video <= 3 phút MP4`).
- [ ] Khớp hoàn toàn link sản phẩm và thông số với bản Vercel live tại `MIRA-REL-01`.
