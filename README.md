# 🛡️ MoMo MIRA — Intelligent Risk & Agentic Co-Pilot
> **Bài dự thi MoMo Hackathon — Imagine the Future Workspace (Human Centered. AI Powered)**  
> *Thay thế trợ lý Moni truyền thống trên nền **Siêu ứng dụng MoMo** bằng **MIRA (MoMo Intelligent Risk & Assistant)** — Trợ lý Thanh toán Hành động & Lá chắn Chống lừa đảo chủ động theo Quy tắc 3 Trụ cột, kết nối trực tiếp thời gian thực với Bàn làm việc AI của Đội ngũ Vận hành Rủi ro (**MIRA Guard Workspace**).*

---

## 🚀 Chạy nhanh bằng Docker

Cần Docker Desktop đang chạy. Từ thư mục gốc repo:

```bash
docker compose up --build -d
```

Mở **http://localhost:3000**. Đổi cổng nếu 3000 đã bận: `MIRA_PORT=3002 docker compose up --build -d` (PowerShell: `$env:MIRA_PORT=3002; docker compose up --build -d`).

- Xem log: `docker compose logs -f`
- Dừng: `docker compose down`
- Biến môi trường server-side (Gemini, Supabase) đọc từ file `.env` nếu có (copy từ `.env.example`). File `.env` không bao giờ được copy vào image.
- Biến `NEXT_PUBLIC_*` được nhúng lúc build, nên đổi các biến này thì phải build lại.

Kịch bản test nhanh: mở **Chuyển tiền**, bấm `Test Mule` / `Test Người lạ` / `Test Blacklist` để xem popup cảnh báo của MIRA.

Chạy không cần Docker: `npm ci && npm run dev` (http://localhost:3000).

---

## 📚 1. Bộ Tài liệu Yêu cầu Sản phẩm & Đặc tả Nghiệp vụ (Chuẩn `srs-agent` / `ba-skills`)

Bộ tài liệu nghiệp vụ của dự án được chuẩn hóa và tự kiểm tra logic theo phương pháp **[srs-agent](https://github.com/phong-baruby/ba-skills/blob/f26e0874f5bcf6e31d26044134cc4a562cb4fadf/skills/srs-agent/SKILL.md)** (`READ_EXISTING → GAP_ANALYSIS → STRUCTURE → VERIFY → OUTPUT`):

### A. Bộ Yêu cầu Tổng thể, Phân tích Khoảng trống & Kiểm định (`docs/requirements/`)
* 📄 **[Requirement chính v1.0 (`MoMo_MIRA_Requirements_v1.0.md`)](docs/requirements/MoMo_MIRA_Requirements_v1.0.md)** — Tài liệu SRS tổng thể (14 mục): `AS-IS / TO-BE`, 7 `BR`, 15 `FR`, 15 `RULE` (Bộ Quy tắc Gốc 3 Trụ cột), Mô hình dữ liệu & ERD, Máy trạng thái, 8 `NFR`, 8 `AC` cấp sản phẩm và Biên bản quyết định `CR-001`.
* 🗂️ **[Danh mục Tài liệu Yêu cầu (`docs/requirements/README.md`)](docs/requirements/README.md)** — Hướng dẫn đọc nhanh cho Ban giám khảo và 3 thành viên.
* 🔍 **[Phân tích Khoảng trống (`Gap_Analysis.md`)](docs/requirements/Gap_Analysis.md)** — Đối chiếu hiện trạng và 12 phát hiện (`GAP-01` đến `GAP-12`: xử lý giao dịch mua đồ Second-hand hợp lệ, giới hạn không nghe lén cuộc gọi iOS/Android, chống Cold Start, đồng bộ ngược 2 chiều...).
* 📋 **[Backlog Triển khai cho 3 Thành viên (`Implementation_Backlog.md`)](docs/requirements/Implementation_Backlog.md)** — Thứ tự phụ thuộc theo 4 đợt và phân chia task tham chiếu ngược về từng `UC / FR / RULE / AC`.
* ✅ **[Báo cáo Kiểm tra Logic Tài liệu (`Verification_Report.md`)](docs/requirements/Verification_Report.md)** — Kết quả rà soát `PRE ↔ Main Flow`, `POST ↔ Main Flow`, `RULE ↔ Exception` và kiểm tra State Machine không có trạng thái mồ côi.
* 🔗 **[Truy vết Máy đọc (`traceability.json`)](docs/requirements/traceability.json)** — Ánh xạ `UC → FR / RULE / AC / OQ`.

### B. Danh mục 6 Use Case Đặc tả Chi tiết, Sơ đồ Mermaid & Task Breakdown (`docs/specs/`)
* 📑 **[Tổng hợp 6 Use Case & 16 Tiêu chí `Given/When/Then` (`docs/specs/README.md`)](docs/specs/README.md)**

| Mã UC | Tên Use Case | Sơ đồ Mermaid | Task Breakdown | Thành viên Phụ trách |
| :--- | :--- | :--- | :--- | :--- |
| **[UC-001](docs/specs/UC-001-switch-persona-and-reset.md)** | Chuyển đổi Hồ sơ Thói quen Mẫu (3 Persona) & Khôi phục Dữ liệu Demo | [Sequence](docs/specs/UC-001-switch-persona-and-reset.mermaid) | [Tasks](docs/specs/UC-001-switch-persona-and-reset-tasks.md) | Thành viên 1 & 3 |
| **[UC-002](docs/specs/UC-002-agentic-payment-and-budget.md)** | Chuyển tiền & Kiểm tra Ngân sách bằng Ngôn ngữ Tự nhiên qua Trợ lý MIRA | [Sequence](docs/specs/UC-002-agentic-payment-and-budget.mermaid) | [Tasks](docs/specs/UC-002-agentic-payment-and-budget-tasks.md) | Thành viên 1 & 2 |
| **[UC-003](docs/specs/UC-003-behavioral-shield-and-wakeup.md)** | Chấm điểm 3 Trụ cột & Can thiệp bằng Hộp thoại Cảnh tỉnh 30 giây | [Sequence](docs/specs/UC-003-behavioral-shield-and-wakeup.mermaid) / [State](docs/specs/UC-003-behavioral-shield-and-wakeup-state.mermaid) | [Tasks](docs/specs/UC-003-behavioral-shield-and-wakeup-tasks.md) | Thành viên 1 & 2 |
| **[UC-004](docs/specs/UC-004-scan-phishing-and-mule.md)** | Quét Tin nhắn, Đường link Phishing & Tra cứu Tài khoản Trung gian | [Sequence](docs/specs/UC-004-scan-phishing-and-mule.mermaid) | [Tasks](docs/specs/UC-004-scan-phishing-and-mule-tasks.md) | Thành viên 1 & 2 |
| **[UC-005](docs/specs/UC-005-live-triage-and-ai-brief.md)** | Điều phối Cảnh báo Thời gian thực & Xem Tóm tắt Điều tra AI 3 dòng | [Sequence](docs/specs/UC-005-live-triage-and-ai-brief.mermaid) | [Tasks](docs/specs/UC-005-live-triage-and-ai-brief-tasks.md) | Thành viên 1 & 3 |
| **[UC-006](docs/specs/UC-006-ops-decision-and-reverse-sync.md)** | Quyết định Xử lý 1 Chạm & Đồng bộ Hoàn tiền Ngược về Ví MoMo | [Sequence](docs/specs/UC-006-ops-decision-and-reverse-sync.mermaid) / [State](docs/specs/UC-006-ops-decision-and-reverse-sync-state.mermaid) | [Tasks](docs/specs/UC-006-ops-decision-and-reverse-sync-tasks.md) | Thành viên 1, 2 & 3 |

### C. Tài liệu Bổ trợ (PRD, Technical Spec & ADR)
* [Tài liệu Nghiệp vụ & Đặc tả Sản phẩm (PRD)](docs/01-TAI-LIEU-NGHIEP-VU-PRD.md)
* [Bản đồ Mô-đun & Đặc tả Kỹ thuật Hybrid AI](docs/02-CAPABILITY-MAP-AND-SPEC.md)
* [Hồ sơ Quyết định Kiến trúc (ADR-001)](docs/decisions/ADR-001-architecture-and-moni-integration.md)
* [Kế hoạch Nhánh Git (`tasks/plan.md`)](tasks/plan.md) & [Checklist 10 Đầu việc (`tasks/todo.md`)](tasks/todo.md)

---

## 👥 2. Phân công Công việc Tối ưu cho Đội 3 Thành viên (3-Person Hackathon Squad)

| Thành viên | Nhánh Git (`Branch`) | Vai trò chính | Use Case & Đầu việc Phụ trách |
| :--- | :--- | :--- | :--- |
| **Thành viên 1** | `feat/backend-ai-risk` | **AI, Risk Engine & Data Lead** | • Phụ trách tầng Server của `UC-001..006`: Dữ liệu Seed 30 ngày cho 3 Persona (*Minh, Lan, Hoàng*) & kho `MuleAccountIntel`.<br>• Thuật toán **Quy tắc Giao thoa 3 Trụ cột (`RULE-04..07`)** & Bộ quét tên miền Phishing (`RULE-10`).<br>• Các API Routes (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset`) tích hợp **Gemini Structured Outputs** + **Smart Fallback**. |
| **Thành viên 2** | `feat/momo-user-app` | **Frontend Lead (App MoMo & MIRA UI)** | • Phụ trách giao diện `UI02`, `UI03` của `UC-002`, `UC-003`, `UC-004`, `UC-006`: Khung điện thoại **Siêu ứng dụng MoMo** (`#A50064`), Thẻ Hồ sơ Hành vi 30 ngày, Khung chat **Trợ lý MIRA**, Thẻ Phiếu chuyển tiền 1 chạm.<br>• Dựng **Hộp thoại Cảnh tỉnh 30 giây** và màn hình nhận kết quả bảo vệ/hoàn tiền Realtime. |
| **Thành viên 3** | `feat/guard-workspace` | **Frontend (Guard Workspace, Layout Chính & Pitching Lead)** | • Phụ trách trang ghép chính `src/app/page.tsx` (Split-Screen `>= 1280px` & Tab responsive `NFR-07`) và giao diện `UI01`, `UI04` của `UC-001`, `UC-005`, `UC-006`: Thanh **Judge's Zero-Friction Bar** (3 Persona + 4 nút kịch bản test + Reset) và bàn làm việc **MIRA Guard Workspace**.<br>• Phụ trách xuất **Slide 10 trang PDF**, **HDSD 1 trang A4 PDF** và quay **Video Demo 3 phút**. |

---

## 🛠️ 3. Tech Stack Chính thức

* **Framework Full-Stack:** **Next.js (App Router, TypeScript)** — Triển khai 1 khối trên **Vercel** (tải trang `< 2s`, không bị ngủ đông server).
* **UI & Styling:** **Tailwind CSS + Shadcn UI + Lucide Icons** — Tái hiện giao diện Siêu ứng dụng MoMo (`#A50064`) bên trái và Dark Mode Security Center bên phải.
* **Database & Realtime Bus:** **Supabase (PostgreSQL + Supabase Realtime)** kết hợp **Dual-Store Sync** (hoạt động mượt ngay cả khi chấm offline).
* **AI Core:** **Google Gemini API (`gemini-2.5-flash`)** với **Structured Outputs (JSON Schema)** ở tầng Server kèm **Smart Rule-Based Fallback (`< 50ms`)**.

---

## 🤖 4. Cấu hình BA & DEV Agents (Two-Stage Agentic SDLC)

Dự án đã được trang bị khung điều phối **BA Blueprint Agent** và **Development Agent**:
* **[`AGENTS.md`](AGENTS.md)** — Quy tắc tổng thể, Tech Stack đã khóa (`CR-001`), luồng phát triển và 4 cổng nộp bài MoMo Hackathon.
* **[`.github/agents/`](.github/agents/)** & **[`.github/prompts/`](.github/prompts/)** — Custom Agents (`ba-blueprint-agent`, `development-agent`) và Prompts hỗ trợ thiết kế & đặc tả.
* **[`BA-Blueprint-Agent/`](BA-Blueprint-Agent/agent.yaml)** — Bộ 9 skill BA, Template Blueprint và 5 Quality Gates kế thừa trực tiếp Baseline G1 trong `docs/`.
* **[`Development-Agent/`](Development-Agent/agent.yaml)** — Runbook triển khai Next.js + Supabase/Dual-Store + Gemini, kiểm thử **Vitest (White-box)** $\rightarrow$ **Playwright (Black-box)**, và mẫu báo cáo [`delivery-report.md`](Development-Agent/templates/delivery-report.md).
* **[`tasks/TASK-REGISTRY.md`](tasks/TASK-REGISTRY.md)** — Bảng điều phối mã task duy nhất (`MIRA-FOUND-01`, `MIRA-DB-01`, ...). Thành viên chỉ cần gửi: `[MÃ-TASK] @Development-Agent @BA-Blueprint-Agent` để AI tự động code, test và trả hướng dẫn kiểm thử.
