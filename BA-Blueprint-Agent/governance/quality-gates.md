# Quality Gates — MoMo MIRA

## Gate 1: Context Ready
- Có business problem, outcome và phạm vi rạch ròi giữa **G1 (Hackathon)** và **G2 (Post-Hackathon)**.
- Stakeholder và đối tượng người dùng kép (**Người dùng Ví MoMo** + **Đội ngũ Fraud Ops/SecOps**) được xác định rõ.
- `Assumption`, `Constraint` và `Open Question` được tách riêng.

## Gate 2: Requirement Ready
- Requirement có ID ổn định (`BR`, `FR`, `RULE`, `UC`, `AC`), nguồn gốc (`[SRC]`, `[CONF]`, `[DER]`) và trạng thái xác nhận.
- Không có requirement mơ hồ nếu chưa có ngưỡng đo (VD: Tầng 1 `<= 15ms`, Gemini fallback `< 50ms`, Realtime `< 1s`).
- Mỗi requirement quan trọng đều có tiêu chí nghiệm thu `Given/When/Then` (bao gồm cả test nhập liệu tự do ngoài 4 kịch bản mẫu).

## Gate 3: Solution Ready
- Luồng chính (`Main Flow`), luồng rẽ (`Alternate Flow`) và ngoại lệ (`Exception Flow`) đầy đủ, không có trạng thái mồ côi trong State Machine.
- Tách bạch toán học (`TypeScript`) khỏi `Gemini LLM`, khóa ranh giới Server/Client (`GEMINI_API_KEY` chỉ ở `/api/*`), không thu âm cuộc gọi (`RULE-03`).
- Data Model, API Contract (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset`), Dual-Store Sync và bảo mật XSS (`<code>` cho phishing URL) được định nghĩa rõ.

## Gate 4: Delivery Ready (Code & Verification)
- Traceability từ `BR -> FR/RULE -> UC -> AC -> Test Evidence` đầy đủ trong `docs/requirements/traceability.json`.
- White-box tests (`Vitest`, `tsc --noEmit`, `eslint`) và Black-box tests (`API contract` + `Playwright E2E` cho Split-Screen & free-form inputs) đều pass với bằng chứng thật.
- Phân tách code đúng 3 nhánh (`feat/backend-ai-risk`, `feat/momo-user-app`, `feat/guard-workspace`), không lộ secret.

## Gate 5: Hackathon Submission Ready (Theo `subject.md`)
- **Sản phẩm trực tuyến:** Link Vercel hoạt động 24/7 trên trình duyệt ẩn danh (`< 2s`), không bắt đăng nhập, + file **HDSD tối đa 1 trang A4 (PDF)**.
- **Mã nguồn (`.zip`):** Không chứa `.env` thật (chỉ giữ `.env.example`), có `README.md` khai báo đủ **5 mục**: Cách chạy, Công nghệ sử dụng, **Danh sách Tài sản có sẵn**, Thư viện mã nguồn mở, Công cụ AI đã dùng.
- **Tài liệu mô tả:** Slide **tối đa 10 trang (PDF)** nêu rõ vấn đề, đối tượng người dùng kép, giải pháp 3 Trụ cột & kiến trúc Dual-View (kiểm tra kỹ trước khi nộp vì không sửa sau đó).
- **Video giới thiệu:** **Tối đa 3 phút (MP4)** quay trực tiếp sản phẩm chạy thật trên cả 4 luồng nghiệp vụ.
