import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { canCloseOut, closeOutBlurb, closeOutSelection } from "./capsule-close.ts";

const frames = [
  { id: "a", onFeed: true },
  { id: "b", onFeed: false },
  { id: "c", onFeed: false },
];

test("only the starter can close out a timecapsule that is back", () => {
  assert.equal(canCloseOut({ owner: true, status: "ready" }), true);
  assert.equal(canCloseOut({ owner: false, status: "ready" }), false);
  assert.equal(canCloseOut({ owner: true, status: "open" }), false);
  assert.equal(canCloseOut({ owner: true, status: "waiting" }), false);
  assert.equal(canCloseOut({ owner: true, status: "sealing" }), false);
});

test("close-out keeps the feed that was saved, or every frame when none was", () => {
  assert.deepEqual(
    closeOutSelection({ inviteOnly: true, photos: frames, picked: [], dirty: false }),
    ["a"],
  );
  assert.deepEqual(
    closeOutSelection({ inviteOnly: true, photos: frames, picked: ["a", "b", "c"], dirty: false }),
    ["a"],
  );
  assert.deepEqual(
    closeOutSelection({
      inviteOnly: true,
      photos: frames.map((photo) => ({ ...photo, onFeed: false })),
      picked: [],
      dirty: false,
    }),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    closeOutSelection({ inviteOnly: true, photos: frames, picked: ["b"], dirty: true }),
    ["b"],
  );
  assert.deepEqual(
    closeOutSelection({ inviteOnly: true, photos: frames, picked: [], dirty: true }),
    [],
  );
  assert.deepEqual(
    closeOutSelection({ inviteOnly: false, photos: frames, picked: [], dirty: true }),
    ["a", "b", "c"],
  );
});

test("the confirm says what happens to the frames", () => {
  assert.match(closeOutBlurb(0, 0), /empty gallery/);
  assert.match(closeOutBlurb(3, 0), /Nothing goes on the feed/);
  assert.match(closeOutBlurb(3, 1), /Frames left out are dropped/);
  assert.match(closeOutBlurb(3, 3), /gallery with this name/);
  assert.equal(closeOutBlurb(3, 3).includes("dropped"), false);
});

test("the close-out control sits on a timecapsule the starter opened", () => {
  const rolls = readFileSync(new URL("../components/Rolls.tsx", import.meta.url), "utf8");
  assert.match(rolls, /canCloseOut\(eventDetail\)/);
  assert.match(rolls, /data-close-capsule=\{eventDetail\.id\}/);
  assert.match(rolls, /data-confirm-close-capsule=\{eventDetail\.id\}/);
  assert.match(rolls, /Close out this timecapsule/);
  assert.match(rolls, /Close it out/);
  assert.match(rolls, /closeOutBlurb/);
  assert.match(rolls, /closeOutSelection/);
});
