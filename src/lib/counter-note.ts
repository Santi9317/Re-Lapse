/**
 * The Shoot counter is the literal "400 · " plus a frame count.
 * 400 is the Disposable 400 stock. The second number is this camera's
 * lifetime shot count, stored under FRAME_COUNT_KEY.
 */
export const FILM_MARK = "400";
export const FRAME_COUNT_KEY = "relapse.frames";

export function formatShootCounter(frames: number): string {
  return `${FILM_MARK} · ${String(frames).padStart(2, "0")}`;
}

export const COUNTER_STOCK_LINE = "This is the Disposable 400. The roll never runs out.";

export const COUNTER_FRAMES_LINE =
  "The number after the dot is how many shots this camera has taken in its lifetime.";
