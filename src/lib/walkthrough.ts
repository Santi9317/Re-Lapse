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
    | "review"
    | "accept"
    | "reject"
    | "lab"
    | "feed"
    | "emoji"
    | "signatures"
    | "recap"
    | "keepsakes"
    | "galleries"
    | "capsules";
  tab: WalkTab;
  kicker: string;
  title: string;
  line: string;
};

/** The control a page sample lights. Feed, emoji, and signature steps keep their own samples. */
export type WalkHighlight =
  | "shutter"
  | "flip"
  | "load"
  | "counter"
  | "ready"
  | "chemistry"
  | "develop"
  | "swipe"
  | "galleries"
  | "capsules"
  | "album"
  | "window";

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
    line: "The frame waits in Darkroom. Daylight and Night are optimized filters for those conditions, added on top of the Disposable 400 filter.",
  },
  {
    id: "review",
    tab: "lab",
    kicker: "Lab",
    title: "Ready to Develop",
    line: "One photo is ready on the Lab page.",
  },
  {
    id: "accept",
    tab: "lab",
    kicker: "Lab",
    title: "Ready to Develop",
    line: "Swipe right to send it to the Feed...",
  },
  {
    id: "reject",
    tab: "lab",
    kicker: "Lab",
    title: "Ready to Develop",
    line: "...or swipe left to reject it.",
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
  {
    id: "galleries",
    tab: "rolls",
    kicker: "Galleries",
    title: "A gallery",
    line: "Name an album and tap Make. A gallery holds photos you sent to the Feed. Open it to set a cover, add or remove frames, or shoot into that gallery.",
  },
  {
    id: "capsules",
    tab: "rolls",
    kicker: "Time Capsules",
    title: "A timecapsule",
    line: "Name a timecapsule and pick when it opens. It stays open for 1 to 24 hours, then seals for 24 hours. Invite people with a code. When it comes back, close it out so kept frames go on the Feed and into a gallery.",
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
    case "review":
      return ["ready"];
    case "accept":
    case "reject":
      return [];
    case "lab":
      return ["develop"];
    case "recap":
      return ["swipe"];
    case "keepsakes":
      return ["galleries", "capsules"];
    case "galleries":
      return ["album"];
    case "capsules":
      return ["window"];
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

export type LabReviewBeat = "ready" | "accept" | "reject";

/** The sample a Ready to Develop screen shows. Other steps show none. */
export function labReviewSample(id: FeatureWalkStep["id"]): LabReviewBeat | null {
  if (id === "review") return "ready";
  if (id === "accept") return "accept";
  if (id === "reject") return "reject";
  return null;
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
