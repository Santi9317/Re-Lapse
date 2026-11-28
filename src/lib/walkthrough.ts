/**
 * One walk follows a single photo: Shoot, the lab, the Feed, then Keepsakes.
 * The You menu always uses the sample photo. A walk that can start from a
 * photo just taken uses that photo instead. The sample is not saved.
 */

export const FEATURE_WALK_KEY = "relapse.featureWalk";

/** The photo the menu walk shows when no fresh shot is used. */
export const WALK_SAMPLE_PHOTO = "/recap/roof.png";

export type WalkTab = "shoot" | "lab" | "feed" | "rolls";

export type FeatureWalkStep = {
  id:
    | "shoot"
    | "flip"
    | "own"
    | "counter"
    | "darkroom"
    | "lab"
    | "feed"
    | "emoji"
    | "signatures"
    | "recap"
    | "keepsakes";
  tab: WalkTab;
  kicker: string;
  title: string;
  line: string;
};

/** The control a page sample lights. Feed, emoji, and signature steps keep their own samples. */
export type WalkHighlight = "shutter" | "flip" | "load" | "counter" | "chemistry" | "develop" | "swipe" | "galleries" | "capsules";

export const FEATURE_WALK: readonly FeatureWalkStep[] = [
  {
    id: "shoot",
    tab: "shoot",
    kicker: "Shoot",
    title: "Take a photo",
    line: "The shutter button takes the picture. It then goes to the lab, it develops, and then you send it to the Feed.",
  },
  {
    id: "flip",
    tab: "shoot",
    kicker: "Shoot",
    title: "Flip the camera",
    line: "Double-tap the screen, or tap the flip button to swap cameras.",
  },
  {
    id: "own",
    tab: "shoot",
    kicker: "Shoot",
    title: "Your own frame",
    line: "Load a frame to send a picture you already have. It waits and develops the same way a shutter shot does.",
  },
  {
    id: "counter",
    tab: "shoot",
    kicker: "Shoot",
    title: "The counter",
    line: "400 is the disposable style of your camera. The number after the dot is how many frames this camera has captured.",
  },
  {
    id: "darkroom",
    tab: "lab",
    kicker: "Darkroom",
    title: "While it waits",
    line: "The frame waits, then Darkroom can give it Daylight or Night.",
  },
  {
    id: "lab",
    tab: "lab",
    kicker: "Lab",
    title: "Develop",
    line: "Develop opens it, one photo at a time.",
  },
  {
    id: "feed",
    tab: "feed",
    kicker: "Feed",
    title: "The Feed",
    line: "Shared photos show up here. Frames stay live for a week, then they lapse.",
  },
  {
    id: "emoji",
    tab: "feed",
    kicker: "Emoji Stickers",
    title: "On a frame",
    line: "Double tap a frame to react with an emoji. Tap the emoji once to see details. Hold it down and drag it to move. Newly added emojis glow blue.",
  },
  {
    id: "signatures",
    tab: "feed",
    kicker: "Signatures",
    title: "On the back",
    line: "Frames with new signatures glow blue. Tap frames once to flip them over and write on the back.",
  },
  {
    id: "recap",
    tab: "feed",
    kicker: "Feed",
    title: "Since you looked",
    line: "New frames open as a swipe recap. A wrap-up of new notes and reactions on your frames is included too.",
  },
  {
    id: "keepsakes",
    tab: "rolls",
    kicker: "Keepsakes",
    title: "Keep it",
    line: "Put your art in the gallery it deserves, or open and seal a timecapsule.",
  },
];

export function walkTab(id: FeatureWalkStep["id"] | null | undefined): WalkTab {
  return FEATURE_WALK.find((step) => step.id === id)?.tab ?? FEATURE_WALK[0].tab;
}

/** Which controls the sample for this step lights. Steps without a page sample light nothing here. */
export function walkHighlights(id: FeatureWalkStep["id"]): readonly WalkHighlight[] {
  switch (id) {
    case "shoot":
      return ["shutter"];
    case "flip":
      return ["flip"];
    case "own":
      return ["load"];
    case "counter":
      return ["counter"];
    case "darkroom":
      return ["chemistry"];
    case "lab":
      return ["develop"];
    case "recap":
      return ["swipe"];
    case "keepsakes":
      return ["galleries", "capsules"];
    default:
      return [];
  }
}

/** The menu walk always uses the sample. Any other start can carry a photo just taken. */
export function walkPhotoSource(input: { fromMenu: boolean; justTaken: string | null }): string {
  if (input.fromMenu || !input.justTaken) return WALK_SAMPLE_PHOTO;
  return input.justTaken;
}

export function featureWalkSeen(raw: string | null): boolean {
  return raw === "seen";
}

/** How long each beat of a playing sample stays up. */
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

export type LabSampleBeat = "wait" | "bath" | "ready";

/** Waiting, then the darkroom baths, then the frame ready to develop. */
export function labSampleBeat(tick: number): LabSampleBeat {
  const phase = ((Math.floor(tick) % 3) + 3) % 3;
  if (phase === 0) return "wait";
  if (phase === 1) return "bath";
  return "ready";
}

/**
 * The first open shows the walk once. A profile that was just created shows it
 * again, and so does the menu. A later open does not.
 */
export function featureWalkDue(input: { seen: boolean; profileCreated: boolean; fromMenu: boolean }): boolean {
  if (input.fromMenu || input.profileCreated) return true;
  return !input.seen;
}
