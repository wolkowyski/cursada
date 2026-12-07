export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

/*
  A sliding window kept in memory. On Vercel each function instance has its own memory, so this
  is approximate: it stops one person hammering the endpoint, not a distributed attack. The real
  cost ceiling is the monthly spend limit set in the Anthropic Console.
*/
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  return function check(key: string, now: number): RateLimitResult {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      const oldest = recent[0] ?? now;
      return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    recent.push(now);
    hits.set(key, recent);
    return { ok: true };
  };
}

/** 10 extractions every 10 minutes per address. */
export const rateLimit = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });
