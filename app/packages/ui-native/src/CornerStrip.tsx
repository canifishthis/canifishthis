/**
 * THE MAP CORNER'S ONE CONTROL SHAPE (refinement pass; T213): a joined segmented strip — a single card with hairline
 * dividers — for one choice of day. Conditions draws its forecast horizons with it, the Map tab its day (Today ·
 * Tomorrow · a calendar segment), in the same top-left corner, so the two maps choose a day the same way. The chosen
 * segment is FILLED, not merely tinted: it repaints the whole map, so which one is on has to read from the corner of an
 * eye. Each segment is a 44 × 44 press (`hitProps`).
 */
import { LoadingState } from "./LoadingState";
import { View } from "react-native";
import { GEOMETRY as MAP_GEOMETRY } from "@app/map/geometry";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useCoachTarget } from "./CoachMarks";
import { hitProps } from "./regs/hit";
import { Icon, type IconName } from "./icons";
import { SwitchFish, type SwitchFishKind } from "./SwitchFish";
import { LABEL_SCALE, TYPE } from "./type";
import type { Palette } from "./theme";
import { radioKeyProps } from "./radioKeys";

/** a segment: at least 46 wide and 33 tall by its style (8 + 17 + 8), grown to 44 × 44 to the touch */
/** (T1212, owner 2026-11-26 option A "Tidy") the map's top-row cell: 42 inside the 1 px edge, a 44 px control like the rail's */
export const MAP_CELL = MAP_GEOMETRY.dayChip - 2;
const SEGMENT_HIT = hitProps({ w: 44, h: 33 });
/** a segment's side padding: 10, or `TIGHT_PAD` in a `tight` strip (T1401: the Conditions picker beside the Key chip on a 360 px phone) */
export const SEGMENT_PAD = 10;
export const TIGHT_PAD = 4;   // (T1408) was 6: with the real face (Archivo) the picker was 200 px at 320 and the chip did not fit beside it; the cells keep their 44 px least
/** the least width of a segment */
export const SEGMENT_MIN = 44;

export interface CornerSegment {
  readonly key: string;
  /** (T1189) the segment's own test id, spelt whole where a driver (the test bed) looks it up by id: absent, `<strip id>-<key>` */
  readonly testID?: string;
  readonly chip: string;
  /** said aloud */
  readonly label: string;
  readonly on: boolean;
  /** (T130) a second, greyed line: a day this segment does not answer */
  readonly note?: string;
  readonly icon?: IconName;
  /** (T1428) a painted fish instead of an icon: the Game fish | Salmon switch (`SwitchFish`) */
  readonly fish?: SwitchFishKind;
  /** (T367) an icon AFTER the words: the day picker's chevron */
  readonly trail?: IconName;
  /** (T367) it opens a list: `aria-expanded` */
  readonly expanded?: boolean;
  /** a MODE, not a day: set off from the days by a heavier divider (Conditions' Change) */
  readonly mode?: boolean;
  /** (T1304) a width the segment never goes under: a segment whose words change (the day picked) holds its widest, so nothing after it moves */
  readonly minWidth?: number;
  /** false: shown, refused (`aria-disabled`) */
  readonly enabled?: boolean;
  readonly onPress: () => void;
  /** (radio strips) the choice is loading: `aria-busy`, and (T257) the fish turns in its icon's place */
  readonly busy?: boolean;
}

export function CornerStrip({ palette, segments, testID, label, radio = false, coach, cellHeight, tight = false }: {
  palette: Palette; segments: readonly CornerSegment[]; testID: string; label?: string;
  /** (T1401) narrower side padding (`TIGHT_PAD`), for a strip that shares the foot line with the Key chip */
  tight?: boolean;
  /**
   * (T1212) a segment's least height inside the strip's 1 px edge: `MAP_CELL` makes the strip 44 px, the rail's buttons'
   * height, so the map's top row is one line (the day or the horizons, level with locate). Absent: the 33 px strip.
   */
  cellHeight?: number;
  /** one choice of several (Standard / Salmon): a radiogroup of radios, `aria-checked` not `aria-pressed` */
  radio?: boolean;
  /** (T257) the key the first-run tour points at this strip by (`useCoachTarget`) */
  coach?: string;
}) {
  const target = useCoachTarget(coach);
  return (
    <View ref={target} collapsable={false} testID={testID} accessibilityLabel={label} accessibilityRole={radio ? "radiogroup" : undefined} {...(radio ? radioKeyProps() : {})}
          style={{ flexDirection: "row", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2,
                   borderRadius: palette.r.pill, overflow: "hidden", ...palette.lift }}>
      {segments.map((h, i) => {
        const enabled = h.enabled !== false;
        const ink = h.on ? palette.onAccent : h.note || !enabled ? palette.sub : palette.ink;
        return (
          <Pressable key={h.key} testID={h.testID ?? `${testID}-${h.key}`} onPress={h.onPress} disabled={!enabled}
                     accessibilityRole={radio ? "radio" : "button"} accessibilityLabel={h.label} aria-disabled={!enabled}
                     aria-busy={h.busy} {...(h.expanded !== undefined ? { "aria-expanded": h.expanded } : {})}
                     {...(radio ? { "aria-checked": h.on } : { "aria-pressed": h.on })} {...SEGMENT_HIT}>
            <View style={{ minWidth: Math.max(SEGMENT_MIN, h.minWidth ?? 0), minHeight: cellHeight, paddingVertical: h.note ? 4 : 8, paddingHorizontal: tight ? TIGHT_PAD : SEGMENT_PAD, flexDirection: "row",
                           gap: 5, alignItems: "center", justifyContent: "center",
                           backgroundColor: h.on ? palette.accent : palette.card, opacity: enabled ? 1 : 0.45,
                           borderLeftWidth: i ? (h.mode ? 2 : 1) : 0, borderLeftColor: h.mode ? palette.ink : palette.line2 }}>
              {h.busy ? <LoadingState palette={palette} size={h.chip ? 15 : 17} colour={ink} />
                : h.fish ? <SwitchFish kind={h.fish} testID={`${h.testID ?? `${testID}-${h.key}`}-fish`} />
                : h.icon && <Icon name={h.icon} colour={ink} size={h.chip ? 15 : 17} />}
              <View style={{ alignItems: "center" }}>
                {h.chip ? (
                  <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.micro, fontSize: 13, lineHeight: h.note ? 14 : 17, fontWeight: "600", color: ink }}>
                    {h.chip}
                  </Text>
                ) : null}
                {h.note && (
                  <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.micro, lineHeight: 15, letterSpacing: 0, color: palette.sub }}>
                    {h.note}
                  </Text>
                )}
              </View>
              {h.trail && <Icon name={h.trail} colour={ink} size={16} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
