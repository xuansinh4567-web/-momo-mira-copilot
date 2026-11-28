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

## 5. Đặc tả Thuật toán Chấm điểm Rủi ro Lai (Universal 3-Pillar Hybrid Risk Engine)

### 5.0. Nguyên lý Cốt lõi: Quy tắc Giao thoa 3 Trụ cột (Universal Fraud Triangle)
Hệ thống **không hardcode theo từng tên kịch bản lừa đảo**, mà chấm điểm tổng quát trên **3 Trụ cột Độc lập**:
1. **Trụ cột 1 — `Sender_Anomaly_Score` (0 – 45 điểm):** Đo độ lệch của giao dịch so với baseline 30 ngày của chính người gửi ($Z$-score số tiền, tỷ lệ vét ví, tốc độ nhồi lệnh liên tiếp).
2. **Trụ cột 2 — `Context_Manipulation_Score` (0 – 35 điểm):** Đo áp lực thao túng thời gian thực trên thiết bị (đang trong cuộc gọi thoại, đêm khuya lệch giờ sinh hoạt, Copy-Paste STK từ nguồn ngoài, ngữ nghĩa hối thúc/đe dọa).
3. **Trụ cột 3 — `Receiver_Graph_Score` (-20 – 45 điểm):** Đo uy tín của tài khoản đích trên đồ thị mạng lưới MoMo (trừ `-20đ` nếu là người quen lâu năm; `0đ` nếu là tài khoản mới nhưng lịch sử sạch; cộng `+35 ~ +45đ` nếu có hành vi gom tiền Mule Account hoặc từng bị báo cáo).

* **Định lý Phân tách Giao dịch Thật vs. Lừa đảo:**
  * **Giao dịch Thật (kể cả số tiền lớn):** Chỉ kích hoạt tối đa **1 trụ cột** (`Sender_Anomaly_Score`), còn `Context = 0` và `Receiver <= 0` $\rightarrow$ Tổng điểm luôn nằm dưới ngưỡng `65` $\rightarrow$ Không bao giờ làm phiền người dùng.
  * **Giao dịch Lừa đảo (mọi kịch bản cũ & mới):** Bắt buộc xuất hiện sự giao thoa của **ít nhất 2 trụ cột** (`Sender + Context` hoặc `Sender + Receiver`) $\rightarrow$ Tổng điểm vượt ngưỡng `>= 65` $\rightarrow$ Kích hoạt Gemini LLM phân tích ngữ nghĩa mở (Zero-Shot) để sinh câu hỏi cảnh tỉnh theo đúng ngữ cảnh lúc đó.

### 5.1. Tầng 1: Chấm điểm Thống kê & Quy tắc bằng Code thuần (`Statistical & Heuristic Scorer`)
Thực thi tức thì trước khi gọi LLM để lấy các chỉ số định lượng chính xác 100% từ **5 nhóm tiêu chí hợp pháp trên thiết bị & hệ thống ví**:

| STT | Tiêu chí chấm điểm | Điều kiện kích hoạt cụ thể (Rule / Formula) | Điểm cộng | Mã Cờ (`Risk Flag`) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Vượt trần lịch sử 30 ngày** | `amount > persona.max_historical_tx` *(VD: Cô Lan chưa từng chuyển quá 2tr, nay chuyển 15tr)* | `+25 điểm` | `EXCEEDS_HISTORICAL_MAX` |
| **2** | **Đột biến so với trung bình & Vét ví** | `amount >= 10 * persona.avg_tx_amount` **HOẶC** `amount >= 0.7 * persona.wallet_balance` *(Rút $\ge 70\%$ số dư ví trong 1 lệnh)* | `+20 điểm` | `EXTREME_AMOUNT_OR_BALANCE_DRAIN` |
| **3** | **Người nhận lạ & Hành vi Copy-Paste** | `recipient_account` không nằm trong danh bạ quen (`+15đ`); nếu vừa Copy-Paste STK từ ngoài vào (`+5đ`) | `+15 ~ 20 điểm` | `NEW_UNTRUSTED_RECIPIENT` |
| **4** | **Trạng thái Cuộc gọi Thiết bị (OS Call State)** | `is_in_call == true` *(API hệ điều hành báo thiết bị đang trong cuộc gọi thoại khi mở ví chuyển tiền cho người lạ — dấu hiệu đặc trưng của Vishing)* | `+25 điểm` | `ACTIVE_PHONE_CALL_DURING_TX` |
| **5** | **Khung giờ sinh hoạt bất thường** | Thời gian giao dịch nằm ngoài `persona.active_hours_range` *(VD: giao dịch lúc 01:00 - 05:00 sáng)* | `+15 điểm` | `OFF_HOURS_ACTIVITY` |
| **6** | **Tín hiệu Tài khoản Đích (Mule / Scam Intel)** | `recipient_account` đã nhận $\ge 3$ giao dịch bất thường từ nhiều ví trong 1 giờ qua hoặc từng bị báo cáo lừa cọc/phishing trên MoMo | `+35 điểm` | `SUSPECTED_MULE_OR_REPORTED_ACCOUNT` |
| **7** | **Ngữ nghĩa Lời nhắn (NLP Keyword/Context)** | Lời nhắn chứa từ khóa thao túng (*xác minh, điều tra, công an, tạm giữ, sinh trắc, hoàn tiền nhiệm vụ*). Nếu lời nhắn là mua bán thông thường (*mua máy ảnh, pass đồ, tiền cọc hàng*) và STK nhận sạch $\rightarrow$ `+0 điểm` | `+20 điểm` | `HIGH_RISK_MESSAGE_KEYWORDS` |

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
