# MoMo MIRA — Tài liệu Yêu cầu Sản phẩm và Chức năng (SRS v1.0)

| Thuộc tính | Giá trị |
|---|---|
| Mã tài liệu | `MIRA-REQ-G1` |
| Phiên bản / ngày | `1.0` / 28-11-2026, giờ Việt Nam |
| Trạng thái | **Baseline G1 cho Đội 3 Thành viên — Đã xác nhận các quyết định cốt lõi qua CR-001** |
| Người lập | Antigravity BA Agent (áp dụng bộ skill `srs-agent` & `brd-agent`) |
| Đối tượng đọc | Ban Giám Khảo MoMo Hackathon, Product Owner, Đội phát triển 3 thành viên (Backend/AI, Frontend App MoMo, Frontend Guard Workspace & QA) |
| Phạm vi được xác nhận | Ứng dụng Web trực tuyến Dual-View Split-Screen (Phân hệ 1: Giả lập App MoMo & Trợ lý MIRA thay thế Moni + Phân hệ 2: Bàn làm việc MIRA Guard Workspace cho đội Fraud Ops/SecOps + Thanh điều khiển chấm thi 1-Click cho BGK) |
| Nguồn nghiệp vụ | Đề bài chính thức MoMo Hackathon (*Imagine the Future Workspace — Human Centered. AI Powered*), Bản đặc tả gốc của đội và các phản hồi chốt nghiệp vụ ngày 28-11-2026 (`CR-001`) |
| Phương pháp | [srs-agent](https://github.com/phong-baruby/ba-skills/blob/f26e0874f5bcf6e31d26044134cc4a562cb4fadf/skills/srs-agent/SKILL.md): `READ_EXISTING → GAP_ANALYSIS → STRUCTURE → VERIFY → OUTPUT` |
| Phiên bản skill | Repository `phong-baruby/ba-skills`, commit `f26e0874f5bcf6e31d26044134cc4a562cb4fadf` |

---

## Hướng dẫn Đọc và Kiểm soát Yêu cầu

Đây là tài liệu yêu cầu tổng hợp dùng làm nguồn sự thật duy nhất (Single Source of Truth) cho cả 3 thành viên trong đội phát triển và làm tài liệu đối chiếu khi thuyết trình trước Ban giám khảo (BGK). Các Use Case, sơ đồ Sequence/State, Task Breakdown và Báo cáo Kiểm tra Logic được liên kết trực tiếp bên dưới.

* **[SRC]**: Yêu cầu bắt nguồn trực tiếp từ Đề bài MoMo Hackathon hoặc Bản đặc tả gốc của đội.
* **[CONF]**: Quyết định đã được người yêu cầu (Product Owner của đội) xác nhận trực tiếp ngày 28-11-2026 (ghi nhận tại `CR-001` §14.5).
* **[DER]**: Hệ quả phân tích kỹ thuật/nghiệp vụ bắt buộc để hệ thống hoạt động nhất quán, an toàn và không mâu thuẫn (ví dụ: không thu âm cuộc gọi mà chỉ đọc cờ trạng thái cuộc gọi `is_in_call`, cơ chế chống kẹt giao dịch mua đồ Second-hand thật).
* **[PROP]**: Phương án thiết kế đề xuất hợp lý cho bản thi Hackathon; có thể tinh chỉnh trong quá trình làm UI.
* **[TBD] / OQ-xx**: Câu hỏi mở cần chốt trước khi đóng gói nộp bài cuối cùng (xem §13).
* **Shall / Phải**: Bắt buộc thực hiện trong phạm vi sản phẩm nộp thi. **Should / Nên**: Khuyến nghị nâng cao điểm số. **May / Có thể**: Tùy chọn nếu còn thời gian.

**Quy ước mã định danh:** `BR` = Yêu cầu nghiệp vụ (Business Requirement); `FR` = Yêu cầu chức năng (Functional Requirement); `RULE` = Quy tắc nghiệp vụ & kiểm tra (Business Rule); `UC` = Use Case; `AC` = Tiêu chí chấp thuận (Acceptance Criteria); `NFR` = Yêu cầu phi chức năng (Non-Functional Requirement); `OQ` = Câu hỏi mở (Open Question); `GAP` = Phát hiện khoảng trống (Gap Analysis).

**Bộ tài liệu liên kết:** [Danh mục 6 Use Case và Tiêu chí Nghiệm thu](../specs/README.md), [Phân tích Khoảng trống](Gap_Analysis.md), [Báo cáo Kiểm tra Logic](Verification_Report.md), [Backlog Triển khai cho 3 Thành viên](Implementation_Backlog.md), [Truy vết Máy đọc](traceability.json).

---

## 1. Bối cảnh, Mục tiêu và Quy trình Nghiệp vụ

### 1.1. AS-IS — Hiện trạng Nghiệp vụ
1. **Ở phía Người dùng Ví MoMo:** Trợ lý ảo **Moni** hiện tại trên ứng dụng MoMo chủ yếu đóng vai trò chatbot hỏi đáp thụ động và thống kê thu chi sau khi giao dịch đã xảy ra. Khi người dùng muốn chuyển tiền hoặc cân đối ngân sách, họ vẫn phải thao tác thủ công qua nhiều màn hình.
2. **Ở điểm chạm Chống lừa đảo (30 giây trước khi mất tiền):** Khi nạn nhân bị tội phạm công nghệ cao thao túng tâm lý qua điện thoại (giả danh Công an/Viện kiểm sát, lừa làm nhiệm vụ hoàn tiền, giả mạo cập nhật sinh trắc học, hoặc lừa cọc mua bán hàng online), các hàng rào bảo mật truyền thống như mã OTP hay quét khuôn mặt sinh trắc học (FaceID) đều bị vô hiệu hóa vì **chính nạn nhân là người tự tay xác thực chuyển tiền** trong trạng thái hoảng loạn.
3. **Ở phía Đội ngũ Vận hành Fintech (Fraud Ops & SecOps Workspace):** Khi phát sinh giao dịch bất thường hoặc báo cáo lừa đảo, chuyên viên rủi ro phải tra cứu thủ công trên nhiều bảng log rời rạc (lịch sử 30 ngày của người gửi, thông tin thiết bị, đồ thị nhận tiền của tài khoản đích). Quá trình điều tra mất từ vài phút đến hàng giờ — quá trễ để giữ lại dòng tiền trước khi kẻ gian tẩu tán qua các tài khoản trung gian (Mule Accounts).

### 1.2. TO-BE — Quy trình Mong muốn với MoMo MIRA & MIRA Guard Workspace
Đặt trên **nền tảng giao diện Siêu ứng dụng MoMo**, trợ lý Moni cũ được thay thế hoàn toàn bằng **MoMo MIRA (MoMo Intelligent Risk & Assistant)** kết nối hai chiều thời gian thực với **MIRA Guard Workspace** (Bàn làm việc AI cho đội ngũ Fraud Ops & SecOps):

```mermaid
flowchart LR
    A["Ban Giám Khảo / Người dùng\nChọn Persona 1-Click (Minh, Lan, Hoàng)"] --> B["Giao diện App MoMo & Trợ lý MIRA"]
    B --> C{"Loại thao tác?"}
    C -- "1. Chat lệnh chuyển tiền / hỏi chi tiêu" --> D["MIRA bóc tách thực thể,\nkiểm tra ngân sách & tạo Thẻ Chuyển Tiền 1 chạm"]
    C -- "2. Dán tin nhắn / URL / STK đáng ngờ" --> E["MIRA quét tên miền Typosquatting,\nđối chiếu kịch bản & kiểm tra STK Mule"]
    C -- "3. Bấm xác nhận Chuyển tiền" --> F["Chấm điểm Quy tắc Giao thoa 3 Trụ cột\n(Người Gửi + Ngữ Cảnh + Người Nhận)"]
    D --> F
    F -- "< 35đ (SAFE) hoặc 35-64đ (NOTICE - Mua đồ cũ hợp lệ)" --> G["Giao dịch Thành công ngay (1 giây)\nCập nhật số dư & ngân sách"]
    F -- "65-79đ (WAKE_UP_PROMPT) & STK nhận sạch" --> H["Bật Hộp thoại Cảnh tỉnh 30 giây\n(2-3 câu hỏi chẩn đoán của Gemini)"]
    H -- "Xác nhận không bị ép buộc" --> G
    F -- ">= 80đ (CRITICAL) hoặc Xác nhận đang bị đe dọa" --> I["Kích hoạt Tạm giữ Bảo vệ 15 phút (PENDING_HOLD)\nĐẩy Realtime sang MIRA Guard Workspace"]
    H -- "Bấm [Có, đang bị Công an/Ngân hàng giục]" --> I
    I --> J["MIRA Guard Workspace (Fintech Ops)\nHiển thị Tóm tắt AI 3 dòng & Đồ thị Mule Account"]
    J --> K{"Quyết định 1 chạm của Chuyên viên Ops"}
    K -- "[Duyệt cho qua]" --> G
    K -- "[Chặn & Hoàn tiền] hoặc [Blacklist]" --> L["Đồng bộ ngược (< 1s) về Ví MoMo:\nHoàn tiền 100% & Hiển thị bằng chứng bảo vệ"]
```

### 1.3. Yêu cầu Nghiệp vụ và Thước đo Thành công

| Mã | Yêu cầu nghiệp vụ | Thước đo / Điều kiện thành công | Nguồn |
|---|---|---|---|
| **BR-01** | Phải giải quyết bài toán "Cold Start" để Ban giám khảo kiểm thử được ngay không cần đăng ký hay tạo dữ liệu | Có sẵn 3 Persona (*Bạn Minh, Cô Lan, Anh Hoàng*) kèm 30 ngày lịch sử giao dịch và 4 nút chạy kịch bản mẫu 1-Click; tải trang `< 2 giây` | [SRC] §2, §4; [CONF] CR-001 |
| **BR-02** | Phải nâng cấp trải nghiệm thanh toán và quản lý ngân sách trên MoMo thông qua Trợ lý AI hành động (**MIRA**) thay thế Moni | Hiểu câu lệnh tự nhiên tiếng Việt, tự kiểm tra hạn mức ngân sách danh mục và tạo sẵn thẻ chuyển tiền 1 chạm chính xác 100% | [SRC] Chủ đề 1 (Trợ lý AI); [CONF] CR-001 |
| **BR-03** | Phải phân biệt chính xác **Giao dịch Thật (kể cả số tiền lớn như mua đồ Second-hand)** với **Giao dịch Lừa đảo** bằng một quy tắc tổng quát nhất quán | Áp dụng **Quy tắc Giao thoa 3 Trụ cột + Hard/Escalation Gates**: Giao dịch thật 1 trụ cột hoặc tiền nhỏ (`eval_amount < 200k`) luôn `< 65đ` và đi qua ngay; giao dịch hội tụ đủ trọng số từ $\ge 2$ trụ cột hoặc kích hoạt sàn bảo vệ (`CALL_TO_UNTRUSTED >= 65đ`, `SUSPECTED_MULE >= 80đ`, `BLACKLIST = 100đ`) luôn $\ge 65đ$ | [CONF] CR-001 |
| **BR-04** | Phải can thiệp phá vỡ trạng thái thao túng tâm lý của nạn nhân mà không vi phạm quyền riêng tư hệ điều hành (không nghe lén âm thanh cuộc gọi) | Sử dụng cờ trạng thái `is_in_call` hợp pháp + độ lệch hành vi + thông tin tài khoản đích để Gemini sinh 2–3 câu hỏi chẩn đoán trên **Hộp thoại Cảnh tỉnh 30 giây** | [SRC] Chủ đề 3 (Chống lừa đảo); [CONF] CR-001 |
| **BR-05** | Phải phát hiện được đường link giả mạo thương hiệu (Phishing/Typosquatting) và tài khoản trung gian gom tiền (Mule Account) | Chỉ rõ cấu trúc tên miền giả mạo (VD: `momo-xacthuc-nhanh.com`), đối chiếu STK nhận với danh sách Mule Account và cho phép gửi cảnh báo sang SecOps | [SRC] Chủ đề 2 (An ninh mạng) |
| **BR-06** | Phải thay đổi cách đội ngũ Fintech (Fraud Ops & SecOps) làm việc bằng bàn làm việc AI thời gian thực (**MIRA Guard Workspace**) | Đồng bộ ca cảnh báo trong `< 1 giây`, hiển thị bản **Tóm tắt điều tra AI 3 dòng** giúp nắm bắt tình huống trong 10 giây và xử lý 1 chạm đồng bộ ngược về Ví người dùng | [SRC] Đề bài *Future Workspace*; [DER] Two-way sync |
| **BR-07** | Phải đảm bảo sản phẩm chạy trực tuyến (Online) ổn định tuyệt đối khi BGK chấm bài, không lộ API Key và không bị treo khi LLM quá tải | Triển khai Next.js Full-Stack trên Vercel, giấu `GEMINI_API_KEY` ở tầng Server, có tầng **Smart Rule-Based Fallback** phản hồi `< 50ms` nếu API AI lỗi | [SRC] §3, §4; [CONF] CR-001 |

### 1.4. Thuật ngữ Thống nhất

| Thuật ngữ | Nghĩa sử dụng trong đặc tả |
|---|---|
| **MoMo MIRA** | *MoMo Intelligent Risk & Assistant* — Trợ lý AI thế hệ mới trên nền App MoMo (thay thế trợ lý Moni cũ), kết hợp năng lực thực thi giao dịch (Agentic Co-Pilot) và bảo vệ rủi ro hành vi (Behavioral Shield). |
| **MIRA Guard Workspace** | Bàn làm việc trực tuyến dành cho chuyên viên Vận hành Rủi ro & An ninh mạng (Fraud Ops / SecOps) của MoMo, đặt ở nửa phải màn hình Split-Screen. |
| **Persona Baseline (Hồ sơ Thói quen 30 ngày)** | Tập chỉ số thống kê 30 ngày gần nhất của một người dùng gồm: số tiền giao dịch trung bình (`avg_tx_amount`), giao dịch lớn nhất từng chuyển (`max_historical_tx`), khung giờ hoạt động thường xuyên (`active_hours_range`), và danh bạ người nhận quen (`trusted_contacts`). |
| **Quy tắc Giao thoa 3 Trụ cột (3-Pillar Fraud Triangle)** | Công thức chấm điểm rủi ro tổng quát: `Tổng điểm = Trụ cột 1 (Độ lệch Người Gửi) + Trụ cột 2 (Áp lực Ngữ Cảnh) + Trụ cột 3 (Độ rủi ro Người Nhận)`. Giao dịch thật chỉ biến động tối đa 1 trụ cột (`< 65đ`); giao dịch lừa đảo luôn kích hoạt từ 2 trụ cột trở lên (`>= 65đ`). |
| **OS Call State (`is_in_call`)** | Cờ trạng thái布尔 (Boolean) do hệ điều hành cung cấp hợp pháp (iOS CallKit / Android TelephonyManager) cho biết thiết bị có đang trong một cuộc gọi thoại hay không, hoàn toàn **không** thu âm hay nghe nội dung cuộc gọi. |
| **Hộp thoại Cảnh tỉnh 30 giây (30s Wake-Up Prompt)** | Màn hình can thiệp nhận thức bật lên khi `risk_score >= 65`, hiển thị đồng hồ đếm ngược 30 giây và 2–3 câu hỏi chẩn đoán do Gemini sinh theo ngữ cảnh để giúp nạn nhân tự nhận ra kịch bản thao túng. |
| **Tạm giữ Bảo vệ 15 phút (`PENDING_HOLD`)** | Trạng thái đóng băng tạm thời khoản tiền chuyển đi khi phát hiện rủi ro nghiêm trọng (`risk_score >= 80` hoặc người dùng xác nhận đang bị đe dọa), đồng thời đẩy hồ sơ sang `MIRA Guard Workspace` để chuyên viên MoMo xử lý. |
| **Tài khoản Trung gian (`Mule Account`)** | Tài khoản đích dùng để nhận và tẩu tán tiền lừa đảo, được nhận diện qua tốc độ gom tiền bất thường từ nhiều ví người lạ trong thời gian ngắn hoặc qua lịch sử bị báo cáo gian lận. |

---

## 2. Phạm vi và Đối tượng Liên quan

### 2.1. Trong phạm vi G1 (Bản sản phẩm thi MoMo Hackathon)
* **[CONF — CR-001]** Web App Full-Stack chạy trực tuyến trên Vercel với bố cục **Dual-View Split-Screen**:
  * **Thanh điều khiển chấm thi (Judge's Zero-Friction Bar):** Chuyển đổi 1-Click giữa 3 Persona (*Bạn Minh, Cô Lan, Anh Hoàng*), 2 công tắc giả lập tín hiệu thiết bị (`📞 Đang trong cuộc gọi thoại`, `🌙 Giả lập 02:15 sáng`), 4 nút chạy kịch bản mẫu 1-Click và 1 nút `🔄 Reset Demo`.
  * **Phân hệ 1 (Khung App MoMo & Trợ lý MIRA):** Hiển thị số dư ví, Thẻ Hồ sơ Hành vi 30 ngày, Khung chat MIRA (hỗ trợ tạo lệnh chuyển tiền tự nhiên, kiểm tra ngân sách danh mục, quét tin nhắn/URL phishing), Màn hình Chuyển tiền, Hộp thoại Cảnh tỉnh 30 giây và Thông báo kết quả bảo vệ Realtime.
  * **Phân hệ 2 (MIRA Guard Workspace):** Hàng đợi cảnh báo thời gian thực (Live Triage Queue), Bản tóm tắt điều tra AI 3 dòng (10-Second Brief), Thẻ cảnh báo mạng lưới Mule Account và 3 nút hành động 1 chạm (`[Duyệt cho qua]`, `[Chặn & Hoàn tiền]`, `[Chặn, Hoàn tiền & Blacklist]`).
  * **Lõi Hybrid AI Engine:** Tầng 1 chấm điểm 3 Trụ cột bằng TypeScript thuần (`< 15ms`) + Tầng 2 suy luận bằng Google Gemini API (`Structured Outputs`) + Tầng 3 Smart Fallback đảm bảo không bao giờ lỗi demo.

### 2.2. Ngoài phạm vi G1 (Scope OUT — Xác định rõ để tránh lan man)
* **Không** làm ứng dụng di động cài đặt qua file `.apk` / TestFlight (vì đề bài yêu cầu BGK truy cập và dùng thử trực tuyến ngay trên trình duyệt).
* **Không** kết nối cổng thanh toán ngân hàng thật (NAPAS / VietQR thật) và không thu tiền thật.
* **Không** thu âm, nghe lén hoặc chuyển giọng nói cuộc gọi thành văn bản (Speech-to-Text cuộc gọi thoại) để đảm bảo tuân thủ 100% chính sách quyền riêng tư của iOS/Android.
* **Không** yêu cầu Ban giám khảo đăng ký tài khoản, đăng nhập mật khẩu hay nhập mã OTP/Email.
* **Không** xây dựng các tính năng phụ ngoài luồng của MoMo như đặt vé máy bay, mua vé xem phim, đầu tư chứng chỉ quỹ hay mạng xã hội.

### 2.3. Stakeholder và Phân công Đội 3 Thành viên

| Vai trò | Trách nhiệm trong Dự án | Nhân sự phụ trách |
|---|---|---|
| **Ban Giám Khảo (Judges)** | Truy cập link trực tuyến, trải nghiệm 3 Persona & 4 kịch bản mẫu, đánh giá tính sáng tạo AI và độ hoàn thiện sản phẩm | Hội đồng Giám khảo MoMo Hackathon |
| **Thành viên 1 — AI, Risk Engine & Data Lead** | Phụ trách Database/Seed Data 30 ngày, Thuật toán chấm điểm 3 Trụ cột, Bộ quét Phishing URL, Gemini API Routes & Smart Fallback | Thành viên 1 (Nhánh `feat/backend-ai-risk`) |
| **Thành viên 2 — Frontend Lead (App MoMo & MIRA)** | Phụ trách Khung điện thoại App MoMo, Thẻ Hồ sơ Hành vi, Giao diện Chat MIRA, Phiếu chuyển tiền 1 chạm, Hộp thoại Cảnh tỉnh 30s & Nhận phản hồi Realtime | Thành viên 2 (Nhánh `feat/momo-user-app`) |
| **Thành viên 3 — Frontend (Guard Workspace, Layout Chính & Pitching)** | Phụ trách trang chính `src/app/page.tsx` (Split-Screen `>= 1280px` & Tab responsive `NFR-07`), Bàn làm việc MIRA Guard Workspace, Thanh Judge's Zero-Friction Bar, Slide 10 trang PDF, HDSD 1 trang A4 PDF & Video 3 phút | Thành viên 3 (Nhánh `feat/guard-workspace`) |

---

## 3. Actor và Ma trận Phân quyền

| Tài nguyên / Thao tác | Ban Giám Khảo (Judge Bar) | Người dùng Ví MoMo (Persona đang chọn) | Hệ thống Hybrid AI (MIRA Engine) | Chuyên viên Fraud Ops / SecOps (Workspace) |
|---|---|---|---|---|
| Chuyển đổi Persona & Bật/tắt cờ giả lập thiết bị (`is_in_call`, `off_hours`) | **Có (1-Click)** | Kế thừa ngữ cảnh đang chọn | Đọc tín hiệu đầu vào | Xem trên hồ sơ ca cảnh báo |
| Khôi phục dữ liệu gốc (`Reset Demo`) | **Có (1-Click)** | Nhận lại số dư & lịch sử gốc | Reset trạng thái bộ nhớ | Làm mới hàng đợi cảnh báo |
| Chat với MIRA, tạo lệnh chuyển tiền, xem ngân sách | Có (qua khung App MoMo) | **Có (Primary Actor)** | Phân tích Intent & tạo `payment_draft` | Không thao tác thay người dùng |
| Gửi tin nhắn / URL đáng ngờ để quét lừa đảo | Có (qua khung App MoMo) | **Có (Primary Actor)** | Phân tích tên miền, RAG & tra cứu STK Mule | Nhận báo cáo Phishing/Scam nếu người dùng gửi |
| Chấm điểm 3 Trụ cột & Sinh câu hỏi Cảnh tỉnh 30 giây | Kích hoạt qua kịch bản test | Xem & trả lời câu hỏi chẩn đoán | **Tự động thực thi ở Server** | Xem điểm số & câu trả lời của khách hàng |
| Kích hoạt `PENDING_HOLD` (Tạm giữ bảo vệ 15 phút) | Kích hoạt qua kịch bản test | Nhận thông báo tạm giữ bảo vệ | **Tự động thực thi khi đạt ngưỡng** | Nhận thẻ cảnh báo ĐỎ trên Live Triage Queue |
| Xem Tóm tắt Điều tra AI 3 dòng & Đồ thị Mule Account | Xem trực tiếp ở nửa phải màn hình | Không hiển thị thuật ngữ nội bộ | **Tự động sinh báo cáo 3 dòng** | **Có (Primary Actor)** |
| Quyết định `[Duyệt cho qua]` / `[Chặn & Hoàn tiền]` / `[Blacklist]` | Bấm thử nghiệm ở nửa phải | Nhận kết quả đồng bộ ngược tức thì | Cập nhật trạng thái giao dịch & ví | **Có (Primary Actor)** |

**Nguyên tắc bảo mật & phân tách:** **[DER]** Mọi phép tính điểm rủi ro 3 Trụ cột, kiểm tra hạn mức ngân sách và gọi Gemini API đều thực thi tại Server Route Handlers (`/api/*`). Client không được tự gán trạng thái `APPROVED` hay đọc trực tiếp `GEMINI_API_KEY`.

---

## 4. Danh mục Chức năng và Yêu cầu Chi tiết (Functional Requirements)

Các `FR` dưới đây mang mức ưu tiên **Shall (Bắt buộc)** cho bản nộp MoMo Hackathon. Mỗi `FR` đều được ánh xạ tới ít nhất một Use Case (`UC-001`..`UC-006`) và tiêu chí nghiệm thu (`AC-001`..`AC-016`) tại [Danh mục Đặc tả](../specs/README.md).

### 4.1. Nhóm Chức năng Khởi tạo Ngữ cảnh & Giải quyết Cold Start

| Mã / Nguồn | Đầu vào và Xử lý | Kết quả và Xử lý Ngoại lệ |
|---|---|---|
| **FR-01 — Bộ chọn Hồ sơ Thói quen Mẫu (Persona Switcher)**<br>[SRC] §2.1 | Người dùng/BGK chọn 1 trong 3 hồ sơ: `minh_sv` (Bạn Minh - 20t), `lan_tieuthuong` (Cô Lan - 52t), `hoang_vp` (Anh Hoàng - 32t). Hệ thống nạp thông tin ví, baseline 30 ngày, ngân sách và lịch sử giao dịch của hồ sơ đó | Giao diện App MoMo cập nhật tức thì tên, số dư, Thẻ Hồ sơ Hành vi 30 ngày và khung chat MIRA mà không cần tải lại trang. Nếu ID hồ sơ không hợp lệ, mặc định quay về `minh_sv` |
| **FR-02 — Thanh Giả lập Tín hiệu Thiết bị & Kịch bản 1-Click**<br>[SRC] §2.1, §4 | Cho phép bật/tắt cờ `is_in_call` (Đang trong cuộc gọi thoại) và `is_off_hours` (Giả lập khung giờ khuya 02:15 sáng), cùng 4 nút kịch bản mẫu 1-Click | Khi bấm nút kịch bản mẫu, hệ thống tự động chọn đúng Persona, bật cờ thiết bị tương ứng và điền/chạy luồng demo ngay. Trong lúc một kịch bản đang xử lý, khóa tạm nút để chống bấm lặp (debounce) |
| **FR-03 — Khôi phục Dữ liệu Demo (`Reset Demo`)**<br>[DER] từ §4 | Người dùng/BGK bấm nút `[🔄 Reset dữ liệu Demo]`. Hệ thống khôi phục số dư ví, hạn mức đã tiêu, danh sách giao dịch và hàng đợi cảnh báo của cả 3 Persona về trạng thái chuẩn ban đầu | Trả về trạng thái sạch ban đầu trong `< 1 giây` và thông báo xác nhận trên UI để BGK có thể chấm lại nhiều lần |

### 4.2. Nhóm Chức năng Trợ lý AI MIRA (Chủ đề 1: Trợ lý AI)

| Mã / Nguồn | Đầu vào và Xử lý | Kết quả và Xử lý Ngoại lệ |
|---|---|---|
| **FR-04 — Bóc tách Lệnh Thanh toán & Kiểm tra Ngân sách Tự nhiên**<br>[SRC] §2.1 | Người dùng nhập câu tự nhiên (VD: *"Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành và xem tháng này còn dư bao nhiêu tiền ăn"*). Server tra cứu danh bạ quen + hạn mức ngân sách của Persona, kết hợp Gemini Structured Output bóc tách `{ recipient, amount, category, note }` | Trả về lời phản hồi tự nhiên của MIRA kèm **Thẻ Phiếu Chuyển Tiền Tương Tác** đã điền sẵn thông tin và thanh trạng thái ngân sách trước/sau giao dịch. Nếu câu lệnh thiếu số tiền hoặc tên người nhận, MIRA hỏi lại nhẹ nhàng trường còn thiếu |
| **FR-05 — Cảnh báo Vượt Ngân sách Danh mục & Gợi ý Cân đối**<br>[SRC] §2.1; [DER] | Khi `spent_before + amount > monthly_limit` của danh mục tương ứng (VD: mục *Ăn uống* của Bạn Minh vượt `50.000đ`), hệ thống tính chính xác số tiền vượt bằng Code thuần | Hiển thị nhãn cảnh báo ngân sách màu vàng trên Thẻ Phiếu Chuyển Tiền kèm gợi ý trích bù từ danh mục còn dư, nhưng vẫn cho phép người dùng bấm xác nhận chuyển nếu muốn |
| **FR-06 — Xác nhận Chuyển tiền 1 Chạm từ Thẻ MIRA**<br>[SRC] §2.1 | Người dùng bấm `[Xác nhận chuyển ngay]` trên Thẻ Phiếu Chuyển Tiền trong khung chat MIRA (hoặc từ màn hình Chuyển tiền). Hệ thống gửi giao dịch qua Bộ chấm điểm 3 Trụ cột (`FR-07`) | Nếu điểm rủi ro thuộc ngưỡng an toàn (`< 65đ`), trừ số dư ví, cộng số tiền đã tiêu vào ngân sách, lưu giao dịch `COMPLETED` và hiển thị biên lai thành công ngay trong khung chat |

### 4.3. Nhóm Chức năng Lá chắn Hành vi & Chống Lừa đảo (Chủ đề 2 & 3: Chống lừa đảo & An ninh mạng)

| Mã / Nguồn | Đầu vào và Xử lý | Kết quả và Xử lý Ngoại lệ |
|---|---|---|
| **FR-07 — Chấm điểm Rủi ro Lai theo Quy tắc Giao thoa 3 Trụ cột (Hardened)**<br>[CONF] CR-001 | Với mọi yêu cầu chuyển tiền, Server chạy Hard Gate (`RULE-09` Blacklist, miễn trừ tiền nhỏ `< 200k`, sàn Cold-Start) rồi tính toán trên 3 Trụ cột bằng Code thuần (`<= 15ms`):<br>1. `Sender_Anomaly_Score` (`0..45đ`, gồm cộng dồn 60p chống Smurfing)<br>2. `Context_Manipulation_Score` (`0..35đ`, gồm cuộc gọi đang bật hoặc vừa tắt `<= 5p`)<br>3. `Receiver_Graph_Score` (`-25..45đ`, gồm Adaptive Ops Whitelist) | Trả về điểm thành phần của từng trụ cột, tổng điểm rủi ro (`0..100`), danh sách cờ `risk_flags` và phân loại vào đúng 1 trong 4 mức hành động (`SAFE`, `NOTICE`, `WAKE_UP_PROMPT`, `CRITICAL_ESCROW_HOLD`) hoặc `BLOCKED_BLACKLIST` |
| **FR-08 — Xử lý Mượt Giao dịch Lớn Hợp lệ (`NOTICE 35-64đ`)**<br>[CONF] CR-001 | Khi giao dịch chỉ biến động ở 1 trụ cột (VD: Mua đồ Second-hand `6.000.000đ` từ người bán mới có hồ sơ sạch, không trong cuộc gọi thoại, tổng điểm `35–64đ`) | **Không** bật Hộp thoại Cảnh tỉnh 30 giây, **không** khóa tiền. Chỉ hiển thị nhãn thông tin an tâm trên phiếu chuyển tiền và cho phép chuyển thành công trong 1 giây |
| **FR-09 — Hộp thoại Cảnh tỉnh 30 giây (`30s Wake-Up Prompt`)**<br>[SRC] §2.1; [CONF] CR-001 | Khi `risk_score >= 65`, hệ thống gọi Gemini (kèm Smart Fallback) với đầu vào là các cờ lệch chuẩn 3 trụ cột + ngữ cảnh để sinh tiêu đề cảnh báo, lời giải thích độ lệch và **2–3 câu hỏi chẩn đoán Đúng/Sai** sát với kịch bản nghi ngờ | Bật Hộp thoại Cảnh tỉnh chắn ngang màn hình chuyển tiền với đồng hồ đếm ngược 30 giây, hiển thị rõ biểu đồ 3 trụ cột lệch chuẩn và các câu hỏi chẩn đoán để người dùng trả lời hoặc bấm `[Hủy giao dịch ngay]` |
| **FR-10 — Phân nhánh Sau Hộp thoại Cảnh tỉnh & Kích hoạt Tạm giữ 15 phút (`PENDING_HOLD`)**<br>[CONF] CR-001 | Người dùng trả lời câu hỏi trên Hộp thoại Cảnh tỉnh:<br>• Nếu chọn `[Hủy giao dịch]`: Hủy ngay, giữ nguyên tiền.<br>• Nếu `65 <= risk_score <= 79` (STK nhận sạch) và người dùng chọn `[Không bị ai ép buộc — Đây là giao dịch thật]`: Cho phép chuyển.<br>• Nếu `risk_score >= 80` HOẶC người dùng xác nhận `[Có]` đang bị giả danh Công an/ép giữ bí mật: Chuyển sang trạng thái `PENDING_HOLD` | Khi vào `PENDING_HOLD`, khoản tiền được đóng băng bảo vệ 15 phút, màn hình Ví MoMo hiển thị trạng thái *"Đang được Trung tâm An ninh MoMo xác minh khẩn cấp"* và phát sự kiện Realtime sang Phân hệ 2 (`FR-12`) |
| **FR-11 — Máy quét Tin nhắn, Link Phishing & Tài khoản Trung gian**<br>[SRC] §2.1 | Người dùng dán nội dung tin nhắn SMS/Zalo, đường link URL hoặc số tài khoản đáng ngờ vào khung chat MIRA. Hệ thống phân tích cấu trúc tên miền (Typosquatting), đối chiếu mẫu kịch bản lừa đảo và tra cứu chéo STK trong danh sách Mule Account | Trả về Thẻ Kết quả Quét An ninh gồm: Điểm nguy hiểm (`0-100`), Mức độ rủi ro, Danh sách dấu hiệu giả mạo được bôi đỏ (tên miền nhái `momo`, từ khóa hối thúc, STK có vết đen) và nút `[Báo cáo lên Trung tâm An ninh MIRA]` |

### 4.4. Nhóm Chức năng Bàn làm việc MIRA Guard Workspace (Đội ngũ Fintech Fraud Ops & SecOps)

| Mã / Nguồn | Đầu vào và Xử lý | Kết quả và Xử lý Ngoại lệ |
|---|---|---|
| **FR-12 — Hàng đợi Cảnh báo Thời gian thực (`Live Triage Queue`)**<br>[SRC] §2.2 | Lắng nghe sự kiện mới từ bảng `RISK_CASES` (qua Supabase Realtime / Event Bus) khi có giao dịch bị tạm giữ (`PENDING_HOLD`) hoặc khi người dùng gửi báo cáo Phishing từ Phân hệ 1 | Thẻ ca cảnh báo mới lập tức xuất hiện ở đầu danh sách trên MIRA Guard Workspace trong `< 1 giây` kèm nhãn mức độ rủi ro (`CRITICAL` / `HIGH`), thời gian và trạng thái `WAITING` |
| **FR-13 — Bản Tóm tắt Điều tra AI 3 dòng (`10-Second AI Case Brief`)**<br>[SRC] §2.2 | Với mỗi ca cảnh báo được chọn, hệ thống hiển thị bản tóm tắt 3 dòng chuẩn nghiệp vụ do Gemini sinh ra từ dữ liệu 3 trụ cột + câu trả lời của khách hàng trên Hộp thoại Cảnh tỉnh | Hiển thị rõ 3 dòng:<br>1. **Lý do lệch chuẩn định lượng** (`Sender + Context`)<br>2. **Kịch bản thao túng nghi ngờ & Độ tự tin (%)**<br>3. **Cảnh báo Mạng lưới Tài khoản Đích (`Receiver Mule Intel`)** |
| **FR-14 — Hiển thị Cảnh báo Mạng lưới Tài khoản Trung gian (`Mule Account Graph Alert`)**<br>[SRC] §2.2 | Truy vấn lịch sử nhận tiền bất thường của `recipient_account` (VD: STK `9988776655 - NGUYEN VAN HUNG`) trên hệ thống | Hiển thị trực quan số lượng nạn nhân/ví khác nhau vừa chuyển tiền hoặc báo cáo lừa đảo liên quan đến tài khoản đích này trong 60 phút qua, cùng khuyến nghị hành động của AI |
| **FR-15 — Phản ứng 1 Chạm (`Human-in-the-Loop`) & Đồng bộ Ngược về Ví MoMo**<br>[SRC] §2.2; [DER] | Chuyên viên Fintech Ops bấm 1 trong 3 nút trên ca cảnh báo:<br>• `[✅ Duyệt cho qua]`<br>• `[🛡️ Chặn & Hoàn tiền Bảo vệ]`<br>• `[🚫 Chặn, Hoàn tiền & Blacklist STK nhận]` | Cập nhật trạng thái ca cảnh báo & giao dịch, ghi `AuditLog`, và **đồng bộ ngược về màn hình Ví MoMo ở Phân hệ 1 trong `< 1 giây`**:<br>• Nếu Chặn/Blacklist: Khôi phục 100% số dư ví cho người dùng và bật thông báo bảo vệ thành công kèm lý do rõ ràng.<br>• Nếu Duyệt: Hoàn tất chuyển tiền và báo thành công. |

---

## 5. Quy tắc Nghiệp vụ và Validation (Business Rules)

### 5.1. Ma trận Chấm điểm Bộ Quy tắc Gốc 3 Trụ cột Chuẩn hóa (Enterprise-Hardened) `[CONF — CR-001]`

Đặt **`eval_amount = amount + prior_60m_untrusted_sum`** và **`eval_velocity_30m = prior_30m_untrusted_count + 1`** (**luôn bao gồm lệnh đang xét** khi đích chưa nằm trong `trusted_contacts` / `adaptive_whitelist`, để cộng dồn chính xác các giao dịch chia nhỏ như `150.000đ + 100.000đ = 250.000đ` trong `60 phút` gần nhất; với người quen tin cậy chỉ xét `eval_amount = amount`).

* **Tầng 0 — Hard Policy Gates, Escalation Floors & Guardrails:**
  1. **`BLACKLISTED` (`RULE-09`):** trả ngay **`total = 100` (`BLOCKED_BLACKLIST`)**, chặn tức thì bất kể số tiền nhỏ hay lớn.
  2. **Ngưỡng miễn trừ tiền nhỏ (`MATERIALITY_EXEMPT`):** chỉ áp dụng khi **đồng thời thỏa 3 điều kiện**: (a) `eval_amount < 200.000đ` *(tổng `amount + prior_60m_untrusted_sum` < 200k)*, (b) `eval_velocity_30m < 3` *(tối đa 2 lệnh tính cả lệnh đang xét)*, và (c) STK đích `CLEAN`. Khi thỏa mãn, bỏ qua các cờ vượt trần/vét ví/sàn cuộc gọi (chỉ giữ bối cảnh đơn/kép ở mức `SAFE`/`NOTICE`, không hiện popup 30s hay khóa tiền). Ngay khi `eval_amount >= 200.000đ` hoặc nhồi $\ge 3$ lệnh, miễn trừ tự động bị hủy.
  3. **Tài khoản mới (`Cold-Start Floor`):** nếu Persona có `< 5` giao dịch lịch sử, dùng sàn tham chiếu mặc định `effective_max = max(max_historical_tx, 3.000.000đ)` và `effective_avg = max(avg_tx_amount, 300.000đ)`.
  4. **Quy tắc Sàn Tương tác & Mule (`Interaction & Mule Escalation Floors` — vá mâu thuẫn `RULE-07` & Vishing tiền vừa):**
     * **Cờ Tương tác Cuộc gọi tới STK lạ (`CALL_TO_UNTRUSTED_FLOOR`):** nếu `(is_in_call || recent_call_ended_within_5m)` **VÀ** người nhận không nằm trong `trusted_contacts` / `adaptive_verified_whitelist` **VÀ** `eval_amount >= 200.000đ` $\rightarrow$ áp dụng sàn tối thiểu **`total = max(pillar_sum, 65)`** (`WAKE_UP_PROMPT`, hỏi xác nhận 30s cho tỉnh).
     * **Cờ Chia nhỏ / Nhồi lệnh (`SMURFING_VELOCITY_FLOOR`):** nếu không `MATERIALITY_EXEMPT` **VÀ** `eval_velocity_30m >= 3` tới STK chưa tin cậy kèm bất thường số tiền (`ratio > 1.0` hoặc đột biến/vét ví hoặc `>= 5` lệnh từ `500k` trở lên) $\rightarrow$ sàn tối thiểu **`65đ` (`WAKE_UP_PROMPT`)**; nếu vét ví `>= 70%` (`>= 500k`) hoặc nhồi `>= 10` lệnh (`>= 500k`, VD `20` lệnh tổng `5tr`) $\rightarrow$ sàn tối thiểu **`80đ` (`CRITICAL_ESCROW_HOLD`)**, chặn triệt để kịch bản chia nhỏ tắt bối cảnh.
     * **Cờ Mule Đang theo dõi (`SUSPECTED_MULE_ESCALATION_FLOOR`):** nếu `mule_intel.risk_status == 'SUSPECTED_MULE'` $\rightarrow$ áp dụng sàn tối thiểu **`total = max(pillar_sum, 80)`** (`CRITICAL_ESCROW_HOLD` $\rightarrow$ bắt buộc qua `PENDING_HOLD` & Guard Workspace theo `RULE-07`, không bao giờ trôi qua ở mức `45đ NOTICE`).

$$\text{Base Score} = \min\left(100,\ \max\left(0,\ S_{\text{Sender}} + S_{\text{Context}} + S_{\text{Receiver}}\right)\right)$$
$$\text{Final Risk Score} = \max\left(\text{Base Score},\ \text{Escalation Floor}\right)$$

| Trụ cột | Tín hiệu đo lường cụ thể | Điều kiện kích hoạt | Điểm số | Mã Cờ (`Risk Flag`) |
|---|---|---|---|---|
| **1. Độ lệch Người Gửi**<br>(`S_Sender`: `0..45đ`) | Đường cong vượt trần lịch sử | Tính `ratio = eval_amount / effective_max` (khi không thuộc `MATERIALITY_EXEMPT`): `1.0 < ratio <= 1.5` (`+10đ`), `1.5 < ratio <= 3.0` (`+18đ`), `ratio > 3.0` (`+25đ`) | `+10..+25đ` | `EXCEEDS_HISTORICAL_MAX` |
| | Đột biến TB hoặc Vét ví có điều kiện | `eval_amount >= 10 * effective_avg` hoặc (`eval_amount >= 500k` & `>= 0.7 * wallet_balance`) $\rightarrow$ `+20đ`; mức vừa `>= 5 * effective_avg` hoặc (`>= 500k` & `>= 0.45 * balance`) $\rightarrow$ `+12đ` *(không bật khi `MATERIALITY_EXEMPT`)* | `+12..+20đ` | `EXTREME_AMOUNT_OR_BALANCE_DRAIN` |
| | Nhồi lệnh / Chia nhỏ né trần (`Smurfing`) | Chuyển $\ge 3$ lệnh trong `30 phút` tới STK lạ (trần Trụ cột 1 là `45đ`) | `+25đ` | `STRUCTURING_OR_VELOCITY_PATTERN` |
| **2. Áp lực Ngữ Cảnh**<br>(`S_Context`: `0..35đ`) | Cuộc gọi thoại & Dư âm `<= 5 phút` | `is_in_call == true` (`+25đ`) hoặc vừa kết thúc cuộc gọi trong `<= 5 phút` (`+20đ`) khi chuyển cho STK chưa tin cậy *(nâng sàn tối thiểu `65đ` nếu `eval_amount >= 200k`)* | `+20..+25đ` | `ACTIVE_OR_RECENT_CALL_DURING_TX` |
| | Ngoài giờ sinh hoạt & Thao tác vội | Ngoài `active_hours_range` (`+15đ`); copy-paste STK vội hoặc vừa dính cảnh báo phishing trong 30p (`+10đ`) | `+10..+25đ` | `OFF_HOURS_ACTIVITY` / `FAST_PASTE_OR_PHISHING` |
| | Tín hiệu lời nhắn phụ trợ | Cụm cưỡng ép rõ ràng (*công an, viện kiểm sát, tạm giữ, phí rút gốc*); ngữ nghĩa tổng quát do Gemini Tầng 2 đánh giá thêm (trần cột 2 là `35đ`) | `+10đ` | `HIGH_RISK_MESSAGE_KEYWORDS` |
| **3. Rủi ro Người Nhận**<br>(`S_Receiver`: `-25..45đ`) | Người quen hoặc Đã được Ops duyệt | `recipient_account` thuộc `trusted_contacts` hoặc `adaptive_verified_whitelist` (`risk_status == 'CLEAN'`). **Bảo vệ chống chiếm đoạt người quen:** nếu kèm từ khóa cưỡng ép + bối cảnh/vượt trần HOẶC (`S_Sender >= 35` & `S_Context >= 25`) thì **tạm đình chỉ ưu đãi về `0đ`** (`TRUSTED_DISCOUNT_SUSPENDED_ON_COERCION`) | **`-25đ`** *(hoặc `0đ` khi nghi chiếm đoạt)* | `TRUSTED_OR_OPS_VERIFIED_DISCOUNT` |
| | Người nhận mới (Hồ sơ sạch) | Chưa có trong danh bạ quen, tài khoản đích sạch | `+15đ` | `NEW_UNTRUSTED_RECIPIENT` |
| | Tài khoản có vết đen / Mule Account | `risk_status == 'SUSPECTED_MULE'` (nhận bất thường nhiều ví hoặc từng bị báo cáo): `S_Receiver = min(45, (15 nếu STK mới chưa tin cậy) + 35)` **KÈM sàn cứng tối thiểu `80đ` toàn giao dịch** | **`+35đ` (tối đa cột `45đ`) + Sàn `>= 80đ`** | `SUSPECTED_MULE_OR_REPORTED_ACCOUNT` |

### 5.2. Danh mục Quy tắc Nghiệp vụ (`RULE-01` đến `RULE-15`)

| Mã | Quy tắc và Kiểm tra | Khi vi phạm / Phục hồi | Nguồn, Tình trạng |
|---|---|---|---|
| **RULE-01** | Số tiền chuyển (`amount`) phải là số nguyên dương VND, tối thiểu `1.000đ` và không vượt quá số dư ví hiện tại (`wallet_balance`) | Chặn tạo lệnh chuyển; MIRA thông báo rõ số dư hiện tại không đủ hoặc số tiền không hợp lệ và cho phép sửa lại | [DER] §4.2 |
| **RULE-02** | Kiểm tra ngân sách danh mục phải thực hiện bằng phép tính số học chính xác trong Code (`spent_after = current_spent + amount`), không giao cho LLM tự cộng trừ | Nếu vượt `monthly_limit`, gắn cờ `is_over_budget = true` và hiển thị đúng số tiền vượt (`spent_after - monthly_limit`) | [SRC] §4; [CONF] Hybrid AI |
| **RULE-03** | Hệ thống **không bao giờ** thu âm hay đọc nội dung âm thanh cuộc gọi thoại; chỉ đọc cờ trạng thái布尔 `is_in_call` (true/false) cùng dữ liệu trong phạm vi ứng dụng MoMo | Đảm bảo tuân thủ tuyệt đối quyền riêng tư của iOS/Android; hiển thị rõ trên UI đây là cờ trạng thái cuộc gọi thiết bị | [CONF] CR-001 |
| **RULE-04** | **Quy tắc Giao thoa 3 Trụ cột — Mức 1 (`0–34đ`: `SAFE`):** Giao dịch thường ngày, giao dịch `< 200k` tới STK sạch không kèm đa cờ bối cảnh (`S_Total <= 34`), hoặc chuyển cho người quen (`S_Receiver = -25đ`) | Thực hiện chuyển tiền ngay lập tức trong 1 chạm, không hiển thị hộp thoại cảnh báo | [CONF] CR-001 |
| **RULE-05** | **Quy tắc Giao thoa 3 Trụ cột — Mức 2 (`35–64đ`: `NOTICE`):** Giao dịch chỉ kích hoạt 1 trụ cột (VD: Mua đồ Second-hand `6tr` cho người mới có hồ sơ `CLEAN`, không gọi điện) HOẶC giao dịch `< 200k` tới STK `CLEAN` có cờ bối cảnh (`is_in_call + is_off_hours`: `0 + 35 + 15 = 50đ`) nhờ `MATERIALITY_EXEMPT` chặn sàn gọi `65đ` | **Không** bật Hộp thoại Cảnh tỉnh 30 giây, **không** khóa tiền. Chỉ hiện nhãn thông tin an tâm trên phiếu chuyển và cho phép chuyển ngay trong 1 giây | [CONF] CR-001 |
| **RULE-06** | **Quy tắc Giao thoa 3 Trụ cột — Mức 3 (`65–79đ`: `WAKE_UP_PROMPT`):** Giao dịch hội tụ đủ trọng số rủi ro từ $\ge 2$ trụ cột ở mức vừa hoặc chạm sàn `CALL_TO_UNTRUSTED_FLOOR` (`is_in_call`/`recent_call_ended_within_5m` tới người lạ `>= 200k`) và tài khoản nhận `CLEAN` (chưa thuộc `SUSPECTED_MULE` / `BLACKLISTED`) | Bật Hộp thoại Cảnh tỉnh 30 giây. Nếu người dùng xác nhận `[Không bị ai ép buộc — Đây là giao dịch thật của tôi]`, cho phép giao dịch hoàn tất ngay mà không giữ tiền 15 phút | [CONF] CR-001 |
| **RULE-07** | **Quy tắc Giao thoa 3 Trụ cột — Mức 4 (`80–100đ`: `CRITICAL_ESCROW_HOLD`):** Giao dịch hội tụ trọng số cao từ 2–3 trụ cột (VD: Đang nghe điện thoại + Vét ví/Smurfing chuyển cho người lạ), **HOẶC** STK nhận có `risk_status == 'SUSPECTED_MULE'` (kích hoạt sàn cứng `>= 80đ`), **HOẶC** người dùng bấm chọn `[Có, đang bị Công an/Ngân hàng đe dọa]` trên Hộp thoại Cảnh tỉnh | Bắt buộc chuyển giao dịch sang trạng thái `PENDING_HOLD` (Tạm giữ bảo vệ 15 phút) và đẩy ca sang `MIRA Guard Workspace`, không cho tiền rời khỏi hệ thống (kể cả khi tổng điểm trụ cột đơn thuần trước sàn `< 80đ`) | [SRC] §2.1; [CONF] CR-001 |
| **RULE-08** | Khi giao dịch ở trạng thái `PENDING_HOLD`, số dư khả dụng của ví phải được phong tỏa khoản tiền tương ứng để tránh chi tiêu kép (double-spending); nếu chuyên viên Ops bấm `[Chặn & Hoàn tiền]`, số dư khả dụng được khôi phục nguyên vẹn 100% | Không bao giờ làm mất tiền hoặc cộng/trừ hai lần khi chuyên viên bấm nút xử lý lặp (idempotency check) | [DER] §4.3, §4.4 |
| **RULE-09** | Tài khoản nhận đã bị chuyên viên Ops đưa vào `BLACKLIST` thì mọi giao dịch mới chuyển tới số tài khoản đó đều bị chặn tự động ngay lập tức với điểm rủi ro `100/100` | Hiển thị thông báo đỏ: *"Tài khoản nhận này đã bị Trung tâm An ninh MoMo khóa do liên quan đến hoạt động lừa đảo"* | [SRC] §2.2; [DER] |
| **RULE-10** | Bộ quét URL Phishing phải kiểm tra tên miền gốc (Effective Second-Level Domain): mọi tên miền chứa từ khóa `momo` nhưng không thuộc miền chính thức `momo.vn` / `momo.com.vn` (VD: `momo-xacthuc-nhanh.com`, `sinhtrac-momo.vn`) đều phải gắn cờ `BRAND_IMPERSONATION_DOMAIN` | Cảnh báo mức độ Nghiêm trọng (`CRITICAL`) và tuyệt đối không render link dưới dạng thẻ `<a>` có thể bấm nhầm | [SRC] §2.1; [DER] Security |
| **RULE-11** | Mọi đầu ra JSON từ Gemini API (`MiraCopilotResponse`, `RiskInterventionResponse`) phải được kiểm tra schema tại Server trước khi trả về Client | Nếu Gemini trả về chậm quá `3.5 giây` hoặc sai schema / lỗi mạng, Server tự động kích hoạt `Smart Rule-Based Fallback` có cùng cấu trúc JSON để UI luôn hoạt động 100% | [SRC] §3; [CONF] CR-001 |
| **RULE-12** | Mọi quyết định của chuyên viên trên `MIRA Guard Workspace` (`APPROVED`, `BLOCKED_AND_REFUNDED`, `BLACKLISTED`) chỉ được áp dụng cho ca cảnh báo đang ở trạng thái `WAITING`; khi bấm `APPROVED`, hệ thống cập nhật whitelist thích ứng cho cặp `(sender, recipient)` (nếu STK sạch) để tránh giữ nhầm lần sau | Nếu ca đã được xử lý trước đó, từ chối thao tác ghi đè và hiển thị trạng thái hiện hành kèm lịch sử `AuditLog` | [DER] §4.4 |
| **RULE-13** | Không hardcode `GEMINI_API_KEY` hoặc khóa bí mật ở mã nguồn Client; khi đóng gói `.zip` nộp bài chỉ giữ `.env.example` | Kiểm tra bằng lệnh grep trước khi xuất bản; mọi lời gọi LLM đi qua Next.js Server Route `/api/*` | [SRC] §4 |
| **RULE-14** | Thao tác `Reset Demo` phải khôi phục đồng bộ cả Phân hệ 1 (Ví MoMo) và Phân hệ 2 (MIRA Guard Workspace) về bộ dữ liệu Seed chuẩn | Không để sót ca cảnh báo cũ đã đóng làm lệch số dư sau khi Reset | [DER] §4.1 |
| **RULE-15** | Mỗi ca cảnh báo trên `MIRA Guard Workspace` phải hiển thị bản tóm tắt không quá 3 dòng cốt lõi (Lý do lệch chuẩn, Kịch bản nghi ngờ, Thông tin mạng lưới tài khoản đích) để đảm bảo thời gian đọc hiểu của nhân viên dưới 10 giây | Không đổ log JSON thô ra màn hình chính của nhân viên vận hành | [SRC] §2.2 |

---

## 6. Mô hình Dữ liệu Nghiệp vụ

Dưới đây là mô hình dữ liệu logic của hệ thống (triển khai trên **Supabase PostgreSQL** kết hợp **Dual-Store Sync** để vừa đồng bộ Realtime trên Cloud, vừa chạy độc lập mượt mà ngay cả khi chấm offline):

| Thực thể | Trường nghiệp vụ và Validation chính | Quan hệ / Quyền truy cập |
|---|---|---|
| **Persona** | `id` (`minh_sv` \| `lan_tieuthuong` \| `hoang_vp`), `full_name`, `age`, `occupation`, `avatar`, `wallet_balance` ($\ge 0$), `avg_tx_amount`, `max_historical_tx`, `active_hours_range`, `weekly_tx_count`, `trusted_contacts` (JSON array) | Một Persona có nhiều `Budget`, `Transaction` và `RiskCase` |
| **Budget** | `id`, `persona_id`, `category` (*Ăn uống, Di chuyển, Hóa đơn & Chợ, Mua sắm, Giải trí*), `monthly_limit` ($> 0$), `current_spent` ($\ge 0$) | Thuộc một `Persona`; được cập nhật khi giao dịch `COMPLETED` |
| **MuleAccountIntel** | `account_number` (PK), `account_holder_name`, `bank_or_wallet_name`, `risk_status` (`CLEAN` \| `SUSPECTED_MULE` \| `BLACKLISTED`), `recent_incoming_Victim_count`, `reported_scam_type`, `notes` | Được tra cứu ở Trụ cột 3 (`Receiver_Graph_Score`) và cập nhật khi Ops bấm `Blacklist` |
| **Transaction** | `id`, `persona_id`, `recipient_name`, `recipient_account`, `amount` ($> 0$), `category`, `message`, `is_in_call` (boolean), `is_off_hours` (boolean), `pillar_scores` (`{ sender, context, receiver, total }`), `action_tier` (`SAFE` \| `NOTICE` \| `WAKE_UP_PROMPT` \| `CRITICAL_ESCROW_HOLD`), `status` (`COMPLETED` \| `CANCELLED_BY_USER` \| `PENDING_HOLD` \| `BLOCKED_REFUNDED` \| `APPROVED_BY_OPS`), `created_at` | Gắn với một `Persona`; nếu vào `PENDING_HOLD` sẽ sinh một `RiskCase` |
| **RiskCase** | `id`, `transaction_id` (nullable nếu là báo cáo Phishing), `persona_id`, `case_type` (`TRANSACTION_HOLD` \| `PHISHING_REPORT`), `risk_score` (`0..100`), `risk_level` (`HIGH` \| `CRITICAL`), `scam_pattern_code`, `scam_pattern_name`, `confidence_percent`, `risk_flags` (string[]), `wake_up_questions` (string[]), `user_answers` (JSON), `ops_summary_lines` (`{ line_1_anomaly, line_2_scam_hypothesis, line_3_network_intel }`), `mule_intel_snapshot` (JSON), `ops_decision` (`WAITING` \| `APPROVED` \| `BLOCKED_AND_REFUNDED` \| `BLACKLISTED`), `resolved_at` | Đồng bộ 2 chiều giữa Phân hệ 1 và Phân hệ 2 |
| **AuditLog** | `id`, `case_id`, `actor` (`MIRA_AI` \| `FRAUD_OPS_SPECIALIST` \| `USER`), `action`, `previous_state`, `new_state`, `reason`, `timestamp` | Lưu vết toàn bộ quyết định tự động và quyết định của con người |

```mermaid
erDiagram
    PERSONA ||--o{ BUDGET : manages
    PERSONA ||--o{ TRANSACTION : initiates
    PERSONA ||--o{ RISK_CASE : triggers
    TRANSACTION ||--o| RISK_CASE : escalates_to
    MULE_ACCOUNT_INTEL ||--o{ TRANSACTION : receives
    RISK_CASE ||--o{ AUDIT_LOG : records
```

---

## 7. Luồng Dữ liệu, Tích hợp và Máy Trạng thái (State Machines)

### 7.1. Luồng Dữ liệu và Ranh giới Tin cậy (Trust Boundary)

```mermaid
flowchart TD
    U1["Phân hệ 1: App MoMo & MIRA (Client)"] --> API["Next.js Server API Routes (/api/*)"]
    U2["Phân hệ 2: MIRA Guard Workspace (Client)"] --> API
    API --> V{"Kiểm tra Schema & Quy tắc Nghiệp vụ"}
    V -- "Không hợp lệ" --> ERR["Trả lỗi Validation theo trường"]
    V -- "Hợp lệ" --> P3["Tầng 1: Bộ Chấm điểm 3 Trụ cột & URL Scanner (< 15ms)"]
    P3 --> LLM["Tầng 2: Google Gemini API (Structured Outputs)"]
    LLM -- "Timeout / Quota Error" --> FB["Tầng 3: Smart Rule-Based Fallback (< 50ms)"]
    LLM -- "JSON Hợp lệ" --> DB[("Supabase PostgreSQL & Realtime Event Bus")]
    FB --> DB
    DB -- "Đồng bộ tức thì (< 1s)" --> U1 & U2
```

| Tích hợp | Mục đích | Xử lý khi lỗi / Fallback |
|---|---|---|
| **Google Gemini API (`gemini-2.5-flash`)** | Bóc tách lệnh chuyển tiền tự nhiên, phân tích tin nhắn/link phishing, sinh câu hỏi Cảnh tỉnh 30 giây và bản Tóm tắt điều tra 3 dòng | Nếu phản hồi quá `3.5 giây` hoặc lỗi mạng/quota, tự động chuyển sang `Smart Rule-Based Fallback` đã lập trình sẵn bộ mẫu JSON chuẩn cho cả 6 kịch bản lừa đảo và lệnh thanh toán |
| **Supabase (PostgreSQL & Realtime)** | **Bắt buộc cho bản deploy Online trên Vercel** (vì Vercel Serverless chạy trên các container stateless độc lập nên không dùng chung RAM): Lưu trữ dữ liệu 3 Persona, giao dịch, ca cảnh báo và bật Realtime publication cho `risk_cases` / `transactions` | Kết hợp **Client-Side Mock / `localStorage` + `BroadcastChannel` Adapter** chỉ dùng khi dev UI độc lập hoặc khi BGK chạy thử offline trên 1 máy chưa cấu hình Supabase |

### 7.2. Máy Trạng thái Giao dịch Ví MoMo (`Transaction Lifecycle`)

```mermaid
stateDiagram-v2
    [*] --> Draft : Người dùng nhập lệnh hoặc MIRA tạo thẻ chuyển tiền
    Draft --> Evaluating : Bấm [Xác nhận chuyển tiền]
    Evaluating --> Completed : Điểm < 35 (SAFE) hoặc 35-64 (NOTICE - Mua đồ cũ hợp lệ)
    Evaluating --> WakeUpPrompt : Điểm >= 65 (Kích hoạt từ 2 trụ cột trở lên)
    WakeUpPrompt --> CancelledByUser : Người dùng tỉnh ngộ bấm [Hủy giao dịch]
    WakeUpPrompt --> Completed : Điểm 65-79 (STK sạch) & Xác nhận [Giao dịch thật, không bị ép]
    WakeUpPrompt --> PendingHold : Điểm >= 80 HOẶC Bấm [Có, đang bị Công an/Ngân hàng đe dọa]
    PendingHold --> ApprovedByOps : Chuyên viên Ops bấm [Duyệt cho qua]
    PendingHold --> BlockedRefunded : Chuyên viên Ops bấm [Chặn & Hoàn tiền] hoặc [Blacklist]
    Completed --> [*]
    CancelledByUser --> [*]
    ApprovedByOps --> [*]
    BlockedRefunded --> [*]
```

### 7.3. Máy Trạng thái Ca Cảnh báo trên MIRA Guard Workspace (`RiskCase Lifecycle`)

```mermaid
stateDiagram-v2
    [*] --> Waiting : Giao dịch vào PendingHold hoặc Người dùng gửi Báo cáo Phishing
    Waiting --> Approved : Chuyên viên bấm [Duyệt cho qua]
    Waiting --> BlockedAndRefunded : Chuyên viên bấm [Chặn & Hoàn tiền Bảo vệ]
    Waiting --> Blacklisted : Chuyên viên bấm [Chặn, Hoàn tiền & Blacklist STK nhận]
    Approved --> [*] : Đồng bộ hoàn tất giao dịch về Ví MoMo
    BlockedAndRefunded --> [*] : Đồng bộ hoàn tiền 100% về Ví MoMo
    Blacklisted --> [*] : Hoàn tiền 100% & Khóa vĩnh viễn STK đích
```

---

## 8. Màn hình và Trải nghiệm Người dùng (UI/UX Requirements)

| Mã UI | Màn hình / Thành phần | Hành vi Bắt buộc |
|---|---|---|
| **UI01** | **Thanh Điều khiển Chấm thi (`Judge's Zero-Friction Bar`)** | Đặt cố định phía trên cùng màn hình: Gồm 3 nút chuyển đổi Persona (*Bạn Minh, Cô Lan, Anh Hoàng*), 2 công tắc giả lập ngữ cảnh thiết bị (`📞 Đang trong cuộc gọi thoại`, `🌙 Giả lập 02:15 sáng`), 4 nút kịch bản test 1-Click và nút `🔄 Reset Demo` |
| **UI02** | **Khung Điện thoại App MoMo & Trợ lý MIRA (Nửa trái Split-Screen)** | Thiết kế chuẩn tông màu Hồng MoMo (`#A50064` / `#D82D8B`), gồm: Header Số dư ví, **Thẻ Hồ sơ Hành vi 30 ngày (Behavioral Profile Card)**, Tab chuyển đổi giữa **Chat Trợ lý MIRA** (hỗ trợ cả lệnh chuyển tiền lẫn quét tin nhắn/link phishing) và **Màn hình Chuyển tiền Nhanh** |
| **UI03** | **Hộp thoại Cảnh tỉnh 30 giây (`30s Wake-Up Prompt Modal`)** | Hiển thị đè lên khung điện thoại MoMo khi `risk_score >= 65`: Có đồng hồ đếm ngược 30 giây, thanh điểm 3 Trụ cột trực quan, lời giải thích thân thiện của MIRA, 2–3 câu hỏi chẩn đoán có nút chọn `[Có]` / `[Không]` và nút nổi bật `[🛡️ Dừng lại & Hủy giao dịch ngay]` |
| **UI04** | **Bàn làm việc MIRA Guard Workspace (Nửa phải Split-Screen)** | Giao diện Dark Slate chuyên nghiệp dành cho đội Fraud Ops & SecOps: Cột danh sách **Live Triage Queue** (có badge đếm ca đang chờ), Khung chi tiết ca gồm **Tóm tắt Điều tra AI 3 dòng**, **Biểu đồ Phá vỡ 3 Trụ cột**, **Thẻ Cảnh báo Mạng lưới Mule Account** và 3 nút hành động 1 chạm |

---

## 9. Yêu cầu Phi chức năng, Bảo mật và Vận hành (NFR)

| Mã | Yêu cầu / Cách kiểm chứng | Trạng thái / Nguồn |
|---|---|---|
| **NFR-01** | Thời gian tính toán điểm rủi ro Tầng 1 (3 Trụ cột bằng Code thuần) **$\le 15\text{ ms}$**; tổng thời gian phản hồi có Gemini API **$\le 3\text{ giây}$** (nếu quá `3.5 giây` tự động trả kết quả từ Smart Fallback) | **Phải (Shall)**; [SRC] §3, §4 |
| **NFR-02** | Tải trang lần đầu trên đường dẫn Vercel trực tuyến **$\le 2\text{ giây}$**, không có hiện tượng Cold Start treo 30–60 giây | **Phải (Shall)**; [CONF] Next.js Full-Stack |
| **NFR-03** | Đồng bộ sự kiện 2 chiều giữa Phân hệ 1 (Ví MoMo) và Phân hệ 2 (MIRA Guard Workspace) đạt độ trễ **$< 1\text{ giây}$** mà không cần tải lại trang (F5) | **Phải (Shall)**; [SRC] §2; [DER] |
| **NFR-04** | Bảo mật tuyệt đối khóa `GEMINI_API_KEY` ở tầng Server; kiểm tra mã nguồn đóng gói `.zip` không chứa bất kỳ khóa bí mật thật nào | **Phải (Shall)**; [SRC] §4 |
| **NFR-05** | Chống bấm lặp (Idempotency & Debounce): Các nút `[Xác nhận chuyển tiền]`, `[Chặn & Hoàn tiền]`, `[Duyệt cho qua]` và các nút kịch bản 1-Click bị khóa (`disabled + loading state`) ngay khi đang xử lý để không tạo giao dịch hoặc hoàn tiền trùng | **Phải (Shall)**; [DER] |
| **NFR-06** | An toàn hiển thị URL độc hại: Mọi đường link phishing do người dùng dán vào phải được render dưới dạng văn bản thuần (`<code>`), tuyệt đối không tạo thẻ liên kết có thể bấm mở sang trang web độc hại | **Phải (Shall)**; [DER] Security |
| **NFR-07** | Giao diện hiển thị rõ ràng, không vỡ khung trên màn hình Laptop/Desktop tiêu chuẩn của Ban giám khảo (`1280px` trở lên cho chế độ Split-Screen, và hỗ trợ chuyển Tab trên màn hình nhỏ hơn) | **Phải (Shall)**; [DER] UX |
| **NFR-08** | Uptime 100% trong suốt thời gian chấm thi nhờ cơ chế **Dual-Store + Smart AI Fallback** (hoạt động đầy đủ cả 4 luồng nghiệp vụ ngay cả khi dịch vụ bên thứ ba gặp sự cố) | **Phải (Shall)**; [CONF] CR-001 |

---

## 10. Đo lường và Chỉ số Hiển thị trên Workspace

Trên góc trên của **MIRA Guard Workspace**, hệ thống hiển thị 4 chỉ số vận hành thời gian thực được tính toán trực tiếp từ dữ liệu ca cảnh báo hiện hành:
1. **Tổng số tiền bảo vệ thành công (`Protected Funds VND`):** Tổng giá trị các giao dịch đã được chặn/hoàn tiền hoặc người dùng tự hủy sau Hộp thoại Cảnh tỉnh 30 giây.
2. **Thời gian điều tra trung bình với MIRA Co-Pilot (`Avg Triage Time`):** Hiển thị mức rút ngắn từ `~15 phút (Thủ công)` xuống `~10 giây (Có Tóm tắt AI 3 dòng)`.
3. **Số tài khoản trung gian (Mule Accounts) bị vô hiệu hóa:** Đếm số tài khoản đích đang ở trạng thái `SUSPECTED_MULE` hoặc `BLACKLISTED`.
4. **Tỷ lệ làm phiền giao dịch thật (`False Positive Friction Rate`):** Giữ ở mức `0%` đối với các giao dịch mua đồ Second-hand hợp lệ và chuyển tiền người quen (nhờ Quy tắc Giao thoa 3 Trụ cột).

---

## 11. G2 — Định hướng Mở rộng sau Hackathon (Không đưa vào nghiệm thu G1)

Để Ban giám khảo thấy tầm nhìn dài hạn của sản phẩm khi tích hợp thật vào siêu ứng dụng MoMo (nhưng không làm phình phạm vi code trong 48 giờ Hackathon):
* **G2.1 — Tích hợp SDK Bảo mật Thiết bị Native (MoMo Mobile App iOS/Android):** Đọc trực tiếp cờ `CXCallObserver` (iOS), `TelephonyManager` (Android), trạng thái bật `Accessibility Service` (phát hiện mã độc điều khiển màn hình từ xa trên Android) và cảm biến gia tốc.
* **G2.2 — Mạng lưới Chia sẻ Tình báo Tài khoản Đen Liên Ngân hàng (Federated Mule Graph):** Kết nối dữ liệu tài khoản trung gian với hệ thống cảnh báo của CIC / Ngân hàng Nhà nước và Bộ Công an (Dự án 06).
* **G2.3 — Thanh toán Đặt cọc Đảm bảo C2C (MoMo Safe Escrow cho Mua bán Đồ cũ):** Khi MIRA phát hiện giao dịch mua đồ Second-hand (`NOTICE 35–64đ`), đề xuất người mua dùng tính năng *Ví Giữ Hộ MoMo* (chỉ giải ngân cho người bán khi người mua xác nhận đã nhận đúng hàng).

---

## 12. Tiêu chí Chấp thuận Cấp Sản phẩm và Ma trận Truy vết

### 12.1. Điều kiện Nghiệm thu Cấp Sản phẩm (`Product-Level Acceptance Criteria`)
* **AC-P01 (Zero-Friction & Cold Start):** Mở URL sản phẩm trên trình duyệt ẩn danh $\rightarrow$ Vào thẳng giao diện Split-Screen trong `< 2 giây`, chuyển đổi mượt giữa 3 Persona (*Minh, Lan, Hoàng*) với đầy đủ dữ liệu 30 ngày.
* **AC-P02 (MIRA Agentic Payment & Budget):** Nhập hoặc bấm kịch bản chuyển `200.000đ` tiền ăn lẩu cho `Đạt Thành` ở hồ sơ *Bạn Minh* $\rightarrow$ MIRA tạo đúng thẻ chuyển tiền `200.000đ`, báo vượt ngân sách ăn uống đúng `50.000đ` (`2.050.000đ / 2.000.000đ`) và cho phép xác nhận chuyển thành công.
* **AC-P03 (Không làm phiền Giao dịch Thật / Mua đồ Second-hand):** Chuyển `6.000.000đ` mua máy ảnh cũ cho người nhận mới có hồ sơ sạch khi không có cuộc gọi thao túng $\rightarrow$ Tổng điểm 3 trụ cột nằm ở mức `NOTICE (35–64đ)`, không bật hộp thoại 30 giây, không khóa tiền, chuyển thành công trong 1 giây.
* **AC-P04 (Lá chắn Hành vi & Hộp thoại Cảnh tỉnh 30 giây):** Ở hồ sơ *Cô Lan*, bật cờ `[📞 Đang trong cuộc gọi thoại]` và chuyển `15.000.000đ` cho STK lạ `9988776655` $\rightarrow$ Tổng điểm 3 trụ cột $\ge 80$, bật Hộp thoại Cảnh tỉnh 30 giây với câu hỏi chẩn đoán sát kịch bản Giả danh Công an/Ngân hàng.
* **AC-P05 (Cảnh tỉnh Mềm cho Giao dịch Đột xuất Hợp lệ):** Với giao dịch ở mức `65–79đ` (STK nhận sạch), nếu người dùng xác nhận `[Không bị ai ép buộc — Đây là giao dịch thật]` trên Hộp thoại Cảnh tỉnh $\rightarrow$ Hệ thống cho phép giao dịch hoàn tất ngay mà không tạm giữ 15 phút.
* **AC-P06 (Tạm giữ Bảo vệ & Đồng bộ Realtime sang Guard Workspace):** Khi giao dịch của *Cô Lan* bị đưa vào `PENDING_HOLD`, thẻ cảnh báo ĐỎ xuất hiện ngay trên **MIRA Guard Workspace** trong `< 1 giây` kèm bản **Tóm tắt Điều tra AI 3 dòng** và cảnh báo **Mule Account**.
* **AC-P07 (Hành động 1 Chạm & Đồng bộ Ngược về Ví MoMo):** Chuyên viên bấm `[🚫 Chặn, Hoàn tiền & Blacklist]` ở Phân hệ 2 $\rightarrow$ Màn hình Ví MoMo của *Cô Lan* ở Phân hệ 1 lập tức khôi phục số dư `18.500.000đ` và hiện thông báo bảo vệ thành công; mọi giao dịch tiếp theo tới STK `9988776655` bị chặn ngay.
* **AC-P08 (Quét Tin nhắn & Tên miền Phishing):** Dán tin nhắn giả mạo cập nhật sinh trắc học có link `https://momo-xacthuc-nhanh.com` vào khung chat MIRA $\rightarrow$ Hệ thống phát hiện lỗi giả mạo tên miền (Typosquatting), tra cứu thấy STK nhận là Mule Account và cho phép bấm báo cáo sang bảng điều khiển SecOps.

### 12.2. Ma trận Truy vết Nguồn → FR → UC → Nghiệm thu

| Nguồn Yêu cầu | Mã FR / RULE | Use Case Liên quan | Tiêu chí Nghiệm thu |
|---|---|---|---|
| Đề bài & Đặc tả §2.1, §4 (Cold Start & Zero-Friction) | `FR-01`, `FR-02`, `FR-03`, `RULE-14` | [UC-001](../specs/UC-001-switch-persona-and-reset.md) | `AC-P01`; `AC-001`, `AC-002`, `AC-003` |
| Chủ đề 1: Trợ lý AI & Đặc tả §2.1 (Agentic Payment & Budget) | `FR-04`, `FR-05`, `FR-06`, `RULE-01`, `RULE-02`, `RULE-04` | [UC-002](../specs/UC-002-agentic-payment-and-budget.md) | `AC-P02`; `AC-004`, `AC-005`, `AC-006` |
| Chủ đề 3: Chống lừa đảo & CR-001 (Quy tắc 3 Trụ cột & Cảnh tỉnh 30s) | `FR-07`, `FR-08`, `FR-09`, `FR-10`, `RULE-03..08` | [UC-003](../specs/UC-003-behavioral-shield-and-wakeup.md) | `AC-P03`, `AC-P04`, `AC-P05`; `AC-007`, `AC-008`, `AC-009`, `AC-010` |
| Chủ đề 2: An ninh mạng & Đặc tả §2.1 (Quét Phishing & Mule Account) | `FR-11`, `RULE-10`, `RULE-11` | [UC-004](../specs/UC-004-scan-phishing-and-mule.md) | `AC-P08`; `AC-011`, `AC-012` |
| Đề bài *Future Workspace* & Đặc tả §2.2 (Live Triage & AI Brief) | `FR-12`, `FR-13`, `FR-14`, `RULE-15` | [UC-005](../specs/UC-005-live-triage-and-ai-brief.md) | `AC-P06`; `AC-013`, `AC-014` |
| Đặc tả §2.2 & DER (1-Click Ops Action & Reverse Sync) | `FR-15`, `RULE-08`, `RULE-09`, `RULE-12` | [UC-006](../specs/UC-006-ops-decision-and-reverse-sync.md) | `AC-P07`; `AC-015`, `AC-016` |

---

## 13. Câu hỏi Mở, Giả định và Quyết định Đã Chốt

| Mã | Quyết định / Câu hỏi | Phương án Hiện hành / Tình trạng | Owner | Mốc / Ảnh hưởng |
|---|---|---|---|---|
| **OQ-01** | Tên gọi chính thức của Trợ lý AI thay thế Moni trên App MoMo? | **[ĐÃ CHỐT — CONF CR-001]** Đặt tên là **MoMo MIRA** (*MoMo Intelligent Risk & Assistant*) kết nối với **MIRA Guard Workspace** | PO (Đội trưởng) | Đã đóng; áp dụng toàn bộ UI & Tài liệu |
| **OQ-02** | Kiến trúc Tech Stack để triển khai Online cho BGK dùng thử không bị ngủ đông (Cold Start)? | **[ĐÃ CHỐT — CONF CR-001]** Dùng **Next.js Full-Stack (TypeScript + Tailwind + Supabase + Gemini API)** trên 1 repo duy nhất deploy lên Vercel | Toàn đội 3 người | Đã đóng; sẵn sàng khởi tạo codebase |
| **OQ-03** | Làm sao phân biệt giao dịch lớn hợp lệ (mua đồ Second-hand) với giao dịch bị lừa đảo mà không cần nghe lén cuộc gọi? | **[ĐÃ CHỐT — CONF CR-001]** Dùng **Quy tắc Giao thoa 3 Trụ cột** (`1 trụ cột < 65đ = Thật` vs. `>= 2 trụ cột >= 65đ = Nghi vấn`) và chỉ đọc cờ hợp pháp `is_in_call` của hệ điều hành | PO & Thành viên 1 | Đã đóng; áp dụng trong `UC-003` |
| **OQ-04** | Phân chia công việc cụ thể cho 3 thành viên trong nhóm như thế nào? | **[ĐÃ CHỐT — CONF CR-001]** Chia 3 nhánh Git độc lập: Thành viên 1 (Backend/AI/Risk Engine), Thành viên 2 (Frontend App MoMo & MIRA), Thành viên 3 (Frontend Guard Workspace, Judge Bar & Slide/Video) | Toàn đội 3 người | Đã đóng; xem `Implementation_Backlog.md` |
| **OQ-05** | Tài khoản Vercel, Supabase và `GEMINI_API_KEY` dùng chung cho bản Deploy chính thức sẽ do thành viên nào đứng tên cấu hình? | **[TBD]** Đề xuất Thành viên 1 tạo project trên Supabase & lấy Gemini API Key, kết nối với repo GitHub `xuansinh4567-web/-momo-mira-copilot` trên Vercel | Thành viên 1 | Chốt trước khi ghép nối Giai đoạn 3 (không chặn việc code giao diện và logic) |

---

## 14. Phụ thuộc, Rủi ro, Bàn giao và Kiểm soát Thay đổi

### 14.1. Quản trị Rủi ro Kỹ thuật & Nghiệp vụ
| Rủi ro | Khả năng / Tác động | Giải pháp Phòng vệ trong Thiết kế |
|---|---|---|
| Gemini API bị giới hạn tần suất (Rate Limit 429) hoặc phản hồi chậm khi nhiều giám khảo chấm cùng lúc | Trung bình / Cao | Đã thiết kế tầng **Smart Rule-Based Fallback (`RULE-11`)** tự động trả về JSON đúng chuẩn trong `< 50ms` nếu Gemini quá `3.5 giây` hoặc báo lỗi |
| Ban giám khảo tải file `.zip` về chạy máy local nhưng không tạo project Supabase | Trung bình / Cao | Trên Vercel Online bắt buộc chạy Supabase PostgreSQL + Realtime thật; còn ở máy local không có biến môi trường Supabase, ứng dụng tự dùng **Client-Side Store (`localStorage` + `BroadcastChannel`)** để 2 phân hệ vẫn chạy mượt trên trình duyệt |
| Ba thành viên cùng sửa chung file dẫn đến xung đột Git (Merge Conflict) sát giờ nộp bài | Trung bình / Trung bình | Khóa cứng hợp đồng dữ liệu `src/types/mira.ts` ở Đợt 0; mỗi thành viên làm việc trên thư mục component/api và nhánh Git riêng biệt |

### 14.2. Danh mục 4 Thành phần Bàn giao Nộp bài MoMo Hackathon `[SRC]`
1. **Sản phẩm trực tuyến & Tài liệu HDSD (Tối đa 1 trang A4, PDF):** Chứa đường link Vercel hoạt động 24/7, hướng dẫn BGK bấm 3 Persona và 4 nút kịch bản test 1-Click (không cần tài khoản đăng nhập).
2. **Mã nguồn (`.zip` + `README.md`):** Toàn bộ source code Next.js Full-Stack, đã loại bỏ `.env` thật (giữ `.env.example`), file `README.md` khai báo rõ cách chạy, kiến trúc 3 Trụ cột, thư viện mã nguồn mở và công cụ AI đã dùng (Google Gemini API, Antigravity IDE).
3. **Tài liệu mô tả (Slide tối đa 10 trang, PDF):** Trình bày rõ bài toán, đối tượng người dùng kép (Khách hàng MoMo + Đội ngũ Vận hành Rủi ro Fintech), kiến trúc Hybrid AI của **MoMo MIRA & MIRA Guard Workspace** (sử dụng xuyên suốt đến Vòng Chung Kết).
4. **Video giới thiệu (Tối đa 3 phút, MP4):** Quay trực tiếp màn hình Split-Screen đang chạy thật cả 4 luồng nghiệp vụ.

### 14.3. CR-001 — Biên bản Các Quyết định Đã Xác nhận ngày 28-11-2026
| Mã Quyết định | Nội dung Phản hồi của Người yêu cầu (PO) | Tác động Cập nhật vào Đặc tả |
|---|---|---|
| **DEC-01** | *"Làm trên nền app MoMo và thay thế cho trợ lý Moni... đặt tên là MoMo MIRA"* | Định vị sản phẩm là **MoMo MIRA (Intelligent Risk & Assistant)** ngay trong giao diện giả lập App MoMo kết nối với **MIRA Guard Workspace** |
| **DEC-02** | *"Chốt Next.js Full-Stack (TypeScript + Tailwind + Supabase + Gemini API) gộp 1 khối trên Vercel"* | Loại bỏ phương án tách Backend rời trên Render/Railway để triệt tiêu lỗi ngủ đông server (Cold Start) |
| **DEC-03** | *"Team có 3 thành viên thôi"* | Cấu trúc lại toàn bộ Backlog và nhánh Git thành 3 luồng công việc độc lập cho 3 thành viên |
| **DEC-04** | *"Với người dùng bình thường chuyển tiền lớn như mua đồ second-hand thì sao? Làm sao biết cuộc gọi của Dì Lan là giả danh Công an? Có bộ quy tắc chung nào để phân biệt hết không?"* | Thiết lập **Bộ Quy tắc Gốc 3 Trụ cột (`RULE-04`..`RULE-07`)** và cơ chế đọc cờ hợp pháp `is_in_call` + Câu hỏi chẩn đoán bao vây của Gemini (`FR-07`..`FR-10`, `UC-003`) để bảo vệ 100% giao dịch thật và bắt trọn mọi kịch bản lừa đảo |
