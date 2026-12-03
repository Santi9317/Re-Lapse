import assert from "node:assert/strict";
import test from "node:test";
import { labHomeEmpty, labScreenShows, readyLabel, unswipedBaths } from "./lab-screen.ts";

test("the lab home is not a card list, and darkroom keeps frames that are still waiting", () => {
  for (const state of ["developing", "sealed"] as const) {
    assert.equal(labScreenShows(state, "select"), false);
    assert.equal(labScreenShows(state, "darkroom"), true);
  }
  for (const state of ["ready", "developed"] as const) {
    assert.equal(labScreenShows(state, "select"), false);
    assert.equal(labScreenShows(state, "darkroom"), false);
  }
});

test("an empty lab home keeps an unswiped print on this tab", () => {
  assert.equal(labHomeEmpty(0), "When a photo is ready, it shows up here as one frame.");
  assert.equal(labHomeEmpty(1), "A print you developed is still here. Open Ready to Develop and swipe it.");
  assert.equal(labHomeEmpty(2), "Prints you developed are still here. Open Ready to Develop and swipe them.");
  assert.equal(labHomeEmpty(2.8), "Prints you developed are still here. Open Ready to Develop and swipe them.");
  assert.equal(labHomeEmpty(-1), "When a photo is ready, it shows up here as one frame.");
});

test("leaving the tab drops a bath that was not swiped", () => {
  const swiped = new Set(["kept"]);
  assert.deepEqual(unswipedBaths(["fresh", "kept", ""], swiped), ["fresh"]);
  assert.deepEqual(unswipedBaths(["fresh"], new Set()), ["fresh"]);
});

test("the ready line counts photos waiting to develop", () => {
  assert.equal(readyLabel(0), "0 ready");
  assert.equal(readyLabel(1), "1 ready");
  assert.equal(readyLabel(3), "3 ready");
  assert.equal(readyLabel(3.8), "3 ready");
  assert.equal(readyLabel(-2), "0 ready");
});
