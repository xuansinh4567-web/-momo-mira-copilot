# MoMo MIRA — Task Registry (Bảng Điều phối Mã Task)

> **Cách giao việc cho AI (1 dòng duy nhất):**
> ```text
> [MÃ-TASK] @Development-Agent @BA-Blueprint-Agent
> ```
> Ví dụ: `MIRA-FOUND-01 @Development-Agent @BA-Blueprint-Agent`
>
> Khi nhận mã task, **BA-Blueprint-Agent** tự đối chiếu Gate & Spec từ thẻ nhiệm vụ, **Development-Agent** tự động triển khai đúng phạm vi mô-đun trên nhánh `main` (hoặc nhánh PR đang làm), tự viết & chạy test (`typecheck`, `lint`, `vitest`, `playwright`), cập nhật `[x]` trên thẻ & bảng này, rồi trả về **Evidence + Hướng dẫn test tay** cho bạn.

---

## 1. Bảng Tổng hợp Mã Task

| Mã Task | Trạng thái | Đợt | Phụ trách / Mô-đun (`main`) | Tiêu đề Ngắn | Phụ thuộc (`Depends On`) | Thẻ Chi tiết |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| **`MIRA-FOUND-01`** | `[ ]` | 0 | **TV1** (`src/types/*`, `src/components/wallet/*`) | Khởi tạo Next.js, `src/types/mira.ts`, Seed 30 ngày, `001_init_mira.sql`, nền tảng Ví MoMo giả lập (iPhone 17 Pro Max + nút MIRA kiểu Siri) & `src/app/page.tsx` | — | [Card](cards/MIRA-FOUND-01.md) |
| **`MIRA-DB-01`** | `[ ]` | 1 | **TV1** (`src/lib/db/*`, `src/app/api/demo/*`) | Cài Vitest + Supabase Server Client + Dual-Store Sync + `/api/demo/state` & `/api/demo/reset` | `MIRA-FOUND-01` | [Card](cards/MIRA-DB-01.md) |
| **`MIRA-RISK-01`** | `[x]` | 1 | **TV1** (`src/lib/risk-engine/*`) | Thuật toán Quy tắc Giao thoa 3 Trụ cột (`<= 15ms`) + Quét Phishing Typosquatting & Mule + Unit Tests | `MIRA-FOUND-01` | [Card](cards/MIRA-RISK-01.md) |
| **`MIRA-AI-01`** | `[ ]` | 1 | **TV1** (`src/lib/gemini/*`) | Gemini Structured Outputs (`gemini-2.5-flash`) + Smart Rule-Based Fallback (`< 50ms`) + Tests | `MIRA-RISK-01` | [Card](cards/MIRA-AI-01.md) |
| **`MIRA-API-01`** | `[ ]` | 1 | **TV1** (`src/app/api/mira/*`) | API `/api/mira/chat` (Agentic Payment, Ngân sách, Free-Form NLP, Phishing Scan) & `/api/mira/report-phishing` | `MIRA-DB-01`, `MIRA-AI-01` | [Card](cards/MIRA-API-01.md) |
| **`MIRA-API-02`** | `[ ]` | 1 | **TV1** (`src/app/api/risk/*`, `src/app/api/ops/*`) | API `/api/risk/evaluate`, `/api/risk/confirm-wakeup` & `/api/ops/decision` (Idempotency + Hoàn tiền) | `MIRA-DB-01`, `MIRA-AI-01` | [Card](cards/MIRA-API-02.md) |
| **`MIRA-UI-MOMO-01`** | `[ ]` | 2 | **TV2** (`src/components/wallet/*`, `src/components/momo-app/*`) | Nối API thật cho App Ví MoMo, Chat MIRA (nút tròn kéo thả + micro), Thẻ Chuyển tiền 1 chạm & Thẻ Phishing (`<code>` an toàn) | `MIRA-API-01` | [Card](cards/MIRA-UI-MOMO-01.md) |
| **`MIRA-UI-MOMO-02`** | `[ ]` | 2 | **TV2** (`src/components/momo-app/*`) | Nối API thật cho `WakeUpPromptModal` (30s) & Nhận kết quả Bảo vệ/Hoàn tiền Realtime trên App MoMo | `MIRA-API-02` | [Card](cards/MIRA-UI-MOMO-02.md) |
| **`MIRA-UI-OPS-01`** | `[ ]` | 2 | **TV3** (`src/components/judge-bar/*`, `src/app/page.tsx`) | Nối API thật cho `JudgeZeroFrictionBar` (`Reset Demo`, 4 Kịch bản) & Hoàn thiện Split-Screen `src/app/page.tsx` | `MIRA-DB-01` | [Card](cards/MIRA-UI-OPS-01.md) |
| **`MIRA-UI-OPS-02`** | `[ ]` | 2 | **TV3** (`src/components/guard-workspace/*`) | Nối Supabase Realtime + API `/api/ops/decision` cho `MiraGuardWorkspace` (Live Triage Queue, 3-line Brief, Mule Alert) | `MIRA-API-02` | [Card](cards/MIRA-UI-OPS-02.md) |
| **`MIRA-QA-01`** | `[ ]` | 3 | **TV1+2+3** (`tests/e2e/*`) | Playwright E2E toàn bộ `AC-001`..`AC-016` + 3+ Free-Form Live AI tests + Security/Secret Audit | `MIRA-UI-MOMO-01..02`, `MIRA-UI-OPS-01..02` | [Card](cards/MIRA-QA-01.md) |
| **`MIRA-REL-01`** | `[ ]` | 3 | **TV1+2** (`Vercel`, `README.md`) | Deploy Vercel (`USE_MOCK=false`, `GEMINI_API_KEY`, Supabase) + Đóng gói `.zip` sạch & `README.md` đủ 5 mục | `MIRA-QA-01` | [Card](cards/MIRA-REL-01.md) |
| **`MIRA-REL-02`** | `[ ]` | 3 | **TV3** (`docs/pitch/*`) | Hoàn thiện HDSD 1 trang A4 PDF, Slide `<= 10` trang PDF & Video Demo `<= 3` phút MP4 quay bản live | `MIRA-REL-01` | [Card](cards/MIRA-REL-02.md) |

---

## 2. Thứ tự Chạy Song song Tối ưu cho 3 Thành viên

```text
MIRA-FOUND-01
   ├── TV1 (Backend/AI/Risk): MIRA-DB-01 -> MIRA-RISK-01 -> MIRA-AI-01 -> (MIRA-API-01 + MIRA-API-02)
   ├── TV2 (Wallet & MIRA UI): MIRA-UI-MOMO-01 -> MIRA-UI-MOMO-02
   └── TV3 (Guard & Judge UI): MIRA-UI-OPS-01 -> MIRA-UI-OPS-02
          │
          ▼
       MIRA-QA-01 -> MIRA-REL-01 -> MIRA-REL-02
```
