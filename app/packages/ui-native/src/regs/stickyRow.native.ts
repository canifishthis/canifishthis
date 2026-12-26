import type { ViewStyle } from "react-native";

/** (T2014) A row of a scroll that stays at its top once it is reached: the phone's own sticky header, by its place among the scroll's children. */
export const stickyRow = {
  scroll: (index: number): { stickyHeaderIndices?: number[] } => ({ stickyHeaderIndices: [index] }),
  row: {} as ViewStyle,
};
