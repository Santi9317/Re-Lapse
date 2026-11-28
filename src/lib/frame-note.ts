/** One line on the back of a frame. */
export const FRAME_NOTE_LIMIT = 80;

/** A signed note keeps one of these handwriting faces. */
export const NOTE_HANDS = ["caveat", "patrick", "kalam"] as const;

export type NoteHand = (typeof NOTE_HANDS)[number];

export function noteHand(value: unknown): NoteHand {
  return NOTE_HANDS.find((hand) => hand === value) ?? "caveat";
}

/** Picked once, when the note is signed, so the face stays put. */
export function pickNoteHand(): NoteHand {
  const index = Math.floor(Math.random() * NOTE_HANDS.length);
  return NOTE_HANDS[index] ?? "caveat";
}

/** The back of a photo opens only for the person who shot it. */
export function photoBackOpens(mine: boolean): boolean {
  return mine;
}

/**
 * A feed frame that has been on screen comes back as the photo once it has left.
 * A frame that has not been seen yet stays as it is, and so does one still in view.
 */
export function photoReturnsToFront(input: {
  feed: boolean;
  wasVisible: boolean;
  intersecting: boolean;
}): boolean {
  return input.feed && input.wasVisible && !input.intersecting;
}
