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
  labReviewSample,
  labSampleBeat,
  signatureSampleBeat,
  walkHighlights,
  walkPhotoSource,
  walkTab,
} from "./walkthrough.ts";

test("the walk follows one photo from shoot through keepsakes", () => {
  assert.deepEqual(
    FEATURE_WALK.map((step) => step.id),
    ["shoot", "flip", "own", "counter", "darkroom", "review", "accept", "reject", "lab", "feed", "emoji", "signatures", "recap", "keepsakes", "galleries", "capsules"],
  );
  assert.deepEqual(
    FEATURE_WALK.map((step) => step.tab),
    ["shoot", "shoot", "shoot", "shoot", "lab", "lab", "lab", "lab", "lab", "feed", "feed", "feed", "feed", "rolls", "rolls", "rolls"],
  );
  const feed = FEATURE_WALK.find((step) => step.id === "feed");
  const emoji = FEATURE_WALK.find((step) => step.id === "emoji");
  const signatures = FEATURE_WALK.find((step) => step.id === "signatures");
  const shoot = FEATURE_WALK.find((step) => step.id === "shoot");
  const flip = FEATURE_WALK.find((step) => step.id === "flip");
  const own = FEATURE_WALK.find((step) => step.id === "own");
  const counter = FEATURE_WALK.find((step) => step.id === "counter");
  const review = FEATURE_WALK.find((step) => step.id === "review");
  const accept = FEATURE_WALK.find((step) => step.id === "accept");
  const reject = FEATURE_WALK.find((step) => step.id === "reject");
  const darkroom = FEATURE_WALK.find((step) => step.id === "darkroom");
  const lab = FEATURE_WALK.find((step) => step.id === "lab");
  const galleries = FEATURE_WALK.find((step) => step.id === "galleries");
  const capsules = FEATURE_WALK.find((step) => step.id === "capsules");
  const recap = FEATURE_WALK.find((step) => step.id === "recap");
  const keepsakes = FEATURE_WALK.find((step) => step.id === "keepsakes");
  assert.equal(
    shoot?.line,
    "The shutter button takes the picture. It then goes to the lab, it develops, and then you send it to the Feed.",
  );
  assert.equal(flip?.line, "Double-tap the screen, or tap the flip button to swap cameras.");
  assert.match(own?.line ?? "", /Load a frame/);
  assert.equal(
    counter?.line,
    "400 is the disposable style of your camera. The number after the dot is how many frames this camera has captured.",
  );
  assert.equal(review?.title, "Ready to Develop");
  assert.equal(review?.line, "One photo is ready on the Lab page.");
  assert.equal(accept?.title, "Ready to Develop");
  assert.equal(accept?.line, "Swipe right to send it to the Feed...");
  assert.equal(reject?.title, "Ready to Develop");
  assert.equal(reject?.line, "...or swipe left to reject it.");
  assert.equal(
    darkroom?.line,
    "The frame waits in Darkroom. Daylight and Night are optimized filters for those conditions, added on top of the Disposable 400 filter.",
  );
  assert.equal(lab?.line, "Develop opens it, one photo at a time.");
  assert.equal(
    recap?.line,
    "New frames open as a swipe recap. A wrap-up of new notes and reactions on your frames is included too.",
  );
  assert.match(keepsakes?.line ?? "", /gallery it deserves/);
  assert.equal(
    galleries?.line,
    "Name an album and tap Make. A gallery holds photos you sent to the Feed. Open it to set a cover, add or remove frames, or shoot into that gallery.",
  );
  assert.equal(
    capsules?.line,
    "Name a timecapsule and pick when it opens. It stays open for 1 to 24 hours, then seals for 24 hours. Invite people with a code. When it comes back, close it out so kept frames go on the Feed and into a gallery.",
  );
  assert.deepEqual(walkHighlights("shoot"), ["shutter"]);
  assert.deepEqual(walkHighlights("flip"), ["flip"]);
  assert.deepEqual(walkHighlights("own"), ["load"]);
  assert.deepEqual(walkHighlights("counter"), ["counter"]);
  assert.deepEqual(walkHighlights("darkroom"), ["chemistry"]);
  assert.deepEqual(walkHighlights("review"), ["ready"]);
  assert.deepEqual(walkHighlights("accept"), []);
  assert.deepEqual(walkHighlights("reject"), []);
  assert.deepEqual(walkHighlights("lab"), ["develop"]);
  assert.deepEqual(walkHighlights("feed"), []);
  assert.deepEqual(walkHighlights("emoji"), []);
  assert.deepEqual(walkHighlights("signatures"), []);
  assert.deepEqual(walkHighlights("recap"), ["swipe"]);
  assert.deepEqual(walkHighlights("keepsakes"), ["galleries", "capsules"]);
  assert.deepEqual(walkHighlights("galleries"), ["album"]);
  assert.deepEqual(walkHighlights("capsules"), ["window"]);
  for (const step of FEATURE_WALK) assert.equal(walkTab(step.id), step.tab);
  assert.equal(WALK_SAMPLE_PHOTO, "/recap/roof.png");
  assert.equal(walkPhotoSource({ fromMenu: true, justTaken: "blob:shot" }), WALK_SAMPLE_PHOTO);
  assert.equal(walkPhotoSource({ fromMenu: false, justTaken: "blob:shot" }), "blob:shot");
  assert.equal(walkPhotoSource({ fromMenu: false, justTaken: null }), WALK_SAMPLE_PHOTO);
  assert.deepEqual(
    [0, 1, 2, 3].map((tick) => labSampleBeat(tick)),
    ["wait", "bath", "ready", "wait"],
  );
  assert.equal(labReviewSample("review"), "ready");
  assert.equal(labReviewSample("accept"), "accept");
  assert.equal(labReviewSample("reject"), "reject");
  assert.equal(labReviewSample("darkroom"), null);
  assert.equal(labReviewSample("lab"), null);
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
  assert.match(feature, /data-shoot-sample/);
  assert.match(feature, /data-darkroom-sample/);
  assert.match(feature, /data-lab-review/);
  assert.match(feature, /labReviewSample/);
  assert.equal(feature.includes("labReviewBeat"), false);
  assert.match(feature, /data-lab-sample/);
  assert.match(feature, /data-galleries-sample/);
  assert.match(feature, /data-capsules-sample/);
  assert.match(feature, /data-recap-sample/);
  assert.match(feature, /data-keepsakes-sample/);
  assert.match(feature, /data-walk-control="shutter"/);
  assert.match(feature, /data-walk-control="flip"/);
  assert.match(feature, /data-walk-control="load"/);
  assert.match(feature, /data-walk-control="counter"/);
  assert.match(feature, /data-walk-control="ready"/);
  assert.match(feature, /data-walk-control="chemistry"/);
  assert.match(feature, /data-walk-control="album"/);
  assert.match(feature, /data-walk-control="window"/);
  assert.match(feature, /data-walk-control="develop"/);
  assert.match(feature, /data-walk-control="swipe"/);
  assert.match(feature, /data-walk-control="galleries"/);
  assert.match(feature, /data-walk-control="capsules"/);
  assert.match(feature, /Load a frame/);
  assert.match(feature, /Daylight/);
  assert.match(feature, /Night/);
  assert.match(feature, /Develop/);
  assert.match(feature, /Artist Recap/);
  assert.match(feature, /1 new note/);
  assert.match(feature, /keepsakes-hub/);
  assert.match(feature, /Galleries/);
  assert.match(feature, /Time Capsules/);
  assert.match(feature, /Album title/);
  assert.match(feature, /Timecapsule name/);
  assert.match(feature, /Ready to Develop/);
  assert.match(feature, /Reject/);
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
  assert.equal(sleeve.includes('data-sleeve-item="howto"'), false);
  assert.equal(sleeve.includes("How To"), false);
  assert.equal(sleeve.includes("A short tour of the camera."), false);
  assert.match(app, /FeatureWalk/);
  assert.match(app, /onProfileCreated/);
  assert.match(app, /FEATURE_WALK_KEY/);
  assert.match(app, /data-nav=\{id\}/);
  assert.match(app, /data-walk-step/);
  assert.match(css, /data-walk-tab="feed"/);
  assert.match(css, /data-walk-tab="shoot"/);
  assert.match(css, /data-nav="feed"/);
  assert.match(css, /\.phone\[data-walk-tab\] \.nav button\[aria-pressed="true"\]/);
  assert.match(css, /\.feature-walk > h2 \{[^}]*text-align:\s*center/);
  assert.match(css, /\.feature-walk-keepsakes\.keepsakes-hub/);
  assert.match(css, /\.keepsakes-hub \{[^}]*grid-template-rows: 1fr 1fr/s);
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
  assert.match(css, /\.feature-walk \[data-lit="true"\]/);
  assert.match(css, /\.feature-walk-shoot/);
  assert.match(css, /\.feature-walk-keepsakes/);
  assert.match(css, /\.sheet-notes \{[^}]*overflow-y:\s*auto/);
});
