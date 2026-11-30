# Danh Mục Use Cases Chính Thức — MoMo MIRA V2.2

Hệ thống **MoMo MIRA V2.2** tập trung chuyên sâu vào bảo vệ **Người dùng cá nhân trên Siêu ứng dụng MoMo** thông qua 4 Use Cases cốt lõi:

| Mã UC | Tên Use Case | Mô-đun Thực Thi Chính | Kiểm Thử Tự Động |
| :--- | :--- | :--- | :--- |
| **UC-001** | **Giao dịch Ví MoMo & Luồng Xanh 0 Giây (`Fast-Pass`)** — Đảm bảo 100% giao dịch danh bạ tin cậy, pháp nhân chuẩn, tiểu thương lâu năm và tự chuyển chính chủ diễn ra mượt mà không báo nhầm (kể cả ban đêm hay rút toàn bộ ví). | `src/components/wallet/*`, `src/lib/risk-engine/receiver-centric.ts` | `tests/risk-engine/receiver-centric-300.test.ts` (`150/150` ca hợp pháp) |
| **UC-002** | **Khiên AI Xác Thực Thụ Hưởng & Chống Giả Mạo Trước Khi Mất Tiền (`Pre-Transfer Shield`)** — Đối chiếu tên chủ TK chính thức NAPAS/MoMo (`CoP`), bắt mạo danh cơ quan/doanh nghiệp có dấu & không dấu, giải mã chữ lách luật, phát hiện ví Mule gom-rút và khóa bình tĩnh 15 giây ở mức nguy hiểm cao. | `src/lib/risk-engine/receiver-centric.ts`, `src/components/wallet/WalletFlowModal.tsx` | `tests/risk-engine/receiver-centric-300.test.ts` (`150/150` ca lừa đảo) |
| **UC-003** | **Trợ Lý MIRA Quét Link Độc Hại & Tin Nhắn Thao Túng (`Phishing & Structural URL Scanner`)** — Phát hiện link giả mạo thương hiệu, thủ thuật `@` userinfo, Punycode `xn--`, IP trần, tệp `.apk` và STK cảnh báo ngay trong khung chat AI MIRA. | `src/lib/risk-engine/phishing-scanner.ts`, `src/components/wallet/MiraChatModal.tsx` | `tests/risk-engine/phishing-scanner.test.ts` |
| **UC-004** | **Miễn Dịch Cộng Đồng Tự Động (`Automated AI Crowd-Immunity`)** — Khi người dùng bấm *"Hủy & Báo cáo lừa đảo"*, hệ thống tự động nâng mức rủi ro của tài khoản thụ hưởng để bảo vệ tức thì những người dùng tiếp theo. | `src/lib/risk-engine/wallet-adapter.ts`, `src/components/wallet/WalletFlowModal.tsx` | `tests/risk-engine/wallet-adapter.test.ts` |
