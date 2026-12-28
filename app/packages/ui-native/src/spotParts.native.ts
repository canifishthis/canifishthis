/**
 * (T1423, owner 2026-12-05: "web shouldnt have parking because that is part of spots") THE ONE SWITCH for spots: the
 * phone draws the real spot screens; the shipped web draws `spotParts.web.ts` (the "Get the app" notice, no spot
 * code at all). Chosen by file at bundle time (rule 34a), never by a flag. The store-shots web build resolves THIS file
 * (apps/mobile/metro.config.js) so it can still photograph the phone's spots.
 */
export { AddSpot } from "./add/AddSpot";
export { SpotHost } from "./shell/SpotHost";
export { SpotLinkSheet } from "./spot/SpotLinkSheet";
export { UnfinishedSpot } from "./spot/UnfinishedSpot";
export { SpotsScreen } from "./SpotsScreen";
/** Does this build keep spots (folders, the list, the page)? */
export const SPOTS_HERE = true;
