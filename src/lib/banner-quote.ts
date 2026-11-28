import type { MainTab } from "./refresh";

/** Page header on Lab, Feed, Keepsakes, and You. Shoot has no header; its viewfinder mark calls the same opener. */
export function bannerOpensQuote(tab: MainTab): tab is Exclude<MainTab, "shoot"> {
  return tab !== "shoot";
}
