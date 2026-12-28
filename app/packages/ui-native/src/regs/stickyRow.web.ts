import type { ViewStyle } from "react-native";

/** (T2014) A row of a scroll that stays at its top once it is reached. The browser's own `sticky`: react-native-web's `stickyHeaderIndices` gives every
 *  child a new key, so a turned phone lost the folds the reader had opened. */
export const stickyRow = {
  scroll: (_index: number): { stickyHeaderIndices?: number[] } => ({}),
  row: { position: "sticky", top: 0, zIndex: 2 } as unknown as ViewStyle,
};
