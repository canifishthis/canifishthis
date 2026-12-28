/**
 * (T2004, Dawson 2026-12-25, q-words-124: "Beside the map, tabs below") A PHONE'S BROWSER HELD SIDEWAYS: the days, the runs and their
 * buttons stand in a panel at the left of the Conditions and Facts maps, not over them; the map is what is right of it. As the facts of a
 * water stand since T1817.
 */
import { createContext, useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { TWO_SIDES_MIN } from "@app/ui";

/** The panel: the narrowest phone's width, so what it holds is drawn as on that phone. */
export const SIDE_PANEL = 320;
/** The least width of a window for two sides by side. */
export const SIDEWAYS_MIN = TWO_SIDES_MIN;

/** Does the map's foot stand beside the map? The website only, in a low window (`useLowWindow`) that is not a desktop's (`tabsRail`). */
export function sidePanelOn(o: { low: boolean; width: number; tabsRail: boolean; browse: boolean; tab: string }): boolean {
  return Platform.select({ web: true, default: false }) && o.low && o.width >= SIDEWAYS_MIN && !o.tabsRail && o.browse && (o.tab === "conditions" || o.tab === "runs");
}

/** What stands over the map (the search field, its list) and what stands beside it are told the width they have; null: the window's. */
export const AreaWidthContext = createContext<number | null>(null);
export function useAreaWidth(): number {
  const window = useWindowDimensions().width;
  return useContext(AreaWidthContext) ?? window;
}

/** Inside the panel: what is over the line of buttons scrolls, and an open key takes its place. */
export const SidePanelContext = createContext(false);
export const useSidePanel = (): boolean => useContext(SidePanelContext);
