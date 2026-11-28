import assert from "node:assert/strict";
import test from "node:test";
import { labHomeEmpty, labScreenShows, readyLabel } from "./lab-screen.ts";

test("the lab home is not a card list, and darkroom keeps every frame", () => {
  for (const state of ["ready", "developed", "developing", "sealed"] as const) {
    assert.equal(labScreenShows(state, "select"), false);
    assert.equal(labScreenShows(state, "darkroom"), true);
  }
});

test("an empty lab home points at a print that already took its bath", () => {
  assert.equal(labHomeEmpty(0), "When a photo is ready, it shows up here as one frame.");
  assert.equal(labHomeEmpty(1), "A print you already developed is in the darkroom. Keep it or delete it there.");
  assert.equal(labHomeEmpty(2), "Prints you already developed are in the darkroom. Keep or delete them there.");
  assert.equal(labHomeEmpty(2.8), "Prints you already developed are in the darkroom. Keep or delete them there.");
  assert.equal(labHomeEmpty(-1), "When a photo is ready, it shows up here as one frame.");
});

test("the ready line counts photos waiting to develop", () => {
  assert.equal(readyLabel(0), "0 ready");
  assert.equal(readyLabel(1), "1 ready");
  assert.equal(readyLabel(3), "3 ready");
  assert.equal(readyLabel(3.8), "3 ready");
  assert.equal(readyLabel(-2), "0 ready");
});
