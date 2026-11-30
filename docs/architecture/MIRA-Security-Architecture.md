# MIRA — Kiến trúc Bảo mật & Hệ thống Chống Gian Lận Thời Gian Thực (Step 2)

> Tài liệu này cụ thể hóa **Step 2: Architecture Plan** theo đặc tả `miraBot.md`, bám sát mã nguồn thực tế của dự án `momo-wallet-simulator` (Next.js 16.4.6 App Router, TypeScript strict, Vitest 3.2.7).

---

## 1. Kiến trúc Tổng thể & Ranh giới Tin cậy (Trust-Boundary & Data-Flow)

Nguyên tắc bất di bất dịch (**Non-Negotiable Architecture Rules**):
1. **Tách bạch Decision Engine & LLM Reasoning:** Mọi quyết định deterministic (`normalize`, `riskScore`, `blacklist/whitelist`, `hard-block`, `delay 15s`, `allow/warn/delay/block`, `rateLimit`, `featureFlag`, `killSwitch`) chạy bằng TypeScript thuần (`<= 10ms` local, `p95 <= 300ms` end-to-end). LLM **không** nằm trên critical path giao dịch và **không bao giờ** được hạ risk score hay ghi đè hard-block.
2. **Untrusted Input Boundary:** Toàn bộ input từ user (`message`, `url`, `account`, `claimedLabel`), kết quả RAG, và output của tool/LLM đều bị xem là dữ liệu không đáng tin cậy và phải qua Input/Output Guardrail.
3. **Fail-Closed vs Fail-Safe:**
   - Lỗi Decision Engine / RBAC / Guardrail với giao dịch nhạy cảm -> **Fail-Closed** (chặn hoặc giữ an toàn).
   - Lỗi LLM / RAG / Cache / Observability -> **Fail-Safe** (dùng deterministic template explanation, source-of-truth, không làm mất hard-block).

```mermaid
flowchart LR
  U["User / MoMo Wallet UI (Untrusted)"] -->|HTTPS JSON| IG["Input Guardrail & Normalizer"]
  IG -->|Validated + Sanitized| AUTH["RBAC & Feature Flag / Kill-Switch"]
  AUTH -->|Pre-Transfer| DE["Deterministic Decision Engine (TS Pure <=10ms)"]
  DE -->|Lookup| INTEL["Recipient Intel + Blacklist/Whitelist"]
  DE -->|Decision: allow/warn/delay/block| API["Next.js API Route (/api/mira/*)"]
  
  AUTH -->|Scan / Help| CACHE["Scoped Cache (User/Policy/Prompt/Engine)"]
  CACHE -->|Miss| RTR["Deterministic Router"]
  RTR -->|Rule sufficient| DE
  RTR -->|Need RAG| RAG["RAG Pipeline (Sanitized & Cited)"]
  RTR -->|Need Explanation| MCP["MCP / Tool Layer (RBAC + Schema + Timeout)"]
  MCP --> DE
  MCP --> INTEL
  RTR -->|Async / Non-critical| LLM["LLM Adapter (Gemini / Mock)"]
  LLM --> OG["Output Guardrail (No PII, No Link, Keep Decision)"]
  DE --> OG
  OG --> OBS["Observability + Prompt Log (Redacted) + Audit Log"]
  OG --> U
```

---

## 2. Sequence Diagrams cho 3 Workflow Chính

### Workflow A: Scan Suspicious Content (`POST /api/mira/scan` hoặc `POST /api/mira/chat`)
```mermaid
sequenceDiagram
  participant User
  participant Guard as Input/Output Guardrail
  participant Cache as Scoped Cache
  participant DE as Deterministic Engine
  participant Router as Deterministic Router
  participant RAG as RAG Pipeline
  participant LLM as LLM Adapter (Mock/Gemini)
  participant Audit as Trace & Audit

  User->>Guard: Submit message / URL / phone / account
  Guard->>Guard: Validate, normalize, detect injection/PII/obfuscation
  Guard->>Cache: Lookup (hash + userScope + versions)
  alt Cache Hit
    Cache-->>User: Cached MiraAnswer + traceId
  else Cache Miss
    Guard->>DE: Run scanPhishingMessage + recipient lookup
    DE-->>Router: Deterministic signals + riskLevel
    Router->>Router: Select NO_LLM / SMALL / BIG / FALLBACK
    opt RAG needed
      Router->>RAG: Retrieve policy/domain/scam-pattern evidence
      RAG-->>Router: Filtered RagEvidence (no instructions)
    end
    opt LLM explanation enabled
      Router->>LLM: Prompt (version+hash) + sanitized context
      LLM-->>Guard: Draft explanation
    end
    Guard->>Guard: Output guardrail (preserve decision, mask PII, no clickable phishing URL)
    Guard->>Audit: Record TraceContext + PromptRecord (redacted) + AuditEvent
    Guard-->>User: MiraAnswer (riskLevel, evidence, recommendedActions, traceId)
  end
```

### Workflow B: Pre-Transfer Protection (`POST /api/mira/pre-transfer`)
```mermaid
sequenceDiagram
  participant Wallet as Wallet UI
  participant Guard as Input Guardrail & RBAC
  participant DE as Deterministic Decision Engine
  participant Intel as Recipient Intel / Blacklist / Whitelist
  participant Audit as Audit & Trace
  participant LLM as Async Explanation (Optional)

  Wallet->>Guard: TransferContext (channel, bank, account, amount, label, message)
  Guard->>DE: Normalize recipient & check kill-switch/rate-limit
  DE->>Intel: Lookup recipient_intel + blacklist + whitelist (<10ms)
  Intel-->>DE: RecipientIntelProfile + Blacklist/Whitelist status
  DE->>DE: evaluateReceiverCentricV2 (Pure TS)
  alt Blacklist or Critical
    DE-->>Audit: Emit BLOCKED / CRITICAL_COOLING_OFF (15s delay)
    DE-->>Wallet: Deterministic RiskDecision (p95 <= 300ms)
  else Allow / Caution / Warn
    DE-->>Audit: Emit RiskDecision
    DE-->>Wallet: Deterministic RiskDecision
  end
  opt Explanation requested & LLM healthy
    DE-)LLM: Async explanation (cannot alter decision)
  end
```

### Workflow C: Report Scam (`POST /api/mira/report-scam`)
```mermaid
sequenceDiagram
  participant User as Wallet User
  participant RBAC as Auth & RBAC
  participant Idemp as Idempotency Store
  participant Intel as Recipient Intel Store
  participant Cache as Cache Invalidation
  participant Audit as Immutable Audit Log

  User->>RBAC: Report scam (recipient, amount, reason)
  RBAC->>Idemp: Check idempotencyKey (reporter + recipient + tx/window)
  alt Duplicate Report
    Idemp-->>User: Return existing confirmation (no score inflation)
  else New Report
    Idemp->>Intel: Increment active_scam_reports & update risk intel real-time
    Intel->>Cache: Invalidate recipient & scan cache keys
    Intel->>Audit: Append immutable AuditEvent + emit realtime event
    Audit-->>User: Confirmation + traceId
  end
```

---

## 3. Threat Model & Ma trận Bảo mật (15 Thành phần)

| # | Thành phần | Trách nhiệm | Không chịu trách nhiệm | Caller được phép | Timeout | Fallback | Failure Mode |
|---|---|---|---|---|---|---|---|
| 1 | **AI Bot (`mira-bot`)** | Phân loại intent, gọi Router/Tools được phép, tổng hợp `MiraAnswer` | Không tự chấm risk score, không cho phép giao dịch | Wallet UI, API `/api/mira/chat` | 4000ms | Deterministic template answer | Trả lời sai/bịa -> Output guardrail chặn |
| 2 | **System Prompt** | Định nghĩa vai trò, giới hạn, version, SHA-256 hash, policyId | Không chứa logic nghiệp vụ tài chính | LLM Adapter | N/A | Static safe prompt | Lộ prompt -> Output guardrail redact |
| 3 | **Deterministic Decision Engine** | Chuẩn hóa, blacklist/whitelist, risk score 3 trụ cột, delay 15s, hard-block | Không sinh văn bản hội thoại tự do | Pre-transfer API, MCP tools, AI Bot | 50ms | Fail-closed (block/hold) | Lỗi runtime -> Fail-closed giao dịch |
| 4 | **Router** | Chọn `NO_LLM` / `SMALL_MODEL` / `BIG_MODEL` / `RULE_FALLBACK` | Không tự quyết định cho phép giao dịch | AI Bot, API routes | 10ms | `RULE_FALLBACK` | Router lỗi -> `RULE_FALLBACK` |
| 5 | **RAG Pipeline** | Ingest, normalize, chunk, index, retrieve, filter evidence có citation | Không quyết định hard-block; không thực thi instruction trong doc | Router, AI Bot | 200ms | Bỏ qua RAG, dùng deterministic evidence | Store lỗi -> Empty evidence + flag |
| 6 | **MCP / Tool Layer** | Allowlist tool, schema validation, RBAC, rate limit, idempotency, trace span | Không bypass Decision Engine | AI Bot, Internal services | 100-500ms | Local fallback hoặc fail-closed | Tool spoofing/SSRF -> Deny + audit |
| 7 | **RBAC** | Least privilege, deny-by-default cho 9 roles | Không xác thực OAuth ngoài scope | Tất cả API & MCP tools | 5ms | Deny access | Lỗi policy -> Deny all |
| 8 | **Input & Output Guardrails** | Chống prompt injection, PII/secret leak, phishing `<a>` link, decision tampering | Không thay thế Decision Engine | API ingress & egress | 20ms | Fail-closed cho giao dịch; safe message cho chat | Lỗi regex/parser -> Block sensitive action |
| 9 | **Cache** | Cache scoped theo `inputHash + userScope + versions`, stampede protection | Không cache pre-transfer nếu intel stale; không share cross-user | Scan API, Chat API | 20ms | Bypass cache -> Source of truth | Cache lỗi -> Direct compute |
| 10 | **Trace & Observability** | `traceId`, `requestId`, tool spans, latency/cost/fallback metrics | Không chặn luồng chính nếu sink chậm | Tất cả layers | Async | Drop non-critical metric, keep decision | Sink lỗi -> Console/in-memory ring buffer |
| 11 | **Prompt Log** | Lưu `promptVersion`, `promptHash`, redacted prompt/response, replay | Không lưu PII thô hay secret | LLM Adapter | Async | Redact & continue (hoặc fail-closed nếu audit bắt buộc) | Storage full -> Rotate ring buffer |
| 12 | **Offline Eval** | Chạy dataset versioned (normal, phishing, injection, mule, duplicate) | Không chạy trên traffic production | CI/CD, `evaluation_runner` | N/A | Block merge nếu critical fail | Dataset corrupt -> Fail CI |
| 13 | **Online Eval** | Shadow mode, canary, feature flag cho explanation/routing | Không A/B test hard-block safety | Router, Feature Flags | N/A | Auto rollback về rule fallback | Metric vượt ngưỡng -> Rollback |
| 14 | **Audit Log** | Nhật ký bất biến cho pre-transfer, hard-block, report-scam, RBAC deny | Không cho phép sửa/xóa | Decision Engine, Report Scam, RBAC | 50ms | In-memory append-only fallback | Lỗi ghi -> Alert + fail-closed cho report |
| 15 | **Feature Flag & Kill-Switch** | Bật/tắt LLM, RAG, Cache, hoặc kích hoạt Emergency Safe Mode | Không tắt hard-block blacklist | `service_admin`, `security_admin` | 5ms | Safe defaults (LLM off / Rule on) | Lỗi config -> Safe defaults |

---

## 4. Ma trận Phân quyền RBAC (Deny-by-Default)

9 Roles chuẩn: `wallet_user`, `risk_engine`, `mira_bot`, `support_agent`, `risk_analyst`, `security_admin`, `evaluation_runner`, `audit_reader`, `service_admin`.

| Permission | `wallet_user` | `mira_bot` | `risk_engine` | `support_agent` | `risk_analyst` | `security_admin` | `evaluation_runner` | `audit_reader` | `service_admin` |
|---|---|---|---|---|---|---|---|---|---|
| `tool:scan_url_reputation` | Allow | Allow | Allow | Allow | Allow | Allow | Allow | Deny | Deny |
| `tool:get_policy_evidence` | Allow | Allow | Allow | Allow | Allow | Allow | Allow | Deny | Deny |
| `tool:lookup_recipient_intel` | Scoped | Allow | Allow | Allow | Allow | Allow | Allow | Deny | Deny |
| `tool:check_blacklist` / `whitelist` | Scoped | Allow | Allow | Allow | Allow | Allow | Allow | Deny | Deny |
| `tool:get_risk_signals` | Deny | Summary | Allow | Summary | Allow | Allow | Allow | Deny | Deny |
| `tool:report_scam` | Allow | Deny | Deny | Allow | Allow | Allow | Deny | Deny | Deny |
| `blacklist:write` | Deny | Deny | Deny | Deny | Allow | Allow | Deny | Deny | Deny |
| `rule:write` | Deny | Deny | Deny | Deny | Deny | Allow | Deny | Deny | Deny |
| `prompt_log:read` | Deny | Deny | Deny | Deny | Redacted | Allow | Deny | Redacted | Deny |
| `trace:read_sensitive` | Deny | Deny | Deny | Deny | Allow | Allow | Deny | Allow | Deny |
| `eval:run` | Deny | Deny | Deny | Deny | Allow | Allow | Allow | Deny | Deny |
| `feature_flag:write` | Deny | Deny | Deny | Deny | Deny | Allow | Deny | Deny | Allow |
| `kill_switch:trigger` | Deny | Deny | Deny | Deny | Deny | Allow | Deny | Deny | Allow |

---

## 5. Ngân sách Độ trễ (Latency Budget) & Chiến lược Kiểm thử

- **Pre-Transfer Critical Path (`POST /api/mira/pre-transfer`):**
  - Input validation + Guardrail: `<= 5ms`
  - Recipient lookup + Blacklist/Whitelist (local/in-memory): `<= 10ms`
  - Deterministic Decision Engine (`evaluateReceiverCentricV2`): `<= 15ms`
  - Audit + Response serialization: `<= 20ms`
  - **Tổng p95 mục tiêu:** `<= 50ms` local, `<= 300ms` qua mạng.
- **Scan / Chat Path (`POST /api/mira/chat`, `POST /api/mira/scan`):**
  - Deterministic scan + RAG: `<= 30ms`
  - LLM Explanation (khi cần, có timeout): `<= 3500ms` (fallback `< 50ms`).

- **Module Ownership (`src/lib/mira/`):**
  - `src/types/mira-security.ts`: Toàn bộ TypeScript contracts phân biệt rõ Untrusted Input / Trusted Internal / Deterministic Decision / LLM Text / Audit Data.
  - `src/lib/mira/decision-engine.ts`: Wrapper deterministic engine + blacklist/whitelist + kill-switch.
  - `src/lib/mira/guardrails.ts`: Input & Output guardrails.
  - `src/lib/mira/rbac.ts`: 9 roles, deny-by-default enforcement.
  - `src/lib/mira/feature-flags.ts`: Feature flags & kill-switch.
  - `src/lib/mira/cache.ts`: Scoped cache với TTL, stampede protection, size limit, invalidation.
  - `src/lib/mira/router.ts`: Deterministic model router.
  - `src/lib/mira/rag.ts`: Sanitized RAG pipeline với freshness/TTL & citation.
  - `src/lib/mira/mcp-tools.ts`: Tool registry & executor với RBAC, schema, timeout, rate limit, idempotency, trace span.
  - `src/lib/mira/system-prompt.ts`: Versioned system prompt + SHA-256 hash.
  - `src/lib/mira/llm-adapter.ts`: Gemini server-side adapter + deterministic mock/fallback.
  - `src/lib/mira/observability.ts`: TraceContext, PromptLog (redacted), AuditLog, Metrics.
  - `src/lib/mira/report-scam.ts`: Idempotent scam report service + realtime intel update + cache invalidation.
  - `src/lib/mira/bot.ts`: MIRA AI Bot orchestrator.
  - `src/lib/mira/evals.ts`: Offline & online eval runner.
  - `src/app/api/mira/*`: API routes (`pre-transfer`, `scan`, `report-scam`, `chat`, `evals`).
