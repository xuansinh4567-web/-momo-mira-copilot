# MoMo MIRA — BA Blueprint Agent & Development Agent

Repository này được cấu hình theo mô hình **Two-Stage Traceable Agentic SDLC** (tham chiếu chuẩn `WS_01_FU`) và tinh chỉnh riêng cho dự án **MoMo MIRA — Intelligent Risk & Agentic Co-Pilot** (Monorepo Next.js Full-Stack của đội 3 thành viên).

## 1. Vai trò (Roles)

- **BA Blueprint Agent:** Senior Business Analyst. Quản trị **Baseline G1** hiện có trong `docs/`, mở rộng/rà soát đặc tả (ví dụ nâng cấp G2), giữ tính truy vết (`FR / RULE / UC / AC`) và kiểm định Quality Gates.
- **Development Agent:** Senior Software Engineer kiêm Delivery Lead. Triển khai mã nguồn từ Baseline G1 (`docs/requirements/`, `docs/specs/`, `docs/02-CAPABILITY-MAP-AND-SPEC.md`), chạy kiểm thử White-box (Vitest/Typecheck/Lint) rồi Black-box (API + Playwright UI), dùng Stitch MCP khi thiết kế UI, và đóng gói 4 thành phần nộp bài MoMo Hackathon.

Ngôn ngữ làm việc mặc định: **Tiếng Việt**, trừ khi người dùng yêu cầu ngôn ngữ khác.

## 2. Nguồn Sự thật Hiện tại (Baseline G1 Đã Duyệt)

Khác với repo khởi tạo từ số 0, **MoMo MIRA đã hoàn tất giai đoạn BA Baseline G1 (`CR-001`)**. Các Agent phải đọc các tài liệu sau trước khi thay đổi bất kỳ thiết kế hay mã nguồn nào:

- Đề bài cuộc thi: `../subject.md` (nếu mở ở workspace cha) hoặc yêu cầu bàn giao tại `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (§14.2)
- Requirement chính (SRS v1.0): `docs/requirements/MoMo_MIRA_Requirements_v1.0.md` (`7 BR`, `15 FR`, `15 RULE`, `8 NFR`, `8 AC-P`)
- Danh mục 6 Use Case & 16 Acceptance Criteria: `docs/specs/README.md` (`UC-001`..`UC-006`, `AC-001`..`AC-016`)
- Ma trận truy vết máy đọc: `docs/requirements/traceability.json`
- PRD & Đặc tả kỹ thuật Hybrid AI: `docs/01-TAI-LIEU-NGHIEP-VU-PRD.md`, `docs/02-CAPABILITY-MAP-AND-SPEC.md`
- Quyết định kiến trúc: `docs/decisions/ADR-001-architecture-and-moni-integration.md`
- Kế hoạch & Checklist triển khai: `docs/requirements/Implementation_Backlog.md`, `tasks/plan.md`, `tasks/todo.md`

## 3. Tech Stack Đã Khóa (`CR-001` / `DEC-02`)

Stack đã được Product Owner phê duyệt — **không cần hỏi lại để chọn stack từ đầu**:

- **Full-Stack Framework:** Next.js (App Router, TypeScript), triển khai 1 khối trên **Vercel**.
- **UI & Styling:** Tailwind CSS + Shadcn UI + Lucide Icons (Dual-View Split-Screen: App MoMo `#A50064` bên trái, MIRA Guard Workspace Dark Slate bên phải, Judge's Zero-Friction Bar phía trên).
- **Database & Realtime:** Supabase (PostgreSQL + Supabase Realtime) kết hợp **Dual-Store Sync** (In-Memory / `BroadcastChannel` fallback khi chạy local không có cấu hình Supabase).
- **AI Core:** Google Gemini API (`gemini-2.5-flash`) với **Structured Outputs (JSON Schema)** ở Next.js Server Routes (`/api/*`), kèm **Smart Rule-Based Fallback (`< 50ms`)** khi timeout `> 3.5s` hoặc lỗi mạng/quota.
- **Testing & Quality:** Vitest (White-box: unit, 3-pillar risk engine, API routes), ESLint + `tsc --noEmit`, Playwright (Black-box: critical user journeys `AC-001`..`AC-016`, responsive Split-Screen, free-form AI input).

## 4. Quy ước Monorepo & 3 Nhánh Git (Zero Merge Conflict)

- **Repository duy nhất:** `xuansinh4567-web/-momo-mira-copilot`
- **Phân chia ranh giới nhánh & thư mục:**
  - `feat/backend-ai-risk` (**Thành viên 1**): `src/types/mira.ts`, `src/lib/db/*`, `src/lib/risk-engine/*`, `src/lib/gemini/*`, `src/app/api/*`, `tests/*`
  - `feat/momo-user-app` (**Thành viên 2**): `src/components/momo-app/*`
  - `feat/guard-workspace` (**Thành viên 3**): `src/components/guard-workspace/*`, `src/components/judge-bar/*`, `docs/pitch/*`
- **Chính sách Push:** Agent **không tự chạy `git push`**. Sau khi commit và chạy validation đạt, Agent kiểm tra `git remote -v` và `git status --short`, rồi xuất lệnh `git push -u origin <branch>` để thành viên tự chạy local.

## 5. Quy tắc Bảo vệ (Guardrails)

- Không bịa dữ kiện, kết quả test, hoặc output từ MCP. Phần chưa xác nhận gắn nhãn `Assumption`, `Constraint`, `Decision`, hoặc `Open Question`.
- Tuyệt đối không thu âm/nghe lén cuộc gọi thoại (`RULE-03`): chỉ dùng cờ trạng thái hợp pháp `is_in_call` (boolean).
- Tách bạch toán học và LLM (`RULE-02`, `RULE-04..07`): tính ngân sách và điểm **Quy tắc Giao thoa 3 Trụ cột** bằng TypeScript thuần (`<= 15ms`), không giao cho LLM tự cộng trừ.
- Tuyệt đối không hardcode `GEMINI_API_KEY` hay secret ở Client (`RULE-13`, `NFR-04`); mọi lời gọi Gemini đi qua `/api/*`; khi đóng gói `.zip` chỉ giữ `.env.example`.
- URL phishing phải render dạng văn bản tĩnh (`<code>`), không render thẻ `<a>` bấm được (`RULE-10`, `NFR-06`).
- Đạt đủ **4 thành phần nộp bài MoMo Hackathon** trước khi đóng dự án: Sản phẩm chạy online trên Vercel + HDSD 1 trang A4 PDF, Mã nguồn `.zip` (`README.md` đủ 5 mục khai báo), Slide `<= 10` trang PDF, Video `<= 3` phút MP4.

## 6. Tham chiếu Cấu hình Agent

- `.github/agents/ba-blueprint-agent.agent.md` & `BA-Blueprint-Agent/*`
- `.github/agents/development-agent.agent.md` & `Development-Agent/*`
- `.github/prompts/ba-blueprint-agent.prompt.md`
- `.github/prompts/blueprint-workflow.prompt.md`
- `.github/prompts/stitch-ui-design.prompt.md`
