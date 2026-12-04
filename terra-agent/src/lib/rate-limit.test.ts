import { afterEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "./rate-limit";

afterEach(() => {
  vi.useRealTimers();
});

describe("createRateLimiter", () => {
  it("allows up to the limit inside the window, then blocks", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1_000 });
    expect(limiter.check("t1").allowed).toBe(true);
    expect(limiter.check("t1").allowed).toBe(true);
    const blocked = limiter.check("t1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("keys limits per thread", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000 });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("frees capacity after the window slides", () => {
    vi.useFakeTimers();
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000 });
    expect(limiter.check("t").allowed).toBe(true);
    expect(limiter.check("t").allowed).toBe(false);
    vi.advanceTimersByTime(1_001);
    expect(limiter.check("t").allowed).toBe(true);
  });
});
