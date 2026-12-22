/** One result row of search's sheet: select, then go. */
import { useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { MAP_KEY, WATER_STATUS, hitAria, type SalmonDot, type WaterStatus } from "@app/core";
import { Icon } from "../icons";
import { TYPE, wholeWordScale } from "../type";
import { round, type Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { goStop } from "./keys";
import { stopProps } from "./listKeys";

/** A row's status mark: a true circle, the size it always was. */
const CIRCLE = { width: 8, height: 8, borderRadius: round(8) } as const;

/**
 * One result. SELECT, THEN GO (`searchStep`): a tap (or Enter) on the row selects it — the main map frames and lights
 * it — and never navigates. Only the SELECTED water row carries the open action: a › at the row's end, labelled
 * "Open <name>", after the row in the tab order (T48: the eye is gone — a place is shown by its tap, and a water's way
 * out opens it). Two separate controls side by side — never one inside the other, which on the web is a button inside
 * a button and reaches a screen reader as one control with two names. The row announces its state with `aria-pressed`
 * (AGENTS 34).
 *
 * `tone` says what kind of thing the row is: the accent for a water, `palette.place` for a town, which also gets a bar
 * down its edge so the two groups cannot be mistaken for each other at a glance.
 */
export function Hit({ palette, tone, bar, band, name, alias, sub, strongSub, selected, label, onPress,
               goLabel, onGo, status = null, salmon = null, stop, highlight = null }: {
  palette: Palette; tone: string; bar?: boolean;
  /**
   * On the places band. The row takes the band's warm ground, and its secondary line is drawn in the place colour,
   * because the greys do not hold 4.5:1 on the tint.
   */
  band?: boolean; name: string; alias?: string | null;
  sub: string; strongSub?: boolean; selected?: boolean; label: string;
  onPress: () => void;
  /** The selected row's open action (a water's). Absent: the row has none (a place). */
  goLabel?: string; onGo?: () => void;
  /**
   * The water's status (`rowStatus`), a small dot in the colour the map paints it (`palette.waterStatus`), named for a
   * screen reader. Null — not asked: the status index has not loaded, or was refused for another atlas — draws nothing.
   */
  status?: WaterStatus | null;
  /** (T1734) the Salmon view's dots instead, one per answer the map draws the water in ([]: not read yet, none drawn) */
  salmon?: readonly SalmonDot[] | null;
  /** (T456) the walkthrough's water: the row and its open arrow are what its steps ring */
  /** (T858) the row's stop for the web's keyboard (`keyStops`): its element ids; its open action's is `goStop(stop)` */
  stop?: string;
  /**
   * (T858) the web keyboard's highlight, moved by ↓ / ↑ from the field: the row or its open action wears the ring its
   * keyboard focus wears (and the row the wash), so the highlight reads as where the keyboard is. Null on a phone.
   */
  highlight?: "row" | "go" | null;
}) {
  const dots: readonly { colour: string; word: string }[] = salmon
    ? salmon.map((s) => (s === "no_access" ? { colour: palette.waterStatus.no_access, word: MAP_KEY.status.no_access } : { colour: palette.salmon[s], word: MAP_KEY.salmon[s] }))
    : status ? [{ colour: palette.waterStatus[status], word: WATER_STATUS[status].label }] : [];
  const [focus, setFocus] = useState<"row" | "go" | null>(null);
  // (T1418) the name's line, measured: at a large text size the name grows only as far as its longest word fits it
  const [nameWidth, setNameWidth] = useState(0);
  // The ring is for the KEYBOARD. A tap focuses the control too, and a ring left round every row the reader clicked
  // reads as a second, louder selection — so a focus that follows a press is not drawn (what the web calls
  // :focus-visible).
  const pressing = useRef(false);
  const onFocusOf = (which: "row" | "go") => () => {
    if (!pressing.current) setFocus(which);
  };
  const blur = () => { pressing.current = false; setFocus(null); };
  const press = () => { pressing.current = true; setFocus(null); };
  const ring = { outlineWidth: 2, outlineStyle: "solid" as const, outlineColor: tone, outlineOffset: -2 };
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch",
                   borderTopWidth: 1, borderTopColor: palette.line,
                   backgroundColor: band ? palette.placeBand : selected ? palette.wash : palette.card }}>
      {/* The edge bar: a town's colour always, a water's only while it is selected. */}
      <View style={{ width: 4, backgroundColor: bar ? tone : selected ? tone : "transparent" }} />
      <Pressable {...hitProps({ w: 200, h: 50 })} onPress={onPress} accessibilityRole="button"
                 accessibilityLabel={hitAria(label, dots.map((d) => d.word).join(", "))}
                 aria-pressed={!!selected}
                 onPressIn={press}
                 onFocus={onFocusOf("row")} onBlur={blur}
                 {...(stop !== undefined ? stopProps(stop) : null)}
                 style={({ pressed }) => ({
                   flex: 1, minWidth: 0,
                   paddingLeft: 14, paddingRight: 8, paddingTop: 13, paddingBottom: 14, gap: 4,
                   backgroundColor: pressed ? palette.tint : highlight === "row" && !selected && !band ? palette.wash : "transparent",
                   ...(focus === "row" || highlight === "row" ? ring : null),
                 })}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              onLayout={(e) => setNameWidth(e.nativeEvent.layout.width - dots.length * 16)}>
          <Text testID="hit-name" maxFontSizeMultiplier={wholeWordScale(name, 20, nameWidth)}
                style={{ ...TYPE.name, fontSize: 20, lineHeight: 23, color: palette.ink, flexShrink: 1 }}>
            {name}
          </Text>
          {dots.map((d) => <View key={d.word} style={{ ...CIRCLE, backgroundColor: d.colour }} />)}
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
      {/*
        THE OPEN ACTION — the selected water row's only. 44 × 44, the smallest target a thumb reliably hits, outlined in
        the row's tone. Focusable on the web in its own right, with a ring, so a keyboard selects with one stop and opens
        with the next.
      */}
      {selected && onGo && goLabel ? (
        <View style={{ justifyContent: "center", paddingRight: 14, paddingLeft: 4 }}>
          <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onGo} accessibilityRole="button" accessibilityLabel={goLabel}
                     onPressIn={press}
                     onFocus={onFocusOf("go")} onBlur={blur}
                     {...(stop !== undefined ? stopProps(goStop(stop)) : null)}
                     style={({ pressed }) => ({
                       width: 44, height: 44, alignItems: "center", justifyContent: "center",
                       borderWidth: 1.5, borderColor: tone, borderRadius: palette.r.box,
                       backgroundColor: pressed ? tone : palette.card,
                       ...(focus === "go" || highlight === "go" ? { ...ring, outlineColor: palette.ink, outlineOffset: 2 } : null),
                     })}>
            {({ pressed }) => <Icon name="next" colour={pressed ? palette.card : tone} size={24} />}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
