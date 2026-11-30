# ADR-001: Kiến Trúc MoMo MIRA V2.2 — Bảo Vệ Người Dùng Cá Nhân Bằng AI Tự Động Hóa Tầng Ngầm

- **Trạng thái:** Đã phê duyệt (Chính thức trên nhánh `main`)
- **Ngày cập nhật:** 30/11/2026

## 1. Bối Cảnh Quyết Định

Trong phiên bản thử nghiệm đầu tiên (V1), hệ thống chấm điểm dựa trên thói quen giờ giấc/tỷ lệ rút ví của người gửi và đẩy giao dịch rủi ro cao sang trạng thái treo 15 phút chờ nhân viên vận hành duyệt tay. Qua kiểm thử thực nghiệm quy mô lớn, kiến trúc V1 bộc lộ hai hạn chế lớn đối với sản phẩm Ví điện tử đại chúng:
1. Phạt nhầm tới 28% giao dịch mua sắm ban đêm hoặc tự chuyển tiền ngân hàng chính chủ.
2. Treo tiền chờ nhân viên con người duyệt tay gây nghẽn vận hành ở quy mô hàng chục triệu người dùng.

## 2. Quyết Định Kiến Trúc (V2.2 Hardened)

1. **Tập trung 100% vào Người dùng Cá nhân trên Siêu ứng dụng MoMo:**
   Loại bỏ hoàn toàn màn hình duyệt tay của nhân viên Fraud Ops, trạng thái treo tiền 15 phút (`PENDING_HOLD`), và tính năng quản lý ngân sách chi tiêu cá nhân ngoài phạm vi chống gian lận.
2. **Thuật toán Receiver-Centric & Impersonation Engine (`src/lib/risk-engine/receiver-centric.ts`):**
   Chấm điểm trong `<= 10ms` dựa trên dữ liệu khách quan của tài khoản thụ hưởng (`On-Us` vs `Off-Us` NAPAS/SIMO), đối chiếu tên thụ hưởng chính thức (`Confirmation of Payee`), nhận diện giả mạo song ngữ có dấu/không dấu, giải mã văn bản lách luật, miễn trừ tên khai sinh hợp pháp, quét cấu trúc URL độc hại, và bảo vệ chống chiếm đoạt tài khoản quen (`Trusted ATO`).
3. **Miễn dịch Cộng đồng Tự động (`Automated AI Crowd-Immunity`):**
   Thay thế hàng đợi duyệt tay bằng vòng lặp phản hồi tự động ở Backend: mỗi lượt người dùng bấm báo cáo lừa đảo sẽ cập nhật tức thì tín hiệu rủi ro của tài khoản thụ hưởng để bảo vệ các nạn nhân kế tiếp trong vài giây.

## 3. Hệ Quả & Bảo Chứng Chất Lượng

- Trải nghiệm giao dịch hợp pháp mượt mà tuyệt đối (`150/150` ca hợp pháp đi qua `0` giây, `0%` cảnh báo nhầm).
- Độ phủ phát hiện lừa đảo đạt `150/150` ca (`100%`) trên cả 3 bộ kiểm thử độc lập (`300` kịch bản trong `tests/`).
