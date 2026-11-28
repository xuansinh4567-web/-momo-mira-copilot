# Development Delivery Report — MoMo MIRA

**Feature / Use Case:** `[UC-xxx]`
**Requirement / AC IDs:** `[FR-xx, RULE-xx, AC-xxx]`
**Status:** Draft
**Owner / Branch:** `[Thành viên 1/2/3 — feat/...]`
**Last updated:** `[YYYY-MM-DD]`

---

## 1. Context and Traceability

- **Baseline source:** `docs/requirements/MoMo_MIRA_Requirements_v1.0.md`, `docs/specs/UC-xxx.md`
- **Requirements implemented:**
- **Out of scope (G2 / Deferred):**
- **Open questions / Assumptions:**

## 2. Stack Decision (Locked via `CR-001 / DEC-02`)

| Area | Locked Stack | Notes / Trade-off |
|---|---|---|
| FE & Styling | Next.js App Router + Tailwind CSS + Shadcn UI + Lucide | Dual-View Split-Screen (`#A50064` & Dark Slate) |
| BE & AI | Next.js `/api/*` + Gemini (`gemini-2.5-flash`) + Smart Fallback | Timeout `> 3.5s` auto-fallback `< 50ms` |
| Data & Sync | Supabase PostgreSQL + Realtime + Dual-Store Sync | Runs offline via In-Memory + `BroadcastChannel` |
| Testing | Vitest (White-box) + Playwright (Black-box) | `npm run typecheck`, `lint`, `test`, `test:e2e` |
| Deployment | Vercel | Single full-stack deployment (`< 2s` load) |

## 3. Build Output

- **Changed/Created files:**
- **Types & Data contract (`src/types/mira.ts`):**
- **Seed & Dual-Store Sync:**
- **API routes (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset`):**
- **Environment variables (`.env.example` verified, no `.env` committed):**
- **Rollback plan:**

## 4. Verification Evidence

| Gate | Command / Tool | Result | Evidence |
|---|---|---|---|
| Typecheck & Lint | `npm run typecheck && npm run lint` | Not started | |
| White-box (Vitest) | `npm test` | Not started | |
| Black-box API | HTTP contract tests | Not started | |
| Black-box UI (Playwright) | `npm run test:e2e` (`AC-001..016` + Free-form) | Not started | |
| Stitch UI Evidence | `StitchMCP` (`projectId`, `screenId`) | Not started | |
| Secret & Security Scan | Grep `GEMINI_API_KEY`, XSS `<code>`, Idempotency | Not started | |

## 5. Git Delivery (Monorepo `-momo-mira-copilot`)

- **Target repository:** `https://github.com/xuansinh4567-web/-momo-mira-copilot.git`
- **Branch:** `[feat/backend-ai-risk | feat/momo-user-app | feat/guard-workspace | main]`
- **Commit(s):**
- **Remote URL verified:** `[Yes/No]`

### Manual push commands

```bash
git remote -v
git status --short
git branch --show-current
git push -u origin <branch>
```

## 6. Hackathon Submission Gate & Closure (`subject.md`)

- [ ] **Vercel Online URL** hoạt động 24/7 trên trình duyệt ẩn danh (`< 2s`) + **HDSD `<= 1` trang A4 PDF**.
- [ ] **Mã nguồn `.zip`** sạch `.env` thật + `README.md` đủ **5 mục** (Cách chạy, Công nghệ, **Danh sách Tài sản có sẵn**, Thư viện OSS, Công cụ AI).
- [ ] **Slide PDF `<= 10` trang** (nêu rõ vấn đề, đối tượng người dùng kép, giải pháp 3 Trụ cột & Dual-View).
- [ ] **Video MP4 `<= 3` phút** quay sản phẩm chạy thật.

| ID | Risk / Blocker | Owner | Mitigation | Status |
|---|---|---|---|---|
| R-001 | | | | |

- **Known issues:**
- **Approval / Reviewer:**
