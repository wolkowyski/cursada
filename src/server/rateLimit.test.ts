import { expect, test } from "vitest";
import { createRateLimiter } from "./rateLimit";

test("allows 10 requests in ten minutes and refuses the eleventh with a wait time", () => {
  const limit = createRateLimiter({ limit: 10, windowMs: 600_000 });
  for (let i = 0; i < 10; i++) expect(limit("1.2.3.4", 1_000 + i)).toEqual({ ok: true });
  const refused = limit("1.2.3.4", 2_000);
  expect(refused.ok).toBe(false);
  expect(!refused.ok && refused.retryAfterSeconds).toBeGreaterThan(0);
});

test("lets requests through again once the window has passed", () => {
  const limit = createRateLimiter({ limit: 10, windowMs: 600_000 });
  for (let i = 0; i < 10; i++) limit("1.2.3.4", 1_000);
  expect(limit("1.2.3.4", 601_001)).toEqual({ ok: true });
});

test("counts each address on its own", () => {
  const limit = createRateLimiter({ limit: 1, windowMs: 600_000 });
  expect(limit("1.1.1.1", 0)).toEqual({ ok: true });
  expect(limit("2.2.2.2", 0)).toEqual({ ok: true });
});
