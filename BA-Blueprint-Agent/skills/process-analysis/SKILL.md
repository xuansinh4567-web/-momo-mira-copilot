# Skill: Process Analysis (MoMo MIRA)

## Mục tiêu

Mô hình hóa `AS-IS` và `TO-BE` giữa Ví MoMo (`App MoMo + MIRA`) và Bàn làm việc (`MIRA Guard Workspace`) để tìm điểm nghẽn, kiểm soát rủi ro và ngoại lệ.

## Đầu vào

Process description, actor, system, business rule (`RULE-01..15`), SLA (`<= 15ms`, `< 1s` sync) và các exception đã biết.

## Thực hiện

- Mô tả trigger, input, activity, decision, output và owner.
- Tách manual step của user/ops, automated step (3-Pillar Rule / Gemini) và handoff 2 chiều qua `Dual-Store / Supabase Realtime`.
- Ghi nhận bottleneck, false positive (giao dịch lớn hợp lệ như mua đồ *second-hand*), và điểm kiểm soát (`30s Wake-Up Prompt`, `PENDING_HOLD`).
- Đề xuất `TO-BE` chỉ dựa trên outcome và constraint đã xác nhận.

## Đầu ra

Bảng `AS-IS / TO-BE`, process rules, exception catalogue, dependency list và câu hỏi cần xác nhận.
