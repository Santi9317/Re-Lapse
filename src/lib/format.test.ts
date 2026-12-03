import assert from "node:assert/strict";
import test from "node:test";
import { FEED_TTL_MS } from "./clock.ts";
import { dateTimeLocalMs, dateTimeLocalValue, leavesIn } from "./format.ts";

test("a local minute round-trips through the start field", () => {
  const local = new Date(2026, 10, 25, 15, 4, 0, 0);
  const value = dateTimeLocalValue(local.getTime());
  assert.equal(value, "2026-11-25T15:04");
  assert.equal(dateTimeLocalMs(value), local.getTime());
  assert.equal(dateTimeLocalValue(local.getTime() + 59_000), "2026-11-25T15:04");
  assert.equal(dateTimeLocalMs("2026-11-25T15:04:00"), null);
  assert.equal(dateTimeLocalMs("nope"), null);
});

test("the feed countdown says Days, and a lapsed frame has no countdown", () => {
  const now = 1_700_000_000_000;
  const day = 86_400_000;
  assert.equal(leavesIn(now - FEED_TTL_MS + 6 * day, now), "gone in 6 Days");
  assert.equal(leavesIn(now - FEED_TTL_MS + day, now), "gone in 1 Day");
  assert.equal(leavesIn(now - FEED_TTL_MS + 3 * 3_600_000, now), "gone in 3h");
  assert.equal(leavesIn(now - FEED_TTL_MS - day, now), "");
  assert.equal(leavesIn(now, now), "gone in 7 Days");
  assert.equal(/\d+d$/.test(leavesIn(now, now)), false);
});
