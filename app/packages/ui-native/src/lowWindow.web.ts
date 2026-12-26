import { useWindowDimensions } from "react-native";
import { lowWindow } from "@app/ui";

/** (T1687) Is the window too low for a bar under a map (`lowWindow`)? `useWindowDimensions` is the visual viewport on the web: a phone's keyboard makes an
 *  upright window as low as a sideways one, and the search field shrank under the reader's typing. The page's own height does not change. */
export function useLowWindow(): boolean {
  return lowWindow(usePageHeight());
}
export function usePageHeight(): number {
  useWindowDimensions();   // a turned phone, a resized window: asked again
  return typeof document !== "undefined" ? document.documentElement.clientHeight : 0;   // no window yet: the website build draws the page in Node
}
