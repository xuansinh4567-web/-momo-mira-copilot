# BẢN ĐỒ MÔ-ĐUN & ĐẶC TẢ KỸ THUẬT (CAPABILITY MAP & TECHNICAL SPEC)
## Dự án: MoMo MIRA — Intelligent Risk & Agentic Co-Pilot
*Tài liệu này được biên soạn theo chuẩn **Spec-Driven Development (`addyosmani/agent-skills`)** giúp các thành viên trong đội nắm rõ Tech Stack, kiến trúc dữ liệu, công thức chấm điểm rủi ro, hợp đồng dữ liệu AI (JSON Schema) và ranh giới từng mô-đun trước khi code.*

---

## 1. Tech Stack & Các Giả định Cốt lõi (Locked Decisions & Assumptions)

1. **Tech Stack Thống nhất:**
   * **Full-Stack Framework:** **Next.js (App Router, TypeScript)** — Triển khai 1 khối duy nhất trên **Vercel** (không tách rời server backend trên Render/Railway để loại bỏ hoàn toàn rủi ro ngủ đông server 40–60 giây khi Ban giám khảo chấm bài).
   * **Giao diện (UI):** **Tailwind CSS + Shadcn UI + Lucide Icons** — Hiển thị **Split-Screen (App MoMo & Trợ lý MIRA bên trái + Bàn làm việc MIRA Guard Workspace bên phải)**.
   * **Database & Realtime:** **Supabase (PostgreSQL + Supabase Realtime)** — Đồng bộ tức thì 2 chiều giữa Ví người dùng và Bàn làm việc Fintech Ops.
   * **AI Engine:** **Google Gemini API (`gemini-2.5-flash`)** sử dụng **Structured Outputs (JSON Schema)** qua Next.js Server Route Handlers (`/api/mira/*`).
2. **Bảo mật API Key:** Toàn bộ lời gọi tới **Google Gemini API** bắt buộc nằm ở tầng Server (`src/app/api/...`). Tuyệt đối không đặt `GEMINI_API_KEY` ở phía trình duyệt (Frontend).
3. **Cơ chế Hybrid AI (Thống kê bằng Code + Suy luận bằng LLM):** Điểm số lệch chuẩn hành vi ($Z$-score, tỷ lệ vượt hạn mức, khung giờ hoạt động, tần suất nhận tiền của Mule Account) được tính toán bằng **Code TypeScript thuần / SQL** trong dưới `15ms`. Gemini chỉ nhận kết quả thống kê (Risk Flags) và nội dung văn bản để suy luận kịch bản lừa đảo, sinh câu hỏi phản biện tâm lý và tóm tắt điều tra.
4. **Cơ chế Chịu lỗi (Zero-Downtime Fallback):** Trong trường hợp mạng chập chờn hoặc Gemini API hết hạn mức (Rate Limit) đúng lúc BGK đang chấm, hệ thống tự động kích hoạt tầng **Smart Rule-Based Fallback** dưới `50ms` với đúng cấu trúc JSON Schema để luồng demo không bao giờ bị lỗi màn hình trắng.

---

## 2. Bản đồ Phân rã Năng lực Hệ thống (Capability Map)

Dự án được chia thành **5 mô-đun độc lập có thể kiểm thử riêng**, sắp xếp theo thứ tự phụ thuộc một chiều:

| Mã Mô-đun (`Module ID`) | Trách nhiệm chính (Responsibility) | Phụ thuộc vào (`Depends on`) | Thành viên phụ trách (Đội 3 người) |
| :--- | :--- | :--- | :--- |
| **`persona-and-db`** | Quản lý 3 hồ sơ mẫu (Minh, Lan, Hoàng), 30 ngày lịch sử giao dịch, ngân sách theo danh mục, danh sách tài khoản trung gian (Mule Accounts) và nút Reset Demo. | — | **Thành viên 1** *(AI, Risk Engine & Data Lead)* |
| **`hybrid-risk-engine`** | Tính toán chỉ số lệch chuẩn hành vi bằng Code thuần + kết hợp Gemini Structured Output để chấm điểm rủi ro, phân tích URL phishing và sinh câu hỏi phản biện tâm lý. | `persona-and-db` | **Thành viên 1** *(AI, Risk Engine & Data Lead)* |
| **`mira-agent-copilot`** | Xử lý ngôn ngữ tự nhiên trong khung chat MIRA: bóc tách lệnh chuyển tiền, kiểm tra ngân sách, quét tin nhắn/link lừa đảo và trả về thẻ tương tác (Interactive Cards). | `persona-and-db`, `hybrid-risk-engine` | **Thành viên 1** *(AI, Risk Engine & Data Lead)* |
| **`momo-user-app-ui`** | Khung giả lập App MoMo + Trợ lý MIRA (Persona Switcher, Behavioral Profile Card, khung chat MIRA, phiếu chuyển tiền 1 chạm, Popup Phản biện tâm lý 30s). | `mira-agent-copilot`, `hybrid-risk-engine` | **Thành viên 2** *(Frontend Lead — App MoMo & MIRA UI)* |
| **`fintech-ops-workspace`** | Bàn làm việc MIRA Guard Workspace cho đội Fraud Ops & SecOps: Hàng đợi cảnh báo Realtime, Tóm tắt AI 3 dòng, Đồ thị Mule Account, cụm nút hành động 1 chạm & Thanh kịch bản Test 1-Click cho BGK. | `persona-and-db`, `hybrid-risk-engine` | **Thành viên 3** *(Frontend — Guard Workspace & Pitching)* |

**Thứ tự xây dựng (Build Order):**
`persona-and-db` $\rightarrow$ `hybrid-risk-engine` $\rightarrow$ `mira-agent-copilot` $\rightarrow$ (`momo-user-app-ui` song song với `fintech-ops-workspace`)

---

## 3. Cấu trúc Thư mục Dự án (Next.js Full-Stack Structure)

```text
MoMoHackathon/
├── docs/                                 # Bộ tài liệu Nghiệp vụ, Spec & ADR cho đội
├── src/
│   ├── app/
│   │   ├── page.tsx                      # Màn hình chính Split-Screen (Zero-Friction Bar + Dual-View)
│   │   ├── api/
│   │   │   ├── mira/chat/route.ts        # API Trợ lý MIRA (Thanh toán, Ngân sách, Quét Phishing)
│   │   │   ├── risk/evaluate/route.ts    # API Chấm điểm rủi ro Hybrid & Can thiệp tâm lý 30s
│   │   │   ├── ops/decision/route.ts     # API Xử lý 1 chạm từ Fintech Ops (Duyệt / Chặn / Blacklist)
│   │   │   └── demo/reset/route.ts       # API Reset dữ liệu 3 Persona về trạng thái chuẩn
│   ├── components/
│   │   ├── judge-bar/                    # Thanh chọn nhanh Persona & 4 nút Kịch bản Test 1-Click
│   │   ├── momo-app/                     # Phân hệ 1: Khung điện thoại MoMo & Trợ lý MIRA
│   │   └── guard-workspace/              # Phân hệ 2: Bàn làm việc Fraud Ops & SecOps
│   ├── lib/
│   │   ├── db/                           # Kết nối Supabase, Realtime Hooks & Seed Data 30 ngày
│   │   ├── risk-engine/                  # Tầng 1: Thuật toán thống kê lệch chuẩn & URL Scanner
│   │   └── gemini/                       # Tầng 2: Gemini Structured Outputs & Smart Fallback
└── tests/                                # Unit & Integration Tests cho Hybrid Risk Engine
```

---

## 4. Thiết kế Cơ sở Dữ liệu (Database Schema — PostgreSQL / Supabase)

Hệ thống chỉ cần **4 bảng cốt lõi** được thiết kế tinh gọn, chuẩn hóa để hỗ trợ cả thống kê hành vi lẫn đồng bộ Realtime:

```mermaid
erDiagram
    PERSONAS ||--o{ TRANSACTIONS : "thực hiện"
    PERSONAS ||--o{ BUDGETS : "thiết lập"
    TRANSACTIONS ||--o| RISK_CASES : "bị gắn cờ"

    PERSONAS {
        string id PK "minh_sv | lan_tieuthuong | hoang_vp"
        string full_name "Tên hiển thị"
        int age "Tuổi"
        string occupation "Nghề nghiệp"
        bigint wallet_balance "Số dư ví hiện tại (VND)"
        int avg_tx_amount "Trung bình giao dịch 30 ngày"
        int max_historical_tx "Giao dịch lớn nhất từng chuyển"
        string active_hours_range "VD: 06:30-18:00"
        jsonb trusted_contacts "Danh sách người nhận quen"
    }

    BUDGETS {
        string id PK
        string persona_id FK
        string category "Ăn uống | Hóa đơn | Mua sắm"
        bigint monthly_limit "Hạn mức tháng"
        bigint current_spent "Đã chi trong tháng"
    }

    TRANSACTIONS {
        string id PK
        string persona_id FK
        string recipient_name "Tên người nhận"
        string recipient_account "SĐT hoặc STK nhận"
        bigint amount "Số tiền (VND)"
        string category "Danh mục"
        string message "Lời nhắn chuyển tiền"
        boolean is_in_call "Cờ: Đang trong cuộc gọi thoại"
        int risk_score "Điểm rủi ro (0-100)"
        string status "COMPLETED | PENDING_HOLD | BLOCKED_REFUNDED | APPROVED_BY_OPS"
        timestamp created_at
    }

    RISK_CASES {
        string id PK
        string transaction_id FK
        string persona_id FK
        int risk_score "0-100"
        string risk_level "LOW | MEDIUM | HIGH | CRITICAL"
        string scam_type "AUTHORITY_IMPERSONATION | PHISHING_BIOMETRIC | TASK_SCAM | SAFE"
        jsonb risk_flags "Danh sách cờ lệch chuẩn"
        jsonb psychological_questions "3 câu hỏi phản biện tâm lý cho User"
        jsonb ops_summary_lines "3 dòng tóm tắt điều tra cho Fintech Ops"
        jsonb mule_account_info "Thông tin tài khoản nhận đáng ngờ"
        string ops_decision "WAITING | APPROVED | BLOCKED_AND_REFUNDED | BLACKLISTED"
        timestamp updated_at
    }
```

---

## 5. Đặc tả Thuật toán Chấm điểm Rủi ro Lai (Hardened 3-Pillar Hybrid Risk Engine)

### 5.0. Nguyên lý Cốt lõi: Kiến trúc 4 Bước (Hard & Escalation Gates $\rightarrow$ 3 Trụ cột Mượt $\rightarrow$ AI Ngữ cảnh $\rightarrow$ Feedback Loop)
Hệ thống **không hardcode theo từng tên kịch bản lừa đảo**, mà đánh giá theo kiến trúc chuẩn doanh nghiệp chống lách luật & chống báo oan, với **`eval_amount = max(amount, rolling_60m_to_untrusted)`**:
0. **Tầng 0 — Hard Policy Gates, Escalation Floors & Guardrails:**
   * **`BLACKLISTED` (`RULE-09`):** chặn thẳng **`100/100` (`BLOCKED_BLACKLIST`)** bất kể số tiền nhỏ hay lớn.
   * **`SUSPECTED_MULE` (`RULE-07`):** nâng sàn cứng tối thiểu **`80đ` (`CRITICAL_ESCROW_HOLD`)** để đẩy vào `PENDING_HOLD` & Guard Workspace, tránh trường hợp chuyển tiền vừa/nhỏ tới Mule chỉ ra `45đ` (`NOTICE`).
   * **Sàn gọi điện tới người lạ (`CALL_TO_UNTRUSTED_FLOOR`):** nếu `(is_in_call || recent_call_ended_within_5m)` **VÀ** người nhận chưa tin cậy **VÀ** `eval_amount >= 200.000đ` $\rightarrow$ nâng sàn tối thiểu **`65đ` (`WAKE_UP_PROMPT`)**.
   * **Ngưỡng miễn trừ tiền nhỏ (`MATERIALITY_EXEMPT`):** chỉ miễn cờ vượt trần/vét ví/sàn cuộc gọi khi **đồng thời** `eval_amount < 200.000đ` *(cả lệnh hiện tại lẫn tổng 60 phút đều `< 200k`)*, `velocity_30m_count < 3` và STK sạch `CLEAN`. Nếu chia nhỏ làm tổng 60p $\ge 200\text{k}$ thì miễn trừ tự hủy.
   * **Sàn tài khoản mới (`Cold-Start Floor`):** tài khoản có `< 5` giao dịch dùng `effective_max = max(max_historical_tx, 3.000.000đ)` và `effective_avg = max(avg_tx_amount, 300.000đ)`.
1. **Trụ cột 1 — `Sender_Anomaly_Score` (0 – 45 điểm):** Tính trên `eval_amount` với đường cong tỷ lệ mượt theo `eval_amount / effective_max`, vét ví có điều kiện (`>= 500.000đ`), và nhồi lệnh/chia nhỏ `>= 3` lệnh/30p.
2. **Trụ cột 2 — `Context_Manipulation_Score` (0 – 35 điểm):** Đo áp lực thao túng thời gian thực: đang trong cuộc gọi (`is_in_call`) hoặc vừa tắt cuộc gọi `<= 5 phút` (`recent_call_ended_within_5m`), lệch giờ sinh hoạt, copy-paste vội / tiếp xúc phishing, và tín hiệu cưỡng ép phụ trợ.
3. **Trụ cột 3 — `Receiver_Graph_Score` (-25 – 45 điểm):** Trừ `-25đ` nếu là người quen hoặc cặp đã được Ops duyệt trước đó (`adaptive_verified_whitelist`, chỉ áp dụng khi STK sạch); `+15đ` nếu người mới sạch; `+35đ` (tối đa `45đ` + sàn `>= 80đ`) nếu `SUSPECTED_MULE`.

* **Định lý Phân tách Giao dịch Thật vs. Lừa đảo:**
  * **Giao dịch Thật (kể cả mua đồ Second-hand lớn hoặc giao dịch nhỏ `< 200k`):** Không chạm bất kỳ Hard/Escalation Gate nào và chỉ kích hoạt tối đa **1 trụ cột** (`Sender`) hoặc được `MATERIALITY_EXEMPT` $\rightarrow$ Tổng điểm luôn dưới `65` (`SAFE`/`NOTICE`), đi qua ngay.
  * **Giao dịch Lừa đảo (mọi biến thể):** Hội tụ đủ trọng số từ $\ge 2$ trụ cột **HOẶC** kích hoạt Escalation Gate (`CALL_TO_UNTRUSTED >= 65`, `SUSPECTED_MULE >= 80`, `BLACKLIST = 100`) $\rightarrow$ Tổng điểm $\ge 65$ $\rightarrow$ Kích hoạt Gemini LLM phân tích ngữ cảnh mở và sinh câu hỏi cảnh tỉnh / tạm giữ.

### 5.1. Tầng 1: Chấm điểm Thống kê & Quy tắc bằng Code thuần (`Hardened Statistical & Heuristic Scorer`)
Thực thi tức thì (`<= 15ms`) trước khi gọi LLM từ **8 quy tắc định lượng**:

| STT | Tiêu chí chấm điểm | Điều kiện kích hoạt cụ thể (Rule / Formula) | Điểm cộng / Sàn | Mã Cờ (`Risk Flag`) |
| :--- | :--- | :--- | :--- | :--- |
| **0a** | **Hard Gate: Blacklist & Mule Escalation** | `risk_status == 'BLACKLISTED'` trả ngay `100đ`. `risk_status == 'SUSPECTED_MULE'` áp dụng sàn tối thiểu `max(score, 80đ)` | `100đ` / `Sàn >= 80đ` | `BLOCKED_BLACKLIST` / `SUSPECTED_MULE_OR_REPORTED_ACCOUNT` |
| **0b** | **Guardrail: Miễn trừ tiền nhỏ & Sàn gọi người lạ** | `eval_amount = amount + prior_60m_untrusted_sum` & `eval_velocity_30m = prior_30m_untrusted_count + 1` (tính cả lệnh đang xét). `MATERIALITY_EXEMPT` khi `eval_amount < 200k` & `eval_velocity_30m < 3` & STK `CLEAN`. Ngược lại nếu `(is_in_call || recent_call_ended_within_5m)` & người lạ & `eval_amount >= 200k` $\rightarrow$ sàn `>= 65đ` | `Miễn cờ / Sàn >= 65đ` | `MATERIALITY_EXEMPT` / `CALL_TO_UNTRUSTED_FLOOR` |
| **1** | **Đường cong Vượt trần Lịch sử (trên `eval_amount`)** | Tính `ratio = eval_amount / effective_max` (khi không `MATERIALITY_EXEMPT`): `1.0 < ratio <= 1.5` (`+10đ`), `1.5 < ratio <= 3.0` (`+18đ`), `ratio > 3.0` (`+25đ`) | `+10 ~ +25 điểm` | `EXCEEDS_HISTORICAL_MAX` |
| **2** | **Đột biến Trung bình & Vét ví có Điều kiện** | `eval_amount >= 10 * effective_avg` hoặc (`eval_amount >= 500k` & `>= 0.7 * wallet_balance`) $\rightarrow$ `+20đ`; mức vừa `>= 5 * effective_avg` hoặc (`>= 500k` & `>= 0.45 * balance`) $\rightarrow$ `+12đ` | `+12 ~ +20 điểm` | `EXTREME_AMOUNT_OR_BALANCE_DRAIN` |
| **3** | **Nhồi lệnh / Chia nhỏ né trần (`Smurfing`)** | Chuyển `eval_velocity_30m >= 3` tới STK lạ (hủy luôn `MATERIALITY_EXEMPT`, `+25đ` Sender, trần `45đ`) KÈM **sàn `>= 65đ`** nếu kèm vượt trần/vét ví/`>= 5` lệnh từ `500k` và **sàn `>= 80đ`** nếu vét `>= 70%` hoặc `>= 10` lệnh (`>= 500k`) | `+25đ` / Sàn `65–80đ` | `STRUCTURING_OR_VELOCITY_PATTERN` / `SMURFING_VELOCITY_FLOOR` |
| **4** | **Trạng thái Cuộc gọi & Dư âm `<= 5 phút`** | `is_in_call == true` (`+25đ`) hoặc vừa tắt cuộc gọi trong `<= 5 phút` (`recent_call_ended_within_5m == true`, `+20đ`) khi chuyển cho STK chưa trusted (hoặc cho người quen nếu kèm từ khóa cưỡng ép / `S_Sender >= 35`) | `+20 ~ +25 điểm` | `ACTIVE_OR_RECENT_CALL_DURING_TX` |
| **5** | **Khung giờ bất thường & Thao tác vội** | Ngoài `active_hours_range` (`+15đ`); dán STK vội hoặc vừa gặp cảnh báo phishing trong 30p (`+10đ`) | `+10 ~ +25 điểm` | `OFF_HOURS_ACTIVITY` / `FAST_PASTE_OR_PHISHING` |
| **6** | **Tín hiệu Tài khoản Đích & Adaptive Whitelist** | `trusted_contacts` hoặc đã được Ops duyệt khi STK `CLEAN` (`-25đ`, **tạm đình chỉ về `0đ`** nếu kèm cưỡng ép hoặc `S_Sender >= 35 & S_Context >= 25`); người mới sạch (`+15đ`); `SUSPECTED_MULE` (`min(45, (15 nếu người mới) + 35)` điểm, kèm sàn `>= 80đ`) | `-25 ~ +45 điểm` | `TRUSTED_OR_OPS_VERIFIED_DISCOUNT` / `SUSPECTED_MULE_OR_REPORTED_ACCOUNT` |
| **7** | **Ngữ nghĩa Phối hợp (Code + Gemini LLM)** | Code gắn cờ phụ trợ (`+10đ`, trần cột 2 là `35đ`) khi có cụm cưỡng ép rõ ràng; tầng Gemini đọc toàn bộ ngữ cảnh lời nhắn kể cả khi để trống hay ngụy trang *"mua hàng"* | `+0 ~ +10 điểm` | `HIGH_RISK_MESSAGE_KEYWORDS` |

* **Quy đổi 4 Ngưỡng Hành động (`4-Tier Action Threshold` — Bảo vệ tối đa nhưng không bao giờ khóa oan người dùng thật):**
  * **Mức 1 (`0 – 34 điểm` — `SAFE`):** Giao dịch thường ngày hoặc chuyển tiền lớn cho người thân trong danh bạ quen $\rightarrow$ **Chuyển thành công ngay lập tức (1 chạm)**.
  * **Mức 2 (`35 – 64 điểm` — `NOTICE`):** Giao dịch số tiền lớn cho người mới nhưng tài khoản nhận sạch và không có dấu hiệu thao túng (VD: Mua đồ Second-hand hợp lệ, đóng tiền cọc nhà) $\rightarrow$ **KHÔNG bật hộp thoại 30 giây, KHÔNG khóa tiền.** Chỉ hiển thị nhãn thông tin xanh/vàng nhẹ trên phiếu chuyển tiền; bấm xác nhận là tiền đi ngay trong 1 giây.
  * **Mức 3 (`65 – 79 điểm` — `WAKE_UP_PROMPT`):** Giao dịch có nhiều yếu tố bất thường (VD: chuyển tiền lớn lúc 2h sáng cho người lạ) $\rightarrow$ Bật **Hộp thoại Cảnh tỉnh 30 giây** với các câu hỏi chẩn đoán của Gemini. Nếu tài khoản nhận không nằm trong danh sách đen và người dùng xác nhận **`[Không bị ai thao túng — Đây là giao dịch thật của tôi]`** $\rightarrow$ **Cho phép chuyển tiền thành công ngay sau khi đóng hộp thoại**, không giữ tiền 15 phút.
  * **Mức 4 (`80 – 100 điểm` — `CRITICAL_ESCROW_HOLD`):** Hội tụ dấu hiệu lừa đảo đặc biệt nghiêm trọng (vừa nghe điện thoại vừa vét sạch ví chuyển cho người lạ, HOẶC tài khoản nhận là Mule Account gom tiền lừa đảo, HOẶC người dùng bấm chọn **`[Có, người gọi tự xưng là Công an / yêu cầu giữ bí mật]`**) $\rightarrow$ Kích hoạt **`PENDING_HOLD` (Tạm giữ bảo vệ 15 phút)** và bắn sự kiện khẩn cấp sang **MIRA Guard Workspace** để nhân viên Fintech can thiệp.

---

### 5.2. Tầng 2: Hợp đồng Dữ liệu Gemini AI (Structured Output JSON Schemas)

#### Schema A: Đầu ra của Trợ lý MIRA Co-Pilot (`MiraCopilotResponseSchema`)
Khi người dùng nhập bất kỳ tin nhắn nào vào khung chat MIRA (lệnh chuyển tiền, hỏi chi tiêu, hoặc dán tin nhắn/link nghi lừa đảo), Gemini luôn trả về đúng định dạng JSON sau:

```json
{
  "intent": "PAYMENT_EXECUTION | BUDGET_INQUIRY | SCAM_LINK_SCAN | GENERAL_FINANCE_HELP",
  "mira_reply_text": "MIRA đã chuẩn bị sẵn phiếu chuyển 200.000đ tiền ăn lẩu cho Đạt Thành rồi nhé! Lưu ý nhỏ là khoản này sẽ làm quỹ Ăn uống tháng này vượt hạn mức 50.000đ.",
  "payment_draft": {
    "recipient_name": "Đạt Thành",
    "recipient_account": "0903888889",
    "is_trusted_contact": true,
    "amount": 200000,
    "category": "Ăn uống",
    "note": "Tiền ăn lẩu tối nay",
    "budget_impact": {
      "category": "Ăn uống",
      "monthly_limit": 2000000,
      "spent_before": 1850000,
      "spent_after": 2050000,
      "is_over_budget": true,
      "over_budget_amount": 50000,
      "suggestion": "Bạn có thể trích tạm 50.000đ từ quỹ Giải trí (còn dư 400.000đ) sang nhé."
    }
  },
  "scam_scan_result": null
}
```

#### Schema B: Đầu ra Phân tích Rủi ro & Can thiệp Tâm lý (`RiskInterventionSchema`)
Khi một giao dịch có `risk_score >= 65` hoặc khi quét tin nhắn/link lừa đảo, Gemini trả về JSON đồng thời phục vụ cả **Màn hình Người dùng** lẫn **Màn hình Nhân viên Fintech**:

```json
{
  "scam_pattern_code": "AUTHORITY_IMPERSONATION",
  "scam_pattern_name": "Giả danh Cơ quan Công an / Pháp luật thao túng tâm lý",
  "confidence_percent": 96,
  "user_intervention": {
    "headline": "Cô Lan ơi, xin dừng lại 30 giây để MIRA bảo vệ tiền của cô!",
    "empathy_explanation": "Giao dịch 15.000.000đ này cao gấp 45 lần mức chi tiêu hàng ngày của cô và đang thực hiện trong khi cô nghe điện thoại từ một người nhận hoàn toàn mới.",
    "reflection_questions": [
      "Người đang nói chuyện điện thoại có tự xưng là Công an, Viện kiểm sát và báo cô liên quan đến một vụ án không?",
      "Họ có yêu cầu cô giữ bí mật tuyệt đối, không được hỏi ý kiến con cái trong gia đình không?",
      "Cơ quan nhà nước KHÔNG BAO GIỜ yêu cầu chuyển tiền vào tài khoản cá nhân để 'xác minh trong sạch'. Cô có muốn tạm dừng để kiểm tra lại không?"
    ]
  },
  "fintech_ops_brief": {
    "line_1_anomaly": "Khách hàng Nữ (52t) chuyển 15.000.000đ (+4.400% so với TB 30 ngày, vượt trần lịch sử 2.000.000đ) khi đang trong cuộc gọi thoại.",
    "line_2_scam_hypothesis": "Khớp 96% kịch bản Giả danh Công an/Viện kiểm sát ép chuyển tiền xác minh hồ sơ (từ khóa: 'phục vụ điều tra xác minh').",
    "line_3_network_intel": "Tài khoản nhận 9988776655 (NGUYEN VAN HUNG) là tài khoản trung gian (Mule Account) vừa gom 4 giao dịch bất thường từ 4 tỉnh thành trong 45 phút qua.",
    "recommended_action": "BLOCK_REFUND_AND_BLACKLIST"
  }
}
```

---

## 6. Ranh giới Kỹ thuật & Quy tắc An toàn (Boundaries)

* **LUÔN LUÔN (Always Do):**
  * Kiểm tra định dạng JSON trả về từ Gemini bằng Schema Validator (Zod / TypeScript interface) trước khi render lên UI.
  * Có sẵn dữ liệu Seed (3 Persona + 30 ngày lịch sử giao dịch + 3 ca cảnh báo mẫu) để trang web vừa mở lên đã có đầy đủ biểu đồ và số liệu sống động.
  * Mọi thao tác ở Phân hệ 2 (Duyệt / Chặn & Hoàn tiền / Blacklist) phải cập nhật trạng thái ngay lập tức sang Phân hệ 1 mà không cần F5 trình duyệt.
* **HỎI TRƯỚC KHI LÀM (Ask First):**
  * Thay đổi cấu trúc bảng cơ sở dữ liệu cốt lõi hoặc thêm thư viện nặng làm chậm tốc độ tải trang lần đầu.
* **TUYỆT ĐỐI KHÔNG (Never Do):**
  * Không hardcode `GEMINI_API_KEY` hoặc Service Role Key ở phía Client.
  * Không bắt Ban giám khảo phải tạo tài khoản, nhập email/mật khẩu hoặc chờ đợi quá 3 giây cho một thao tác.
  * Không để ứng dụng bị crash nếu người dùng nhập số tiền âm, ký tự lạ hoặc khi API AI phản hồi chậm.

---

## 7. Tiêu chí Nghiệm thu Sản phẩm (Success Criteria)

Sản phẩm được coi là sẵn sàng nộp bài và thuyết trình chung kết khi đạt 100% các tiêu chí kiểm thử sau:

1. **Zero-Friction Test:** Mở URL sản phẩm trên trình duyệt ẩn danh $\rightarrow$ Vào thẳng giao diện Split-Screen trong `< 2 giây`, không cần đăng nhập.
2. **Persona Switching Test:** Bấm chuyển qua lại giữa *Bạn Minh*, *Cô Lan*, *Anh Hoàng* $\rightarrow$ Số dư ví, Thẻ Thói quen 30 ngày, Hạn mức ngân sách và Lịch sử giao dịch cập nhật tức thì.
3. **MIRA Agentic Payment Test:** Bấm kịch bản mẫu *"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành..."* $\rightarrow$ MIRA tạo đúng thẻ chuyển tiền `200.000đ`, cảnh báo vượt ngân sách ăn uống `50.000đ` và cho phép bấm xác nhận chuyển thành công.
4. **Behavioral Shield & Two-Way Realtime Test:** Ở hồ sơ *Cô Lan*, bật `[Đang trong cuộc gọi thoại]` và chạy kịch bản chuyển `15.000.000đ` $\rightarrow$ MIRA bật Popup Phản biện Tâm lý 30 giây $\rightarrow$ Đẩy ca sang **MIRA Guard Workspace** bên phải kèm bản tóm tắt AI 3 dòng $\rightarrow$ Bấm `[Chặn & Hoàn tiền + Blacklist]` ở bên phải $\rightarrow$ Màn hình Ví MoMo của Cô Lan ở bên trái lập tức hiển thị thông báo đã chặn giao dịch và giữ an toàn `15.000.000đ`.
5. **Scam & Phishing Scanner Test:** Dán tin nhắn giả mạo cập nhật sinh trắc học có chứa link `https://momo-xacthuc-nhanh.com` vào MIRA $\rightarrow$ Hệ thống chỉ rõ lỗi giả mạo tên miền (Typosquatting), cảnh báo mức độ Nghiêm trọng và cho phép gửi báo cáo sang bảng điều khiển SecOps.
