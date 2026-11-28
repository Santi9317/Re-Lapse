/**
 * One walk through the Feed, then emojis, then signatures.
 * The first step is the Feed tab itself. The sample photo comes after that.
 * Everyone sees it on the next open. After that it waits for a new profile,
 * or for Feature Walkthrough in the You menu. The sample is not saved.
 */

export const FEATURE_WALK_KEY = "relapse.featureWalk";

export type FeatureWalkStep = {
  id: "feed" | "emoji" | "signatures";
  kicker: string;
  title: string;
  line: string;
};

export const FEATURE_WALK: readonly FeatureWalkStep[] = [
  {
    id: "feed",
    kicker: "Feed",
    title: "The Feed",
    line: "Shared photos show up here. Frames stay live for a week, then they lapse.",
  },
  {
    id: "emoji",
    kicker: "Emoji Stickers",
    title: "On a frame",
    line: "Double tap a frame to react with an emoji. Tap the emoji once to see details. Hold it down and drag it to move. Newly added emojis glow blue.",
  },
  {
    id: "signatures",
    kicker: "Signatures",
    title: "On the back",
    line: "Frames with new signatures glow blue. Tap frames once to flip them over and write on the back.",
  },
];

export function featureWalkSeen(raw: string | null): boolean {
  return raw === "seen";
}

/** How long each beat of the signatures sample stays up. */
export const SIGNATURE_SAMPLE_MS = 3000;

export type SignatureSampleBeat = "ring" | "note" | "clear";

/**
 * The sample plays itself: a new frame with the blue ring, the note on the back,
 * then the front again with the ring gone. The next beat brings the ring back.
 */
export function signatureSampleBeat(tick: number): SignatureSampleBeat {
  const phase = ((Math.floor(tick) % 3) + 3) % 3;
  if (phase === 0) return "ring";
  if (phase === 1) return "note";
  return "clear";
}

/**
 * The first open shows the walk once. A profile that was just created shows it
 * again, and so does the menu. A later open does not.
 */
export function featureWalkDue(input: { seen: boolean; profileCreated: boolean; fromMenu: boolean }): boolean {
  if (input.fromMenu || input.profileCreated) return true;
  return !input.seen;
}
