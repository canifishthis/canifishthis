/**
 * (T1946) A LIST ROW'S NAME AND ITS VALUE ("Whitefish", "15 a day"): side by side, the value at the right; where the row has no room
 * for the name's longest word beside the value, the value goes UNDER the name. A phone's browser at 200 % page zoom leaves such
 * a row about 70 px: the name fell apart into single letters, or the value was printed over it.
 *
 * Decided by the room alone, with no measuring: the name asks for its longest word (`flexBasis`) and the row wraps.
 */
import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { useCappedScale } from "./textScale";
import { SPACE } from "./theme";

/** a letter's width as a share of the text size: a little more than the body face's own, so the word surely fits */
const EM = 0.55;

/** The room the longest word of `name` needs at `fontSize`, px. */
export const longestWordWidth = (name: string, fontSize: number, scale: number): number =>
  Math.ceil(Math.max(...name.split(/\s+/).map((w) => w.length)) * EM * fontSize * scale);

/** the window's width, px, under which a label and its value never stand side by side: a phone's browser at 200 % page zoom is 160 to 215 px */
const NARROW_WINDOW = 280;

/** Is the window that narrow? For the rows whose value may wrap inside itself and so can't use `NameValue`. */
export const useNarrowWindow = (): boolean => {
  const { width } = useWindowDimensions();
  return width > 0 && width < NARROW_WINDOW; // 0: a page built with no window (the website's build), its width not known yet
};

/** a letter's share of the text size as these faces draw it (measured 0.44 to 0.46): `EM` leaves more room, and would stack a row that fits */
const DRAWN_EM = 0.47;
/** (T2120) Do a name on one line (at most half of `row`) and the widest unbroken piece of its value ("hatchery only" holds together) stand side
 *  by side in `room` px? For a value that wraps inside itself, whose longest piece was printed over the name. */
export function nameAndValueFit(name: string, value: string, fontSize: number, scale: number, room: number, row: number): boolean {
  const w = (t: string) => t.length * DRAWN_EM * fontSize * scale;
  return Math.min(w(name), row / 2) + Math.max(...value.split(/[ \n]+/).map(w)) <= room;
}

export function NameValue({ name, fontSize, value, gap, children }: {
  /** the name as printed in `children` */
  name: string;
  /** the size `children` prints the name at */
  fontSize: number;
  /** what stands at the right, or under; null: the name alone */
  value: ReactNode;
  /** the room between the two, px */
  gap: number;
  /** the name and what stands under it */
  children: ReactNode;
}) {
  const scale = useCappedScale();
  return (
    <View testID="name-value" style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: gap, rowGap: SPACE.s1 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: longestWordWidth(name, fontSize, scale) }}>{children}</View>
      {value && <View style={{ flexShrink: 1 }}>{value}</View>}
    </View>
  );
}
