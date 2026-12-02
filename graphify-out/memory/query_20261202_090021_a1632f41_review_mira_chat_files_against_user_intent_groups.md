---
type: "query"
date: "2026-12-02T09:00:21.908960+00:00"
question: "Review MIRA chat files against user intent groups A-G and transfer confirmation requirements"
contributor: "graphify"
outcome: "useful"
source_nodes: ["buildMiraReply()", "MiraIntent", "buildGeneralConversationReply()"]
---

# Q: Review MIRA chat files against user intent groups A-G and transfer confirmation requirements

## Answer

Expanded from graph vocabulary: mira chat intent router prompt transfer confirm contact history general. Graph located MiraChatModal.tsx L141 buildMiraReply, bot.ts classifyIntent, system-prompt.ts, llm-adapter.ts and voice-command.ts. Verified current source separately: UI transfer keyword branch at L291 auto-selects flow; voice submission L574 opens it immediately; contact lookup L266 attaches a transfer action. Server classifyIntent maps transfer keywords to pre_transfer_check. Current prompt lacks A-G rules. General fallback lacks Fibonacci explanation. Existing voice and API suites pass 10 tests but do not establish compliance with new A-G requirements. Actual simulated transfer retains explicit confirmation in WalletFlowModal.tsx. No application source changed.

## Outcome

- Signal: useful

## Source Nodes

- buildMiraReply()
- MiraIntent
- buildGeneralConversationReply()