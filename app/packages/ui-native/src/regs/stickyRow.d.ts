import type { ViewStyle } from "react-native";
/** (T2014) A row of a scroll that stays at its top once it is reached: `scroll` for the ScrollView (the row's place among its children), `row` for the row. */
export declare const stickyRow: { scroll: (index: number) => { stickyHeaderIndices?: number[] }; row: ViewStyle };
