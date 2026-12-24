// 24 Dec 2026: the 60-second clean-up threw away every hit older than a minute,
// whatever the limit's own window, so "25 logins per 5 minutes" and "10 codes
// per hour" both started again after a minute or two.
import { after, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";

const MINUTE = 60_000;
// Before the import: the clean-up timer starts when the module loads.
mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 24, 12) });
const { checkRateLimit, peekRateLimit, resetRateLimiterForTests } = await import("../src/middleware/rateLimiter.js");

const LOGIN = { windowMs: 5 * MINUTE, max: 25 };
const spend = (key, limit) => {
  for (let i = 0; i < limit.max; i += 1) assert.equal(checkRateLimit(key, limit).allowed, true, `try ${i + 1}`);
};

beforeEach(() => resetRateLimiterForTests());
after(() => mock.timers.reset());

test("a 5 minute limit lasts 5 minutes, through the clean-up", () => {
  spend("login", LOGIN);
  assert.equal(checkRateLimit("login", LOGIN).allowed, false);
  for (let minute = 1; minute < 5; minute += 1) {
    mock.timers.tick(MINUTE);
    assert.equal(checkRateLimit("login", LOGIN).allowed, false, `after ${minute} min`);
  }
  mock.timers.tick(MINUTE + 1);
  assert.equal(checkRateLimit("login", LOGIN).allowed, true);
});

test("an hourly budget lasts the hour", () => {
  const codes = { windowMs: 60 * MINUTE, max: 10 };
  spend("codes", codes);
  mock.timers.tick(59 * MINUTE);
  assert.equal(peekRateLimit("codes", codes).allowed, false);
  mock.timers.tick(MINUTE + 1);
  assert.equal(peekRateLimit("codes", codes).allowed, true);
});

test("trying again while blocked does not make the wait longer than Retry-After says", () => {
  const forgot = { windowMs: 15 * MINUTE, max: 5 };
  spend("forgot", forgot);
  const { retryAfterMs } = checkRateLimit("forgot", forgot);
  assert.equal(retryAfterMs, 15 * MINUTE);
  for (let i = 0; i < 7; i += 1) {
    mock.timers.tick(2 * MINUTE);
    assert.equal(checkRateLimit("forgot", forgot).allowed, false);
  }
  mock.timers.tick(MINUTE + 1);
  assert.equal(checkRateLimit("forgot", forgot).allowed, true);
});
