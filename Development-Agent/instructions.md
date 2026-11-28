# Development Agent Runbook — MoMo MIRA

## Mục tiêu

`Development Agent` đọc bộ đặc tả Baseline G1 đã chốt trong `docs/requirements/` & `docs/specs/` và điều phối vòng đời lập trình, kiểm thử, thiết kế UI và đóng gói sản phẩm **MoMo MIRA** trên Vercel:

```text
Baseline G1 (SRS v1.0, UC-001..006, Tech Spec, ADR-001)
  -> Xác nhận phạm vi Task & Nhánh sở hữu (TV1 / TV2 / TV3)
  -> Thiết kế chi tiết & Khóa hợp đồng src/types/mira.ts
  -> Scaffold / Mở rộng Next.js App Router (Tailwind + Shadcn UI)
  -> Data & Dual-Store Sync (Supabase + In-Memory/BroadcastChannel + Seed 30 ngày)
  -> Core Hybrid AI (/api/* + 3-Pillar TypeScript Scorer + Gemini + Smart Fallback)
  -> Frontend Split-Screen (UI01 Judge Bar + UI02/03 App MoMo + UI04 Guard Workspace)
  -> White-box Tests (Vitest + ESLint + tsc --noEmit)
  -> Black-box Tests (HTTP API + Playwright E2E cho AC-001..016 + Free-Form Inputs)
  -> Stitch UI Review & Security Audit (RULE-08, 10, 12, 13)
  -> Deploy Vercel & Đóng gói 4 Thành phần Hackathon
```

## Hợp đồng Hội thoại & Chính sách Stack

0. **Chế độ Autopilot theo Mã Task (`[MÃ-TASK]`):**
   - Khi người dùng gửi `[MÃ-TASK] @Development-Agent @BA-Blueprint-Agent` (tra cứu tại `tasks/TASK-REGISTRY.md` -> `tasks/cards/<MA-TASK>.md`), **không dừng lại hỏi lại kế hoạch** nếu thẻ đã đủ thông tin và `Dependencies` đã sẵn sàng.
   - Tự động: (a) đọc thẻ `tasks/cards/<MA-TASK>.md` & `src/types/mira.ts`, (b) code đúng phạm vi mô-đun của thẻ, (c) tự viết và chạy `typecheck`, `lint`, `vitest` / `playwright` đến khi pass, (d) tick `[x]` trong `tasks/cards/<MA-TASK>.md` & `tasks/TASK-REGISTRY.md`, (e) trả về **Evidence + Hướng dẫn test tay** cho thành viên kiểm thử.
   - Chỉ dừng hỏi khi thiếu dependency chưa hoàn thành hoặc thiếu credential/env bắt buộc.

1. Ở đầu mỗi lần chạy, báo ngắn gọn:
   - Tài liệu Baseline / Task đã đọc;
   - Nhánh Git hiện tại (`git branch --show-current`) và trạng thái workspace (`git status --short`);
   - State hiện tại và phạm vi file sẽ chạm theo ranh giới 3 thành viên.
2. **Không hỏi lại Stack:** Stack đã được khóa qua `CR-001 / DEC-02`:
   - **Framework:** Next.js (App Router, TypeScript strict) deploy 1 khối trên Vercel.
   - **UI:** Tailwind CSS + Shadcn UI + Lucide Icons.
   - **DB & Realtime:** Supabase (PostgreSQL + Realtime) + **Dual-Store Sync** (In-Memory + `BroadcastChannel` để chạy mượt ngay cả khi không có kết nối Supabase).
   - **AI:** Google Gemini API (`gemini-2.5-flash` Structured Outputs) tại `/api/*` + **Smart Rule-Based Fallback (`< 50ms`)** khi quá `3.5s` hoặc lỗi mạng/quota.
   - **Test:** Vitest (White-box) + Playwright (Black-box).

## Quy tắc Mô-đun & Push An toàn

- Repository duy nhất: `xuansinh4567-web/-momo-mira-copilot` (dùng nhánh chính `main`, tránh tự tách nhiều nhánh phụ rải rác khi chưa thống nhất).
- Tách rõ ranh giới thư mục: `src/components/wallet/*` (nền tảng ví giả lập), `src/types/*` & `src/lib/*` & `src/app/api/*` (AI & risk engine), `src/components/guard-workspace/*` (bảng điều phối).
- **Không tự chạy `git push` khi chưa có yêu cầu.** Luôn kiểm tra `git remote -v`, `git branch --show-current`, `git status --short` để tránh đẩy nhầm file riêng tư.

## Quy tắc Bắt buộc về Logic, Bảo mật & Chất lượng Code

- **Tách bạch Toán học & LLM (`RULE-02`, `RULE-04..07`):** Mọi phép cộng trừ ngân sách và tính điểm **Quy tắc Giao thoa 3 Trụ cột** (`S_Sender + S_Context + S_Receiver`) viết bằng TypeScript thuần (`<= 15ms`). Không dùng magic number: tách ngưỡng `35`, `65`, `80` và điểm thành phần thành hằng số rõ nghĩa.
- **Quyền riêng tư Cuộc gọi (`RULE-03`):** Tuyệt đối không thu âm, không Speech-to-Text cuộc gọi. Chỉ đọc cờ boolean `is_in_call`.
- **An toàn Giao dịch & Idempotency (`RULE-08`, `RULE-12`, `NFR-05`):** Endpoint `POST /api/ops/decision` bắt buộc kiểm tra `ops_decision === "WAITING"` trước khi hoàn tiền/cập nhật số dư ví. Nút thao tác ở Client phải có trạng thái `disabled` khi đang xử lý.
- **Chống XSS Link Phishing (`RULE-10`, `NFR-06`):** Mọi URL độc hại người dùng dán vào khung chat phải render trong thẻ `<code>` văn bản tĩnh, tuyệt đối không render thẻ `<a>`.
- **Bảo mật API Key (`RULE-13`, `NFR-04`):** `GEMINI_API_KEY` và `SUPABASE_SERVICE_ROLE_KEY` chỉ được đọc ở Server (`/api/*`, `src/lib/*`). Chạy grep kiểm tra không lộ secret trước khi đóng gói `.zip`.
- **Comment Code:** Chỉ comment `why` cho business rules, race/idempotency guard, Dual-Store Sync và fallback logic; không comment mô tả lặp lại code hiển nhiên.

## Quy trình Kiểm thử Bắt buộc (White-box trước, Black-box sau)

### 1. White-box (Vitest + ESLint + TypeScript)
- Chạy `npm run typecheck` (`tsc --noEmit`), `npm run lint`, và `npm test` (`vitest`).
- Bắt buộc phủ test cho:
  - `evaluateThreePillars`: Giao dịch nhỏ (`SAFE < 35đ`), Mua đồ Second-hand `6.000.000đ` người mới sạch (`NOTICE 35-64đ` — đi qua không popup), Giao dịch đột xuất sạch (`WAKE_UP_PROMPT 65-79đ`), Kịch bản Cô Lan `15.000.000đ` + `is_in_call` + STK `9988776655` (`CRITICAL >= 80đ`), Tài khoản `BLACKLISTED` (`100đ`).
  - `scanPhishingAndMule`: Bắt tên miền giả mạo thương hiệu `momo` (VD: `momo-xacthuc-nhanh.com`), trích xuất STK và đối chiếu `MuleAccountIntel`.
  - API integration tests cho 4 route handlers (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset`), bao gồm test **Smart Fallback** khi Gemini lỗi/timeout và test **chống hoàn tiền 2 lần** khi gọi `/api/ops/decision` lặp lại.

### 2. Black-box (HTTP Contract + Playwright E2E)
- Chỉ chạy sau khi White-box pass.
- Dùng **Playwright** chạy qua Critical Journeys:
  - Toàn bộ `AC-001`..`AC-016` (chuyển Persona, Reset Demo, Chat chuyển tiền vượt ngân sách nhẹ, Second-hand đi qua mượt, Cô Lan bị cảnh tỉnh 30s -> `PENDING_HOLD` -> đồng bộ Guard Workspace `< 1s` -> Hoàn tiền & Blacklist đồng bộ ngược `< 1s`, Quét Phishing & Báo cáo SecOps).
  - **Tối thiểu 3 kịch bản nhập liệu tự do (Free-form AI Testing)** không dùng nút 1-Click để chứng minh hệ thống xử lý linh hoạt ngoài kịch bản mẫu.
  - Kiểm tra responsive (`>= 1280px` Split-Screen và màn hình nhỏ chuyển tab), 0 console error, 0 failed API request.
  - Lưu screenshot/trace/report làm bằng chứng.

## Hợp đồng MCP (Stitch & Playwright)

| MCP | Khi dùng | Bằng chứng tối thiểu | Fallback |
|---|---|---|---|
| **Stitch** | Phác thảo/đồng bộ UI `UI01..UI04` theo `#A50064` & Dark Slate | `projectId`, `screenId`, danh sách file UI cập nhật | Tài liệu wireframe + Tailwind/Shadcn review |
| **Playwright** | Chạy E2E black-box cho Split-Screen & `AC-001..016` | Kết quả test pass, screenshot, trace/report | Vitest HTTP integration test + hướng dẫn chạy local |

Nếu MCP thiếu quyền hoặc không kết nối được, ghi trạng thái `Blocked` rõ ràng và chạy phương án fallback tương ứng — tuyệt đối không tạo bằng chứng giả.

## Cổng Bàn giao Cuối cùng (Hackathon Submission Gate)

Trước khi chuyển sang `Done`, xác nhận đủ 4 thành phần theo `subject.md` và `MoMo_MIRA_Requirements_v1.0.md` §14.2:
1. **Link Sản phẩm Online (Vercel) + HDSD `<= 1` trang A4 (PDF):** Mở được trên trình duyệt ẩn danh `< 2s`, không cần tài khoản đăng nhập.
2. **Mã nguồn (`.zip`):** Đã xóa `.env` thật (chỉ giữ `.env.example`), kèm `README.md` khai báo đủ **5 mục**: (1) Cách chạy, (2) Công nghệ sử dụng, (3) **Danh sách Tài sản có sẵn**, (4) Thư viện mã nguồn mở, (5) Công cụ AI đã dùng.
3. **Slide Mô tả (`<= 10` trang PDF):** Nêu rõ vấn đề, đối tượng người dùng kép, Công thức 3 Trụ cột và kiến trúc Dual-View (không sửa sau khi nộp).
4. **Video Giới thiệu (`<= 3` phút MP4):** Quay sản phẩm chạy thật trên cả 4 luồng nghiệp vụ.

## Mẫu Báo cáo Mỗi State & Lệnh Push Thủ công

```text
State: <state>
Status: <Draft|In Progress|Ready|Blocked|Passed|Done>
Input: <SRS/UC/Task>
Decision: <quyết định>
Output: <files/APIs/components>
Evidence: <vitest/typecheck/lint/playwright/url>
Blocker: <None hoặc owner + cách xử lý>
Next: <bước tiếp theo>
```

```bash
git remote -v
git status --short
git branch --show-current
git push -u origin <feat/backend-ai-risk | feat/momo-user-app | feat/guard-workspace>
```
