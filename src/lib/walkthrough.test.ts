import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  FEATURE_WALK,
  FEATURE_WALK_KEY,
  SIGNATURE_SAMPLE_MS,
  WALK_SAMPLE_PHOTO,
  featureWalkDue,
  featureWalkSeen,
  labSampleBeat,
  signatureSampleBeat,
  walkPhotoSource,
  walkTab,
} from "./walkthrough.ts";

test("the walk follows one photo from shoot through keepsakes", () => {
  assert.deepEqual(
    FEATURE_WALK.map((step) => step.id),
    ["shoot", "flip", "own", "counter", "lab", "feed", "emoji", "signatures", "recap", "keepsakes"],
  );
  assert.deepEqual(
    FEATURE_WALK.map((step) => step.tab),
    ["shoot", "shoot", "shoot", "shoot", "lab", "feed", "feed", "feed", "feed", "rolls"],
  );
  const feed = FEATURE_WALK.find((step) => step.id === "feed");
  const emoji = FEATURE_WALK.find((step) => step.id === "emoji");
  const signatures = FEATURE_WALK.find((step) => step.id === "signatures");
  const shoot = FEATURE_WALK.find((step) => step.id === "shoot");
  const flip = FEATURE_WALK.find((step) => step.id === "flip");
  const own = FEATURE_WALK.find((step) => step.id === "own");
  const counter = FEATURE_WALK.find((step) => step.id === "counter");
  const lab = FEATURE_WALK.find((step) => step.id === "lab");
  const recap = FEATURE_WALK.find((step) => step.id === "recap");
  const keepsakes = FEATURE_WALK.find((step) => step.id === "keepsakes");
  assert.match(shoot?.line ?? "", /round button takes the picture/);
  assert.match(flip?.line ?? "", /Double-tap the viewfinder/);
  assert.match(own?.line ?? "", /Load a frame/);
  assert.match(counter?.line ?? "", /how many frames this camera has sent/);
  assert.match(lab?.line ?? "", /Daylight or Night/);
  assert.match(recap?.line ?? "", /swipe recap/);
  assert.match(keepsakes?.line ?? "", /gallery it deserves/);
  for (const step of FEATURE_WALK) assert.equal(walkTab(step.id), step.tab);
  assert.equal(WALK_SAMPLE_PHOTO, "/recap/roof.png");
  assert.equal(walkPhotoSource({ fromMenu: true, justTaken: "blob:shot" }), WALK_SAMPLE_PHOTO);
  assert.equal(walkPhotoSource({ fromMenu: false, justTaken: "blob:shot" }), "blob:shot");
  assert.equal(walkPhotoSource({ fromMenu: false, justTaken: null }), WALK_SAMPLE_PHOTO);
  assert.deepEqual(
    [0, 1, 2, 3].map((tick) => labSampleBeat(tick)),
    ["wait", "bath", "ready", "wait"],
  );
  assert.equal(feed?.title, "The Feed");
  assert.equal(feed?.title.includes("Frames from this link"), false);
  assert.equal(feed?.line, "Shared photos show up here. Frames stay live for a week, then they lapse.");
  assert.equal(/emoji|signature|flip|glow/i.test(feed?.line ?? ""), false);

  assert.equal(emoji?.kicker, "Emoji Stickers");
  assert.equal(emoji?.title, "On a frame");
  assert.equal(
    emoji?.line,
    "Double tap a frame to react with an emoji. Tap the emoji once to see details. Hold it down and drag it to move. Newly added emojis glow blue.",
  );
  assert.equal(/flip|signature|\bback\b/i.test(emoji?.line ?? ""), false);

  assert.equal(signatures?.title, "On the back");
  assert.equal(
    signatures?.line,
    "Frames with new signatures glow blue. Tap frames once to flip them over and write on the back.",
  );
  assert.equal((signatures?.line ?? "").match(/glow blue/gi)?.length, 1);
  assert.equal(/emoji|Double-tap|drag|Remove/i.test(signatures?.line ?? ""), false);
  assert.equal(SIGNATURE_SAMPLE_MS, 3000);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((tick) => signatureSampleBeat(tick)),
    ["ring", "note", "clear", "ring", "note", "clear"],
  );
  const sentences = FEATURE_WALK.flatMap((step) =>
    step.line
      .split(/(?<=\.)\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0),
  );
  assert.equal(new Set(sentences).size, sentences.length);
  assert.equal(FEATURE_WALK_KEY, "relapse.featureWalk");
});

test("everyone sees the walk once, then only a new profile or the menu", () => {
  assert.equal(featureWalkSeen(null), false);
  assert.equal(featureWalkSeen("seen"), true);
  assert.equal(featureWalkDue({ seen: false, profileCreated: false, fromMenu: false }), true);
  assert.equal(featureWalkDue({ seen: true, profileCreated: false, fromMenu: false }), false);
  assert.equal(featureWalkDue({ seen: true, profileCreated: true, fromMenu: false }), true);
  assert.equal(featureWalkDue({ seen: true, profileCreated: false, fromMenu: true }), true);
});

test("the walk is a sample, not a standing tip, and the menu can start it", () => {
  const walk = readFileSync(new URL("./walkthrough.ts", import.meta.url), "utf8");
  const feature = readFileSync(new URL("../components/FeatureWalk.tsx", import.meta.url), "utf8");
  const feed = readFileSync(new URL("../components/Feed.tsx", import.meta.url), "utf8");
  const lab = readFileSync(new URL("../components/Lab.tsx", import.meta.url), "utf8");
  const sleeve = readFileSync(new URL("../components/Sleeve.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../components/App.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(walk, /sample is not saved/);
  assert.match(feature, /data-sample-photo/);
  assert.match(feature, /stepId === "feed"/);
  assert.match(feature, /data-sample-emoji/);
  assert.match(feature, /data-sample-unread/);
  assert.match(feature, /stepId === "signatures"/);
  assert.equal(feature.includes('step.id === "notes"'), false);
  assert.equal(feature.includes("Tap to turn it over"), false);
  assert.equal(feature.includes("localStorage"), false);
  assert.match(feature, /data-feature-walk/);
  assert.match(walk, /\/recap\/roof\.png/);
  assert.equal(feed.includes("WalkTip"), false);
  assert.equal(feed.includes("WalkMark"), false);
  assert.equal(feed.includes("useWalk"), false);
  assert.equal(lab.includes("WalkTip"), false);
  assert.equal(lab.includes("WalkMark"), false);
  assert.equal(lab.includes("useWalk"), false);
  assert.match(sleeve, /Feature Walkthrough/);
  assert.match(sleeve, /data-sleeve-item="feature-walk"/);
  assert.match(app, /FeatureWalk/);
  assert.match(app, /onProfileCreated/);
  assert.match(app, /FEATURE_WALK_KEY/);
  assert.match(app, /data-nav=\{id\}/);
  assert.match(app, /data-walk-step/);
  assert.match(css, /data-walk-tab="feed"/);
  assert.match(css, /data-walk-tab="shoot"/);
  assert.match(css, /data-nav="feed"/);
  assert.match(css, /\.phone\[data-walk-tab\] \.nav button\[aria-pressed="true"\]/);
  assert.match(css, /\.feature-walk h2 \{[^}]*text-align:\s*center/);
  assert.match(app, /data-walk-tab/);
  assert.match(app, /openWalk\(true\)/);
  assert.match(app, /onCaptured/);
  assert.match(feature, /SIGNATURE_SAMPLE_MS/);
  assert.match(feature, /data-signature-beat/);
  assert.match(feature, /The roof was still warm/);
  assert.equal(feature.includes("flipSample"), false);
  assert.match(css, /\.feature-walk\[data-step="emoji"\] \.kicker \{[^}]*text-transform:\s*none/);
  assert.match(css, /\.feature-walk-frame\[data-sample-unread="true"\]/);
  assert.match(css, /\.feature-walk-emoji/);
  assert.match(css, /\.sheet-notes \{[^}]*overflow-y:\s*auto/);
});
