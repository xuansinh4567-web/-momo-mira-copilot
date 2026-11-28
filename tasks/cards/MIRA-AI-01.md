# MIRA-AI-01 — Gemini Structured Outputs & Smart Rule-Based Fallback

- **Trạng thái:** `[ ]` Ready
- **Phụ trách / Mô-đun:** Thành viên 1 (`main` — `src/lib/gemini/*`)
- **Ánh xạ:** `Task 4` (tầng lõi Gemini) (`tasks/todo.md`), `RULE-11`, `RULE-15`, `NFR-01`, `NFR-04`, `NFR-08`
- **Phụ thuộc:** `MIRA-RISK-01`

## Tài liệu Tham chiếu
- `src/types/mira.ts` (`MiraCopilotResponse`, `UserInterventionContent`, `FintechOpsBrief`)
- `docs/02-CAPABILITY-MAP-AND-SPEC.md` (§5.2)

## File Sở hữu / Được phép Sửa
- `src/lib/gemini/schemas.ts`
- `src/lib/gemini/fallback.ts`
- `src/lib/gemini/client.ts`
- `tests/gemini/fallback-and-schema.test.ts`

## Yêu cầu Triển khai
1. **`schemas.ts`:** Định nghĩa Zod schema kiểm tra chặt output JSON từ Gemini cho:
   - Parse lệnh chat MIRA (`intent`, `recipient_name`, `amount`, `category`, `note`, `reply_text`).
   - Sinh nội dung `UserInterventionContent` (`headline`, `empathy_explanation`, `reflection_questions` 2–3 câu sát kịch bản).
   - Sinh `FintechOpsBrief` đúng 3 dòng (`line_1_anomaly`, `line_2_scam_hypothesis`, `line_3_network_intel`, `recommended_action`) theo `RULE-15`.
2. **`client.ts`:** Gọi `@google/genai` (`gemini-2.5-flash`) ở Server-side, đọc `process.env.GEMINI_API_KEY`, đặt timeout cứng `3500ms` (`RULE-11`).
3. **`fallback.ts`:** `Smart Rule-Based Fallback (< 50ms)` tự động kích hoạt khi thiếu `GEMINI_API_KEY`, timeout `> 3.5s`, lỗi mạng/429 hoặc sai Zod schema — hỗ trợ đủ cả 6 kịch bản lừa đảo, bóc tách câu lệnh chuyển tiền tiếng Việt tự do (kể cả `200k`, `6tr`, `15 triệu`), và tóm tắt 3 dòng chuẩn nghiệp vụ.

## Kiểm thử & Tiêu chí Nghiệm thu (Tự chạy đến khi Pass)
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass 100%.
- [ ] Unit test verify timeout `> 3.5s` / invalid key / malformed JSON tự rơi về `FALLBACK` trong `< 50ms` và khớp Zod schema.
- [ ] Kiểm chứng không import/read `GEMINI_API_KEY` ở bất kỳ file `'use client'` nào (`RULE-13`).
