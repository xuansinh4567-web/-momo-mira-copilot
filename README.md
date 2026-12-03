# MoMo MIRA — Trợ lý Thanh toán AI & Lá chắn Chống lừa đảo

> **Bài dự thi MoMo Tech Contest 2026 — Imagine the Future Workspace (Human Centered. AI Powered)**  
> **Đội thi:** Team VeryHuman (Mai Xuân Sinh · Nguyễn Duy Hoàng · Trần Bùi Đạt Thành)  
> **Chủ đề:** Chống lừa đảo · Trợ lý AI (Trợ lý thanh toán & tài chính) · An ninh mạng (Bảo mật AI & vận hành rủi ro)

**MoMo MIRA** phục vụ đồng thời **2 nhóm người dùng**:
1. **Người dùng cá nhân trên Ví MoMo (`/app`):** Kiểm tra người nhận và cảnh báo rủi ro ngay trong 10 giây trước nút **Xác nhận chuyển tiền** (tự động phát hiện mạo danh cơ quan/tổng đài, lệch tên chủ tài khoản, ví trung gian gom tiền, Blacklist SIMO; khóa chờ 15 giây; 0% báo nhầm trên 150 giao dịch hợp lệ), kết hợp **Trợ lý AI MIRA** hỗ trợ ra lệnh chuyển tiền tự nhiên (chat/giọng nói) và quét tin nhắn/đường link lừa đảo.
2. **Đội ngũ vận hành rủi ro Fintech (`/admin`):** Giám sát hồ sơ người nhận, tiếp nhận báo cáo lừa đảo cộng đồng từ Ví theo thời gian thực, cập nhật Blacklist/Whitelist đồng bộ ngược về `/app`, phân quyền RBAC 3 vai trò (`Security Admin`, `Risk Analyst`, `Support Agent`) và lưu Nhật ký Audit.

---

## 1. Hướng dẫn Cách chạy (Local, Docker & Kiểm thử)

### 1.1. Yêu cầu môi trường
* **Node.js** `>= 20` và **npm** `>= 10` (hoặc **Docker Desktop** nếu chạy qua Docker).

### 1.2. Cấu hình biến môi trường
Sao chép file mẫu `.env.example` thành `.env.local` (chạy local) hoặc `.env` (chạy Docker):

```bash
cp .env.example .env.local
```

Các biến chính trong `.env.example`:
* `GEMINI_API_KEY`: khóa Google Gemini API ở tầng server (tùy chọn — nếu bỏ trống hoặc `NEXT_PUBLIC_USE_MOCK=true`, hệ thống tự chạy bộ Smart Rule-Based Fallback `< 50ms`).
* `GEMINI_MODEL`: tên model Gemini (mặc định `gemini-3.5-flash-lite` hoặc `gemini-2.5-flash`).
* `NEXT_PUBLIC_USE_MOCK`: đặt `false` để gọi Gemini thật ở `/api/mira/chat`.
* `NEXT_PUBLIC_MIRA_DEBUG` / `MIRA_DEBUG_ENABLED`: mặc định `false` để ẩn bảng QA Debug `F1` ở production; đặt `true` khi cần kiểm thử nâng cao trên `/app`.

### 1.3. Chạy trực tiếp bằng Node.js
```bash
npm ci
npm run dev
```
Mở trình duyệt tại **http://localhost:3000**:
* **`/`**: Trang giới thiệu tổng quan sản phẩm (có nút **Dùng thử** và **Quản trị Admin ↗**).
* **`/app`**: Ứng dụng Ví MoMo giả lập (**không cần đăng nhập**). Vào **Chuyển tiền** để thử nhanh 6 tình huống mẫu, hoặc mở bong bóng **MIRA** để chat/nói/quét link.
* **`/admin`**: Trang Quản trị Rủi ro — bấm nút **Quản trị Admin ↗** ở góc trên phải `/app` (mở `/admin?f1=1` tự động đăng nhập) hoặc đăng nhập thủ công với Passcode mặc định `MIRA-ADMIN-2026`.

### 1.4. Chạy bằng Docker
```bash
docker compose up --build -d
```
* Mở **http://localhost:3000** (đổi cổng nếu 3000 đang bận: `MIRA_PORT=3002 docker compose up --build -d`).
* Xem log: `docker compose logs -f` · Dừng: `docker compose down`.

### 1.5. Lệnh kiểm tra chất lượng & kiểm thử tự động
```bash
npm run typecheck   # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run lint        # Kiểm tra ESLint
npm test            # Chạy toàn bộ 15 bộ test Vitest (103 test, gồm 300 kịch bản Risk Engine)
npm run build       # Build production Next.js
```

---

## 2. Công nghệ Sử dụng

| Lớp kiến trúc | Công nghệ / Giải pháp | Vai trò trong sản phẩm |
| :--- | :--- | :--- |
| **Full-Stack Framework** | Next.js `16.4.6` (App Router, Turbopack), React `19.3.0`, TypeScript `5` | Giao diện web và 10 REST API Routes (`/api/mira/*`, `/api/admin/*`) triển khai 1 khối trên Vercel |
| **Giao diện & Đồ họa** | Tailwind CSS `4.3.3`, Lucide Icons, Lottie Web | Tái hiện trải nghiệm Ví MoMo, màn hình cảnh báo và bảng điều phối Risk Ops |
| **Hybrid AI Core** | Google Gemini API (server-side) + Deterministic Risk Engine (TypeScript thuần) + RAG + Guardrails | Bộ luật xác định chấm điểm 0–100 (`< 10ms`, không ảo giác); Gemini API hiểu hội thoại tự nhiên & diễn giải bằng chứng kèm fallback `< 50ms` |
| **An ninh & Phân quyền** | Input/Output Guardrails, RBAC 3 vai trò, HMAC Session Cookie (`node:crypto`), Audit Log | Chống Prompt Injection/Jailbreak, che PII/API Key, vô hiệu hóa URL độc và kiểm soát quyền truy cập `/admin` |
| **Lưu trữ & Đồng bộ** | Dual-Store Sync (`localStorage` + `BroadcastChannel` + Server API) & SQL Schema (`supabase/`) | Đồng bộ 2 chiều thời gian thực giữa `/app` và `/admin` ngay cả trên môi trường serverless |
| **Kiểm thử & Đóng gói** | Vitest `3.2.7`, ESLint `9`, Docker (`output: "standalone"`), Vercel | Kiểm chứng tự động 300 kịch bản lừa đảo/hợp pháp, RBAC, Guardrails và đồng bộ 2 chiều |

---

## 3. Danh sách Tài sản có sẵn (Existing Assets)

Toàn bộ tài sản tĩnh và dữ liệu giả lập sử dụng trong dự án:
* **Phông chữ thương hiệu MoMo (`public/pitch/fonts/`):** `momo-trust-sans-*.woff2`, `momo-trust-display-*.woff2`, `momo-signature-*.woff2` (phục vụ nhận diện giao diện dự thi MoMo Tech Contest).
* **Biểu trưng & Hình ảnh giới thiệu (`public/pitch/`):**
  * Logo: `momo-logo.svg`, `logo-techday.svg`.
  * Ảnh chụp màn hình sản phẩm tự chụp từ ứng dụng: `home.jpg`, `confirm-police.jpg`, `confirm-safe.jpg`, `confirm-shipper.jpg`, `cooling-police.jpg`.
  * Ảnh chân dung thành viên đội thi: `team/member-1.png`, `team/member-2.png`, `team/member-3.png`.
  * Biểu tượng mặc định khung dự án Next.js: `public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`.
* **Dữ liệu giả lập & Đặc tả nghiệp vụ:**
  * Dữ liệu ví mẫu, danh bạ, hóa đơn và hồ sơ SIMO giả lập do đội tự biên soạn tại `src/data/mock-wallet.ts`, `src/lib/db/seed-data.ts` và `supabase/seed.sql` (hoàn toàn không chứa dữ liệu khách hàng thật hay giao dịch thật).
  * Tài liệu đặc tả kiến trúc, nghiệp vụ và HDSD 1 trang A4 tại thư mục `docs/`.

---

## 4. Danh sách Thư viện Mã nguồn mở (Open-Source Libraries)

Liệt kê đầy đủ theo `package.json`:

| Thư viện | Phiên bản | Giấy phép | Mục đích sử dụng |
| :--- | :--- | :--- | :--- |
| `next` | `16.4.6` | MIT | Framework React full-stack (App Router, API Routes, SSR/Static) |
| `react` / `react-dom` | `19.3.0` | MIT | Thư viện xây dựng giao diện người dùng |
| `tailwindcss` / `@tailwindcss/turbopack` | `4.3.3` | MIT | Utility-first CSS framework tích hợp Turbopack |
| `lucide-react` | `1.83.0` | ISC | Bộ icon vector cho Ví MoMo, cảnh báo và Admin Console |
| `lottie-web` | `5.13.0` | MIT | Hiển thị hoạt ảnh vector nhẹ trên giao diện |
| `clsx` | `2.1.1` | MIT | Ghép điều kiện class CSS |
| `tailwind-merge` | `3.7.1` | MIT | Hợp nhất class Tailwind không xung đột |
| `typescript` | `5.x` | Apache-2.0 | Kiểm tra kiểu tĩnh cho toàn bộ mã nguồn |
| `vitest` | `3.2.7` | MIT | Framework kiểm thử đơn vị và tích hợp |
| `eslint` / `eslint-config-next` | `9.x` / `16.4.6` | MIT | Kiểm tra chuẩn mã nguồn và quy tắc Next.js |
| `@types/node`, `@types/react`, `@types/react-dom` | `20` / `19` | MIT | Định nghĩa kiểu TypeScript cho Node.js và React |

---

## 5. Danh sách Công cụ AI đã dùng (AI Tools Used)

Đội thi khai báo minh bạch toàn bộ công cụ AI tham gia trong sản phẩm và quá trình phát triển:
1. **Google Gemini API (AI chạy trực tiếp trong sản phẩm — Runtime):**
   * Được tích hợp ở tầng server (`src/lib/mira/llm-adapter.ts`, gọi qua `/api/mira/chat` và `/api/mira/debug`) để xử lý hội thoại tự nhiên, phân tích/diễn giải ngữ cảnh lừa đảo và trả lời hỏi đáp cho Trợ lý MIRA (kết hợp lớp RAG nội bộ và Input/Output Guardrails).
2. **Google Antigravity IDE / AI Coding Agents (Hỗ trợ phát triển):**
   * Hỗ trợ chuẩn hóa tài liệu đặc tả nghiệp vụ/kiến trúc (`docs/`), hỗ trợ sinh và rà soát mã nguồn TypeScript/Next.js, viết bộ test tự động Vitest và tối ưu hóa tài liệu hướng dẫn sử dụng.
3. **Claude Code — Anthropic (Hỗ trợ phát triển):**
   * Hỗ trợ lập trình, rà soát mã nguồn, tái cấu trúc giao diện và kiểm thử các luồng nghiệp vụ của ứng dụng.
4. **ChatGPT / OpenAI GPT (Hỗ trợ nghiên cứu & nội dung):**
   * Hỗ trợ lên ý tưởng kịch bản chống lừa đảo thực tế tại Việt Nam, rà soát nội dung trình bày và tài liệu mô tả sản phẩm.

> Mọi quyết định kiến trúc, quy tắc chấm điểm rủi ro 3 trụ cột và kiểm thử nghiệm thu cuối cùng đều do thành viên đội thi trực tiếp thiết kế, rà soát và chịu trách nhiệm.
