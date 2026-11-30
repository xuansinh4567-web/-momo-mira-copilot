import { createHash } from 'node:crypto';
import { CacheEntry, CacheKeyComponents, MiraAnswer } from '@/types/mira-security';

const MAX_CACHE_ENTRIES = 200;

class ScopedMiraCache {
  private store = new Map<string, CacheEntry<MiraAnswer>>();
  private inflight = new Map<string, Promise<MiraAnswer>>();

  buildCacheKey(parts: CacheKeyComponents): string {
    const raw = [
      parts.normalizedInputHash,
      parts.userScope,
      parts.policyVersion,
      parts.knowledgeVersion,
      parts.modelVersion,
      parts.promptVersion,
      parts.locale,
      parts.riskEngineVersion,
    ].join('|');
    return createHash('sha256').update(raw).digest('hex');
  }

  hashNormalizedInput(input: string): string {
    const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ');
    return createHash('sha256').update(normalized).digest('hex').slice(0, 24);
  }

  get(key: string, userScope: string): MiraAnswer | null {
    try {
      const entry = this.store.get(key);
      if (!entry) return null;
      // Strict tenant/user isolation: never serve another user's cached response
      if (entry.userScope !== userScope) return null;
      if (Date.now() > entry.expiresAt) {
        this.store.delete(key);
        return null;
      }
      return { ...entry.value, cached: true };
    } catch {
      return null;
    }
  }

  set(params: {
    key: string;
    userScope: string;
    value: MiraAnswer;
    ttlMs: number;
    isNegativeCache?: boolean;
    invalidationTags?: string[];
  }): void {
    try {
      if (this.store.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey) this.store.delete(oldestKey);
      }
      const now = Date.now();
      this.store.set(params.key, {
        key: params.key,
        value: params.value,
        userScope: params.userScope,
        createdAt: now,
        expiresAt: now + params.ttlMs,
        isNegativeCache: Boolean(params.isNegativeCache),
        invalidationTags: params.invalidationTags ?? [],
      });
    } catch {
      // Cache error falls back silently to source of truth
    }
  }

  async getOrCompute(params: {
    key: string;
    userScope: string;
    ttlMs: number;
    invalidationTags?: string[];
    compute: () => Promise<MiraAnswer>;
  }): Promise<MiraAnswer> {
    const cached = this.get(params.key, params.userScope);
    if (cached) return cached;

    // Stampede protection
    const pending = this.inflight.get(params.key);
    if (pending) return pending;

    const promise = params
      .compute()
      .then((res) => {
        this.set({
          key: params.key,
          userScope: params.userScope,
          value: res,
          ttlMs: params.ttlMs,
          invalidationTags: params.invalidationTags,
        });
        return res;
      })
      .finally(() => {
        this.inflight.delete(params.key);
      });

    this.inflight.set(params.key, promise);
    return promise;
  }

  invalidateByTag(tag: string): number {
    let removed = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.invalidationTags.includes(tag)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}

export const miraCache = new ScopedMiraCache();
