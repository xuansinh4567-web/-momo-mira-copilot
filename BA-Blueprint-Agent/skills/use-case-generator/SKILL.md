# Skill: Use Case Generator (MoMo MIRA)

## Mục tiêu

Mô tả tương tác end-to-end giữa 1 Primary Actor và hệ thống MoMo MIRA, bao gồm cả alternate và exception flows.

## Đầu ra bắt buộc

Use Case ID (`UC-xxx`), goal, primary actor, supporting actors, trigger, preconditions, postconditions, main flow, alternate flows (`AF`), exception flows (`EX`), business rules, related requirements (`FR`), acceptance criteria (`AC`) và sơ đồ Mermaid Sequence/State khi có chuyển trạng thái.

## Quy tắc

Mỗi use case phải mô tả một mục tiêu quan sát được của actor. Phải bao gồm kiểm thử cả luồng hợp lệ không bị chặn oan (`Second-hand NOTICE`) và luồng fallback khi Gemini/Supabase gián đoạn.
