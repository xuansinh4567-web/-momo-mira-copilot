# Skill: Data Model Generator (MoMo MIRA)

## Mục tiêu

Xác định dữ liệu nghiệp vụ, quan hệ, vòng đời và quyền sở hữu đồng nhất giữa TypeScript (`src/types/mira.ts`), Supabase PostgreSQL và Dual-Store Sync.

## Đầu ra

Entity catalogue (`Persona`, `Budget`, `MuleAccountIntel`, `Transaction`, `RiskCase`, `AuditLog`), attribute name/type/requiredness, identifier, relationship, cardinality, validation, status lifecycle, data owner, retention, classification và audit need.

## Kiểm tra

Mỗi field phải phục vụ một requirement hoặc rule. Không lưu dữ liệu âm thanh cuộc gọi (`RULE-03`). Phân biệt source of truth (`wallet_balance`, `ops_decision`) với dữ liệu dẫn xuất (`pillar_scores`, `ops_summary_lines`).
