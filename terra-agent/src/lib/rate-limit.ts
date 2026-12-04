export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface RateLimiter {
  check: (key: string) => RateLimitResult;
  reset: () => void;
}

/**
 * Sliding-window limiter held in process memory. Sufficient for the single
 * operator local monolith; a multi-instance deployment would need a shared store.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  if (limit < 1 || windowMs < 1) throw new Error("Rate limit and window must be positive.");
  const hits = new Map<string, number[]>();

  return {
    check(key: string): RateLimitResult {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
      if (recent.length >= limit) {
        const oldest = recent[0] ?? now;
        hits.set(key, recent);
        return { allowed: false, remaining: 0, retryAfterMs: Math.max(0, windowMs - (now - oldest)) };
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > 1000) {
        for (const [k, v] of hits) if (v.every((at) => now - at >= windowMs)) hits.delete(k);
      }
      return { allowed: true, remaining: limit - recent.length, retryAfterMs: 0 };
    },
    reset() {
      hits.clear();
    },
  };
}
