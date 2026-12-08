/**
 * (T367, owner 2026-11-04: "a drop down is better for the days") THE HORIZON CONTROL of the panel's header: one joined strip
 * (`CornerStrip`) of Now · <the forecast day> ▾. Ten dated chips in a row outgrew the width; the middle segment says "Forecast" (or
 * the day chosen, filled) and opens the forecast days under the strip, in one scrolling row. (owner 2026-11-04: closing on a pick
 * made stepping through the days clunky) The list STAYS OPEN after a pick — the day lights, the map repaints — and closes on the
 * middle segment again, or on Now. The chips are `horizonChips` (@app/ui): Now .. +7, the days the foot's tiles have (T1189: Change
 * is dropped for now), so every control lists the same days and sets ONE horizon state.
 */
import { useState } from "react";
import { PixelRatio, ScrollView, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { HORIZON_PICK } from "@app/core";
import { useBackLayer, type Horizon, type HorizonChipVM } from "@app/ui";
import { CornerStrip, type CornerSegment } from "./CornerStrip";
import { useCoachTarget } from "./CoachMarks";
import { hitProps } from "./regs/hit";
import { SwipeShield } from "./ViewSwipe";
import { LABEL_SCALE, TYPE, labelMinWidth } from "./type";
import type { Palette } from "./theme";

const DAY_HIT = hitProps({ w: 52, h: 34 });

export function HorizonPicker({ palette, chips, onPick, testID, coach, cellHeight }: {
  palette: Palette; chips: readonly HorizonChipVM[]; onPick: (d: Horizon) => void; testID: string; coach?: string;
  /** (T1212) on the map's top row: `MAP_CELL`, 44 px like the rail (the panel's header keeps its 33 px strip) */
  cellHeight?: number;
}) {
  const [open, setOpen] = useState(false);
  // (T456) a walkthrough's ring goes round the strip AND the days it opens, so the card beside it never covers the days
  const ring = useCoachTarget(coach);
  // the open day list is a layer: back closes it first
  useBackLayer(open, () => setOpen(false));
  const days = chips.filter((c) => c.day !== 0);
  const lit = days.find((c) => c.on) ?? null;
  const seg = (h: HorizonChipVM): CornerSegment => ({
    key: String(h.day), chip: h.chip, label: h.label, on: h.on,
    onPress: () => { setOpen(false); onPick(h.day); },
  });
  const now = chips.find((c) => c.day === 0);
  // (T1304) THE MIDDLE SEGMENT HOLDS ITS WIDEST WORDS ("Forecast", or any day's name), so picking a day never moves the segments after it
  // (it said "Forecast", then "Wed 5": the strip changed width on every pick). The padding and the chevron are the segment's own.
  const scale = Math.min(PixelRatio.getFontScale(), LABEL_SCALE);
  const middleMin = Math.max(...[HORIZON_PICK.forecast, ...days.map((d) => d.chip)].map((t) => labelMinWidth(t, TYPE.micro, scale, 20 + 5 + 16, 0.62)));
  const segments: CornerSegment[] = [
    ...(now ? [seg(now)] : []),
    ...(days.length ? [{
      key: "days", chip: lit ? lit.chip : HORIZON_PICK.forecast, on: !!lit, expanded: open, minWidth: middleMin,
      label: lit ? lit.label : HORIZON_PICK.open,
      trail: open ? "collapse" as const : "expand" as const, onPress: () => setOpen((o) => !o),
    }] : []),
  ];
  return (
    <View ref={ring} collapsable={false} style={{ alignItems: "flex-start", gap: 6, maxWidth: "100%" }} pointerEvents="box-none">
      <CornerStrip palette={palette} testID={testID} segments={segments} cellHeight={cellHeight} />
      {/* (T367, owner 2026-11-04: "big shift here") ONE ROW of days under the strip, as wide as the strip, scrolling
          sideways — the three-row grid pushed the page down and pulled the heading beside it off its line */}
      {/* (T1427) inside a water's view swipe (the Conditions body) a sideways drag on the row is the row's own scroll */}
      {open && (
        <SwipeShield style={{ alignSelf: "stretch" }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: "stretch", flexGrow: 0 }}
                    contentContainerStyle={{ gap: 4 }}>
        <View testID={`${testID}-list`} accessibilityRole="menu" accessibilityLabel={HORIZON_PICK.list}
              style={{ flexDirection: "row", gap: 4 }}>
          {days.map((d) => (
            <Pressable key={String(d.day)} testID={`${testID}-day-${d.day}`} onPress={() => onPick(d.day)}
                       accessibilityRole="menuitem" accessibilityLabel={d.label} aria-selected={d.on} {...DAY_HIT}>
              <View style={{ width: 58, paddingVertical: 6, alignItems: "center", borderRadius: palette.r.pill,
                             borderWidth: 1, borderColor: d.on ? palette.accent : palette.line2,
                             backgroundColor: d.on ? palette.accent : palette.card }}>
                <Text style={{ ...TYPE.micro, fontSize: 13, lineHeight: 17, fontWeight: "600",
                               color: d.on ? palette.onAccent : palette.ink }}>{d.chip}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        </ScrollView>
        </SwipeShield>
      )}
    </View>
  );
}
