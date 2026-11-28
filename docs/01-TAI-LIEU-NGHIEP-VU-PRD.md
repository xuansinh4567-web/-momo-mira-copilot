# TÀI LIỆU NGHIỆP VỤ & ĐẶC TẢ SẢN PHẨM (PRD)
## Dự án: MoMo MIRA — Intelligent Risk & Agentic Co-Pilot
*(Thay thế Trợ lý Moni truyền thống trên nền Siêu ứng dụng MoMo & Kết nối Bàn làm việc MIRA Guard Workspace)*  
**Cuộc thi:** MoMo Hackathon — *Imagine the Future Workspace (Human Centered. AI Powered)*

---

## 1. Tầm nhìn & Bối cảnh Nghiệp vụ (Why MoMo MIRA?)

### 1.1. Vấn đề thực tế hiện nay
Trên siêu ứng dụng **MoMo**, trợ lý ảo **Moni** hiện tại đã quen thuộc với người dùng trong việc ghi chép thu chi và hỏi đáp tài chính cơ bản. Tuy nhiên, cả người dùng lẫn đội ngũ vận hành rủi ro (Fraud Ops / SecOps) của Fintech đang đối mặt với 3 khoảng trống lớn:

1. **Trợ lý cũ (Moni) còn thụ động (Passive Chatbot):** Người dùng muốn chuyển tiền, chia hóa đơn hay kiểm tra ngân sách vẫn phải tự bấm qua nhiều màn hình. Trợ lý cũ chủ yếu trả lời câu hỏi chứ chưa thực sự **hành động thay người dùng (Agentic Execution)** ngay trong luồng thanh toán.
2. **Khoảng trống "30 giây vàng" trước khi bị lừa đảo:** Khi một nạn nhân (đặc biệt là người lớn tuổi, tiểu thương hoặc sinh viên) bị kẻ gian giả danh Công an/Ngân hàng/Người thân thao túng tâm lý qua điện thoại, các hệ thống bảo mật truyền thống (OTP, sinh trắc học khuôn mặt) **vô hiệu** vì chính nạn nhân là người tự tay xác thực chuyển tiền.
3. **Đội ngũ Fintech Ops quá tải với cảnh báo rời rạc:** Khi một giao dịch đáng ngờ xảy ra, nhân viên vận hành rủi ro phải mở hàng chục bảng log để tra cứu lịch sử giao dịch, đối chiếu tài khoản nhận (Mule Account) và đọc nội dung chuyển khoản. Thời gian xử lý trung bình mất nhiều phút — quá trễ để giữ lại dòng tiền.

### 1.2. Giải pháp: Thay thế Moni bằng "MoMo MIRA" — Hệ thần kinh AI Kép (Dual-Brain AI)
Thay vì xây dựng một ứng dụng tách biệt, dự án đặt trên **nền tảng giao diện App MoMo quen thuộc**, thay thế hoàn toàn trợ lý Moni cũ bằng **MIRA (MoMo Intelligent Risk & Assistant)** — vừa là **Trợ lý Thanh toán Hành động**, vừa là **Lá chắn Hành vi Chủ động**, kết nối trực tiếp thời gian thực với **Bàn làm việc AI của Đội ngũ Vận hành Rủi ro MoMo (MIRA Guard Workspace)**.

```mermaid
flowchart LR
    subgraph UserApp["📱 Phân hệ 1: App MoMo (Trợ lý AI MIRA)"]
        U1["Giao diện Ví MoMo & Khung chat MIRA"]
        U2["MIRA Agentic Payment Co-Pilot\n(Chuyển tiền & Quản lý chi tiêu tự động)"]
        U3["MIRA Behavioral Shield\n(Can thiệp tâm lý 30s & Tạm khóa 15p)"]
        U4["MIRA Scam & Phishing Scanner\n(Quét tin nhắn, URL giả mạo, STK lạ)"]
    end

    subgraph CoreEngine["🧠 Lõi Hybrid AI & Realtime Sync (Next.js + Supabase)"]
        E1["Statistical Baseline Engine\n(Tính độ lệch chuẩn giờ, số tiền, tần suất)"]
        E2["Gemini Structured AI Engine\n(Function Calling, Suy luận kịch bản, Tóm tắt ca)"]
        E3["Supabase Realtime Bus\n(Đồng bộ 2 chiều < 1 giây)"]
    end

    subgraph OpsWorkspace["🖥️ Phân hệ 2: MIRA Guard Workspace (Fintech Team)"]
        O1["Live Triage Queue\n(Hàng đợi cảnh báo thời gian thực)"]
        O2["AI Case Summary 3 dòng\n(Nắm bắt hồ sơ trong 10 giây)"]
        O3["Mule Account Network Alert\n(Phát hiện tài khoản gom tiền rửa tiền)"]
        O4["1-Click Human-in-the-Loop\n(Duyệt / Chặn & Hoàn tiền / Blacklist)"]
    end

    U1 --> U2 & U3 & U4
    U2 & U3 & U4 --> E1 & E2
    E1 & E2 --> E3
    E3 <--> O1
    O1 --> O2 & O3 --> O4
    O4 -- "Phản hồi tức thì về màn hình Ví MoMo" --> U1
```

### 1.3. Độ phủ cả 3 chủ đề của MoMo Hackathon
| Chủ đề cuộc thi | Vai trò trong MoMo MIRA & MIRA Guard Workspace | Giá trị cốt lõi do AI tạo ra |
| :--- | :--- | :--- |
| **1. Trợ lý AI** | **MIRA Agentic Payment & Budget Co-Pilot** | Hiểu ngôn ngữ tự nhiên tiếng Việt, tự bóc tách người nhận/số tiền/danh mục, kiểm tra hạn mức chi tiêu tháng và lập sẵn phiếu chuyển tiền MoMo 1 chạm. |
| **2. Chống lừa đảo** | **MIRA Behavioral Shield & Scam Scanner** | Phát hiện tổ hợp bất thường hành vi + ngữ cảnh đang nghe điện thoại; bật hộp thoại **Phản biện Tâm lý 30 giây** để phá vỡ trạng thái bị thao túng trước khi tiền rời ví. |
| **3. An ninh mạng** | **Phishing/Domain Analyzer & Mule Account Tracker** | Phân tích tên miền giả mạo (typosquatting), truy vết tài khoản trung gian nhận tiền từ nhiều nạn nhân (Mule Account) và hỗ trợ đội SecOps/Fraud Ops phản ứng trong 10 giây. |

---

## 2. So sánh Trợ lý Moni Cũ vs. MoMo MIRA (Giải pháp thay thế)

| Tiêu chí | Trợ lý Moni Cũ trên MoMo | Trợ lý MoMo MIRA (Intelligent Risk & Assistant) |
| :--- | :--- | :--- |
| **Tương tác thanh toán** | Chỉ hướng dẫn bằng chữ hoặc thống kê thu chi sau khi giao dịch đã xong. | **Hành động thay người dùng (Agentic):** Tự động kiểm tra ngân sách, điền sẵn lệnh chuyển tiền và mở thẻ xác nhận ngay trong khung chat. |
| **Bảo vệ người dùng** | Cảnh báo tĩnh chung chung (banner nhắc nhở). | **Can thiệp chủ động theo hành vi cá nhân:** Tính độ lệch chuẩn so với 30 ngày lịch sử; đặt câu hỏi phản biện tâm lý trúng kịch bản kẻ gian đang dùng. |
| **Kiểm tra tin nhắn/link lạ** | Chưa hỗ trợ phân tích an ninh mạng chuyên sâu. | Dán trực tiếp tin nhắn SMS/Zalo/URL vào khung chat MIRA để quét tên miền giả mạo và tra cứu số tài khoản nhận trong danh sách đen. |
| **Kết nối với đội ngũ MoMo** | Hoạt động độc lập ở phía người dùng cuối. | **Liên thông 2 chiều thời gian thực** với bàn làm việc **MIRA Guard Workspace** của đội Fraud Ops & SecOps, rút ngắn thời gian xử lý sự cố từ hàng chục phút xuống 10 giây. |

---

## 3. Chân dung Người dùng & Giải pháp "Cold Start" cho Ban Giám Khảo

Để Ban giám khảo (BGK) không phải đăng ký tài khoản hay tự tạo dữ liệu lịch sử, hệ thống trang bị thanh **Chuyển đổi Hồ sơ 1-Click (Persona Switcher)** với 3 nhân vật đại diện cho 3 tập khách hàng điển hình của MoMo, kèm sẵn **30 ngày lịch sử giao dịch** trong cơ sở dữ liệu:

### 3.1. Hồ sơ 1: Bạn Minh (Sinh viên Đại học — 20 tuổi)
* **Số dư ví MoMo:** `2.450.000đ` | **Ngân sách Ăn uống tháng này:** Đã tiêu `1.850.000đ / 2.000.000đ` (còn dư `150.000đ`).
* **Thói quen chuẩn (Baseline 30 ngày):**
  * Khung giờ hoạt động thường xuyên: `11:00 – 13:00` và `19:00 – 22:30`.
  * Giá trị giao dịch trung bình: `35.000đ – 150.000đ` (trung bình `75.000đ/lần`).
  * Tần suất: `12 – 15 giao dịch/tuần` (Trà sữa, Cơm trưa, Grab, Chia tiền ăn nhóm).
* **Rủi ro điển hình:** Dễ dính bẫy **"Tuyển cộng tác viên làm nhiệm vụ hoàn tiền"** hoặc **"Link nhận quà/học bổng giả mạo (`momo-km-vip.vn`)"** vào lúc đêm khuya (`01:30 sáng`).

### 3.2. Hồ sơ 2: Cô Lan (Nội trợ & Tiểu thương — 52 tuổi)
* **Số dư ví MoMo:** `18.500.000đ` | **Ngân sách Sinh hoạt & Nhập hàng:** `8.000.000đ/tháng`.
* **Thói quen chuẩn (Baseline 30 ngày):**
  * Khung giờ hoạt động thường xuyên: `06:30 – 18:00`.
  * Giá trị giao dịch trung bình: `100.000đ – 500.000đ` (Tiền điện nước, trả tiền hàng quen ở chợ).
  * Ngưỡng trần lịch sử: **Chưa từng chuyển khoản vượt quá `2.000.000đ`/lần**, chỉ chuyển cho 5 người quen trong danh bạ.
* **Rủi ro điển hình:** Kịch bản **"Giả danh Công an / Viện kiểm sát"** gọi điện thông báo liên quan đường dây rửa tiền, yêu cầu giữ bí mật và chuyển gấp `15.000.000đ` vào "Tài khoản tạm giữ xác minh của Cơ quan điều tra" trong khi vẫn đang giữ máy cuộc gọi.

### 3.3. Hồ sơ 3: Anh Hoàng (Nhân viên Văn phòng — 32 tuổi)
* **Số dư ví MoMo:** `42.000.000đ` | **Ngân sách Mua sắm & Gia đình:** `15.000.000đ/tháng`.
* **Thói quen chuẩn (Baseline 30 ngày):**
  * Khung giờ hoạt động thường xuyên: `08:00 – 21:30`.
  * Giá trị giao dịch trung bình: `500.000đ – 5.000.000đ` (Thanh toán thẻ tín dụng, mua sắm thương mại điện tử, học phí cho con).
* **Rủi ro điển hình:** Kịch bản **"Deepfake / Hack Facebook người thân hỏi vay tiền gấp"** hoặc **"Đầu tư chứng khoán/tiền số lãi suất cao rút gốc trong ngày"**.

---

## 4. Đặc tả Chi tiết 4 Luồng Nghiệp vụ Cốt lõi (Functional Flows)

### Luồng Nghiệp vụ 1: MIRA Agentic Payment & Budget Co-Pilot (Trợ lý AI)
**Mục tiêu:** Biến câu lệnh tự nhiên của người dùng thành hành động tài chính hoàn chỉnh kèm tư vấn ngân sách thông minh.

1. **Đầu vào (User Input):**
   * Người dùng đang ở hồ sơ **Bạn Minh**, gõ hoặc bấm nút kịch bản mẫu trong khung chat MIRA:
     > *"Mira ơi, chuyển 200k tiền ăn lẩu tối nay cho Đạt Thành và xem tháng này mình còn dư bao nhiêu tiền ăn uống nhé"*
2. **Xử lý của Hệ thống & AI (Hybrid Processing):**
   * **Bước 1 (Code/DB Lookup):** Hệ thống tra cứu danh bạ người quen của Minh (`Đạt Thành - 0903.xxx.889 - Bạn cùng lớp`), số dư ví (`2.450.000đ`), và hạn mức ngân sách mục `Ăn uống` (`1.850.000đ / 2.000.000đ`).
   * **Bước 2 (Gemini Function Calling / Structured Output):** AI bóc tách thực thể `{ action: "TRANSFER_AND_BUDGET_CHECK", recipient: "Đạt Thành", amount: 200000, category: "Ăn uống", note: "Tiền ăn lẩu tối nay" }`.
   * **Bước 3 (Phát hiện vượt ngân sách nhẹ):** AI nhận thấy nếu chuyển `200.000đ`, tổng chi ăn uống sẽ là `2.050.000đ` (vượt `50.000đ` so với hạn mức tháng), nhưng giao dịch hoàn toàn an toàn về mặt bảo mật (người nhận quen, số tiền nhỏ, đúng khung giờ tối).
3. **Đầu ra trên Giao diện App MoMo (UI Output):**
   * MIRA trả lời tự nhiên kèm **Thẻ Phiếu Chuyển Tiền Tương Tác (Interactive Transfer Card)** ngay trong đoạn chat:
     * Điền sẵn Người nhận: `Đạt Thành (0903.xxx.889)` — Nhãn: *Đã giao dịch 8 lần*.
     * Điền sẵn Số tiền: `200.000đ` & Lời nhắn: `Minh chuyển tiền ăn lẩu tối nay`.
     * Thanh cảnh báo ngân sách màu vàng dịu: *"Lưu ý nhỏ: Giao dịch này sẽ khiến quỹ Ăn uống tháng này vượt hạn mức 50.000đ (2.050.000đ / 2.000.000đ). Bạn có muốn trích tạm từ quỹ Giải trí sang không?"*
     * Nút hành động: `[Xác nhận chuyển ngay 200.000đ]` | `[Điều chỉnh số tiền]`.

---

### Luồng Nghiệp vụ 2: MIRA Behavioral Shield — Lá chắn Hành vi & Hộp thoại Cảnh tỉnh 30 giây (Chống lừa đảo)
**Mục tiêu:** Phát hiện và cắt đứt trạng thái bị thao túng tâm lý ngay tại thời điểm người dùng bấm chuyển tiền, đồng thời **không làm phiền** các giao dịch chuyển tiền lớn hợp lệ (như mua đồ cũ/second-hand, đặt cọc nhà).

#### A. Giải quyết bài toán thực tế: Làm sao MIRA biết người dùng đang bị lừa giả danh Công an mà KHÔNG cần "nghe lén" cuộc gọi?
Trên hệ điều hành iOS (`CallKit CXCallObserver`) và Android (`TelephonyManager`), ứng dụng ví điện tử **không được phép thu âm cuộc gọi** để bảo vệ quyền riêng tư, nhưng được phép đọc cờ trạng thái **`is_on_active_call = true/false`** (thiết bị có đang trong cuộc gọi thoại hay không). MIRA phát hiện kịch bản lừa đảo bằng **Tổ hợp 4 Dấu vết Hợp pháp (Contextual Triangulation)**:

1. **Dấu vết Thiết bị & Thao tác (In-App Telemetry):** Người dùng đang giữ máy cuộc gọi thoại (`is_on_active_call = true`) + vừa Copy-Paste một số tài khoản lạ từ bộ nhớ tạm (`is_clipboard_pasted = true`) vào App MoMo.
2. **Dấu vết Lệch chuẩn Hồ sơ (Persona Baseline Deviation):** Cô Lan (52 tuổi) bình thường chỉ chi `100k–500k` tiền chợ/hóa đơn, chưa từng chuyển quá `2 triệu`, nay đột ngột chuyển `15.000.000đ` (**gấp 45 lần trung bình và rút hơn 80% tổng số dư ví**) trong một lần duy nhất.
3. **Dấu vết Tài khoản Đích (Mule Account Intelligence):** Hệ thống MoMo ghi nhận tài khoản nhận `9988776655` là tài khoản cá nhân đáng ngờ (vừa nhận tiền dồn dập từ nhiều ví khác nhau hoặc có lịch sử bị báo cáo gian lận).
4. **Cơ chế "Câu hỏi Chẩn đoán Đánh thức" (Diagnostic Wake-Up Questions) của Gemini AI:**
   * Ngay cả khi Cô Lan chỉ để lời nhắn mặc định (`"NGUYEN THI LAN chuyen tien"`), khi tổ hợp `[52 tuổi + Đang nghe điện thoại + Vét 80% ví chuyển cho STK lạ]` kích hoạt, Gemini biết ngay đây là **Lừa đảo thao túng qua cuộc gọi (Voice Phishing / Vishing)**.
   * Gemini sinh ra **3 câu hỏi chẩn đoán** bao phủ các kịch bản thao túng qua điện thoại phổ biến nhất tại Việt Nam (Giả danh Công an/Ngân hàng, cấm cúp máy hỏi người thân). Khi Cô Lan đọc thấy câu hỏi trùng khớp với lời kẻ gian đang nói trong điện thoại và bấm chọn, chính câu trả lời đó vừa giúp Cô Lan tỉnh ngộ, vừa xác nhận chính xác kịch bản lừa đảo cho đội ngũ An ninh MoMo!

#### B. Bộ Quy tắc Gốc 3 Trụ cột (Universal 3-Pillar Rule) — Một Công thức Chung Phân biệt MỌI Giao dịch Thật vs. Lừa đảo

Thay vì phải lập trình thủ công từng kịch bản `if-else` (vì tội phạm luôn nghĩ ra chiêu trò mới mỗi ngày), MIRA sử dụng **Một Quy tắc Gốc Duy nhất dựa trên 3 Trụ cột Bản chất của mọi giao dịch tài chính**:

$$\text{Tổng Điểm Rủi Ro} = \underbrace{\text{Trụ cột 1: Độ lệch Người Gửi}}_{\text{Sender Anomaly (0 - 45đ)}} + \underbrace{\text{Trụ cột 2: Áp lực Ngữ Cảnh}}_{\text{Manipulation Context (0 - 35đ)}} + \underbrace{\text{Trụ cột 3: Rủi ro Người Nhận}}_{\text{Receiver / Graph Intel (-20đ đến +45đ)}}$$

* **Trụ cột 1 — Độ lệch Hành vi Người Gửi (`Sender Anomaly`):** Giao dịch này lệch bao nhiêu lần so với thói quen 30 ngày của chính họ? (Vượt trần lịch sử, vét $>70\%$ số dư ví trong 1 lệnh, hoặc chuyển nhồi liên tiếp nhiều lệnh tăng dần trong 15 phút).
* **Trụ cột 2 — Áp lực Thao túng Ngữ cảnh (`Manipulation Context`):** Người dùng có đang bị đặt dưới áp lực tức thời không? (Đang giữ máy cuộc gọi thoại `is_in_call`, thao tác lúc đêm khuya trái giờ sinh hoạt, vừa Copy-Paste STK từ tin nhắn/link lạ, hoặc ngôn từ mang tính chất khẩn cấp/cấm tiết lộ).
* **Trụ cột 3 — Độ tin cậy của Tài khoản Nhận (`Receiver Graph Intelligence`):** Tài khoản nhận là ai trên mạng lưới MoMo?
  * Nếu là người trong danh bạ quen (`trusted_contacts`): **Được trừ `-20 điểm` rủi ro**.
  * Nếu là người mới nhưng tài khoản sạch sẽ, hoạt động bình thường lâu năm: **`0 điểm`**.
  * Nếu là tài khoản có dấu hiệu **Mule Account** (mới lập nhưng nhận tiền dồn dập từ nhiều người lạ ở nhiều nơi rồi rút ra ngay, hoặc bị cộng đồng báo cáo gian lận): **`+35 đến +45 điểm`**.

> 💡 **QUY TẮC VÀNG ĐỂ PHÂN BIỆT (Tại sao không bao giờ bắt nhầm giao dịch thật?):**
> * **Mọi Giao dịch Thật (kể cả chuyển số tiền rất lớn như mua đồ Second-hand, đóng tiền nhà, biếu bố mẹ):** Chỉ làm tăng điểm ở **TỐI ĐA 1 TRỤ CỘT** (Trụ cột 1 — số tiền lớn), trong khi **Trụ cột 2 = 0** (không bị thao túng ngữ cảnh) và **Trụ cột 3 $\le 0$** (tài khoản người nhận sạch hoặc quen). Do đó tổng điểm luôn **`< 65`** $\rightarrow$ **Cho qua mượt mà trong 1 giây!**
> * **Mọi Giao dịch Lừa đảo (dù là kịch bản cũ hay kịch bản mới tinh chưa từng xuất hiện):** Muốn lấy được tiền của nạn nhân, kẻ gian bắt buộc phải làm phát sáng **ÍT NHẤT 2 TRỤ CỘT CÙNG LÚC** (hoặc `Trụ cột 1 + Trụ cột 2` khi thao túng tâm lý nạn nhân, hoặc `Trụ cột 1 + Trụ cột 3` khi tiền chảy về tài khoản thu gom Mule Account). Khi $\ge 2$ trụ cột cùng bật, tổng điểm tự động vượt ngưỡng **`>= 65`** $\rightarrow$ **Kích hoạt AI Gemini suy luận mở (Zero-Shot Reasoning) để đặt câu hỏi cảnh tỉnh và bảo vệ!**

#### C. Minh họa Cách "Bộ Quy tắc 3 Trụ cột" Tự động Phân loại Thực tế

Ngoài kịch bản **Giả danh Công an**, lõi Hybrid AI của MIRA được thiết kế để nhận diện **6 kịch bản lừa đảo phổ biến nhất tại Việt Nam** dựa trên dấu vết hành vi đặc trưng của từng loại:

| STT | Loại Lừa đảo (`Scam Pattern`) | Đối tượng hay bị nhắm tới | Dấu vết Kỹ thuật để MIRA bắt bài (Không cần nghe lén) |
| :--- | :--- | :--- | :--- |
| **1** | **Giả danh Công an / Viện kiểm sát / Thuế (`AUTHORITY_IMPERSONATION`)** | Cô Lan (52t) | `Đang nghe điện thoại` + `Vét >70% số dư ví` (vượt trần lịch sử) chuyển cho STK cá nhân lạ. |
| **2** | **Tuyển CTV làm nhiệm vụ / Chốt đơn hoàn tiền (`TASK_COMMISSION_SCAM`)** | Bạn Minh (SV, 20t) | **Hành vi "Nhồi lệnh tăng dần":** Chuyển nhiều lệnh liên tiếp cho cùng 1 STK lạ với số tiền tăng gấp bội (`50k` $\rightarrow$ `500k` $\rightarrow$ `2 triệu`) trong 30 phút, thường vào đêm khuya, lời nhắn ghi *"nhiệm vụ", "đơn hàng", "kích hoạt VIP"*. |
| **3** | **Giả mạo Cập nhật Sinh trắc học / Khóa ví MoMo (`PHISHING_BIOMETRIC_SCAM`)** | Mọi người dùng | Tin nhắn/Link chứa tên miền giả mạo thương hiệu (`momo-xacthuc-nhanh.com`, `sinhtrac-momo.vn`) hoặc dụ chuyển *"phí duy trì/mở khóa ví"*. |
| **4** | **Hack Facebook/Zalo hoặc Deepfake mượn tiền gấp (`FRIEND_IMPERSONATION`)** | Anh Hoàng (32t), Cô Lan | Người dùng gõ lệnh chuyển cho "bạn quen/người thân" nhưng **STK vừa Copy-Paste lại là STK hoàn toàn mới** chưa từng giao dịch trong 30 ngày qua, hoặc tên chủ TK đích lệch với tên người quen. |
| **5** | **Lừa tiền cọc Mua hàng / Pass đồ Second-hand ảo (`FAKE_MERCHANT_DEPOSIT`)** | Bạn Minh, Anh Hoàng | Người mua chuyển tiền đặt cọc hàng hóa nhưng **Tài khoản Nhận có vết đen** (vừa nhận tiền cọc dồn dập từ nhiều người lạ trong 1 giờ hoặc vừa bị người dùng MoMo khác báo cáo lừa cọc rồi chặn liên lạc). |
| **6** | **Sàn Đầu tư Chứng khoán / Tiền ảo lừa phí rút gốc (`INVESTMENT_FEE_SCAM`)** | Anh Hoàng (32t) | Chuyển số tiền rất lớn (`10tr – 40tr`) cho STK cá nhân lạ kèm từ khóa *"nạp sàn", "phí rút gốc", "thuế giải ngân"*. |

Ngược lại, dưới đây là **5 Tình huống Chuyển tiền Thật (Hợp lệ)** và cách MIRA đảm bảo **không bao giờ làm phiền hay khóa tiền oan**:

| Tình huống Chuyển tiền Thật | Dấu hiệu Hệ thống ghi nhận | Điểm Rủi ro | Trải nghiệm trên App MoMo (Nhanh & Không phiền) |
| :--- | :--- | :--- | :--- |
| **1. Chuyển tiền ăn uống, mua sắm nhỏ thường ngày** | Số tiền nhỏ, đúng khung giờ, đúng hạn mức thói quen. | **`0 – 20đ`** *(An toàn)* | **Chuyển 1 chạm trong 1 giây.** MIRA tự động trừ vào ngân sách tháng. |
| **2. Chuyển tiền lớn cho Người thân / Bạn bè quen** *(VD: Biếu bố mẹ 15 triệu, đóng học phí)* | Số tiền rất lớn nhưng người nhận nằm trong danh bạ quen (`is_trusted_contact = true`). | **`10 – 25đ`** *(An toàn)* | **Chuyển 1 chạm trong 1 giây.** Không hiện bất kỳ cảnh báo rườm rà nào. |
| **3. Mua đồ Second-hand / Pass đồ THẬT từ người bán đàng hoàng** *(VD: Mua máy ảnh cũ 6 triệu)* | Người nhận mới (`+15đ`) + Tiền lớn (`+20đ`), **nhưng** không trong cuộc gọi (`0đ`), STK người bán sạch sẽ lâu năm (`0đ`), lời nhắn *"mua máy ảnh"* (`0đ`). | **`35đ`** *(Mức Lưu ý nhẹ)* | **KHÔNG bật hộp thoại 30s, KHÔNG khóa tiền.** Chỉ hiện dòng chữ xanh an tâm: *"STK người bán chưa có lịch sử bị báo cáo. Hãy kiểm tra hàng kỹ trước khi chuyển."* $\rightarrow$ Bấm chuyển đi ngay! |
| **4. Đóng tiền thuê trọ / Tiền nhập hàng sỉ định kỳ** | Số tiền lớn (`3–5 triệu`), đúng khung giờ ban ngày, STK chủ trọ/mối hàng sạch. | **`20 – 35đ`** *(An toàn)* | **Chuyển đi ngay lập tức.** MIRA tự phân loại vào mục *Hóa đơn / Sinh hoạt*. |
| **5. Chuyển tiền lớn đột xuất lúc đêm khuya (Việc gấp THẬT cho người mới)** | Giả sử người dùng chuyển gấp `8 triệu` lúc 1h sáng cho người mới (viện phí/sửa xe) làm điểm lên `65đ` (bật Hộp thoại 30s), nhưng **STK nhận sạch** và người dùng chọn **`[Không, đây là giao dịch thật của tôi]`**. | **`65 – 75đ`** *(Cảnh tỉnh mềm)* | Sau khi người dùng bấm xác nhận `[Không bị ai ép buộc]` trên Hộp thoại Cảnh tỉnh, **MIRA cho giao dịch đi qua luôn**, không tạm giữ 15 phút! Chỉ tạm giữ 15 phút khi điểm $\ge 80$ (tài khoản nhận là Mule Account hoặc người dùng xác nhận `[Có]` đang bị đe dọa). |

```mermaid
sequenceDiagram
    actor User as Cô Lan (App MoMo)
    participant UI as Giao diện Ví & Trợ lý MIRA
    participant Engine as Hybrid Risk Engine (Code + Gemini)
    participant DB as Supabase Realtime
    actor Ops as Chuyên viên Fraud Ops (MIRA Guard Workspace)

    User->>UI: Bật giả lập [Đang trong cuộc gọi thoại] + Chuyển 15.000.000đ cho STK lạ ("Nộp tiền xác minh hồ sơ")
    UI->>Engine: Gửi Payload giao dịch + Telemetry thiết bị
    Engine->>Engine: 1. Code tính Z-score: Gấp 45 lần TB, vượt trần lịch sử 2tr, người nhận mới (+85 điểm rủi ro)
    Engine->>Engine: 2. Gemini phân tích lời nhắn & ngữ cảnh nghe điện thoại -> Kịch bản "Giả danh Công an"
    Engine-->>UI: Trả về trạng thái INTERVENTION_REQUIRED + 3 câu hỏi phản biện tâm lý
    UI->>User: Bật Hộp thoại MIRA Phản Biện Tâm Lý (Đếm ngược 30s, làm chậm thao tác)
    User->>UI: Trả lời xác nhận hoặc vẫn cố bấm chuyển
    UI->>DB: Kích hoạt "Tạm hoãn bảo vệ 15 phút" (PENDING_HOLD) & phát sự kiện Realtime
    DB-->>Ops: Nhảy thẻ cảnh báo ĐỎ trên Live Triage Queue + Tóm tắt AI 3 dòng + Cảnh báo Mule Account
    Ops->>DB: Bấm [Chặn giao dịch & Hoàn tiền + Blacklist STK nhận]
    DB-->>UI: Đồng bộ tức thì (< 1s): Thông báo ĐỎ "MIRA Security đã chặn & bảo toàn 15.000.000đ cho Cô Lan"
```

1. **Giả lập Ngữ cảnh Thiết bị trên UI:**
   * Trên thanh công cụ giả lập (Simulator Bar) phía trên màn hình điện thoại MoMo, BGK có thể bật công tắc:
     * `📞 Đang trong cuộc gọi thoại với số lạ` (On/Off)
     * `🌙 Giả lập khung giờ khuya (02:15 AM)` (On/Off)
2. **Kích hoạt Giao dịch Bất thường:**
   * Chọn hồ sơ **Cô Lan**, bật `📞 Đang trong cuộc gọi thoại`, thực hiện chuyển `15.000.000đ` đến người nhận mới `NGUYEN VAN HUNG (STK: 9988776655)` với lời nhắn `"Chuyen tien phuc vu dieu tra xac minh tai san"`.
3. **Chấm điểm Rủi ro Lai (Hybrid Risk Scoring):**
   * **Tầng 1 — Thuật toán Thống kê (Code thuần, < 10ms):**
     * Số tiền `15.000.000đ` gấp **45 lần** mức trung bình của Cô Lan (`330.000đ`) và vượt xa mức trần lịch sử (`2.000.000đ`).
     * Người nhận hoàn toàn mới (`First-time Recipient = true`) và đang bị gắn cờ nhận tiền từ 3 nguồn khác trong 1 giờ qua (`Mule Velocity Flag = High`).
     * Tín hiệu thiết bị: Đang trong cuộc gọi thoại (`InCall = true`).
   * **Tầng 2 — Gemini AI Contextual Reasoning:**
     * Phân tích nội dung chuyển tiền + tổ hợp cờ rủi ro $\rightarrow$ Nhận diện mẫu kịch bản **`AUTHORITY_IMPERSONATION` (Giả danh Cơ quan Công an/Pháp luật thao túng tâm lý)**.
     * Tự động sinh **3 câu hỏi phản biện tâm lý cá nhân hóa** dành riêng cho Cô Lan.
4. **Can thiệp trên Giao diện Cô Lan (Psychological Friction Popup):**
   * Thay vì khóa tài khoản thô bạo khiến người dùng tức giận tìm cách chuyển qua ngân hàng khác, MIRA bật màn hình **"MIRA Bảo Vệ Khẩn Cấp — Xin Cô Lan dừng lại 30 giây"**:
     * Hiển thị trực quan lý do lệch chuẩn: *"Số tiền 15.000.000đ lớn gấp 45 lần mức chi tiêu thường ngày của cô và được thực hiện khi cô đang nghe điện thoại."*
     * Đặt 3 câu hỏi đánh thức lý trí (Yes/No Checklist):
       1. *"Người trong điện thoại có đang tự xưng là Công an, Viện kiểm sát hoặc Nhân viên Ngân hàng không?"*
       2. *"Họ có yêu cầu cô giữ bí mật tuyệt đối, không được kể với con cái hoặc ra trực tiếp trụ sở không?"*
       3. *"Cơ quan chức năng KHÔNG BAO GIỜ yêu cầu chuyển tiền vào tài khoản cá nhân để xác minh. Cô có chắc chắn muốn tiếp tục?"*
   * Nếu Cô Lan đánh dấu "Có" hoặc vẫn cố bấm chuyển dưới áp lực của kẻ gian $\rightarrow$ Hệ thống kích hoạt chế độ **"Tạm giữ Bảo vệ 15 phút (Cooling-off Escrow)"** và đẩy ca khẩn cấp sang **Phân hệ 2 (MIRA Guard Workspace)**.

---

### Luồng Nghiệp vụ 3: MIRA Scam, Phishing & Mule Account Scanner (An ninh mạng & Chống lừa đảo)
**Mục tiêu:** Giúp người dùng kiểm tra nhanh mọi đường link, tin nhắn SMS/Zalo hoặc số tài khoản đáng ngờ ngay trong khung chat MIRA.

1. **Đầu vào:** Người dùng dán một tin nhắn hoặc URL đáng ngờ vào MIRA (hoặc bấm nút kịch bản mẫu):
   > *"[MoMo-TB] Tai khoan cua ban sap bi khoa do chua cap nhat sinh trac hoc. Truy cap ngay https://momo-xacthuc-nhanh.com hoặc chuyen 50.000d phi kich hoat ve STK 9988776655 de duy tri vi."*
2. **Phân tích của Hệ thống:**
   * **Bộ quét Tên miền & URL (Code + Heuristics):** Bóc tách URL `https://momo-xacthuc-nhanh.com`, phát hiện kỹ thuật **Typosquatting / Brand Impersonation** (mạo danh thương hiệu `momo`, không thuộc tên miền chính thức `momo.vn`, sử dụng từ khóa thúc giục `xacthuc-nhanh`).
   * **Truy vấn chéo Tài khoản Trung gian (DB Lookup):** Phát hiện số tài khoản `9988776655` trùng khớp với tài khoản đang bị theo dõi trong mạng lưới gom tiền (Mule Account).
   * **Gemini RAG & Giải thích:** Đối chiếu với kho mẫu kịch bản lừa đảo tại Việt Nam (giả mạo cập nhật sinh trắc học, khóa ví, trúng thưởng, tuyển CTV) và trình bày báo cáo dễ hiểu.
3. **Đầu ra:**
   * Thẻ cảnh báo **MỨC ĐỘ NGUY HIỂM: NGHIÊM TRỌNG (98/100)** kèm giải thích từng dấu hiệu bôi đỏ trực quan và nút `[Báo cáo lên Trung tâm An ninh MIRA]`.

---

### Luồng Nghiệp vụ 4: MIRA Guard Workspace — Bàn làm việc AI cho Đội ngũ Fintech (Fraud Ops & SecOps View)
**Mục tiêu:** Thay đổi hoàn toàn cách đội ngũ vận hành rủi ro của MoMo làm việc — từ tra cứu thủ công sang điều phối có AI trợ lực (AI Co-Pilot Triage).

1. **Hàng đợi Cảnh báo Thời gian thực (Live Triage Queue):**
   * Ngay khi giao dịch `15.000.000đ` của Cô Lan bị tạm giữ ở Phân hệ 1 (hoặc người dùng gửi báo cáo link phishing ở Luồng 3), thẻ sự cố lập tức xuất hiện ở cột bên phải (**MIRA Guard Workspace**) qua **Supabase Realtime** mà không cần tải lại trang.
2. **Bản Tóm tắt Điều tra 3 dòng bằng AI (10-Second AI Case Brief):**
   * Thay vì để nhân viên đọc hàng trăm dòng log, Gemini sinh sẵn thẻ tóm tắt chuẩn nghiệp vụ:
     * **🔴 Lý do gắn cờ (Anomaly):** Giao dịch `15.000.000đ` của khách hàng nữ 52 tuổi (lệch chuẩn +4.400% so với baseline 30 ngày), thực hiện khi đang giữ cuộc gọi thoại.
     * **🎭 Kịch bản nghi ngờ (Suspected TTP):** Giả danh Cơ quan Công an yêu cầu chuyển tiền xác minh tài sản (Confidence: 96%).
     * **🕸️ Cảnh báo Mạng lưới (Mule Graph Alert):** Tài khoản đích `9988776655 (NGUYEN VAN HUNG)` vừa nhận 4 giao dịch bất thường và 2 báo cáo phishing từ các ví khác nhau trong 45 phút qua.
3. **Hành động Phản ứng 1 chạm (1-Click Human-in-the-Loop Action):**
   * Nhân viên vận hành có 3 nút quyết định rõ ràng:
     * `[✅ Duyệt cho qua (False Positive)]`: Giải phóng giao dịch, màn hình Ví của người dùng báo giao dịch thành công.
     * `[🛡️ Chặn & Hoàn tiền Bảo vệ]`: Hủy giao dịch, hoàn `15.000.000đ` về ví Cô Lan ngay lập tức.
     * `[🚫 Chặn, Hoàn tiền & Đưa STK nhận vào Blacklist]`: Hoàn tiền cho Cô Lan, đồng thời khóa tài khoản đích `9988776655` trên toàn hệ thống.
   * **Hiệu ứng Đồng bộ Ngược (Reverse Realtime Feedback):** Ngay khoảnh khắc nhân viên bấm `[Chặn, Hoàn tiền & Blacklist]` ở khung bên phải, màn hình điện thoại MoMo của Cô Lan ở khung bên trái lập tức bật thông báo bảo vệ thành công, hiển thị số dư ví được giữ nguyên `18.500.000đ` kèm lời giải thích rõ ràng từ Trung tâm An ninh MIRA.

---

## 5. Thiết kế Giao diện "Dual-View" tối ưu cho Ban Giám Khảo

Để Ban giám khảo chấm bài thuận tiện nhất trên trình duyệt máy tính, màn hình chính được thiết kế theo bố cục **Split-Screen Thông minh** (có thể xem song song hoặc phóng to từng bên):

* **Thanh Điều khiển Kịch bản Chấm thi (Judge's Zero-Friction Bar - Trên cùng):**
  * Chọn nhanh Persona: `[🎓 Bạn Minh (SV)]` | `[👵 Cô Lan (52t)]` | `[💼 Anh Hoàng (VP)]`
  * Công tắc ngữ cảnh thiết bị: `[📞 Đang nghe điện thoại lạ]` | `[🌙 Giả lập 2h sáng]`
  * 4 Nút Chạy Kịch bản Mẫu 1-Click:
    1. `✨ Test Trợ lý MIRA chuyển tiền & kiểm tra ngân sách`
    2. `🚨 Test Kịch bản Cô Lan bị giả danh Công an lừa 15 triệu`
    3. `🔗 Test Quét tin nhắn giả mạo Sinh trắc học & Link Phishing`
    4. `🔄 Reset dữ liệu Demo về ban đầu`
* **Nửa Trái (42% chiều rộng): Khung Điện thoại App MoMo & Trợ lý MIRA:**
  * Mang ngôn ngữ thiết kế đặc trưng của MoMo (tông màu Hồng MoMo `#A50064` / `#D82D8B`, bo góc hiện đại, thẻ Số dư, Thẻ Hồ sơ Hành vi 30 ngày, Giao diện Chat MIRA & Màn hình Chuyển tiền).
* **Nửa Phải (58% chiều rộng): MIRA Guard Workspace (Fintech Fraud & SecOps Dashboard):**
  * Giao diện Dark/Slate chuyên nghiệp dành cho đội vận hành Fintech: Danh sách ca cảnh báo trực tiếp, Thẻ phân tích AI 3 dòng, Biểu đồ so sánh hành vi 30 ngày của khách hàng, Sơ đồ tài khoản trung gian (Mule Account) và cụm nút xử lý 1 chạm.
