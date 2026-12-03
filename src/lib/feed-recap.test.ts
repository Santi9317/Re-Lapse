import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildRecap,
  RECAP_SWIPE_PX,
  recapFlight,
  recapGestureOwns,
  recapHitLine,
  recapSwipe,
  recapTally,
  recapWrap,
  workshopDeck,
  type RecapSource,
} from "./feed-recap.ts";

const hour = 60 * 60 * 1000;

function frame(patch: Partial<RecapSource> & Pick<RecapSource, "id" | "addedAt">): RecapSource {
  return {
    caption: patch.caption ?? "",
    image: patch.image ?? "",
    name: patch.name ?? "Cam",
    emojis: patch.emojis ?? ["✨", "✨", "✨"],
    mine: patch.mine ?? false,
    sortAt: patch.sortAt ?? patch.addedAt,
    notes: patch.notes ?? [],
    reactions: patch.reactions ?? [],
    ...patch,
  };
}

test("the first look has nothing to recap", () => {
  const deck = buildRecap([frame({ id: "a", addedAt: 50, mine: false })], null);
  assert.equal(deck, null);
});

test("a frame, note, or reaction from this camera does not count", () => {
  const seen = 100;
  const quiet = buildRecap(
    [
      frame({
        id: "mine",
        addedAt: 200,
        mine: true,
        notes: [{ mine: true, at: 220 }],
        reactions: [{ mine: true, at: 230, emoji: "💛" }],
      }),
      frame({ id: "old", addedAt: 40, mine: false, notes: [{ mine: false, at: 80 }] }),
    ],
    seen,
  );
  assert.equal(quiet, null);
});

test("new frames run oldest first, and the wrap counts notes and reactions on your photos", () => {
  const deck = buildRecap(
    [
      frame({
        id: "later",
        addedAt: 300,
        caption: "Later",
        notes: [{ mine: false, at: 320 }],
        reactions: [{ mine: false, at: 310, emoji: "🔥" }],
      }),
      frame({
        id: "earlier",
        addedAt: 200,
        caption: "Earlier",
        notes: [
          { mine: false, at: 210 },
          { mine: true, at: 220 },
        ],
        reactions: [
          { mine: false, at: 205, emoji: "🌙" },
          { mine: false, at: 90, emoji: "👀" },
        ],
      }),
      frame({
        id: "mine",
        addedAt: 400,
        mine: true,
        notes: [{ mine: false, at: 410 }],
        reactions: [{ mine: false, at: 420, emoji: "💛" }],
      }),
    ],
    100,
  );
  assert.ok(deck);
  assert.deepEqual(
    deck.photos.map((photo) => photo.id),
    ["earlier", "later"],
  );
  assert.deepEqual(deck.photos[0]?.marks, ["🌙"]);
  assert.equal(deck.notes, 1);
  assert.equal(deck.reactions, 1);
  assert.equal(recapWrap(deck), true);
  assert.deepEqual(
    deck.yours.map((photo) => photo.id),
    ["mine"],
  );
  assert.equal(deck.yours[0]?.notes, 1);
  assert.equal(deck.yours[0]?.reactions, 1);
});

test("new frames alone leave the notes slide away", () => {
  const deck = buildRecap(
    [frame({ id: "a", addedAt: 200, notes: [{ mine: false, at: 210 }], reactions: [{ mine: false, at: 220, emoji: "🔥" }] })],
    100,
  );
  assert.ok(deck);
  assert.deepEqual(
    deck.photos.map((photo) => photo.id),
    ["a"],
  );
  assert.equal(deck.notes, 0);
  assert.equal(deck.reactions, 0);
  assert.deepEqual(deck.yours, []);
  assert.equal(recapWrap(deck), false);
});

test("notes and reactions on someone else's photo do not open the wrap", () => {
  const deck = buildRecap(
    [
      frame({
        id: "old",
        addedAt: 10,
        notes: [{ mine: false, at: 150 }],
        reactions: [{ mine: false, at: 160, emoji: "🔥" }],
      }),
    ],
    100,
  );
  assert.equal(deck, null);
});

test("notes and reactions on your photos add up, and still open a recap with no photo card", () => {
  const deck = buildRecap(
    [
      frame({
        id: "other-new",
        addedAt: 300,
        notes: [{ mine: false, at: 320 }],
        reactions: [{ mine: false, at: 310, emoji: "🔥" }],
      }),
      frame({
        id: "yours-a",
        addedAt: 20,
        mine: true,
        notes: [
          { mine: false, at: 220 },
          { mine: true, at: 230 },
        ],
        reactions: [{ mine: false, at: 240, emoji: "💛" }],
      }),
      frame({
        id: "yours-b",
        addedAt: 30,
        mine: true,
        notes: [{ mine: false, at: 250 }],
        reactions: [
          { mine: false, at: 80, emoji: "👀" },
          { mine: false, at: 260, emoji: "🌙" },
        ],
      }),
    ],
    100,
  );
  assert.ok(deck);
  assert.deepEqual(
    deck.photos.map((photo) => photo.id),
    ["other-new"],
  );
  assert.deepEqual(deck.photos[0]?.marks, ["🔥"]);
  assert.equal(deck.notes, 2);
  assert.equal(deck.reactions, 2);
  assert.deepEqual(
    deck.yours.map((photo) => ({ id: photo.id, notes: photo.notes, reactions: photo.reactions, marks: photo.marks })),
    [
      { id: "yours-a", notes: 1, reactions: 1, marks: ["💛"] },
      { id: "yours-b", notes: 1, reactions: 1, marks: ["🌙"] },
    ],
  );
  assert.equal(recapHitLine(deck.yours[0]?.notes ?? 0, deck.yours[0]?.reactions ?? 0), "new note · new reaction");
  assert.equal(recapHitLine(2, 0), "new notes");
  assert.equal(recapHitLine(0, 0), "");
});

test("a sticker or a note keeps the swipe, and the photo itself can still move", () => {
  assert.equal(recapGestureOwns(null), false);
  assert.equal(recapGestureOwns({ closest: () => null }), false);
  assert.equal(recapGestureOwns({ closest: () => ({}) }), true);
});

test("a swipe in any direction moves the recap on, and a short drag stays", () => {
  assert.equal(recapSwipe(0, 0), 0);
  assert.equal(recapSwipe(-RECAP_SWIPE_PX, 0), 0);
  assert.equal(recapSwipe(0, RECAP_SWIPE_PX), 0);
  assert.equal(recapSwipe(-(RECAP_SWIPE_PX + 1), 0), 1);
  assert.equal(recapSwipe(RECAP_SWIPE_PX + 1, 0), 1);
  assert.equal(recapSwipe(0, RECAP_SWIPE_PX + 1), 1);
  assert.equal(recapSwipe(0, -(RECAP_SWIPE_PX + 1)), 1);
  assert.equal(recapSwipe(RECAP_SWIPE_PX, RECAP_SWIPE_PX), 1);
  assert.equal(recapSwipe(Number.NaN, 0), 0);
  const flight = recapFlight(-30, 40, 100);
  assert.ok(flight.x < 0 && flight.y > 0);
  assert.ok(Math.hypot(flight.x, flight.y) > 99 && Math.hypot(flight.x, flight.y) < 101);
  assert.deepEqual(recapFlight(0, 0, 100), { x: 0, y: 0 });
});

test("the tally is a count and a short label", () => {
  assert.deepEqual(recapTally(0, "note", "notes"), { count: 0, label: "new notes" });
  assert.deepEqual(recapTally(1, "note", "notes"), { count: 1, label: "new note" });
  assert.deepEqual(recapTally(4, "reaction", "reactions"), { count: 4, label: "new reactions" });
});

test("the workshop story is two new frames, three notes, and four reactions", () => {
  const now = 1_700_000_000_000;
  const deck = workshopDeck(now);
  assert.deepEqual(
    deck.photos.map((photo) => photo.id),
    ["workshop-roof", "workshop-table"],
  );
  assert.equal(deck.notes, 3);
  assert.equal(deck.reactions, 4);
  assert.equal(recapWrap(deck), true);
  assert.deepEqual(
    deck.yours.map((photo) => photo.id),
    ["workshop-mine"],
  );
  assert.ok(deck.photos[0] && deck.photos[0].addedAt < now - hour);
});

test("the feed opens the live recap, not the workshop flag", () => {
  const app = readFileSync(new URL("../components/App.tsx", import.meta.url), "utf8");
  const live = readFileSync(new URL("../components/FeedRecap.tsx", import.meta.url), "utf8");
  assert.match(app, /FeedRecapLive/);
  assert.equal(app.includes("recapWorkshopStored"), false);
  assert.equal(app.includes("FeedRecapWorkshop"), false);
  assert.match(live, /export function FeedRecapLive/);
  assert.equal(live.includes("workshopDeck"), true);
  const liveBody = live.slice(live.indexOf("export function FeedRecapLive"));
  assert.equal(liveBody.includes("workshopDeck"), false);
  assert.match(app, /feed: "A frame stays up for a week, then it lapses\."/);
  assert.equal(app.includes("Everyone with this link"), false);
  assert.match(live, /<h2 className="recap-title">Artist Recap<\/h2>/);
  assert.equal(live.includes("Swipe for the next one."), false);
  assert.equal(/>\s*Next\s*</.test(live), false);
  assert.equal(live.includes("data-recap-next"), false);
  assert.match(live, /New notes and new reactions on your photos since you last looked\./);
  assert.equal(live.includes("tap me to go to"), false);
  const wrapCard = live.slice(live.indexOf("function WrapCard"), live.indexOf("export function FeedRecap"));
  assert.match(wrapCard, /data-recap-yours-open="true"/);
  assert.match(wrapCard, />\s*Take a Look\s*</);
  assert.equal(live.slice(live.indexOf("export function FeedRecap")).includes("data-recap-yours-open"), false);
  assert.match(live, /data-recap-list="true"/);
  assert.match(live, /recapWrap\(deck\)/);
  assert.match(live, /<PrintView/);
  assert.match(live, /notes="feed"/);
  assert.match(live, /onStickers=\{onStickers\}/);
  assert.match(live, /onComments=\{onComments\}/);
  assert.match(live, /recapGestureOwns\(/);
  assert.match(live, /Open the feed/);
  assert.match(live, /recapSwipe\(/);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const title = /\.recap-title \{[^}]+\}/.exec(css)?.[0] ?? "";
  assert.match(title, /font-family:\s*var\(--display\)/);
  assert.match(title, /text-align:\s*center/);
  assert.match(title, /font-size:\s*28px/);
  const look = /\.recap-look \{[^}]+\}/.exec(css)?.[0] ?? "";
  assert.match(look, /margin:\s*18px auto 2px/);
  assert.match(look, /width:\s*fit-content/);
  assert.match(css, /\.recap button\.sticker \{\s*pointer-events:\s*auto;\s*\}/);
  assert.equal(/\.recap \.sticker \{\s*pointer-events:\s*none;\s*\}/.test(css), false);
  assert.match(css, /\.sticker\[data-inert="true"\] \{\s*pointer-events:\s*none;\s*\}/);
  assert.match(live, /data-inert="true"/);
});
