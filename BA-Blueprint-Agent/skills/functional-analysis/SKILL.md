# Skill: Functional Analysis (MoMo MIRA)

## Mục tiêu

Chuyển nhu cầu nghiệp vụ thành behavior chức năng có thể phát triển trên Next.js Full-Stack và kiểm thử được.

## Mẫu requirement

`FR-##`: Hệ thống phải [hành vi] cho [actor] khi [điều kiện], để đạt [kết quả].

## Thực hiện

1. Phân nhóm capability (`Cold Start`, `Agentic Payment`, `Behavioral Shield & Phishing`, `Guard Workspace`), feature và business rule (`RULE-##`).
2. Xác định actor, trigger, precondition, main flow, alternate flow và postcondition.
3. Định nghĩa validation (`RULE-01`), tách bạch toán học khỏi LLM (`RULE-02`), state transition (`Transaction`, `RiskCase`) và error/fallback handling (`RULE-11`).
4. Gắn priority, source (`[SRC]/[CONF]/[DER]`), dependency và acceptance criteria cho từng requirement.

## Đầu ra

Functional requirement catalogue, business rules, state transitions, error catalogue và traceability links tới `traceability.json`.
