import type { LabState } from "./types";

/**
 * The lab home is one display of how many photos are ready, not a list of cards.
 * Photos ready to develop stay on that home. Darkroom keeps the countdown and
 * sealed timecapsule frames. A bath that has not been swiped is not filed there.
 */
export function labScreenShows(state: LabState, screen: "select" | "darkroom"): boolean {
  if (screen === "select") return false;
  return state === "developing" || state === "sealed";
}

/** The line under "Nothing to develop." Ready prints stay on this tab. */
export function labHomeEmpty(developedWaiting: number): string {
  const n = Math.max(0, Math.floor(developedWaiting));
  if (n === 1) return "A print you developed is still here. Open Ready to Develop and swipe it.";
  if (n > 1) return "Prints you developed are still here. Open Ready to Develop and swipe them.";
  return "When a photo is ready, it shows up here as one frame.";
}

/**
 * Baths still only on this screen when the lab tab closes.
 * Those frames were not swiped, so the next visit develops them again.
 */
export function unswipedBaths(ids: readonly string[], swiped: { has(id: string): boolean }): string[] {
  return ids.filter((id) => id.length > 0 && !swiped.has(id));
}

export function readyLabel(count: number): string {
  const n = Math.max(0, Math.floor(count));
  return n === 1 ? "1 ready" : `${n} ready`;
}
