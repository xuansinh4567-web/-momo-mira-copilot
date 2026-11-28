# Skill: Blueprint Generator (MoMo MIRA)

## Mục tiêu

Tổng hợp các artefact phân tích (hoặc mở rộng G2) thành một blueprint nhất quán, dễ review và bảo toàn liên kết với Baseline G1.

## Thực hiện

1. Đọc các artefact hiện có theo thứ tự `docs/requirements/*`, `docs/specs/*`, `docs/02-CAPABILITY-MAP-AND-SPEC.md`.
2. Loại bỏ mâu thuẫn hoặc đưa mâu thuẫn vào decision/open-question log (`OQ-xx`).
3. Bảo toàn ID (`BR`, `FR`, `RULE`, `UC`, `AC`, `NFR`) và liên kết trong `docs/requirements/traceability.json`.
4. Chạy 5 Quality Gates trong `BA-Blueprint-Agent/governance/quality-gates.md` và gắn trạng thái tài liệu (`Draft` / `Ready for Review` / `Approved`).

## Đầu ra

Blueprint theo `BA-Blueprint-Agent/templates/blueprint-template.md`, có executive summary, scope, requirements, solution context, 3-member delivery plan, traceability, risks và review status.
