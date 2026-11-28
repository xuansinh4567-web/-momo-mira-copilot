# Skill: NFR Generator (MoMo MIRA)

## Mục tiêu

Biến kỳ vọng chất lượng và tiêu chí Hackathon thành các mục tiêu đo được và cách xác minh.

## Nhóm kiểm tra

- Performance: Tầng 1 `<= 15ms`, Gemini API `<= 3s` (fallback `< 50ms`), tải trang Vercel `<= 2s`, đồng bộ 2 chiều `< 1s`.
- Availability: Uptime 100% nhờ `Dual-Store Sync + Smart Fallback`.
- Security: Ẩn `GEMINI_API_KEY` ở Server (`NFR-04`), không render thẻ `<a>` cho phishing URL (`NFR-06`), idempotency chống bấm lặp (`NFR-05`).
- Privacy: Không thu âm cuộc gọi thoại (`RULE-03`), chỉ dùng cờ `is_in_call`.
- Operability & Accessibility: Giao diện Split-Screen rõ ràng ở `>= 1280px` và chuyển tab mượt trên màn hình nhỏ (`NFR-07`).

Mỗi NFR cần ID, target, measurement method, priority, owner và scope áp dụng.
