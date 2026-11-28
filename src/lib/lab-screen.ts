import type { LabState } from "./types";

/**
 * The lab home is one display of how many photos are ready, not a list of cards.
 * Darkroom keeps the list: photos still waiting, photos ready to develop, and
 * prints already developed, so each one can still be handled on its own.
 * When nothing is ready, the home says those prints are in the darkroom.
 */
export function labScreenShows(state: LabState, screen: "select" | "darkroom"): boolean {
  if (screen === "select") return false;
  return state === "developing" || state === "sealed" || state === "ready" || state === "developed";
}

/** The line under "Nothing to develop." A finished bath is still in the darkroom. */
export function labHomeEmpty(developedWaiting: number): string {
  const n = Math.max(0, Math.floor(developedWaiting));
  if (n === 1) return "A print you already developed is in the darkroom. Keep it or delete it there.";
  if (n > 1) return "Prints you already developed are in the darkroom. Keep or delete them there.";
  return "When a photo is ready, it shows up here as one frame.";
}

export function readyLabel(count: number): string {
  const n = Math.max(0, Math.floor(count));
  return n === 1 ? "1 ready" : `${n} ready`;
}
