# MoMo MIRA — Backlog Triển khai Đề xuất G1 (Đội 3 Thành viên)

**Trạng thái:** Baseline G1 để lập trình song song trên 1 Repo GitHub duy nhất (`momo-mira-copilot`).  
**Nguồn:** [MoMo_MIRA_Requirements_v1.0.md](MoMo_MIRA_Requirements_v1.0.md) và [6 Use Case Đặc tả](../specs/README.md).

---

## 1. Cổng Quyết định & Quy tắc Phối hợp 3 Thành viên

1. **Hợp đồng dữ liệu dùng chung (`src/types/mira.ts`) + Mock Client Adapter:** Được chốt ngay ở **Đợt 0** để Thành viên 2 và 3 dựng UI song song không bị nghẽn cổ chai bởi Thành viên 1 (chuyển sang API thật `USE_MOCK=false` từ 30/11).
2. **Phân tách thư mục & Nhánh Git chống xung đột (Zero Merge Conflict):**
   * **Thành viên 1 (`feat/backend-ai-risk`):** Phụ trách `src/types/`, `supabase/migrations/*`, `src/lib/db/`, `src/lib/risk-engine/`, `src/lib/gemini/` và `src/app/api/*`.
   * **Thành viên 2 (`feat/momo-user-app`):** Phụ trách `src/components/momo-app/*` (Khung điện thoại App MoMo `#A50064`, Thẻ Hồ sơ Hành vi, Khung chat MIRA, Phiếu chuyển tiền 1 chạm, Hộp thoại Cảnh tỉnh 30 giây & Màn hình nhận hoàn tiền Realtime).
   * **Thành viên 3 (`feat/guard-workspace`):** Phụ trách trang ghép chính `src/app/page.tsx` (Split-Screen `>= 1280px` + chuyển Tab responsive `NFR-07`), `src/components/guard-workspace/*`, `src/components/judge-bar/*` và bộ hồ sơ thuyết trình (Slide 10 trang PDF, HDSD 1 trang A4 PDF, Video Demo 3 phút).

---

## 2. Thứ tự Phụ thuộc theo Đợt Triển khai

| Đợt | Hạng mục Triển khai | Use Case / NFR Liên quan | Điều kiện Hoàn tất (Definition of Done) |
|---|---|---|---|
| **Đợt 0** | Khởi tạo Khung Next.js Full-Stack, Hợp đồng TypeScript & Dữ liệu Seed 30 ngày của 3 Persona | `UC-001`; `NFR-02`, `NFR-04` | `npm run build` sạch lỗi; 3 thành viên pull nhánh `main` về thấy sẵn 3 Persona (*Minh, Lan, Hoàng*) và kho `MuleAccountIntel` |
| **Đợt 1** | Xây dựng Lõi Chấm điểm 3 Trụ cột, Bộ quét Phishing & Các API Routes kết nối Gemini + Smart Fallback | `UC-002`, `UC-003`, `UC-004`, `UC-006` (Tầng Server); `NFR-01`, `NFR-08` | Các API `/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset` trả đúng JSON Schema trong `< 2.5s` (và `< 50ms` khi chạy Fallback) |
| **Đợt 2** | Xây dựng Giao diện Phân hệ 1 (App MoMo & Trợ lý MIRA) song song với Phân hệ 2 (MIRA Guard Workspace & Judge Bar) | `UC-001`..`UC-006` (Tầng UI: `UI01`..`UI04`); `NFR-05`, `NFR-06`, `NFR-07` | Hiển thị Split-Screen mượt mà; bấm được đủ 4 nút kịch bản mẫu trên thanh Judge Bar |
| **Đợt 3** | Ghép nối Đồng bộ Realtime 2 Chiều, Deploy Vercel & Đóng gói 4 Thành phần Bài nộp | Toàn bộ `AC-P01`..`AC-P08`; `NFR-03`, Requirement §14.2 | Đồng bộ 2 chiều `< 1 giây`; link Vercel chạy ổn định trên trình duyệt ẩn danh; hoàn tất file `.zip`, HDSD 1 trang A4 PDF, Slide 10 trang PDF & Video 3 phút |

---

## 3. Danh mục Task theo Từng Use Case

| Use Case | Tài liệu Task Breakdown Chi tiết | Mã FR / RULE Áp dụng | Thành viên Chính |
|---|---|---|---|
| **UC-001** | [Chuyển đổi Hồ sơ Thói quen Mẫu & Reset Demo](../specs/UC-001-switch-persona-and-reset-tasks.md) | `FR-01`, `FR-02`, `FR-03`; `RULE-03`, `RULE-14` | **Thành viên 1 & 3** |
| **UC-002** | [Chuyển tiền & Kiểm tra Ngân sách qua Trợ lý MIRA](../specs/UC-002-agentic-payment-and-budget-tasks.md) | `FR-04`, `FR-05`, `FR-06`; `RULE-01`, `RULE-02`, `RULE-04`, `RULE-11` | **Thành viên 1 & 2** |
| **UC-003** | [Chấm điểm 3 Trụ cột & Hộp thoại Cảnh tỉnh 30 giây](../specs/UC-003-behavioral-shield-and-wakeup-tasks.md) | `FR-07`, `FR-08`, `FR-09`, `FR-10`; `RULE-03..09`, `RULE-11` | **Thành viên 1 & 2** |
| **UC-004** | [Quét Tin nhắn, Link Phishing & Tài khoản Trung gian](../specs/UC-004-scan-phishing-and-mule-tasks.md) | `FR-11`; `RULE-10`, `RULE-11` | **Thành viên 1 & 2** |
| **UC-005** | [Điều phối Cảnh báo Realtime & Tóm tắt AI 3 dòng](../specs/UC-005-live-triage-and-ai-brief-tasks.md) | `FR-12`, `FR-13`, `FR-14`; `RULE-15` | **Thành viên 1 & 3** |
| **UC-006** | [Xử lý 1 Chạm & Đồng bộ Hoàn tiền Ngược về Ví MoMo](../specs/UC-006-ops-decision-and-reverse-sync-tasks.md) | `FR-15`; `RULE-08`, `RULE-09`, `RULE-12` | **Thành viên 1, 2 & 3** |

---

## 4. Các Task Xuyên suốt Không Được Bỏ Sót Trước Khi Nộp Bài

- [ ] **Bảo mật API Key (`RULE-13`, `NFR-04`):** Kiểm tra toàn bộ mã nguồn đảm bảo `GEMINI_API_KEY` chỉ được đọc tại `src/app/api/*` hoặc `src/lib/gemini/*` ở phía Server; xóa sạch file `.env` thật trước khi nén `.zip` nộp bài (chỉ giữ `.env.example`).
- [ ] **Kiểm chứng Quy tắc 3 Trụ cột với Giao dịch Mua đồ Second-hand (`AC-P03`, `AC-007`):** Đảm bảo kịch bản chuyển tiền lớn mua đồ cũ hợp lệ (`35–64đ`) đi qua mượt trong 1 giây, không bật hộp thoại 30 giây.
- [ ] **Kiểm chứng Không Nghe lén Cuộc gọi (`RULE-03`):** Nhấn mạnh rõ trên giao diện và trên Slide thuyết trình rằng MIRA chỉ sử dụng cờ trạng thái cuộc gọi hợp pháp của hệ điều hành (`OS Call State: is_in_call`) kết hợp độ lệch hành vi 30 ngày và tình báo tài khoản đích.
- [ ] **Kiểm chứng Chống Bấm Lặp & Chống Hoàn Tiền Trùng (`RULE-08`, `RULE-12`, `NFR-05`):** Bấm liên tiếp vào nút `[Chặn & Hoàn tiền]` không làm số dư ví của Cô Lan bị cộng dư quá `18.500.000đ`.
