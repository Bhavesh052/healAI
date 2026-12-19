import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  checkRateLimit,
  resetRateLimitStore,
} from "@/lib/server/rateLimit";

beforeEach(() => {
  resetRateLimitStore();
});

test("allows requests up to the limit, then blocks until the window resets", () => {
  const start = 1_000_000;
  const windowMs = 60_000;
  const key = "ip-a";

  for (let i = 0; i < 3; i += 1) {
    const result = checkRateLimit(key, 3, windowMs, start + i);
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 2 - i);
  }

  const blocked = checkRateLimit(key, 3, windowMs, start + 1_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.resetAt, start + windowMs);

  const afterReset = checkRateLimit(key, 3, windowMs, start + windowMs);
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 2);
});

test("tracks separate keys independently", () => {
  const start = 5_000;
  assert.equal(checkRateLimit("ip-a", 1, 1_000, start).allowed, true);
  assert.equal(checkRateLimit("ip-a", 1, 1_000, start).allowed, false);
  assert.equal(checkRateLimit("ip-b", 1, 1_000, start).allowed, true);
});

test("resetRateLimitStore clears every bucket", () => {
  assert.equal(checkRateLimit("ip-a", 1, 60_000, 1_000).allowed, true);
  assert.equal(checkRateLimit("ip-a", 1, 60_000, 1_000).allowed, false);
  resetRateLimitStore();
  assert.equal(checkRateLimit("ip-a", 1, 60_000, 1_000).allowed, true);
});
