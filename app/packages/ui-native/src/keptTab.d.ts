/**
 * (T1152) THE TABS THE PAGE CAME WITH. A water's page on the website is built with that water's Facts tab, and what stays true of its Conditions
 * (`LastingConditions`) where it has a gauge, hidden behind the view it opens on (tools/seo `kept`): the same tab, drawn by the app when the site was built. Pressed, it is shown at once in the place the app's
 * own waits for its files, which then takes over. So what a search engine reads behind the tab is what a press shows.
 * A phone's app has no such page: null. Per platform (AGENTS 34a): `keptTab.web.tsx`, `keptTab.native.ts`.
 */
import type { ReactElement } from "react";
import type { ItemId } from "@app/data";
import type { Units } from "@app/core";
import type { Palette } from "./theme";
export type KeptFace = "info" | "conditions";
/** The kept tab of this water, to draw in place of a loading sign; null: not yet (Conditions wait 2 s, so a quick load never flashes), or this page has none, or has it in other colours or units than the app's.
 *  `side`: the half of a wide window it is asked for (T2105): the facts half has no map over it, the map half is never the tab. */
export declare function useKeptTab(face: KeptFace, item: ItemId | null, palette: Palette, units: Units, side?: "facts" | "map"): ReactElement | null;
