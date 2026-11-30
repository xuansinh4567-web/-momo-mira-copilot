# AI_FAST_CONTEXT — MoMo MIRA Copilot

Tài liệu ngữ cảnh nhanh giúp AI Agent và thành viên mới nắm toàn bộ kiến trúc, trạng thái hiện tại, quy ước và ràng buộc an toàn của dự án **MoMo MIRA — Intelligent Risk & Agentic Co-Pilot** trong < 1 phút.

---

## 1. Tổng quan Dự án

- **Mục tiêu:** Xây dựng trợ lý tài chính & phòng chống lừa đảo **MoMo MIRA** tích hợp trên nền tảng **Ví MoMo giả lập** (tỷ lệ iPhone 17 Pro Max, nút chat AI tròn MIRA kéo thả phong cách Siri) và bảng điều phối **Guard Workspace** (đội 3 thành viên, chuẩn bị nộp bài MoMo Hackathon).
- **Ngôn ngữ làm việc:** Tiếng Việt (mặc định).
- **Trạng thái hiện tại:**
  - Đã hoàn tất **BA Baseline G1** (`docs/`).
  - Đã có nền tảng Ví MoMo giả lập (`src/components/wallet/*`), types (`src/types/*`), seed data (`src/lib/db/seed-data.ts`), schema Supabase (`supabase/migrations/001_init_mira.sql`).
  - Đã hoàn thành **`MIRA-RISK-01`** (`src/lib/risk-engine/*` + `tests/risk-engine/*`).
  - Đã hoàn thành **MIRA AI Bot & Security Layers** (`src/lib/mira/*`, `src/app/api/mira/*`, `src/types/mira-security.ts`, `tests/mira/*`).
  - Đã hoàn thành **F1 Debug Panel & Test Scenario Simulator** (`MiraDebugPanel.tsx`, `debug-engine.ts`, `debug-presets.ts`, `debug-client-bridge.ts`, fixture `docs/testResult/momo_test.json`) và **Docker một chạm** (`start-docker.bat`, `docker-compose.yml` tại port `3001`).
  - Hướng dẫn dùng nhanh AI Bot & Debug xem tại [bai_cut_cua_michael.md](bai_cut_cua_michael.md).
  - Các task còn lại đang điều phối tại [tasks/TASK-REGISTRY.md](tasks/TASK-REGISTRY.md).

---

## 2. Tech Stack & Lệnh Kiểm tra

- **Framework:** Next.js `16.4.6` (App Router, TypeScript), React `19.3.0`, Tailwind CSS `4.3.3`, `lucide-react`.
- **Database & Realtime:** Supabase (PostgreSQL + Realtime) kèm Dual-Store Sync fallback (`localStorage` / In-Memory / `BroadcastChannel`).
- **AI Core:** Google Gemini (`gemini-2.5-flash`) qua Next.js Server Routes (`/api/*`) với Structured Outputs (JSON Schema) + **Smart Rule-Based Fallback (`< 50ms`)** khi timeout `> 3.5s` hoặc lỗi mạng/quota.
- **Testing:** Vitest `3.2.7`, ESLint, `tsc --noEmit` (và Playwright cho E2E).

```bash
npm run dev        # Chạy local dev server
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm test           # vitest run
npm run build      # next build
```

Biến môi trường mẫu xem tại [.env.example](.env.example).

---

## 3. Bản đồ Thư mục & File Trọng yếu

| Khu vực | Đường dẫn | Vai trò |
| :--- | :--- | :--- |
| **App & Routes** | `src/app/` | `page.tsx`, `layout.tsx`, `globals.css`, `api/mira/*` (`chat`, `pre-transfer`, `report-scam`, `evals`, `debug`, `debug/scenarios`) |
| **Ví MoMo UI** | `src/components/wallet/` | `MoMoSimulatorApp.tsx`, `HomeTab.tsx`, `HistoryTab.tsx`, `OffersTab.tsx`, `ProfileTab.tsx`, `MiraChatModal.tsx`, `MiraDebugPanel.tsx`, `MiraOrbIcon.tsx`, `WalletFlowModal.tsx`, `RiskWarning.tsx`, `IosVirtualKeyboard.tsx` |
| **MIRA Bot & Security** | `src/lib/mira/` | `bot.ts`, `decision-engine.ts`, `router.ts`, `guardrails.ts`, `rbac.ts`, `cache.ts`, `rag.ts`, `mcp-tools.ts`, `llm-adapter.ts`, `observability.ts`, `debug-engine.ts`, `debug-presets.ts`, `debug-client-bridge.ts` |
| **Risk Engine** | `src/lib/risk-engine/` | `index.ts`, `receiver-centric.ts`, `phishing-scanner.ts`, `risk-explainer.ts`, `wallet-adapter.ts`, `constants.ts` |
| **Data & Storage** | `src/lib/db/`, `src/data/`, `src/lib/wallet-storage.ts` | `seed-data.ts`, `mock-wallet.ts`, lưu trữ local ví |
| **Types** | `src/types/` | `mira.ts`, `mira-security.ts`, `mira-debug.ts`, `wallet.ts` |
| **Database SQL** | `supabase/migrations/001_init_mira.sql` | Schema PostgreSQL khởi tạo cho MoMo MIRA |
| **Tests & Fixtures** | `tests/risk-engine/`, `tests/mira/`, `docs/testResult/` | Unit/Integration/Security tests (`vitest`), fixture `docs/testResult/momo_test.json`, bộ stress/benchmark |
| **Docker & Chạy nhanh** | `Dockerfile`, `docker-compose.yml`, `start-docker.bat` | Chạy một chạm toàn bộ ứng dụng trên port `3001` |
| **Tài liệu BA & HDSD** | `docs/`, `bai_cut_cua_michael.md` | PRD, Capability Map, ADR-001, hướng dẫn dùng nhanh AI Bot & F1 Debug |
| **Điều phối Task** | `tasks/` | `TASK-REGISTRY.md` và các thẻ chi tiết `tasks/cards/<MA-TASK>.md` |

---

## 4. Quy trình Giao việc (Autopilot Task Dispatch)

Thành viên giao việc bằng 1 dòng:
```text
[MÃ-TASK] @Development-Agent @BA-Blueprint-Agent
```

Khi nhận `[MÃ-TASK]`:
1. Đọc [tasks/TASK-REGISTRY.md](tasks/TASK-REGISTRY.md) và thẻ `tasks/cards/<MA-TASK>.md` cùng các tài liệu liên quan trong `docs/`.
2. Đối chiếu `Depends On`, `FR / RULE / AC` và ranh giới mô-đun sở hữu (`src/components/wallet/*`, `src/lib/*` + `src/app/api/*`, `src/components/guard-workspace/*`).
3. Triển khai code, viết & chạy `npm run typecheck`, `npm run lint`, `npm test` (và Playwright nếu là UI/QA) đến khi pass hoàn toàn.
4. Cập nhật `[x]` tại `tasks/cards/<MA-TASK>.md` và `tasks/TASK-REGISTRY.md`, trả về **Evidence + Hướng dẫn test tay**.

---

## 5. Guardrails Bắt buộc (Không được vi phạm)

- **Không thu âm / nghe lén cuộc gọi (`RULE-03`):** Chỉ dùng cờ trạng thái hợp pháp `is_in_call` (`boolean`).
- **Tách bạch toán học & LLM (`RULE-02`, `RULE-04..07`):** Mọi phép tính ngân sách và điểm **Quy tắc Giao thoa 3 Trụ cột** phải chạy bằng TypeScript thuần (`<= 15ms`), không giao cho LLM tự cộng trừ.
- **Bảo mật Secret (`RULE-13`, `NFR-04`):** Không hardcode `GEMINI_API_KEY` hay secret ở Client; mọi lời gọi Gemini phải đi qua `/api/*` (Server-side). Khi đóng gói `.zip` chỉ giữ `.env.example`.
- **An toàn Phishing (`RULE-10`, `NFR-06`):** URL phishing phải render dạng văn bản tĩnh (`<code>`), tuyệt đối không render thẻ `<a>` bấm được.
- **Git & Push:** Làm việc trên nhánh chính `main`. **Không tự chạy `git push`** khi chưa có yêu cầu trực tiếp từ chủ repo; luôn kiểm tra `git status --short` để tránh đẩy nhầm `.env*` hoặc file riêng tư.
- **Sản phẩm nộp MoMo Hackathon:** Đủ 4 thành phần (Vercel live + HDSD 1 trang A4 PDF, Mã nguồn `.zip` + `README.md` 5 mục, Slide `<= 10` trang PDF, Video `<= 3` phút MP4).
