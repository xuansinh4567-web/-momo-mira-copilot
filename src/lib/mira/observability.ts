import { createHash, randomUUID } from 'node:crypto';
import {
  AuditEvent,
  PromptRecord,
  ToolTraceSpan,
  TraceContext,
} from '@/types/mira-security';
import { redactSecretsAndPii } from './guardrails';

const MAX_RECORDS = 500;

class MiraObservabilityStore {
  private traces: TraceContext[] = [];
  private promptLogs: PromptRecord[] = [];
  private auditLogs: AuditEvent[] = [];
  private toolSpans: ToolTraceSpan[] = [];
  private counters = {
    cacheHits: 0,
    cacheMisses: 0,
    toolErrors: 0,
    toolCalls: 0,
    llmFallbacks: 0,
    llmCalls: 0,
    hardBlocks: 0,
    promptInjectionsDetected: 0,
  };

  createId(prefix: string): string {
    return `${prefix}_${randomUUID().slice(0, 12)}`;
  }

  hashValue(raw: string): string {
    return createHash('sha256').update(raw).digest('hex').slice(0, 16);
  }

  recordTrace(trace: TraceContext): void {
    try {
      this.traces.push(trace);
      if (this.traces.length > MAX_RECORDS) {
        this.traces.shift();
      }
      if (trace.cacheHit) this.counters.cacheHits += 1;
      else this.counters.cacheMisses += 1;

      if (trace.finalDecision === 'block') this.counters.hardBlocks += 1;
      if (trace.routerDecision === 'RULE_FALLBACK') this.counters.llmFallbacks += 1;
      if (trace.model && trace.model !== 'none' && trace.model !== 'rule-fallback') {
        this.counters.llmCalls += 1;
      }
    } catch {
      // Observability failure never bypasses safety decision
    }
  }

  recordToolSpan(span: ToolTraceSpan): void {
    try {
      this.toolSpans.push(span);
      if (this.toolSpans.length > MAX_RECORDS) {
        this.toolSpans.shift();
      }
      this.counters.toolCalls += 1;
      if (span.status === 'ERROR' || span.status === 'TIMEOUT') {
        this.counters.toolErrors += 1;
      }
    } catch {
      // Non-blocking
    }
  }

  recordPrompt(params: {
    traceId: string;
    promptVersion: string;
    promptHash: string;
    policyId: string;
    model: string;
    userPrompt: string;
    response: string;
  }): PromptRecord {
    const safePrompt = redactSecretsAndPii(params.userPrompt).redacted;
    const safeResponse = redactSecretsAndPii(params.response).redacted;
    const record: PromptRecord = {
      id: this.createId('pr'),
      traceId: params.traceId,
      promptVersion: params.promptVersion,
      promptHash: params.promptHash,
      policyId: params.policyId,
      model: params.model,
      redactedUserPrompt: safePrompt,
      redactedResponse: safeResponse,
      createdAt: new Date().toISOString(),
      retentionDays: 30,
      replaySafe: true,
    };
    this.promptLogs.push(record);
    if (this.promptLogs.length > MAX_RECORDS) {
      this.promptLogs.shift();
    }
    return record;
  }

  recordAudit(event: Omit<AuditEvent, 'id' | 'createdAt' | 'trustLevel'>): AuditEvent {
    const record: AuditEvent = {
      ...event,
      trustLevel: 'AUDIT_DATA',
      id: this.createId('aud'),
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.push(record);
    if (this.auditLogs.length > MAX_RECORDS) {
      this.auditLogs.shift();
    }
    if (event.eventType === 'GUARDRAIL_BLOCKED') {
      this.counters.promptInjectionsDetected += 1;
    }
    return record;
  }

  getRecentTraces(limit = 50): TraceContext[] {
    return this.traces.slice(-limit);
  }

  getPromptLogs(limit = 50): PromptRecord[] {
    return this.promptLogs.slice(-limit);
  }

  getAuditLogs(limit = 50): AuditEvent[] {
    return this.auditLogs.slice(-limit);
  }

  getToolSpans(limit = 50): ToolTraceSpan[] {
    return this.toolSpans.slice(-limit);
  }

  getMetrics() {
    const latencies = this.traces.map((t) => t.latencyMs).sort((a, b) => a - b);
    const pct = (p: number) => {
      if (latencies.length === 0) return 0;
      const idx = Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length));
      return latencies[idx];
    };
    const totalCache = this.counters.cacheHits + this.counters.cacheMisses;
    return {
      totalRequests: this.traces.length,
      p50LatencyMs: pct(50),
      p95LatencyMs: pct(95),
      p99LatencyMs: pct(99),
      cacheHitRate: totalCache > 0 ? this.counters.cacheHits / totalCache : 0,
      toolErrorRate:
        this.counters.toolCalls > 0 ? this.counters.toolErrors / this.counters.toolCalls : 0,
      llmFallbackRate:
        this.counters.llmCalls > 0 ? this.counters.llmFallbacks / this.counters.llmCalls : 0,
      hardBlockCount: this.counters.hardBlocks,
      promptInjectionDetectedCount: this.counters.promptInjectionsDetected,
    };
  }

  reset(): void {
    this.traces = [];
    this.promptLogs = [];
    this.auditLogs = [];
    this.toolSpans = [];
    this.counters = {
      cacheHits: 0,
      cacheMisses: 0,
      toolErrors: 0,
      toolCalls: 0,
      llmFallbacks: 0,
      llmCalls: 0,
      hardBlocks: 0,
      promptInjectionsDetected: 0,
    };
  }
}

const globalForObs = globalThis as typeof globalThis & {
  __miraObservability?: MiraObservabilityStore;
};

export const observability =
  globalForObs.__miraObservability ?? (globalForObs.__miraObservability = new MiraObservabilityStore());
