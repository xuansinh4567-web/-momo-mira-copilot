# 🛡️ MoMo MIRA: Intelligent Risk & Agentic Co-Pilot
> **Bài dự thi MoMo Hackathon — Imagine the Future Workspace (Human Centered. AI Powered)**  
> *Thay thế trợ lý Moni truyền thống trên nền **Siêu ứng dụng MoMo** bằng **MIRA (MoMo Intelligent Risk & Assistant)** — Trợ lý Thanh toán Hành động & Lá chắn Chống lừa đảo chủ động, kết nối trực tiếp thời gian thực với Bàn làm việc AI của Đội ngũ Vận hành Rủi ro (**MIRA Guard Workspace**).*

---

## 📚 1. Bộ Tài liệu Nghiệp vụ & Kỹ thuật (Dành cho Đồng đội Đọc hiểu Nhanh)

Dự án được xây dựng theo bộ quy chuẩn **Spec-Driven Development (`addyosmani/agent-skills`)** và **Superpowers Design Workflow (`obra/superpowers`)**. Toàn bộ thành viên trong đội chỉ cần đọc 3 tài liệu dưới đây theo thứ tự để nắm trọn vẹn bài toán trong 10 phút:

1. 📄 **[01. Tài liệu Nghiệp vụ & Đặc tả Sản phẩm (PRD)](docs/01-TAI-LIEU-NGHIEP-VU-PRD.md)**
   * Giải thích **vì sao chúng ta xây dựng trợ lý MIRA thay thế Moni ngay trên nền App MoMo** kết hợp với bàn làm việc **MIRA Guard Workspace**.
   * Chân dung **3 Hồ sơ Người dùng Mẫu (Bạn Minh, Cô Lan, Anh Hoàng)** giải bài toán Cold Start cho Ban giám khảo.
   * Chi tiết **4 Luồng Nghiệp vụ Cốt lõi** (bao phủ trọn vẹn cả 3 chủ đề: *Trợ lý AI, Chống lừa đảo, An ninh mạng*) kèm sơ đồ luồng dữ liệu.
2. 🧩 **[02. Bản đồ Mô-đun & Đặc tả Kỹ thuật Hybrid AI (Capability Map & Spec)](docs/02-CAPABILITY-MAP-AND-SPEC.md)**
   * Chốt kiến trúc **Next.js Full-Stack (App Router + TypeScript + Tailwind CSS + Supabase + Google Gemini API)** triển khai 1 khối trên Vercel.
   * Phân rã hệ thống thành **5 mô-đun độc lập** để chia việc cho các thành viên trong nhóm.
   * Thiết kế cơ sở dữ liệu 4 bảng (`PERSONAS`, `BUDGETS`, `TRANSACTIONS`, `RISK_CASES`).
   * Công thức chấm điểm rủi ro lai (**Tầng 1: Thuật toán Thống kê Code thuần** + **Tầng 2: Gemini Structured Output JSON Schemas**).
3. 🏛️ **[03. Hồ sơ Quyết định Kiến trúc (ADR-001)](docs/decisions/ADR-001-architecture-and-moni-integration.md)**
   * Lý giải các quyết định chiến lược: Thay thế Moni bằng MIRA, kiến trúc Dual-View Split-Screen, Hybrid AI Engine và triển khai Next.js Full-Stack chống Cold Start khi Ban giám khảo chấm bài.
4. 🗺️ **[04. Kế hoạch Triển khai & Nhánh Git cho 3 Thành viên (`tasks/plan.md`)](tasks/plan.md)**
   * Quy ước chia nhánh Git (`feat/backend-ai-risk`, `feat/momo-user-app`, `feat/guard-workspace`) và thư mục riêng cho từng người để code song song không bao giờ bị đụng code (Merge Conflict).
5. ✅ **[05. Checklist 10 Đầu việc Chi tiết (`tasks/todo.md`)](tasks/todo.md)**
   * Danh sách 10 Task cụ thể kèm tiêu chí nghiệm thu rõ ràng cho từng thành viên.

---

## 🎯 2. Tóm tắt Ý tưởng Cốt lõi trong 60 Giây (Elevator Pitch cho Cả Đội)

* **Điểm đau (Pain Point):**
  1. Ở phía **Người dùng MoMo**: Trợ lý **Moni** cũ mới dừng ở mức hỏi đáp thu chi thụ động; trong khi đó, khi người dùng bị kẻ gian (giả danh Công an, Ngân hàng, Tuyển CTV) thao túng tâm lý qua điện thoại, mọi lớp bảo mật OTP hay Sinh trắc học đều vô hiệu vì chính nạn nhân tự tay bấm chuyển tiền.
  2. Ở phía **Đội ngũ Vận hành Rủi ro Fintech (Fraud Ops & SecOps)**: Khi có giao dịch bất thường, nhân viên phải tra cứu hàng chục bảng log rời rạc mất nhiều phút — quá muộn để giữ lại tiền cho khách hàng.
* **Giải pháp của đội (`MoMo MIRA & MIRA Guard Workspace`):**
  * **Bên trái màn hình (App MoMo & Trợ lý AI MIRA):**
    * **Trợ lý Thanh toán & Ngân sách Hành động:** Gõ câu tự nhiên *"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành..."* $\rightarrow$ MIRA tự kiểm tra ngân sách ăn uống trong tháng, cảnh báo nếu vượt hạn mức và lập sẵn thẻ chuyển tiền 1 chạm.
    * **Lá chắn Hành vi & Phản biện Tâm lý 30 giây:** Khi phát hiện giao dịch lệch chuẩn 30 ngày (VD: Cô Lan 52 tuổi đang nghe điện thoại lạ mà chuyển gấp 15 triệu — gấp 45 lần bình thường), MIRA bật hộp thoại **Phản biện Tâm lý 30 giây** với 3 câu hỏi bóc trần kịch bản giả danh Công an, đồng thời kích hoạt **Tạm giữ Bảo vệ 15 phút**.
    * **Máy quét Tin nhắn & Link Giả mạo:** Dán tin nhắn SMS/Zalo dụ cập nhật sinh trắc học vào khung chat MIRA $\rightarrow$ AI bóc tách tên miền giả mạo (`momo-xacthuc-nhanh.com`) và kiểm tra chéo số tài khoản nhận với danh sách tài khoản rửa tiền (Mule Account).
  * **Bên phải màn hình (MIRA Guard Workspace cho Đội ngũ Fintech):**
    * Nhận cảnh báo **Realtime (< 1 giây)** từ ví Cô Lan.
    * AI tự động tóm tắt hồ sơ điều tra thành **3 dòng ngắn gọn** (Lý do lệch chuẩn + Kịch bản nghi ngờ + Cảnh báo tài khoản nhận đang gom tiền từ nhiều nạn nhân) giúp chuyên viên ra quyết định trong **10 giây**.
    * Chuyên viên bấm **`[🛡️ Chặn, Hoàn tiền & Blacklist]`** $\rightarrow$ Màn hình App MoMo của Cô Lan bên trái lập tức nhảy thông báo đã chặn giao dịch và giữ an toàn `15.000.000đ`.

---

## 🛠️ 3. Tech Stack Chính thức của Đội

* **Framework Full-Stack:** **Next.js (App Router, TypeScript)** — Gộp cả giao diện Dual-View và Backend API Routes (`/api/mira/*`, `/api/risk/*`, `/api/ops/*`) vào chung 1 repo, deploy trên **Vercel** (tốc độ phản hồi `< 2s`, không bao giờ bị ngủ đông server).
* **UI & Styling:** **Tailwind CSS + Shadcn UI + Lucide Icons** — Tái hiện chuẩn giao diện Siêu ứng dụng MoMo (`#A50064` / `#D82D8B`) bên trái và giao diện Dark Mode Security Center bên phải.
* **Database & Realtime Bus:** **Supabase (PostgreSQL + Supabase Realtime)** — Đồng bộ tức thì 2 chiều giữa Ví người dùng và Bàn làm việc Fintech Ops.
* **AI Core:** **Google Gemini API (`gemini-2.5-flash`)** với **Structured Outputs (JSON Schema) & Function Calling** đặt hoàn toàn ở phía Server Next.js, kèm cơ chế **Smart Fallback** đảm bảo uptime 100%.

---

## 👥 4. Phân công Công việc Tối ưu cho Đội 3 Thành viên (3-Person Hackathon Squad)

Dựa trên Bản đồ Mô-đun trong [02-CAPABILITY-MAP-AND-SPEC.md](docs/02-CAPABILITY-MAP-AND-SPEC.md), khối lượng công việc được chia đều và độc lập cho **3 thành viên** để code song song không bị chồng chéo:

| Thành viên | Vai trò chính | Mô-đun phụ trách | Đầu việc cụ thể |
| :--- | :--- | :--- | :--- |
| **Thành viên 1** | **AI, Risk Engine & Data Lead** | `persona-and-db` + `hybrid-risk-engine` + `mira-agent-copilot` | • Thiết lập Supabase DB & dữ liệu mẫu 30 ngày cho 3 Persona (*Minh, Lan, Hoàng*).<br>• Viết thuật toán tính điểm lệch chuẩn hành vi (Tầng 1) & bộ quét tên miền Phishing.<br>• Xây dựng các API Routes (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`) tích hợp **Gemini Structured Outputs** + cơ chế Smart Fallback. |
| **Thành viên 2** | **Frontend Lead (App MoMo & MIRA UI)** | `momo-user-app-ui` | • Dựng khung giả lập **Siêu ứng dụng MoMo** chuẩn nhận diện thương hiệu (`#A50064`).<br>• Thiết kế Thẻ Hồ sơ Hành vi 30 ngày, Khung chat **Trợ lý MIRA**, Thẻ Phiếu chuyển tiền 1 chạm.<br>• Dựng **Hộp thoại Phản biện Tâm lý 30 giây** và màn hình nhận kết quả bảo vệ/hoàn tiền Realtime. |
| **Thành viên 3** | **Frontend (Guard Workspace) & Pitching Lead** | `fintech-ops-workspace` + Judge Bar + Hồ sơ nộp bài | • Dựng bàn làm việc **MIRA Guard Workspace** (Hàng đợi cảnh báo Realtime, Tóm tắt AI 3 dòng, Đồ thị Mule Account, 3 nút quyết định 1 chạm).<br>• Dựng thanh **Judge's Zero-Friction Bar** (chuyển nhanh Persona & 4 nút Kịch bản Test 1-Click).<br>• Phụ trách xuất **Slide 10 trang PDF**, **HDSD 1 trang A4 PDF** và quay **Video Demo 3 phút**. |

---

## 📦 5. Checklist 4 Thành phần Bài nộp theo Quy định Ban Tổ Chức

- [ ] **1. Sản phẩm chạy trực tuyến + Hướng dẫn sử dụng (Tối đa 1 trang A4 PDF):** Chứa đường link Web App chạy thật trên Vercel, hướng dẫn bấm 4 nút Kịch bản Test 1-Click (không cần tài khoản đăng nhập).
- [ ] **2. Mã nguồn (`.zip` + `README.md`):** Chứa toàn bộ source code Next.js, đã xóa `.env` thật (chỉ giữ `.env.example`), khai báo rõ cách chạy, kiến trúc hệ thống, danh sách thư viện mã nguồn mở và công cụ AI đã sử dụng (Google Gemini API, Antigravity IDE).
- [ ] **3. Tài liệu mô tả (Slide tối đa 10 trang PDF):** Nêu rõ vấn đề, đối tượng người dùng (Khách hàng MoMo + Đội ngũ Vận hành Rủi ro Fintech), kiến trúc Hybrid AI của **MoMo MIRA & MIRA Guard Workspace** (dùng luôn cho Vòng Chung Kết).
- [ ] **4. Video giới thiệu (Tối đa 3 phút MP4):** Quay trực tiếp màn hình Split-Screen đang chạy thật cả 4 luồng nghiệp vụ.
