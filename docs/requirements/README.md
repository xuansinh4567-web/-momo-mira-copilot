# MoMo MIRA — Bộ Tài liệu Yêu cầu Sản phẩm & Nghiệp vụ (G1 Hackathon)

Mở [**MoMo_MIRA_Requirements_v1.0.md**](MoMo_MIRA_Requirements_v1.0.md) để đọc tài liệu yêu cầu chính dành cho Ban giám khảo, Product Owner và đội phát triển 3 thành viên.

| Tài liệu | Mục đích |
|---|---|
| [Requirement chính v1.0](MoMo_MIRA_Requirements_v1.0.md) | Mục tiêu, phạm vi, 7 BR, 15 FR, 15 RULE (Quy tắc 3 Trụ cột), mô hình dữ liệu, phân quyền, UI, NFR, AC cấp sản phẩm, OQ và bàn giao; CR-001 cập nhật các quyết định đã chốt của đội |
| [Gap Analysis](Gap_Analysis.md) | Phân tích AS-IS (Trợ lý Moni cũ & Vận hành thủ công) vs. TO-BE (MoMo MIRA & MIRA Guard Workspace), 12 phát hiện (GAP-01..12) và trạng thái giải quyết |
| [Use Case và Nghiệm thu](../specs/README.md) | 6 UC cốt lõi (`UC-001`..`UC-006`), 16 AC `Given/When/Then`, sơ đồ Sequence & State Mermaid riêng từng UC, Task breakdown từng UC |
| [Verification Report](Verification_Report.md) | Kết quả tự rà soát logic tài liệu (`PRE ↔ Main Flow`, `POST ↔ Main Flow`, `RULE ↔ EX`, `State Orphans`) theo Phase 3 của `srs-agent` |
| [Implementation Backlog](Implementation_Backlog.md) | Thứ tự phụ thuộc, phân bổ công việc cho 3 thành viên và công việc triển khai tham chiếu ngược về từng UC/FR/RULE/AC |
| [Truy vết máy đọc](traceability.json) | Ma trận ánh xạ `UC → FR / RULE / AC / OQ` dạng JSON chuẩn |

**Trạng thái:** `v1.0` ngày 28-11-2026. Phạm vi: Web App Full-Stack trực tuyến (Dual-View Split-Screen gồm **Phân hệ 1: App MoMo & Trợ lý AI MIRA** + **Phân hệ 2: MIRA Guard Workspace cho đội Fraud Ops/SecOps**). Các quyết định trong `CR-001` (đổi tên thành MoMo MIRA thay thế Moni, kiến trúc Next.js Full-Stack trên Vercel + Supabase + Gemini API, đội hình 3 thành viên, Bộ Quy tắc Gốc 3 Trụ cột phân biệt giao dịch thật vs. lừa đảo, không thu âm cuộc gọi mà dùng cờ trạng thái hệ điều hành `is_in_call`) đã mang nhãn **[CONF]**.

**Skill áp dụng:** [srs-agent](https://github.com/phong-baruby/ba-skills/blob/f26e0874f5bcf6e31d26044134cc4a562cb4fadf/skills/srs-agent/SKILL.md) và [brd-agent](https://github.com/phong-baruby/ba-skills/blob/f26e0874f5bcf6e31d26044134cc4a562cb4fadf/skills/brd-agent/SKILL.md) từ repository [phong-baruby/ba-skills](https://github.com/phong-baruby/ba-skills/tree/f26e0874f5bcf6e31d26044134cc4a562cb4fadf) (`READ_EXISTING → GAP_ANALYSIS → STRUCTURE → VERIFY → OUTPUT`).
