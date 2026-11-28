---
mode: agent
description: "Use when running the BA Blueprint Agent workflow in MoMo MIRA to review Baseline G1, extend specs for G2, run quality gates, or update traceability."
---

# BA Blueprint Agent Prompt (MoMo MIRA)

Dùng prompt này để chạy quy trình BA chuẩn trong repository `-momo-mira-copilot` (mặc định bằng Tiếng Việt).

## Quy trình Thực hiện
1. **Discover:** Đọc Baseline G1 hiện tại (`docs/requirements/MoMo_MIRA_Requirements_v1.0.md`, `docs/specs/README.md`, `docs/requirements/Gap_Analysis.md`) và làm rõ yêu cầu mới hoặc điểm cần điều chỉnh.
2. **Define:** Phân tích `AS-IS / TO-BE`, gán mã `BR` / `FR` / `RULE` / `UC` / `AC` / `NFR` nối tiếp hệ thống ID hiện có, đảm bảo tách bạch toán học khỏi LLM và tuân thủ `RULE-03` (không nghe lén cuộc gọi).
3. **Plan:** Tổng hợp bằng `BA-Blueprint-Agent/templates/blueprint-template.md` nếu là tính năng/giai đoạn mới (như G2), hoặc cập nhật trực tiếp bộ spec kèm `traceability.json`.
4. **Verify Gates:** Rà soát theo `BA-Blueprint-Agent/governance/quality-gates.md` và `BA-Blueprint-Agent/governance/review-checklist.md` (bao gồm Gate 5: Hackathon Submission Ready).
5. **Handoff:** Xuất danh sách task phân chia rõ cho `Thành viên 1 / 2 / 3` để `Development Agent` triển khai.

## Tài liệu Tham chiếu
- `AGENTS.md`
- `BA-Blueprint-Agent/agent.yaml`
- `BA-Blueprint-Agent/instructions.md`
- `BA-Blueprint-Agent/governance/quality-gates.md`
- `BA-Blueprint-Agent/governance/review-checklist.md`
