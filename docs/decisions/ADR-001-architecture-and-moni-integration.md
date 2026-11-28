# ADR-001: Thay thế Trợ lý Moni bằng MoMo MIRA trên nền App MoMo với Kiến trúc Dual-View & Hybrid AI (Next.js Full-Stack)

## Trạng thái (Status)
**Accepted** (Đã thống nhất cho dự án MoMo Hackathon)

## Ngày (Date)
2026-11-28

## Bối cảnh (Context)
Đề bài **MoMo Hackathon: Imagine the Future Workspace (Human Centered. AI Powered)** đặt ra 3 yêu cầu cốt lõi:
1. Phải thể hiện được cách **AI thay đổi cách đội ngũ Fintech làm việc**, và qua đó thay đổi cách người dùng mua sắm, thanh toán, quản lý tài chính và tự bảo vệ mình trên không gian số.
2. Sản phẩm phải bao phủ ít nhất 1 trong 3 chủ đề (**Trợ lý AI, An ninh mạng, Chống lừa đảo**), trong đó AI là lõi tạo ra giá trị.
3. Sản phẩm phải chạy trực tuyến (Online) để Ban giám khảo (BGK) tự dùng thử ngay mà không phụ thuộc máy local, không gặp lỗi ngủ đông (Cold Start) hay yêu cầu đăng ký phức tạp.

Đội dự án cần đưa ra quyết định về:
* **Hình thái & Định vị thương hiệu sản phẩm:** Làm một ứng dụng ví mới hoàn toàn hay phát triển trực tiếp trên nền tảng giao diện **App MoMo** và thay thế trợ lý **Moni** hiện có bằng một định danh trợ lý AI thế hệ mới?
* **Kiến trúc hiển thị:** Làm sao để BGK thấy được cả giá trị cho người dùng cuối lẫn giá trị cho đội ngũ vận hành Fintech (Workspace)?
* **Kiến trúc AI & Triển khai:** Làm sao để vừa tính toán độ lệch hành vi chính xác, vừa phản hồi dưới 2 giây và không bao giờ bị lỗi định dạng hay lộ API Key?

---

## Quyết định (Decision)

### 1. Đặt sản phẩm trên nền App MoMo và thay thế Moni bằng "MoMo MIRA (MoMo Intelligent Risk & Assistant)"
Thay vì tạo một thương hiệu ví giả định xa lạ hoặc giữ tên Moni cũ vốn gắn liền với chatbot ghi chép thu chi thụ động, toàn bộ Phân hệ Người dùng được thiết kế bám sát giao diện **Siêu ứng dụng MoMo** với trợ lý thế hệ mới mang tên **MIRA**:
* **MIRA** vừa gần gũi để người dùng gọi tự nhiên (*"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành..."*), vừa thể hiện rõ năng lực cốt lõi: **Intelligent Risk & Assistant** (kết hợp Trợ lý Thanh toán Hành động và Lá chắn Rủi ro Chủ động).
* Chứng minh tính khả thi thương mại trực tiếp với Ban giám khảo MoMo: giải pháp có thể tích hợp ngay vào siêu ứng dụng MoMo hiện tại để thay thế hoàn toàn Moni.

### 2. Kiến trúc Giao diện Kép Đồng bộ Thời gian thực (Dual-View Split-Screen Web App)
Đặt **App MoMo & Trợ lý MIRA (Phân hệ 1 - Góc nhìn Khách hàng)** và **MIRA Guard Workspace (Phân hệ 2 - Góc nhìn Đội ngũ Fraud Ops & SecOps)** song song trên cùng một màn hình trình duyệt, đồng bộ 2 chiều qua **Supabase Realtime**:
* Khi MIRA phát hiện giao dịch rủi ro cao và kích hoạt **Tạm hoãn bảo vệ 15 phút**, ca cảnh báo lập tức xuất hiện bên bàn làm việc của nhân viên Fintech.
* Khi nhân viên Fintech bấm nút xử lý 1 chạm (`[Duyệt cho qua]` hoặc `[Chặn & Hoàn tiền + Blacklist]`), kết quả phản hồi tức thì về màn hình Ví MoMo của khách hàng trong dưới 1 giây.

### 3. Kiến trúc Hybrid AI Engine (Code Statistical Scorer + Gemini Structured Outputs)
* **Tầng 1 (Code TypeScript thuần / SQL):** Tính toán định lượng độ lệch chuẩn 30 ngày (`avg_tx_amount`, `max_historical_tx`, khung giờ hoạt động, tần suất nhận tiền của Mule Account, kiểm tra cấu trúc tên miền Typosquatting) trong `< 15ms`.
* **Tầng 2 (Google Gemini API với Structured Outputs / Function Calling):** Nhận danh sách cờ rủi ro (`Risk Flags`) và văn bản tự nhiên để bóc tách lệnh thanh toán, suy luận kịch bản thao túng tâm lý, sinh 3 câu hỏi phản biện cá nhân hóa cho khách hàng và viết báo cáo tóm tắt 3 dòng cho nhân viên vận hành.

### 4. Triển khai Full-Stack Serverless (Next.js App Router trên Vercel + Supabase)
* Gộp Frontend và Backend API Routes (`/api/mira/*`, `/api/risk/*`, `/api/ops/*`) vào cùng một khối triển khai **Next.js (TypeScript + Tailwind CSS)** trên **Vercel** kết hợp **Supabase PostgreSQL & Realtime**.
* Giấu toàn bộ `GEMINI_API_KEY` ở tầng Server Route Handlers, loại bỏ hoàn toàn tình trạng ngủ đông (Cold Start 30–50 giây) thường gặp khi tách Backend riêng trên các dịch vụ Free Tier.

---

## Các Phương án Thay thế Đã Cân nhắc (Alternatives Considered)

### Phương án A: Chỉ làm Chatbot Trợ lý Tài chính & Kiểm tra Lừa đảo đơn lẻ (Single-View Chatbot)
* **Ưu điểm:** Code rất nhanh, giao diện đơn giản.
* **Nhược điểm:** Bỏ sót từ khóa quan trọng nhất của đề bài là **"Imagine the Future Workspace"** (không thể hiện được AI giúp đội ngũ Fintech làm việc khác đi như thế nào) và khó nổi bật giữa hàng trăm đội thi cùng làm chatbot.
* **Kết luận:** **Loại bỏ.**

### Phương án B: Dùng LLM (Gemini) để tính toán toàn bộ thống kê lịch sử 30 ngày
* **Ưu điểm:** Không cần viết hàm tính toán thống kê trong code.
* **Nhược điểm:** Tốn token, độ trễ cao (4–8 giây), và LLM dễ tính sai số học (hallucination khi cộng trừ hạn mức ngân sách hoặc tính tỷ lệ % lệch chuẩn).
* **Kết luận:** **Loại bỏ.** Bắt buộc dùng kiến trúc Hybrid (Code làm toán, AI làm ngôn ngữ & suy luận).

### Phương án C: Tách rời Frontend trên Vercel và Backend riêng trên Render/Railway Free Tier
* **Ưu điểm:** Tách biệt hoàn toàn 2 repo Frontend và Backend.
* **Nhược điểm:** Dịch vụ Free Tier của Render/Railway tự động sleep sau 15 phút không có truy cập; khi BGK bấm vào link chấm bài, request đầu tiên có thể treo 40–60 giây hoặc lỗi CORS.
* **Kết luận:** **Chốt kiến trúc Next.js Full-Stack hợp nhất trên Vercel** kèm tầng Smart Fallback.

---

## Hệ quả & Lợi ích (Consequences)
1. **Đối với Ban giám khảo:** Trải nghiệm mượt mà 100% với thanh chọn nhanh 3 Persona (*Minh, Lan, Hoàng*) và 4 nút kịch bản mẫu 1-Click; thấy ngay sự phối hợp nhịp nhàng giữa **Trợ lý MIRA trên điện thoại** và **Bàn làm việc MIRA Guard Workspace của Chuyên viên An ninh MoMo**.
2. **Đối với Đội phát triển:** 5 mô-đun trong `02-CAPABILITY-MAP-AND-SPEC.md` có hợp đồng dữ liệu JSON rõ ràng, giúp các thành viên làm Frontend, Backend/Data và AI Prompting có thể code song song trên cùng 1 repo Next.js mà không bị chờ nhau.
