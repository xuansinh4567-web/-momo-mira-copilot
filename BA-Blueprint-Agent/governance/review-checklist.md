# Blueprint & Release Review Checklist — MoMo MIRA

## Business & Scope
- [ ] Vấn đề, giá trị cốt lõi (thay thế Moni bằng MIRA + Guard Workspace) và outcome đo được rõ ràng.
- [ ] Phạm vi G1 (Hackathon) và G2 (mở rộng sau) tách bạch, phủ đúng 3 chủ đề (Trợ lý AI, Chống lừa đảo, An ninh mạng).
- [ ] Đối tượng người dùng kép (Người dùng MoMo + Đội ngũ Fraud Ops/SecOps) được nêu rõ.

## Product & Requirements
- [ ] Actor, trigger, precondition và postcondition rõ cho từng Use Case (`UC-001`..`UC-006`).
- [ ] Happy path, alternate path (giao dịch Second-hand `NOTICE 35-64đ`) và error path (`EX-*`) đầy đủ.
- [ ] Acceptance criteria `Given/When/Then` bao phủ cả 4 kịch bản mẫu lẫn nhập liệu tự do (free-form input).

## Technical, Privacy & Security
- [ ] Quy tắc 3 Trụ cột và phép cộng trừ ngân sách chạy bằng TypeScript thuần ở Server, không giao cho LLM.
- [ ] Không thu âm/nghe lén cuộc gọi (`RULE-03`); chỉ đọc cờ `is_in_call`.
- [ ] URL phishing render dưới dạng văn bản tĩnh (`<code>`), không tạo thẻ `<a>`.
- [ ] `POST /api/ops/decision` kiểm tra idempotency (`ops_decision === "WAITING"`) chống hoàn tiền lặp.
- [ ] `GEMINI_API_KEY` chỉ nằm ở Server `/api/*`; Smart Fallback `< 50ms` hoạt động khi Gemini timeout/lỗi.

## Approval & Traceability
- [ ] Mọi `Assumption` / `Open Question` có owner rõ ràng.
- [ ] `docs/requirements/traceability.json` không có requirement hoặc AC mồ côi.
- [ ] Ranh giới 3 nhánh Git (`feat/backend-ai-risk`, `feat/momo-user-app`, `feat/guard-workspace`) được tuân thủ.

## Hackathon Deliverables (`subject.md`)
- [ ] Link Vercel live chạy ổn định (`< 2s`) trên trình duyệt ẩn danh + HDSD `<= 1` trang A4 PDF.
- [ ] File `.zip` sạch `.env` thật + `README.md` đủ 5 mục (Cách chạy, Công nghệ, **Tài sản có sẵn**, Thư viện OSS, Công cụ AI).
- [ ] Slide mô tả `<= 10` trang PDF (nêu rõ vấn đề, giải pháp & đối tượng người dùng).
- [ ] Video MP4 `<= 3` phút quay sản phẩm chạy thật.
