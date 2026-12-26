/**
 * T45 — THE LAYOUT CLASS: how much room a screen has, as one of three words, so a component arranges itself for a phone,
 * a tablet or a desktop window without ever reading the window (owner 2026-10-21: "we are mobile focused but we want to
 * make a decent desktop experience too").
 *
 *   phone    below `LAYOUT_BREAKPOINTS.tablet` — THE DESIGN: every phone screen is drawn as it always was
 *   tablet   from `tablet` (900): a reading column instead of one phone column stretched across the frame
 *   desktop  from `desktop` (1280): room for a side column beside the page as well
 *
 * WHERE THE WIDTH COMES FROM: the app shell (apps/mobile App.tsx) provides the window's width through
 * `LayoutWidthContext` (react-native's `useWindowDimensions`, the platform glue — this package may not import
 * react-native). Components call `useLayoutClass()` or take the class as a prop; none reads the window itself. No
 * provider (a screen mounted alone in a test) is a phone: the design, never a guess at a wide screen.
 */
import { createContext, useContext } from "react";

export type LayoutClass = "phone" | "tablet" | "desktop";

/** The breakpoint tokens: the window's width (px) at which each wider class starts. */
export const LAYOUT_BREAKPOINTS = { tablet: 900, desktop: 1280 } as const;

/** The class for a window this wide; no width (null, 0, NaN: not measured) is a phone. */
export function layoutClassFor(width: number | null | undefined): LayoutClass {
  if (!width || !(width > 0)) return "phone";
  return width >= LAYOUT_BREAKPOINTS.desktop ? "desktop" : width >= LAYOUT_BREAKPOINTS.tablet ? "tablet" : "phone";
}

/** The window's width, provided once by the app shell (null: not provided — a phone). */
export const LayoutWidthContext = createContext<number | null>(null);

/** The layout class of the window the app is drawn in (re-renders on a resize the shell reports). */
export function useLayoutClass(): LayoutClass {
  return layoutClassFor(useContext(LayoutWidthContext));
}

/**
 * THE WINDOW'S OWN WIDTH, under a pane that provides its own `LayoutWidthContext` (a desktop water's card and map, side by
 * side: `shell/DeskSplit`). A pane arranges its content by its own room (`useLayoutClass`); what belongs to the WINDOW
 * (where a sheet opens, the header's ground, the day popover) reads `useWindowClass`. No pane: the layout width.
 */
export const WindowWidthContext = createContext<number | null>(null);

/** The layout class of the whole window, whatever pane this is drawn in. */
export function useWindowClass(): LayoutClass {
  const windowWidth = useContext(WindowWidthContext);
  const layoutWidth = useContext(LayoutWidthContext);
  return layoutClassFor(windowWidth ?? layoutWidth);
}

/** (T1687) A window too low for a bar under a map to leave the map room: a phone browser held sideways (360 to 430 px). */
export const LOW_WINDOW_H = 480;
/** Is the window that low? A height not measured yet (0) is not. */
export function lowWindow(height: number): boolean {
  return height > 0 && height < LOW_WINDOW_H;
}

/** (T2024) The least width for two sides by side: 320 px each, the narrowest phone. */
export const TWO_SIDES_MIN = 640;
/**
 * (T2024) ONE RULE FOR A PAGE WITH A MAP, whatever holds the window (a phone held sideways, a tablet, a low computer window): text and map
 * stand side by side from `tablet` (900) wide ("wide"), and from 640 wide where the window is wider than it is tall ("sideways"); else one above
 * the other. `inPane`: a pane of a computer's page, which has two sides already.
 */
export type TwoSides = "wide" | "sideways" | null;
export function twoSides(width: number, windowHeight: number, inPane = false): TwoSides {
  if (layoutClassFor(width) !== "phone") return "wide";
  return !inPane && width >= TWO_SIDES_MIN && windowHeight > 0 && width > windowHeight ? "sideways" : null;
}

/**
 * (T839) WHERE THE FOUR TABS ARE DRAWN: at `desktop` they are a left navigation rail and the bottom bar is not drawn; on
 * a phone or a tablet they are the bottom bar, as ever. Whether they are drawn AT ALL is still `bottomBarShown` (route.ts):
 * the rail follows the bar's rule, so regs mode (a water's page) and the add-a-spot flow have neither.
 */
export function tabsAsRail(layout: LayoutClass): boolean {
  return layout === "desktop";
}
