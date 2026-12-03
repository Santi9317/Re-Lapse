const RECAP_KEY = "relapse.feedRecap";

export type RecapMoment = {
  mine: boolean;
  at: number;
  emoji?: string;
};

/** A frame the recap can count. `addedAt` is when it landed on the feed. */
export type RecapSource = {
  id: string;
  caption: string;
  image: string;
  name: string;
  emojis: [string, string, string];
  mine: boolean;
  addedAt: number;
  sortAt: number;
  notes: readonly RecapMoment[];
  reactions: readonly RecapMoment[];
};

export type RecapPhoto = {
  id: string;
  caption: string;
  image: string;
  name: string;
  emojis: [string, string, string];
  addedAt: number;
  sortAt: number;
  /** Emoji reactions that landed on this frame after the last look. */
  marks: string[];
};

/** One of your photos that picked up a new note or reaction since the last look. */
export type RecapHit = {
  id: string;
  caption: string;
  image: string;
  addedAt: number;
  notes: number;
  reactions: number;
  marks: string[];
};

export type RecapDeck = {
  photos: RecapPhoto[];
  notes: number;
  reactions: number;
  /** Your photos with a new note or reaction. Empty means the wrap slide stays away. */
  yours: RecapHit[];
};

function fresh(at: number, seenAt: number): boolean {
  return Number.isFinite(at) && at > seenAt;
}

/** How far a recap card must travel before it leaves for the next one. */
export const RECAP_SWIPE_PX = 64;

/**
 * These parts of a frame own the pointer: a sticker, who placed it, the emoji
 * picker, and the notes on the back. A swipe starts on the photo itself.
 */
export const RECAP_FRAME_GESTURE =
  ".sticker, .sticker-slip, .emoji-compose, .emoji-keyboard, .frame-notes, .frame-note-fresh, .frame-turn, .print-actions, .quick-sticker, .recap-look, input, textarea";

export function recapGestureOwns(target: { closest: (selector: string) => unknown } | null): boolean {
  if (!target) return false;
  return Boolean(target.closest(RECAP_FRAME_GESTURE));
}

/**
 * Any direction, past the line, moves on to the next card.
 * A short drag stays put. The card does not come back.
 */
export function recapSwipe(dx: number, dy: number): 1 | 0 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (Math.hypot(dx, dy) <= RECAP_SWIPE_PX) return 0;
  return 1;
}

/** Carry a toss far enough to clear the stage, keeping the direction of the drag. */
export function recapFlight(dx: number, dy: number, distance: number): { x: number; y: number } {
  const travel = Math.hypot(dx, dy);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(distance) || distance <= 0 || travel === 0) {
    return { x: 0, y: 0 };
  }
  const scale = distance / travel;
  return { x: dx * scale, y: dy * scale };
}

/** The notes slide shows only when one of your photos has a new note or reaction. */
export function recapWrap(deck: { yours: readonly unknown[] }): boolean {
  return deck.yours.length > 0;
}

/**
 * What landed after the last look.
 * A frame this camera took does not get a card. Notes and reactions count
 * only on frames this camera posted, and a note or reaction this camera
 * wrote does not count. Those photos are `yours`. The first look has no
 * earlier visit, so nothing is new. Photos run oldest first, then the
 * wrap-up is separate, and it stays away when `yours` is empty.
 */
export function buildRecap(items: readonly RecapSource[], seenAt: number | null): RecapDeck | null {
  if (seenAt == null || !Number.isFinite(seenAt)) return null;
  const photos: RecapPhoto[] = [];
  const yours: RecapHit[] = [];
  let notes = 0;
  let reactions = 0;
  for (const item of items) {
    const marks: string[] = [];
    let photoNotes = 0;
    let photoReactions = 0;
    for (const note of item.notes) {
      if (!item.mine || note.mine || !fresh(note.at, seenAt)) continue;
      notes += 1;
      photoNotes += 1;
    }
    for (const reaction of item.reactions) {
      if (reaction.mine || !fresh(reaction.at, seenAt)) continue;
      if (reaction.emoji) marks.push(reaction.emoji);
      if (!item.mine) continue;
      reactions += 1;
      photoReactions += 1;
    }
    if (item.mine && (photoNotes > 0 || photoReactions > 0)) {
      yours.push({
        id: item.id,
        caption: item.caption,
        image: item.image,
        addedAt: item.addedAt,
        notes: photoNotes,
        reactions: photoReactions,
        marks,
      });
    }
    if (!item.mine && fresh(item.addedAt, seenAt)) {
      photos.push({
        id: item.id,
        caption: item.caption,
        image: item.image,
        name: item.name,
        emojis: item.emojis,
        addedAt: item.addedAt,
        sortAt: item.sortAt,
        marks,
      });
    }
  }
  photos.sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id));
  yours.sort((a, b) => a.addedAt - b.addedAt || a.id.localeCompare(b.id));
  if (photos.length === 0 && yours.length === 0) return null;
  return { photos, notes, reactions, yours };
}

/** A short line for one of your photos: the new notes, the new reactions, or both. */
export function recapHitLine(notes: number, reactions: number): string {
  const parts: string[] = [];
  if (notes > 0) parts.push(recapTally(notes, "note", "notes").label);
  if (reactions > 0) parts.push(recapTally(reactions, "reaction", "reactions").label);
  return parts.join(" · ");
}

export function recapTally(count: number, singular: string, plural: string): { count: number; label: string } {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return { count: n, label: n === 1 ? `new ${singular}` : `new ${plural}` };
}

/** The story the workshop shows when this visit has nothing new of its own. */
export function workshopSources(now: number): RecapSource[] {
  const hour = 60 * 60 * 1000;
  return [
    {
      id: "workshop-roof",
      caption: "The roof, after the flash.",
      image: "/recap/roof.png",
      name: "Mira",
      emojis: ["🌙", "✨", "🎞️"],
      mine: false,
      addedAt: now - 3 * hour,
      sortAt: now - 3 * hour,
      notes: [
        { mine: false, at: now - 2 * hour },
        { mine: false, at: now - 70 * 60 * 1000 },
      ],
      reactions: [
        { mine: false, at: now - 100 * 60 * 1000, emoji: "🌙" },
        { mine: false, at: now - 80 * 60 * 1000, emoji: "💛" },
      ],
    },
    {
      id: "workshop-table",
      caption: "Someone saved us a seat.",
      image: "/recap/table.png",
      name: "Jules",
      emojis: ["🌻", "📷", "💛"],
      mine: false,
      addedAt: now - hour,
      sortAt: now - hour,
      notes: [{ mine: false, at: now - 25 * 60 * 1000 }],
      reactions: [
        { mine: false, at: now - 20 * 60 * 1000, emoji: "🔥" },
        { mine: false, at: now - 12 * 60 * 1000, emoji: "👀" },
      ],
    },
    {
      id: "workshop-mine",
      caption: "This one stayed with you.",
      image: "/recap/roof.png",
      name: "You",
      emojis: ["✨", "✨", "✨"],
      mine: true,
      addedAt: now - 30 * 60 * 1000,
      sortAt: now - 30 * 60 * 1000,
      notes: [
        { mine: false, at: now - 50 * 60 * 1000 },
        { mine: false, at: now - 28 * 60 * 1000 },
        { mine: false, at: now - 14 * 60 * 1000 },
        { mine: true, at: now - 10 * 60 * 1000 },
      ],
      reactions: [
        { mine: false, at: now - 46 * 60 * 1000, emoji: "🌙" },
        { mine: false, at: now - 32 * 60 * 1000, emoji: "💛" },
        { mine: false, at: now - 18 * 60 * 1000, emoji: "🔥" },
        { mine: false, at: now - 11 * 60 * 1000, emoji: "👀" },
        { mine: true, at: now - 8 * 60 * 1000, emoji: "✨" },
      ],
    },
  ];
}

export function workshopDeck(now: number): RecapDeck {
  const deck = buildRecap(workshopSources(now), now - 7 * 24 * 60 * 60 * 1000);
  if (!deck) return { photos: [], notes: 0, reactions: 0, yours: [] };
  return deck;
}

/** Remember `?recap=1` for this tab, and `?recap=0` clears it. The feed itself stays put. */
export function captureRecapWorkshop(): void {
  if (typeof window === "undefined") return;
  try {
    const query = new URLSearchParams(window.location.search);
    if (query.get("recap") === "1") sessionStorage.setItem(RECAP_KEY, "1");
    if (query.get("recap") === "0") sessionStorage.removeItem(RECAP_KEY);
  } catch {
    /* session storage can be blocked */
  }
}

export function recapWorkshopStored(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem(RECAP_KEY) === "1";
  } catch {
    return false;
  }
}

captureRecapWorkshop();
