# Graph Report - -momo-mira-copilot  (2026-12-02)

## Corpus Check
- 229 files · ~152,283 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .example 1, .ico 1)

## Summary
- 1057 nodes · 2129 edges · 83 communities (81 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `52546276`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- wallet.ts
- phishing-scanner.ts
- package.json
- WalletFlowModal.tsx
- risk-explainer.ts
- Software Development Blueprint (MoMo MIRA Template)
- BA-Blueprint-Agent/agent.yaml
- compilerOptions
- Giai đoạn 2: Phát triển Song song theo 3 Thành viên
- momo-mira
- Development Agent Runbook — MoMo MIRA
- Stitch UI Design & Prototyping Prompt — MoMo MIRA
- MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec)
- Instructions: BA Blueprint Agent (MoMo MIRA)
- Development-Agent/agent.yaml
- MoMo MIRA V2.2 — Tài Liệu Nghiệp Vụ Sản Phẩm (PRD Chính Thức)
- MoMo MIRA — BA Blueprint Agent & Development Agent
- repository_mapping
- 🛡️ MoMo MIRA — Intelligent Risk & Agentic Co-Pilot
- coding_standards
- locked_stack
- Development Delivery Report — MoMo MIRA
- Quality Gates — MoMo MIRA
- Blueprint & Release Review Checklist — MoMo MIRA
- BA Blueprint Agent (MoMo MIRA)
- Development Agent (MoMo MIRA)
- Skill: Functional Analysis (MoMo MIRA)
- Skill: Process Analysis (MoMo MIRA)
- Skill: Requirement Discovery (MoMo MIRA)
- paths
- policies
- MIRA-AI-01 — Gemini Structured Outputs & Smart Rule-Based Fallback
- MIRA-API-01 — API Trợ lý MIRA Chat & Báo cáo Phishing
- MIRA-API-02 — API Chấm điểm Rủi ro, Wake-Up Confirm & Ops Decision
- MIRA-DB-01 — Vitest Setup, Dual-Store Sync & Demo Reset API
- MIRA-FOUND-01 — Foundation Next.js, Contracts, Seed 30 ngày & App Ví MoMo Giả Lập
- MIRA-QA-01 — Playwright E2E, Free-Form AI Audit & Security Check
- MIRA-REL-02 — HDSD 1 trang A4 PDF, Slide <= 10 trang PDF & Video <= 3 phút MP4
- MIRA-RISK-01 — Bộ Chấm điểm 3 Trụ cột Chuẩn hóa & Quét Phishing/Mule
- MIRA-UI-MOMO-01 — Giao diện App MoMo, Chat MIRA & Thẻ Phishing An toàn
- MIRA-UI-MOMO-02 — Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime
- MIRA-UI-OPS-01 — Judge's Zero-Friction Bar & Split-Screen Sync Layout
- MIRA-UI-OPS-02 — MIRA Guard Workspace (Live Triage Queue & 1-Click Action)
- 3. Lộ trình Triển khai theo Giai đoạn (Phased Roadmap)
- mcp-tools.ts
- README.md
- Skill: API Generator (MoMo MIRA)
- Skill: Blueprint Generator (MoMo MIRA)
- Skill: Data Model Generator (MoMo MIRA)
- Skill: Use Case Generator (MoMo MIRA)
- bot.ts
- MIRA-REL-01 — Deploy Vercel Online & Đóng gói `.zip` Mã nguồn Chuẩn `subject.md`
- Skill: NFR Generator (MoMo MIRA)
- Skill: User Story Generator (MoMo MIRA)
- stack_policy
- subject.md
- BA Blueprint Agent Prompt (MoMo MIRA)
- TASK-REGISTRY.md
- Vietnam Payment Fraud & Mule Account Blind Stress-Test Dataset (2025–2026)
- inputs
- Blueprint Workflow (MoMo MIRA)
- Task Dispatch Prompt (MoMo MIRA Autopilot)
- miraBot.md
- ScopedMiraCache
- mira-security.ts
- MiraObservabilityStore
- api-routes.test.ts
- evals.ts
- rag.ts
- debug-engine.ts
- AI_FAST_CONTEXT — MoMo MIRA Copilot
- layout.tsx
- miraBotDebug.md
- MiraDebugPanel.tsx
- MoMoSimulatorApp.tsx
- RiskWarning.tsx
- MiraChatModal.tsx
- llm-adapter.ts
- IosVirtualKeyboard.tsx
- cn
- OffersTab.tsx
- debug-client-bridge.ts
- Giai đoạn 2: Phát triển Song song theo 3 Thành viên

## God Nodes (most connected - your core abstractions)
1. `cn()` - 48 edges
2. `buildRecipientKey()` - 25 edges
3. `formatVnd()` - 25 edges
4. `MoMoSimulatorApp()` - 24 edges
5. `normalizeBankOrWalletCode()` - 23 edges
6. `runDebugAction()` - 22 edges
7. `normalizeAccountNumber()` - 20 edges
8. `ActiveFlowModal` - 18 edges
9. `TransferFlow()` - 17 edges
10. `handleMiraBotRequest()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `4. Ngưỡng Sàn Bảo Vệ Cứng (`Escalation Floors`) & Phân Tầng Xử Lý` --references--> `V2ActionTier`  [INFERRED]
  docs/02-CAPABILITY-MAP-AND-SPEC.md → src/types/mira.ts
- `5. Ngân sách Độ trễ (Latency Budget) & Chiến lược Kiểm thử` --references--> `evaluateReceiverCentricV2()`  [INFERRED]
  docs/architecture/MIRA-Security-Architecture.md → src/lib/risk-engine/receiver-centric.ts
- `3. Threat Model & Ma trận Bảo mật (15 Thành phần)` --references--> `MiraAnswer`  [INFERRED]
  docs/architecture/MIRA-Security-Architecture.md → src/types/mira-security.ts
- `REQUIRED TYPES AND INTERFACES` --references--> `RecipientIntel`  [INFERRED]
  miraBot.md → src/types/mira-security.ts
- `REQUIRED TYPES AND INTERFACES` --references--> `BlacklistEntry`  [INFERRED]
  miraBot.md → src/types/mira-security.ts

## Import Cycles
- None detected.

## Communities (83 total, 2 thin omitted)

### Community 0 - "wallet.ts"
Cohesion: 0.14
Nodes (27): react, HistoryFilter, HistoryTab(), HistoryTabProps, getShortName(), HomeTab(), HomeTabProps, MiraChatModalProps (+19 more)

### Community 1 - "phishing-scanner.ts"
Cohesion: 0.07
Nodes (58): BANK_ALIAS_MAP, buildRecipientKey(), DEFAULT_USER_TRUSTED_KEYS, findRecipientIntel(), findRecipientIntelByAccountOnly(), normalizeAccountNumber(), normalizeBankOrWalletCode(), SEED_RECIPIENT_INTEL (+50 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (39): eslintConfig, dependencies, clsx@^2.1.1, lucide-react@^1.83.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, tailwind-merge@^3.7.1 (+31 more)

### Community 3 - "WalletFlowModal.tsx"
Cohesion: 0.15
Nodes (26): BankFundFlow(), BankSelector(), BillFlow(), createTxId(), DESTINATION_BANKS, DetailRow(), DeterministicQrSvg(), FlowHeader() (+18 more)

### Community 4 - "risk-explainer.ts"
Cohesion: 0.10
Nodes (33): buildAmountGroup(), buildContextGroup(), buildDossier(), buildHeadline(), buildReceiverAlert(), buildReceiverGroup(), buildRowFlags(), DossierFact (+25 more)

### Community 5 - "Software Development Blueprint (MoMo MIRA Template)"
Cohesion: 0.10
Nodes (20): 10. Non-Functional Requirements, 11. Security, Privacy and Compliance, 12. Delivery Plan and 3-Member Ownership, 13. Traceability Matrix, 14. Risks and Decisions, 15. Quality Review, 1. Executive Summary, 2. Scope (+12 more)

### Community 6 - "BA-Blueprint-Agent/agent.yaml"
Cohesion: 0.10
Nodes (19): description, existing_baseline, sources, status, goals, inputs, optional, required (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 8 - "Giai đoạn 2: Phát triển Song song theo 3 Thành viên"
Cohesion: 0.25
Nodes (7): Danh sách Công việc Chi tiết (Task Checklist cho 3 Thành viên), Giai đoạn 1: Khởi tạo Nền tảng & Hợp đồng Dữ liệu (Chung), Giai đoạn 3: Triển khai & Hoàn thiện Bộ Hồ sơ Dự thi, Task 10: Xuất bản Slide 10 trang PDF, HDSD 1 trang A4 PDF & Video Demo 3 phút, Task 1: Khởi tạo Next.js Full-Stack, Hợp đồng TypeScript (`src/types/mira.ts`), Khung `page.tsx` & Mock Adapter, Task 2: Khởi tạo Dữ liệu Mẫu 30 ngày, Kho Mule Account & Supabase SQL Migration (`persona-and-db`), Task 9: Kiểm thử Tổng thể (gồm Free-Form Live AI), Deploy Vercel & Đóng gói `.zip` Mã nguồn

### Community 9 - "momo-mira"
Cohesion: 0.09
Nodes (22): NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_USE_MOCK, args, context, dockerfile, path, required (+14 more)

### Community 10 - "Development Agent Runbook — MoMo MIRA"
Cohesion: 0.17
Nodes (11): 1. White-box (Vitest + ESLint + TypeScript), 2. Black-box (HTTP Contract + Playwright E2E), Cổng Bàn giao Cuối cùng (Hackathon Submission Gate), Development Agent Runbook — MoMo MIRA, Hợp đồng Hội thoại & Chính sách Stack, Hợp đồng MCP (Stitch & Playwright), Mẫu Báo cáo Mỗi State & Lệnh Push Thủ công, Mục tiêu (+3 more)

### Community 11 - "Stitch UI Design & Prototyping Prompt — MoMo MIRA"
Cohesion: 0.17
Nodes (11): 1. Mục tiêu & Ngôn ngữ Thiết kế (Design System), 2. Quy trình Thực hiện với Stitch MCP, 3. Prompt Mẫu Nhanh Cho MoMo MIRA, 4. Bảng Tra cứu Tool Stitch MCP, Bước 1: Khởi tạo Stitch Project & Design System, Bước 2: Sinh 4 Cụm Giao diện Cốt lõi (`generate_screen_from_text`), Bước 3: Bàn giao Bằng chứng (Evidence), Stitch UI Design & Prototyping Prompt — MoMo MIRA (+3 more)

### Community 12 - "MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec)"
Cohesion: 0.18
Nodes (10): 1. Ranh Giới Dữ Liệu Thực Tế Của Doanh Nghiệp (`On-Us` vs `Off-Us`), 2. Hai Cổng Lọc Trước Khi Chấm Điểm (`Policy Gates`), 3. Công Thức 3 Nhóm Tín Hiệu Khách Quan (`0` đến `99` điểm), 4. Ngưỡng Sàn Bảo Vệ Cứng (`Escalation Floors`) & Phân Tầng Xử Lý, Gate 1 — Chặn Cứng Danh Sách Đen (`SIMO_BLACKLIST`), Gate 2 — Luồng Xanh 0 Giây (`Fast-Pass = 0 điểm`), MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec), Nhóm A — Dòng Tiền Mạng Lưới & Dấu Hiệu Mule (`0` đến `45` điểm) (+2 more)

### Community 13 - "Instructions: BA Blueprint Agent (MoMo MIRA)"
Cohesion: 0.20
Nodes (9): 1. Discover: đối chiếu Baseline & hiểu thay đổi, 2. Define: cập nhật hoặc mở rộng đặc tả, 3. Verify Gates & Handoff cho Development Agent, Giao thức Nhận Lệnh Theo Mã Task (`[MÃ-TASK]`), Instructions: BA Blueprint Agent (MoMo MIRA), Quy trình Bắt buộc, Quy tắc Diễn đạt, Trạng thái Baseline Hiện tại (+1 more)

### Community 14 - "Development-Agent/agent.yaml"
Cohesion: 0.20
Nodes (9): artifacts, description, language, name, quality_gates, role, triggers, version (+1 more)

### Community 15 - "MoMo MIRA V2.2 — Tài Liệu Nghiệp Vụ Sản Phẩm (PRD Chính Thức)"
Cohesion: 0.20
Nodes (9): 1. Tầm Nhìn & Định Vị Theo Chủ Đề Cuộc Thi, 2. Bài Toán Thực Tế Của Ví Điện Tử & Ngân Hàng Số Tại Việt Nam, 3. Triết Lý Giải Pháp Của MoMo MIRA V2.2, 4. Ba Luồng Bảo Vệ Tự Động Hóa Cốt Lõi, 5. Bằng Chứng Kiểm Chứng Thực Nghiệm (`300 / 300` Kịch Bản Thực Tế), Luồng 1 — Trợ Lý AI MIRA Quét Tin Nhắn, Link Độc Hại & Kịch Bản Thao Túng, Luồng 2 — Khiên Xác Thực Thụ Hưởng Trước Khi Chuyển Tiền (`Pre-Transfer Shield`), Luồng 3 — Lá Chắn Miễn Dịch Cộng Đồng Tự Động (`Automated AI Crowd-Immunity`) (+1 more)

### Community 16 - "MoMo MIRA — BA Blueprint Agent & Development Agent"
Cohesion: 0.22
Nodes (9): 1. Vai trò (Roles), 2. Nguồn Sự thật Hiện tại (Baseline G1 Đã Duyệt), 3. Tech Stack & Định hướng Triển khai Hiện tại, 4. Giao việc theo Mã Task (Autopilot Task Dispatch Protocol), 5. Quy tắc Bảo vệ (Guardrails), 5. Quy ước Git & Đẩy code An toàn, 6. Tham chiếu Cấu hình Agent, MoMo MIRA — BA Blueprint Agent & Development Agent (+1 more)

### Community 17 - "repository_mapping"
Cohesion: 0.22
Nodes (9): agent_must_not_execute_push, block_mismatch, output_manual_commands, verify_remote_and_branch_before_push, repository_mapping, owner, push_policy, repository (+1 more)

### Community 18 - "🛡️ MoMo MIRA — Intelligent Risk & Agentic Co-Pilot"
Cohesion: 0.22
Nodes (9): 📚 1. Bộ Tài liệu Yêu cầu Sản phẩm & Đặc tả Nghiệp vụ (Chuẩn `srs-agent` / `ba-skills`), 👥 2. Phân công Công việc Tối ưu cho Đội 3 Thành viên (3-Person Hackathon Squad), 🛠️ 3. Tech Stack Chính thức, 🤖 4. Cấu hình BA & DEV Agents (Two-Stage Agentic SDLC), A. Bộ Yêu cầu Tổng thể, Phân tích Khoảng trống & Kiểm định (`docs/requirements/`), B. Danh mục 6 Use Case Đặc tả Chi tiết, Sơ đồ Mermaid & Task Breakdown (`docs/specs/`), C. Tài liệu Bổ trợ (PRD, Technical Spec & ADR), 🚀 Chạy nhanh bằng Docker (+1 more)

### Community 19 - "coding_standards"
Cohesion: 0.25
Nodes (8): coding_standards, comments, follow_existing_conventions, forbidden_without_justification, required_checks, not_required_for, policy, required_for

### Community 20 - "locked_stack"
Cohesion: 0.25
Nodes (8): ai, be, database_and_realtime, deploy, fe, language, test, locked_stack

### Community 21 - "Development Delivery Report — MoMo MIRA"
Cohesion: 0.25
Nodes (8): 1. Context and Traceability, 2. Stack Decision (Locked via `CR-001 / DEC-02`), 3. Build Output, 4. Verification Evidence, 5. Git Delivery (Monorepo `-momo-mira-copilot`), 6. Hackathon Submission Gate & Closure (`subject.md`), Development Delivery Report — MoMo MIRA, Manual push commands

### Community 22 - "Quality Gates — MoMo MIRA"
Cohesion: 0.29
Nodes (6): Gate 1: Context Ready, Gate 2: Requirement Ready, Gate 3: Solution Ready, Gate 4: Delivery Ready (Code & Verification), Gate 5: Hackathon Submission Ready (Theo `subject.md`), Quality Gates — MoMo MIRA

### Community 23 - "Blueprint & Release Review Checklist — MoMo MIRA"
Cohesion: 0.29
Nodes (6): Approval & Traceability, Blueprint & Release Review Checklist — MoMo MIRA, Business & Scope, Hackathon Deliverables (`subject.md`), Product & Requirements, Technical, Privacy & Security

### Community 24 - "BA Blueprint Agent (MoMo MIRA)"
Cohesion: 0.29
Nodes (6): BA Blueprint Agent (MoMo MIRA), Bối cảnh Hiện tại, Giao thức `[MÃ-TASK]` (Autopilot Handoff), Quy trình, Quy tắc, Tài liệu Tham chiếu

### Community 25 - "Development Agent (MoMo MIRA)"
Cohesion: 0.29
Nodes (6): Development Agent (MoMo MIRA), Mẫu Báo cáo Mỗi State & Push Thủ công, Nguyên tắc Bắt buộc, Quy chuẩn Chất lượng Code, Quy trình Triển khai & Kiểm thử, State Machine Đầu-Cuối

### Community 26 - "Skill: Functional Analysis (MoMo MIRA)"
Cohesion: 0.33
Nodes (5): Mẫu requirement, Mục tiêu, Skill: Functional Analysis (MoMo MIRA), Thực hiện, Đầu ra

### Community 27 - "Skill: Process Analysis (MoMo MIRA)"
Cohesion: 0.33
Nodes (5): Mục tiêu, Skill: Process Analysis (MoMo MIRA), Thực hiện, Đầu ra, Đầu vào

### Community 28 - "Skill: Requirement Discovery (MoMo MIRA)"
Cohesion: 0.33
Nodes (5): Mục tiêu, Skill: Requirement Discovery (MoMo MIRA), Thực hiện, Đầu ra, Đầu vào

### Community 29 - "paths"
Cohesion: 0.33
Nodes (6): paths, primary, backend_ai_risk, momo_and_guard_ui, wallet_foundation, branches

### Community 30 - "policies"
Cohesion: 0.33
Nodes (6): policies, database, github, mcp, secrets, testing_order

### Community 31 - "MIRA-AI-01 — Gemini Structured Outputs & Smart Rule-Based Fallback"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-AI-01 — Gemini Structured Outputs & Smart Rule-Based Fallback, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 32 - "MIRA-API-01 — API Trợ lý MIRA Chat & Báo cáo Phishing"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-API-01 — API Trợ lý MIRA Chat & Báo cáo Phishing, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 33 - "MIRA-API-02 — API Chấm điểm Rủi ro, Wake-Up Confirm & Ops Decision"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-API-02 — API Chấm điểm Rủi ro, Wake-Up Confirm & Ops Decision, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 34 - "MIRA-DB-01 — Vitest Setup, Dual-Store Sync & Demo Reset API"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-DB-01 — Vitest Setup, Dual-Store Sync & Demo Reset API, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 35 - "MIRA-FOUND-01 — Foundation Next.js, Contracts, Seed 30 ngày & App Ví MoMo Giả Lập"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-FOUND-01 — Foundation Next.js, Contracts, Seed 30 ngày & App Ví MoMo Giả Lập, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 36 - "MIRA-QA-01 — Playwright E2E, Free-Form AI Audit & Security Check"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, MIRA-QA-01 — Playwright E2E, Free-Form AI Audit & Security Check, Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), Tài liệu Tham chiếu, Yêu cầu Triển khai & Kiểm thử

### Community 37 - "MIRA-REL-02 — HDSD 1 trang A4 PDF, Slide <= 10 trang PDF & Video <= 3 phút MP4"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, MIRA-REL-02 — HDSD 1 trang A4 PDF, Slide <= 10 trang PDF & Video <= 3 phút MP4, Tiêu chí Nghiệm thu, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 38 - "MIRA-RISK-01 — Bộ Chấm điểm 3 Trụ cột Chuẩn hóa & Quét Phishing/Mule"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-RISK-01 — Bộ Chấm điểm 3 Trụ cột Chuẩn hóa & Quét Phishing/Mule, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 39 - "MIRA-UI-MOMO-01 — Giao diện App MoMo, Chat MIRA & Thẻ Phishing An toàn"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-UI-MOMO-01 — Giao diện App MoMo, Chat MIRA & Thẻ Phishing An toàn, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 40 - "MIRA-UI-MOMO-02 — Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-UI-MOMO-02 — Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 41 - "MIRA-UI-OPS-01 — Judge's Zero-Friction Bar & Split-Screen Sync Layout"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-UI-OPS-01 — Judge's Zero-Friction Bar & Split-Screen Sync Layout, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 42 - "MIRA-UI-OPS-02 — MIRA Guard Workspace (Live Triage Queue & 1-Click Action)"
Cohesion: 0.33
Nodes (5): File Sở hữu / Được phép Sửa, Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass), MIRA-UI-OPS-02 — MIRA Guard Workspace (Live Triage Queue & 1-Click Action), Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 43 - "3. Lộ trình Triển khai theo Giai đoạn (Phased Roadmap)"
Cohesion: 0.17
Nodes (11): 1. Tổng quan (Overview), 2. Quy ước Làm việc Nhóm trên 1 Repo GitHub Duy nhất (Git Workflow cho 3 Thành viên), 3. Lộ trình Triển khai theo Giai đoạn (Phased Roadmap), 4. Quản trị Rủi ro (Risks & Mitigations), Checkpoint 1: Foundation Sẵn sàng, Checkpoint 2: Ghép nối End-to-End (Split-Screen Sync), Dự án: MoMo MIRA — Intelligent Risk & Agentic Co-Pilot (Đội 3 Thành viên), Giai đoạn 1: Khởi tạo Khung Dự án & Hợp đồng Dữ liệu (Foundation — Cả đội dùng chung) (+3 more)

### Community 44 - "mcp-tools.ts"
Cohesion: 0.10
Nodes (24): nextConfig, next, GET(), POST(), miraCache, authorizeDebugAccess(), EVAL_DATASET_VERSION, OFFLINE_EVAL_DATASET (+16 more)

### Community 45 - "README.md"
Cohesion: 0.20
Nodes (5): 1. Bối Cảnh Quyết Định, 2. Quyết Định Kiến Trúc (V2.2 Hardened), 3. Hệ Quả & Bảo Chứng Chất Lượng, ADR-001: Kiến Trúc MoMo MIRA V2.2 — Bảo Vệ Người Dùng Cá Nhân Bằng AI Tự Động Hóa Tầng Ngầm, Danh Mục Use Cases Chính Thức — MoMo MIRA V2.2

### Community 46 - "Skill: API Generator (MoMo MIRA)"
Cohesion: 0.40
Nodes (4): Mục tiêu, Quy tắc, Skill: API Generator (MoMo MIRA), Đầu ra

### Community 47 - "Skill: Blueprint Generator (MoMo MIRA)"
Cohesion: 0.40
Nodes (4): Mục tiêu, Skill: Blueprint Generator (MoMo MIRA), Thực hiện, Đầu ra

### Community 48 - "Skill: Data Model Generator (MoMo MIRA)"
Cohesion: 0.40
Nodes (4): Kiểm tra, Mục tiêu, Skill: Data Model Generator (MoMo MIRA), Đầu ra

### Community 49 - "Skill: Use Case Generator (MoMo MIRA)"
Cohesion: 0.40
Nodes (4): Mục tiêu, Quy tắc, Skill: Use Case Generator (MoMo MIRA), Đầu ra bắt buộc

### Community 50 - "bot.ts"
Cohesion: 0.26
Nodes (13): POST(), classifyIntent(), handleMiraBotRequest(), mapPhishingSeverity(), MiraBotRequest, isLlmAllowedByPolicy(), DEFAULT_GEMINI_MODEL, getBigModelId() (+5 more)

### Community 51 - "MIRA-REL-01 — Deploy Vercel Online & Đóng gói `.zip` Mã nguồn Chuẩn `subject.md`"
Cohesion: 0.40
Nodes (4): MIRA-REL-01 — Deploy Vercel Online & Đóng gói `.zip` Mã nguồn Chuẩn `subject.md`, Tiêu chí Nghiệm thu, Tài liệu Tham chiếu, Yêu cầu Triển khai

### Community 52 - "Skill: NFR Generator (MoMo MIRA)"
Cohesion: 0.50
Nodes (3): Mục tiêu, Nhóm kiểm tra, Skill: NFR Generator (MoMo MIRA)

### Community 53 - "Skill: User Story Generator (MoMo MIRA)"
Cohesion: 0.50
Nodes (3): Mẫu, Mục tiêu, Skill: User Story Generator (MoMo MIRA)

### Community 54 - "stack_policy"
Cohesion: 0.50
Nodes (4): stack_policy, if_not_decided, record_as, status

### Community 55 - "subject.md"
Cohesion: 0.50
Nodes (3): Thành phần bài nộp, Yêu cầu sản phẩm, Đề bài

### Community 56 - "BA Blueprint Agent Prompt (MoMo MIRA)"
Cohesion: 0.50
Nodes (3): BA Blueprint Agent Prompt (MoMo MIRA), Quy trình Thực hiện, Tài liệu Tham chiếu

### Community 57 - "TASK-REGISTRY.md"
Cohesion: 0.50
Nodes (3): 1. Bảng Tổng hợp Mã Task, 2. Thứ tự Chạy Song song Tối ưu cho 3 Thành viên, MoMo MIRA — Task Registry (Bảng Điều phối Mã Task)

### Community 58 - "Vietnam Payment Fraud & Mule Account Blind Stress-Test Dataset (2025–2026)"
Cohesion: 0.50
Nodes (3): Cấu trúc thư mục, Phân bổ nhãn & tình huống, Vietnam Payment Fraud & Mule Account Blind Stress-Test Dataset (2025–2026)

### Community 59 - "inputs"
Cohesion: 0.67
Nodes (3): inputs, optional, required_one_of

### Community 62 - "miraBot.md"
Cohesion: 0.08
Nodes (24): CACHE, EVALUATION SYSTEM, FAILURE AND FALLBACK POLICY, GUARDRAILS, IMPLEMENTATION PROCESS, Input guardrail, MCP SERVER / TOOL PROTOCOL, OBSERVABILITY (+16 more)

### Community 63 - "ScopedMiraCache"
Cohesion: 0.12
Nodes (12): 1. Kiến trúc Tổng thể & Ranh giới Tin cậy (Trust-Boundary & Data-Flow), 2. Sequence Diagrams cho 3 Workflow Chính, 3. Threat Model & Ma trận Bảo mật (15 Thành phần), 4. Ma trận Phân quyền RBAC (Deny-by-Default), 5. Ngân sách Độ trễ (Latency Budget) & Chiến lược Kiểm thử, MIRA — Kiến trúc Bảo mật & Hệ thống Chống Gian Lận Thời Gian Thực (Step 2), Workflow A: Scan Suspicious Content (`POST /api/mira/scan` hoặc `POST /api/mira/chat`), Workflow B: Pre-Transfer Protection (`POST /api/mira/pre-transfer`) (+4 more)

### Community 64 - "mira-security.ts"
Cohesion: 0.11
Nodes (26): REQUIRED TYPES AND INTERFACES, defangUntrustedLinks(), ENCODED_PAYLOAD_PATTERNS, JAILBREAK_PATTERNS, PROMPT_INJECTION_PATTERNS, redactSecretsAndPii(), runOutputGuardrail(), SECRET_PATTERNS (+18 more)

### Community 65 - "MiraObservabilityStore"
Cohesion: 0.19
Nodes (5): MiraObservabilityStore, AuditEvent, PromptRecord, ToolTraceSpan, TraceContext

### Community 66 - "api-routes.test.ts"
Cohesion: 0.14
Nodes (10): vitest, POST(), RISK_ENGINE_VERSION, RULE_VERSIONS, resetFeatureFlagsAndKillSwitch(), runInputGuardrail(), stripZeroWidthAndObfuscation(), resetMcpRateLimits() (+2 more)

### Community 67 - "evals.ts"
Cohesion: 0.16
Nodes (16): buildRecommendedActions(), mapActionTierToDecision(), mapRiskLevel(), runPreTransferDecision(), shouldRunOnlineShadowExplanation(), currentFlags, currentKillSwitch, DEFAULT_FLAGS (+8 more)

### Community 68 - "rag.ts"
Cohesion: 0.22
Nodes (9): isRagAllowedByPolicy(), IndexedChunk, KNOWLEDGE_VERSION, MiraRagPipeline, normalizeTokens(), RawKnowledgeDoc, sanitizeChunkContent(), SEED_KNOWLEDGE_DOCS (+1 more)

### Community 69 - "debug-engine.ts"
Cohesion: 0.14
Nodes (34): GET(), POST(), FIXTURE_RELATIVE_PATH, GET(), getFixtureAbsolutePath(), POST(), MiraDebugPanelProps, DEBUG_ALLOWED_ROLES (+26 more)

### Community 70 - "AI_FAST_CONTEXT — MoMo MIRA Copilot"
Cohesion: 0.11
Nodes (16): 1. Tổng quan Dự án, 2. Tech Stack & Lệnh Kiểm tra, 3. Bản đồ Thư mục & File Trọng yếu, 4. Quy trình Giao việc (Autopilot Task Dispatch), 5. Guardrails Bắt buộc (Không được vi phạm), AI_FAST_CONTEXT — MoMo MIRA Copilot, 1. Khởi chạy nhanh dự án, 2. Hướng dẫn dùng MIRA AI Bot trên Ví MoMo (+8 more)

### Community 71 - "layout.tsx"
Cohesion: 0.33
Nodes (3): beVietnamPro, geistMono, metadata

### Community 72 - "miraBotDebug.md"
Cohesion: 0.50
Nodes (3): 7. File fixture và test integration, 8. Bảo mật debug panel, 9. Acceptance criteria

### Community 73 - "MiraDebugPanel.tsx"
Cohesion: 0.12
Nodes (22): ActionBtn(), ATTACK_SIGNAL_LABELS, BucketBox(), ButtonOpStatus, CATEGORY_VI, DECISION_LABEL_VI, FAILURE_LABELS, Field() (+14 more)

### Community 74 - "MoMoSimulatorApp.tsx"
Cohesion: 0.20
Nodes (16): HomePage(), MIRA_GREETING_DURATION_MS, clampOrbPos(), DEFAULT_ORB_POS, formatGreetingName(), isEditableInput(), MoMoSimulatorApp(), NavTabButton() (+8 more)

### Community 75 - "RiskWarning.tsx"
Cohesion: 0.14
Nodes (15): FactTile(), GROUP_ICON, LIGHT_STYLE, PopupLayer, ReceiverDossierCard(), RiskDetailContent(), RiskDetailSheet(), RiskPopup() (+7 more)

### Community 76 - "MiraChatModal.tsx"
Cohesion: 0.18
Nodes (16): buildMiraReply(), createMsgId(), formatMiraReply(), getShortName(), looksEnglish(), MiraChatModal(), MiraMessage, QUICK_PROMPTS (+8 more)

### Community 77 - "llm-adapter.ts"
Cohesion: 0.19
Nodes (13): buildContextAwareQuery(), buildDeterministicTemplate(), buildGeneralConversationReply(), formatNumberVn(), generateMiraExplanation(), LlmChatHistoryItem, tryEvaluateSimpleArithmetic(), getSystemPromptMeta() (+5 more)

### Community 78 - "IosVirtualKeyboard.tsx"
Cohesion: 0.18
Nodes (11): lucide-react, IosVirtualKeyboard(), IosVirtualKeyboardProps, mapPhysicalKey(), NUM_SYM_1, NUM_SYM_2, NUM_SYM_3, ROW_1 (+3 more)

### Community 79 - "cn"
Cohesion: 0.35
Nodes (10): GlassRectArm3D(), LOOK_ONLY_CYCLE, MagnifierProp(), MIRA_BEHAVIOR_CYCLE, MiraMascotBehavior, MiraOrbIcon(), MiraOrbIconProps, NotebookProp() (+2 more)

### Community 80 - "OffersTab.tsx"
Cohesion: 0.28
Nodes (8): BRAND_DEALS, BrandDeal, CHECKIN_DAYS, MoMoCoinBadge(), MysteryGiftBadge(), OffersTab(), XU_MISSIONS, VoucherItem

### Community 81 - "debug-client-bridge.ts"
Cohesion: 0.39
Nodes (7): applyDebugOverrideToEvaluation(), buildLiveDebugResultFromEval(), escalateTier(), scoreToV2Level(), tierRank(), tierToDecision(), RiskLevel

### Community 82 - "Giai đoạn 2: Phát triển Song song theo 3 Thành viên"
Cohesion: 0.29
Nodes (7): Giai đoạn 2: Phát triển Song song theo 3 Thành viên, Task 3: Xây dựng Bộ Chấm điểm Quy tắc 3 Trụ cột & Quét Phishing (`hybrid-risk-engine` - Tầng 1), Task 4: Xây dựng API Routes tích hợp Gemini Structured Outputs & Smart Fallback (`mira-agent-copilot`), Task 5: Xây dựng Khung Điện thoại App MoMo & Giao diện Chat Trợ lý MIRA (`momo-user-app-ui` - Phần 1), Task 6: Xây dựng Hộp thoại Cảnh tỉnh 30 giây & Màn hình Bảo vệ Realtime (`momo-user-app-ui` - Phần 2), Task 7: Xây dựng Thanh Điều khiển Chấm thi (Judge's Zero-Friction Bar), Task 8: Xây dựng Bàn làm việc MIRA Guard Workspace (`fintech-ops-workspace`)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `V2ActionTier` connect `mira-security.ts` to `wallet.ts`, `phishing-scanner.ts`, `evals.ts`, `risk-explainer.ts`, `MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec)`, `debug-client-bridge.ts`?**
  _High betweenness centrality (0.245) - this node is a cross-community bridge._
- **Should `wallet.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14112903225806453 - nodes in this community are weakly interconnected._
- **Why does `4. Ngưỡng Sàn Bảo Vệ Cứng (`Escalation Floors`) & Phân Tầng Xử Lý` connect `MoMo MIRA V2.2 — Đặc Tả Kỹ Thuật & Công Thức Chấm Điểm Rủi Ro (Hardened Spec)` to `mira-security.ts`?**
  _High betweenness centrality (0.236) - this node is a cross-community bridge._
- **Should `phishing-scanner.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06744956338452274 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06341463414634146 - nodes in this community are weakly interconnected._
- **Should `WalletFlowModal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14772727272727273 - nodes in this community are weakly interconnected._
- **Should `risk-explainer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09982174688057041 - nodes in this community are weakly interconnected._