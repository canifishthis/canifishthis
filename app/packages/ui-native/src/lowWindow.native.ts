import { useWindowDimensions } from "react-native";
import { lowWindow } from "@app/ui";

/** (T1687) Is the window too low for a bar under a map (`lowWindow`)? */
export function useLowWindow(): boolean {
  return lowWindow(usePageHeight());
}
export function usePageHeight(): number {
  return useWindowDimensions().height;
}
