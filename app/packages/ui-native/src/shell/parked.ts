/**
 * (T2149) THE COLOURINGS EACH TAB'S MAP DRAWS NOTHING OF, whose labels a phone keeps on the map for the way back
 * (`MapProps.parked`): the tab you left is coloured the moment you are back, with no section labelled again.
 *
 * Each list is only what no layer that tab shows ever reads: `app/tools/parked-channels.test.ts` composes every tab's looks
 * and fails on a colouring named here that one of them draws. A new channel goes into the lists of the tabs that do not
 * draw it. Behind My Spots and More the map stands in the Rules look, so those two park what that look does not read.
 */
import type { Channel } from "@app/map";
import type { BrowseTab } from "@app/ui";

export const PARKED: Readonly<Record<BrowseTab, readonly Channel[]>> = {
  map: ["standing", "known", "temp", "runs"],
  conditions: ["temp", "salmon", "bank", "half", "method", "issue", "runs"],
  runs: ["standing", "known", "temp", "salmon", "bank", "half", "method", "issue"],
  spots: ["standing", "known", "temp", "runs"],
  more: ["standing", "known", "temp", "runs"],
};
export const NONE_PARKED: readonly Channel[] = [];
