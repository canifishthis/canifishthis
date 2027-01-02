/** One result row of search's sheet: select, then go. */
import { useRef, useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SEARCH_BAR, hitAria, type SalmonDot, type SalmonMapStatus, type WaterStatus } from "@app/core";
import { dotWord } from "@app/ui";
import { Button } from "../Button";
import { TYPE, wholeWordScale } from "../type";
import { round, SPACE, type Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { goStop } from "./keys";
import { stopProps } from "./listKeys";

/**
 * One result. SELECT, THEN GO (`searchStep`): a tap (or Enter) on the row selects it — the main map frames and lights
 * it. (T2100, owner 2026-12-28 "B: Tap twice") A tap on the SELECTED water row opens it, and so does the button "Open" it
 * carries at its end, after the row in the tab order (T48: the eye is gone — a place is shown by its tap). Two separate
 * controls side by side — never one inside the other, which on the web is a button inside
 * a button and reaches a screen reader as one control with two names. The row announces its state with `aria-pressed`
 * (AGENTS 34); picked, it is called by the water's name and the button "Open …", so no two neighbours have one name (T2100).
 *
 * `tone` says what kind of thing the row is: the accent for a water, `palette.place` for a town, which also gets a bar
 * down its edge so the two groups cannot be mistaken for each other at a glance.
 */
export function Hit({ palette, tone, bar, band, name, said = name, alias, sub, strongSub, selected, label, onPress,
               goLabel, onGo, under = false, status = null, salmon = null, day = null, stop, highlight = null }: {
  palette: Palette; tone: string; bar?: boolean;
  /**
   * On the places band. The row takes the band's warm ground, and its secondary line is drawn in the place colour,
   * because the greys do not hold 4.5:1 on the tint.
   */
  band?: boolean; name: string;
  /** The name aloud, with its place where another water has it too. */
  said?: string; alias?: string | null;
  sub: string; strongSub?: boolean; selected?: boolean; label: string;
  /** (T2200) one lake listed under its group: set in, and smaller than the group's name */
  under?: boolean;
  onPress: (e: GestureResponderEvent) => void;
  /** The selected row's open action (a water's). Absent: the row has none (a place). */
  goLabel?: string; onGo?: () => void;
  /**
   * The water's status (`rowStatus`), a small dot in the colour the map paints it (`palette.waterStatus`), (T2100, owner
   * 2026-12-28 "A: Word per row") with the map key's own word beside it. Null — not asked: the status index has not loaded, or was refused for another atlas — draws nothing.
   */
  status?: WaterStatus | null;
  /** (T1734) the Salmon view's dots instead, one per answer the map draws the water in ([]: not read yet, none drawn) */
  salmon?: readonly SalmonDot[] | null;
  /** (T2100) the day the dots are for when another than today is picked (null: today): what their words may say (`dotWord`) */
  day?: Date | null;
  /** (T858) the row's stop for the web's keyboard (`keyStops`): its element ids; its open action's is `goStop(stop)` */
  stop?: string;
  /**
   * (T858) the web keyboard's highlight, moved by ↓ / ↑ from the field: the row or its open action wears the ring its
   * keyboard focus wears (and the row the wash), so the highlight reads as where the keyboard is. Null on a phone.
   */
  highlight?: "row" | "go" | null;
}) {
  const dots: readonly { colour: string; word: string | null }[] = (salmon ?? (status ? [status] : [])).map((s) =>
    ({ colour: salmon && s !== "no_access" ? palette.salmon[s as SalmonMapStatus] : palette.waterStatus[s as WaterStatus],
       word: dotWord(s, salmon !== null, day) }));
  const opens = !!(selected && onGo && goLabel);
  const [focus, setFocus] = useState(false);
  // (T1418) the name's line, measured: at a large text size the name grows only as far as its longest word fits it
  const [rowWidth, setRowWidth] = useState(0);
  // The ring is for the KEYBOARD. A tap focuses the control too, and a ring left round every row the reader clicked
  // reads as a second, louder selection — so a focus that follows a press is not drawn (what the web calls
  // :focus-visible).
  const pressing = useRef(false);
  const blur = () => { pressing.current = false; setFocus(false); };
  const press = () => { pressing.current = true; setFocus(false); };
  const ring = { outlineWidth: 2, outlineStyle: "solid" as const, outlineColor: tone, outlineOffset: -2 };
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch",
                   borderTopWidth: 1, borderTopColor: palette.line,
                   backgroundColor: band ? palette.placeBand : selected ? palette.wash : palette.card }}>
      {/* The edge bar: a town's colour always, a water's only while it is selected. */}
      <View style={{ width: BAR, backgroundColor: bar ? tone : selected ? tone : "transparent" }} />
      <Pressable {...hitProps({ w: 200, h: 50 })} onPress={opens ? onGo : onPress} accessibilityRole="button"
                 accessibilityLabel={hitAria(opens ? said : label, dots.flatMap((d) => d.word ?? []).join(", "))}
                 aria-pressed={!!selected}
                 onPressIn={press}
                 onFocus={() => { if (!pressing.current) setFocus(true); }} onBlur={blur}
                 {...(stop !== undefined ? stopProps(stop) : null)}
                 style={({ pressed }) => ({
                   flex: 1, minWidth: 0,
                   paddingLeft: 14, paddingRight: 8, paddingTop: 13, paddingBottom: 14, gap: 4,
                   ...(under ? { paddingLeft: UNDER - BAR, paddingTop: SPACE.s3, paddingBottom: SPACE.s3 } : null),
                   backgroundColor: pressed ? palette.tint : highlight === "row" && !selected && !band ? palette.wash : "transparent",
                   ...(focus || highlight === "row" ? ring : null),
                 })}>
        {/* a word that does not fit beside the name goes under it, its dot with it */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3, rowGap: SPACE.s1 }}
              onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
          <Text testID="hit-name" maxFontSizeMultiplier={wholeWordScale(name, 20, rowWidth)}
                style={{ ...(under ? TYPE.bodyStrong : { ...TYPE.name, fontSize: 20, lineHeight: 23 }), color: palette.ink, flexShrink: 1 }}>
            {name}
          </Text>
          {dots.map((d, at) => (
            <View key={at} testID="hit-dot" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
              <View style={{ ...CIRCLE, backgroundColor: d.colour }} />
              {d.word !== null && <Text style={{ ...TYPE.small, color: palette.ink, flexShrink: 1 }}>{d.word}</Text>}
            </View>
          ))}
        </View>
        {/* The alias line. Without it a matched alias looks like the wrong water. */}
        {alias ? (
          <Text style={{ ...TYPE.small, color: band ? palette.place : palette.faint, fontStyle: "italic" }}>
            {alias}
          </Text>
        ) : null}
        <Text style={{ ...(strongSub ? TYPE.bodyStrong : TYPE.small), fontSize: 13,
                       color: band ? palette.place : palette.sub }}>{sub}</Text>
      </Pressable>
      {/* THE OPEN ACTION — the selected water row's only: a keyboard selects with one stop and opens with the next. */}
      {opens ? (
        <View style={{ justifyContent: "center", paddingRight: 14, paddingLeft: 4 }}>
          <Button palette={palette} testID="search-open" label={SEARCH_BAR.go} a11yLabel={goLabel} onPress={onGo} grow={false}
                  nativeID={stop !== undefined ? stopProps(goStop(stop)).nativeID : undefined}
                  style={{ minHeight: 44, paddingVertical: SPACE.s3, paddingHorizontal: SPACE.s4,
                           ...(highlight === "go" ? { ...ring, outlineColor: palette.ink, outlineOffset: 2 } : null) }} />
        </View>
      ) : null}
    </View>
  );
}

/** The bar down a row's edge, and how far in a group's lakes and its "Show all" line stand. */
const BAR = 4;
export const UNDER = 36;
/** A row's status mark: a true circle. */
const CIRCLE = { width: 10, height: 10, borderRadius: round(10) } as const;
