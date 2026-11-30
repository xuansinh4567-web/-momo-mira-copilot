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

## 3. Tech Stack & Định hướng Triển khai Hiện tại

Stack đã được Product Owner phê duyệt — **không cần hỏi lại để chọn stack từ đầu**:

- **Full-Stack Framework:** Next.js (App Router, TypeScript), triển khai 1 khối trên **Vercel**.
- **UI & Styling:** Tailwind CSS + Lucide Icons / Shadcn UI. Đội đang dựng **nền tảng App Ví MoMo giả lập** (tỷ lệ iPhone 17 Pro Max, giao diện MoMo sáng hiện đại, nút chat AI tròn **MIRA** kéo thả phong cách Apple Siri có micro thoại) làm móng trước khi tích hợp **MIRA Risk Engine** và **Guard Workspace**.
- **Database & Realtime:** Supabase (PostgreSQL + Supabase Realtime) kết hợp **Dual-Store Sync** (`localStorage` / In-Memory / `BroadcastChannel` fallback khi chạy local).
- **AI Core:** Google Gemini API (`gemini-2.5-flash`) với **Structured Outputs (JSON Schema)** ở Next.js Server Routes (`/api/*`), kèm **Smart Rule-Based Fallback (`< 50ms`)** khi timeout `> 3.5s` hoặc lỗi mạng/quota.
- **Testing & Quality:** ESLint + `tsc --noEmit` + Vitest (White-box: unit, 3-pillar risk engine, API routes) + Playwright (Black-box E2E).

## 4. Giao việc theo Mã Task (Autopilot Task Dispatch Protocol)

Thành viên thực thi chỉ cần gửi lệnh 1 dòng:

```text
[MÃ-TASK] @Development-Agent @BA-Blueprint-Agent
```

Quy trình bắt buộc khi nhận `[MÃ-TASK]` (chế độ **Autopilot — không hỏi lại nếu thẻ đã rõ**):
1. Tra cứu `[MÃ-TASK]` tại `tasks/TASK-REGISTRY.md` và đọc đúng thẻ nhiệm vụ `tasks/cards/<MA-TASK>.md` cùng các file tham chiếu trong thẻ.
2. **BA Blueprint Agent** kiểm tra nhanh `Dependencies`, `FR / RULE / AC` và Quality Gates 1–3 cho thẻ đó.
3. **Development Agent** kiểm tra nhánh `main` và ranh giới mô-đun sở hữu, triển khai mã nguồn đúng phạm vi thẻ, tự viết và chạy `typecheck`, `lint`, `vitest` (và `playwright` nếu là task UI/QA) đến khi pass hoàn toàn.
4. Cập nhật trạng thái `[x]` tại `tasks/cards/<MA-TASK>.md` và `tasks/TASK-REGISTRY.md`, rồi trả về **Evidence + Hướng dẫn test tay** cho thành viên kiểm thử (chỉ dừng hỏi nếu gặp blocker thật như thiếu biến môi trường hoặc lỗi phụ thuộc chưa làm).

## 5. Quy ước Git & Đẩy code An toàn

- **Repository duy nhất:** `xuansinh4567-web/-momo-mira-copilot` (dùng nhánh chính `main`, tránh tự tạo nhiều nhánh phụ `feat/*` rải rác khi chưa thống nhất).
- **Ranh giới mô-đun logic:** tách rõ giao diện Ví (`src/components/wallet/*`), tầng hợp đồng/AI/rủi ro (`src/types/*`, `src/lib/*`, `src/app/api/*`) và bảng điều phối (`src/components/guard-workspace/*`).
- **Chính sách Push:** Agent **không tự chạy `git push`** khi chưa có yêu cầu trực tiếp của chủ repo; luôn kiểm tra `git status --short` để không đẩy nhầm file riêng tư (`CLAUDE.md`, `Team_Review_Report.md`, `.env*`).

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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
