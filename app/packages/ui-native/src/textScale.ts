/**
 * (T40) The OS text size as a capped Text sees it: `PixelRatio.getFontScale()` (1 = the default; iOS and Android reach
 * past 3), held to [1, CAPPED_SCALE]. For the layout around the water's header — the rows whose height or line count is
 * set in one-scale pixels (the name's two lines, the place label's two-line slot), so they grow with the text they hold.
 *
 * Read on every render; `useWindowDimensions` re-renders the caller when the OS text size changes (react-native emits a
 * Dimensions change carrying the new fontScale; the web, a resize).
 */
import { PixelRatio, useWindowDimensions } from "react-native";
import { CAPPED_SCALE, LABEL_SCALE } from "./type";

export function useCappedScale(): number {
  return useScaleUpTo(CAPPED_SCALE);
}

/** (T1201) the same, held to another cap: a fixed-size control's label reads `useScaleUpTo(LABEL_SCALE)` to size its control */
export function useScaleUpTo(cap: number): number {
  useWindowDimensions();
  return Math.min(Math.max(PixelRatio.getFontScale() || 1, 1), cap);
}

/** the narrowest window, in points at the default text size, whose card holds three short words in a row (a 320 pt phone's does) */
const SHORT_WORDS = 310;
/** the same for a day's row: its bars, its word with a number under it, and its clarity. At 320 pt the word ran under the drop */
export const THREE_COLUMNS = 350;
/** (T2196) Too little room for a row's words side by side: text past what a label follows, or a narrow window for the text in it. What doesn't fit goes under. */
export function useStackedRows(room = SHORT_WORDS): boolean {
  const { width } = useWindowDimensions(), scale = useCappedScale();
  return scale > LABEL_SCALE || (width > 0 && width / scale < room);
}
