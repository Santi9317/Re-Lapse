/**
 * The Shoot counter is the literal "400 · " plus a frame count.
 * 400 is Disposable 400: the print in disposable.ts, and the RE-LAPSE 400
 * stock line on a profile. It is not a remaining-frame count.
 * The second number is frames this camera has sent. Shoot stores it in
 * localStorage under FRAME_COUNT_KEY and adds one only after sendPhoto
 * succeeds, for a shutter shot or a loaded frame.
 */
export const FILM_MARK = "400";
export const FRAME_COUNT_KEY = "relapse.frames";

export function formatShootCounter(frames: number): string {
  return `${FILM_MARK} · ${String(frames).padStart(2, "0")}`;
}

export const COUNTER_STOCK_LINE =
  "400 is Disposable 400, the print this camera makes. A profile photo labels that stock RE-LAPSE 400. The 400 does not change, and this roll does not run out.";

export const COUNTER_FRAMES_LINE =
  "The number after the dot is how many frames this camera has sent. It stays on this camera, starts at 00, and goes up by one when a picture is sent on, from the shutter or from a frame you load. A picture that does not send is not counted.";
