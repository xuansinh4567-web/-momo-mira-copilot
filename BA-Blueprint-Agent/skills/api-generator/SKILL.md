# Skill: API Generator (MoMo MIRA)

## Mục tiêu

Mô tả contract tích hợp cho các Next.js Server Route Handlers (`/api/mira/chat`, `/api/risk/evaluate`, `/api/ops/decision`, `/api/demo/reset` và API mở rộng) đủ rõ cho FE, BE và Tester.

## Đầu ra

API ID, purpose, method/path hoặc Realtime event, server-only secret boundary (`GEMINI_API_KEY`), request schema, response schema (khớp `src/types/mira.ts`), status/error codes, idempotency (`RULE-08`, `RULE-12`), và Smart Fallback behavior (`RULE-11`).

## Quy tắc

API chỉ được sinh từ use case và data model đã có. Nêu rõ validation boundary (`RULE-01`) và đồng bộ 2 chiều qua Supabase Realtime / `BroadcastChannel`.
