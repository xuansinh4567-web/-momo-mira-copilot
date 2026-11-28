# CLAUDE.md — MoMo MIRA (MoMo Hackathon, Deadline: 2026-12-03)

## 1. Project Overview
**MoMo MIRA** (*MoMo Intelligent Risk & Assistant*) replaces the legacy Moni chatbot inside the **MoMo App UI** (`#A50064`), paired in a **Dual-View Split-Screen** with **MIRA Guard Workspace** (Fraud Ops / SecOps real-time console) and a **Judge's Zero-Friction Bar** (3 Personas + 4 1-Click demos, no login).

## 2. Tech Stack (Locked)
- **App & API:** Next.js (App Router, TypeScript) deployed as a single Vercel unit (no cold start).
- **UI:** Tailwind CSS + Shadcn UI + Lucide Icons.
- **Data & Sync:** Supabase (PostgreSQL + Realtime) with In-Memory + `BroadcastChannel` Dual-Store fallback.
- **AI:** Google Gemini API (`gemini-2.5-flash`, Structured Outputs) strictly in `src/app/api/*`, with `<3.5s` timeout + Smart Rule-Based Fallback (`<50ms`).

## 3. Token-Saving Context Rules (READ THIS FIRST)
- **DO NOT** bulk-read `docs/` (28+ spec/diagram files). Never load `*.mermaid` unless editing diagrams.
- On task start, read **only**:
  1. `docs/specs/README.md` (short index & 16 ACs)
  2. The single `docs/specs/UC-00X-*.md` matching your task
  3. `src/types/mira.ts` (shared data contracts, once created)
- Search with `rg` / targeted line ranges; summarize verbose `npm run build` / `tsc` output (tail/errors only).
- Write minimal, clean code — avoid unnecessary abstractions or boilerplate.

## 4. Team Ownership & Branches (3 Members)
- `feat/backend-ai-risk` (**Member 1**): `src/types/`, `src/lib/db/`, `src/lib/risk-engine/`, `src/lib/gemini/`, `src/app/api/*` (`UC-001..006` server)
- `feat/momo-user-app` (**Member 2**): `src/components/momo-app/*` (`UI02`, `UI03`)
- `feat/guard-workspace` (**Member 3**): `src/components/guard-workspace/*`, `src/components/judge-bar/*` (`UI01`, `UI04`)
- Never edit another member's folder or change `src/types/mira.ts` / `package.json` without a separate PR to `main`.

## 5. Non-Negotiable Business & Security Rules
- **3-Pillar Fraud Triangle:** `Score = Sender (0..45) + Context (0..35) + Receiver (-20..45)`.
  - `0–34` (`SAFE`) & `35–64` (`NOTICE`, e.g., valid second-hand purchase): **1-second instant transfer, NO 30s modal**.
  - `65–79` (`WAKE_UP_PROMPT`, clean receiver): show 30s modal; allow completion if user confirms not coerced.
  - `80–100` or coerced/blacklisted (`CRITICAL_ESCROW_HOLD`): set `PENDING_HOLD` + sync to Workspace (`<1s`).
- **Privacy:** Never simulate audio call wiretapping; only use OS boolean flag `is_in_call`.
- **Hybrid AI:** Do all math, Z-score, budget arithmetic, and URL typosquatting checks in pure TypeScript (`<15ms`). Use Gemini only for intent/NLP extraction, diagnostic questions, and 3-line Ops brief.
- **Security:** Never expose `GEMINI_API_KEY` or Supabase Service Key in client components. Render scanned phishing URLs in static `<code>` blocks, never clickable `<a>` tags.

## 6. Commands (Once Next.js Is Initialized)
- Dev: `npm run dev` | Build: `npm run build` | Typecheck: `npx tsc --noEmit` | Lint: `npm run lint`
