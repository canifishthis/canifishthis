/**
 * T23 — the Regulations page's header (prototype regs v38 `hdr`, `placeRow`, `placeGo`, `fitLabel`; tokens.md §5
 * "RegsHeader"): the water's name, the date pill (status dot, "Today ▾" / weekday over the date), the part's place
 * label on two lines, and the four tabs (no Map or Parts button: owner call 3, T71 / T150). Fixed above the page's one scroll — never inside it
 * (header-one-shape).
 *
 * Draws `HeaderVM` (core header.ts) and nothing else: no logic beyond the label fit (`pickPlace`, layout only). The tab
 * row reads the selected tab from the pin store (T29) in its own child, so a scroll re-renders the tabs and not the
 * header.
 *
 * THE BACK IS NOT HERE: in the app it is the water's header row above (FaceBar, drawn by the water frame — the same row
 * on every view of the water), so the name and the place label start at the gutter, not after a 44 px back (the
 * prototype's 56). The name row itself is the frame's `WaterTitle` (T44), the box every view's name sits in.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { WORDS, type ClassBadgeVM, type HeaderVM, type SunDay, type Tab } from "@app/core";
import { CAPPED_SCALE, LABEL_PROPS, TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { WaterTitle } from "../WaterFrame";
import { GUTTER, SPACE, type Palette } from "../theme";
import type { WaterViews } from "../ViewSwipe";
import { RegsPress } from "./RegsPress";
import { Icon } from "../icons";
import { CoachSpot, useCoachTarget } from "../CoachMarks";
import { headerDotTone } from "@app/core";
import { toneColour } from "../tone";

/** The selected tab, from the pin store (T29) or any source with the same two methods. */
export interface TabSource { subscribe(fn: () => void): () => void; getTab(): Tab }

/** about how many characters of the place row fit one line at a phone's width (the guess before it is measured) */
const ONE_LINE_CHARS = 44;

/** The place row's line height (metaSemi) — fitLabel's measure. */
export const PLACE_LH = 16.22;

/**
 * prototype fitLabel: the full label when it lays out in at most two lines (+1 px), else the short one. `measuredHeight`
 * is the full label's laid-out height; null (not laid out yet) or 0 (jsdom has no layout) → the full label.
 */
export function pickPlace(place: { full: string; short: string }, measuredHeight: number | null, lineHeight: number): string {
  if (!measuredHeight) return place.full;
  return measuredHeight <= lineHeight * 2 + 1 ? place.full : place.short;
}

/**
 * NO ACTION IN THE NAME ROW (owner call 3): T71 dropped the Map button (the view strip is the one Map entry), T150 the
 * Parts button (the water's Map view lists the parts). The place label below keeps the part's name.
 */
export function RegsHeader({ header: h, palette, tabs, onDate, onTab, onTerm, side = false, sun = null, onParts, ground, piece = "whole" }: {
  header: HeaderVM; palette: Palette;
  /** (T2014) a low window draws it in two pieces: what scrolls away ("top": all but the tabs) and the four tabs, which stay */
  piece?: "whole" | "top" | "tabs";
  /** (T1554) the pinned header's ground (T1554: `tint` on the Rules page); default the card */
  ground?: string;
  /** (T1140) the line "Other parts have different rules" pressed: the Map, its list of parts open (the
   *  water frame's `onParts`); absent, the line is said, not pressed */
  onParts?: () => void;
  /** (T841) the classified-water badge's press: opens its glossary term (`gl:<id>`); absent, the badge opens nothing */
  onTerm?: (id: string) => void;
  /** where the selected tab is read from (the pin store) */
  tabs: TabSource;
  onDate: () => void;
  onTab: (t: Tab) => void;
  /**
   * (T45) the desktop arrangement: the date pill and the tabs are drawn in the side column (`RegsSide`), so the header
   * keeps the name row and the place label. false (a phone, a tablet): the header as it always was.
   */
  side?: boolean;
  /** (T878) the picked day's sun at the water (`useSunLine`), a small line under the date pill (`SunLine`; on the
   *  desktop the side column draws it under its pill); null: nothing drawn */
  sun?: SunDay | null;
}) {
  // (T45) the desktop: the day and the tabs are the side column's; the header keeps the name, the class line, the part and the parts line
  if (side) return (
    <View testID="regs-header" style={{ backgroundColor: ground ?? palette.card, borderBottomWidth: 1.5, borderBottomColor: palette.ink }}>
      <WaterTitle name={h.name} palette={palette} />
      {h.classed && <ClassLine b={h.classed} palette={palette} onTerm={onTerm} />}
      {/* (T1475) the location and the parts line share one row, the link at the right end; when they do not fit on one line
          (a long location, a narrow window) the row wraps and the link sits under the location, as it did */}
      <View testID="regs-place-row" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between" }}>
        {!!h.place && <View style={{ flexGrow: 1, flexShrink: 1, maxWidth: "100%" }}><Place place={h.place} palette={palette} /></View>}
        {/* the link's 24 px box centred on the location's first line */}
        {h.others && <View style={{ marginTop: -SPACE.s1 }}><PartsOthers words={h.others} palette={palette} onParts={onParts} /></View>}
      </View>
    </View>
  );
  // (T1494, owner 2026-12-10 "C: plain day line, underlined") THE PAGE TOP, in one order: the name, the part right under it in
  // ink (the two read as one title; (T2101) with the way to the other parts one row), the class line, the day as one plain line (the picker) with the sun times at its right,
  // then the four tabs on one line, the picked one underlined
  const line = { borderBottomWidth: 1.5, borderBottomColor: palette.ink } as const;
  const row = <TabRow h={h} tabs={tabs} palette={palette} onTab={onTab} ground={ground} />;
  if (piece === "tabs") return <View testID="regs-header-tabs" style={{ backgroundColor: ground ?? palette.card, ...line }}>{row}</View>;
  return (
    <View testID="regs-header" style={{ backgroundColor: ground ?? palette.card, ...(piece === "whole" ? line : {}) }}>
      <WaterTitle name={h.name} palette={palette} />
      {h.others && onParts ? <PartRow place={h.place} words={h.others} palette={palette} onParts={onParts} />
        : !!h.place && <Place place={h.place} palette={palette} ink />}
      {h.classed && <ClassLine b={h.classed} palette={palette} onTerm={onTerm} />}
      <DayLine h={h} palette={palette} onDate={onDate} sun={sun} />
      {/* (T1140) other rules on other parts, with no map to open: said, not pressed */}
      {h.others && !onParts && <PartsOthers words={h.others} palette={palette} onParts={onParts} />}
      {piece === "whole" && row}
    </View>
  );
}

/**
 * (T1494 C) THE DAY LINE, the picker: the status dot, "Today, Dec 10" and the set's chevron in the accent, plain (no frame),
 * the day's sun times at the line's right (they drop under the day when the line is too narrow). One 44 px press that asks
 * "Which day?" (T49), as the date pill did.
 */
export function DayLine({ h, palette, onDate, sun }: { h: HeaderVM; palette: Palette; onDate: () => void; sun: SunDay | null }) {
  const dot = toneColour(palette, headerDotTone(h.dot));
  return (
    <View testID="regs-day-line" style={{ paddingHorizontal: GUTTER, flexDirection: "row", flexWrap: "wrap", alignItems: "center",
                                          justifyContent: "space-between", columnGap: SPACE.s2 }}>
      <CoachSpot k="regs:date">
        <RegsPress copies testID="regs-date" onPress={onDate} accessibilityRole="button" accessibilityLabel={h.dateAria} box={{ w: 44, h: 44 }}
                   style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
          <View testID="regs-dot" style={{ width: 8, height: 8, backgroundColor: dot }} />
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaHeavy, { color: palette.accent }]}>{WORDS.DAY_LINE(h.dayWord, h.date)}</Text>
          <Icon name="expand" colour={palette.accent} size={16} />
        </RegsPress>
      </CoachSpot>
      {/* the sun beside the day, outside its press: said as its own sentence, never swallowed by the day's label */}
      {sun && <SunLine sun={sun} palette={palette} align="start" inline />}
    </View>
  );
}

/**
 * (T841, T1004) THE CLASSIFIED-WATER LINE under the name: "Class II water · Classified Waters Licence · Jul 1–Dec 31", in the accent
 * while a designation is in force and in the secondary colour out of period. The owner rejected the chip at the far right (T841's first
 * place) and beside the name; he asked for it "right under the water body name in the white space there". A press opens the
 * classified-waters term when the release has one. Draws `ClassBadgeVM` only.
 */
/** (T1004) the class line's own height, px: the style's minHeight and the press's declared box, one number */
export const CLASS_LINE_H = 24;   // WCAG 2.2 AA 2.5.8's minimum target size

export function ClassLine({ b, palette, onTerm }: { b: ClassBadgeVM; palette: Palette; onTerm?: (id: string) => void }) {
  const c = b.inForce ? palette.accent : palette.sub;
  const text = <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaHeavy, { color: c }]}>{b.line}</Text>;
  // THE TRUE BOX, declared from the same number the style holds: the line's height (CLASS_LINE_H). No hitSlop: above it is the
  // date pill's (44 px, a press) and the sun times, below it the place text and then the tab row, so any slop would overlap a
  // neighbour; the press reaches the full width and CLASS_LINE_H high, a recorded exception to 44 (`SHORT_PRESS`, a11yAudit).
  const box = { paddingLeft: GUTTER, paddingRight: 8, minHeight: CLASS_LINE_H, justifyContent: "center" as const, marginTop: -3 };
  const term = b.term;
  return term && onTerm ? (
    <RegsPress testID="regs-class" onPress={() => onTerm(term)} accessibilityRole="button" accessibilityLabel={b.aria} box={{ w: 44, h: CLASS_LINE_H }} slop={{ top: 0, right: 0, bottom: 0, left: 0 }}
               style={box}>{text}</RegsPress>
  ) : (
    <View testID="regs-class" accessible accessibilityLabel={b.aria} style={box}>{text}</View>
  );
}

/**
 * (T878, owner 2026-11-18: "There seems to be a ton of space used by the sunset/rise could we maybe move it to top of
 * something?", picked "Under the date") THE DAY'S SUN under the date pill (core's `SunDay`, read "Sunrise 9:01, sunset
 * 17:17 PT"). In the header it is its own short line right under the name row, its right edge on the date's ("Nov 18":
 * `dateInset`, its distance from the row's right edge, measured by the pill), `align` "end": never in the name row itself,
 * so it never takes width from the name (a column as wide as the line cost a long name a line at 360 px). In the desktop
 * side column, under the pill there, its icon under the pill's dot (`align` "start").
 */
export function SunLine({ sun, palette, align, dateInset = 14, inline = false }: { sun: SunDay; palette: Palette; align: "start" | "end";
                                                                   /** (T1494) in the day line, beside the day: no margins of its own */
                                                                   inline?: boolean;
                                                                   /** "end": the date's right edge from the row's (px) */
                                                                   dateInset?: number }) {
  const words = [TYPE.metaSemi, { lineHeight: 14.98, color: palette.sub }];
  // (T878, owner 2026-11-18 ~23:14, of three looks: "i like 2") the sunrise icon "9:01", the sunset icon "17:17"
  const body = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
        <Icon name="sunrise" colour={palette.sub} size={16} />
        <Text maxFontSizeMultiplier={CAPPED_SCALE} numberOfLines={1} style={words}>{sun.rise}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginLeft: 6 }}>
        <Icon name="sunset" colour={palette.sub} size={16} />
        <Text maxFontSizeMultiplier={CAPPED_SCALE} numberOfLines={1} style={words}>{sun.set}</Text>
      </View>
    </>
  );
  return (
    <View testID="regs-sun" accessible accessibilityLabel={sun.aria}
          style={{ flexDirection: "row", alignItems: "center", gap: 3, alignSelf: inline ? "center" : align === "end" ? "flex-end" : "flex-start",
                   // "end": tucked up into the name row's slack under the date
                   ...(inline ? {} : align === "end" ? { marginRight: dateInset, marginTop: -4, marginBottom: 4 }
                                       : { marginLeft: 6, marginTop: -6 }) }}>
      {body}
    </View>
  );
}

/**
 * The date pill: the status dot, "Today" / the weekday and the set's chevron (`expand`, T186: the typed ▾ it replaced
 * was a glyph in a word) over the date; a press asks "Which day?" (T49).
 */
export function DatePill({ h, palette, onDate, onDateInset }: { h: HeaderVM; palette: Palette; onDate: () => void;
  /** (T878) where the date's ("Nov 18") right edge is, in px from the pill's right edge — for the sun line under it */
  onDateInset?: (px: number) => void;
}) {
  const dot = toneColour(palette, headerDotTone(h.dot));
  // (T878) layout only: the words column's width and the date's own box (it hugs its words), so the inset is the column's
  // spare room right of the date plus the pill's own padding
  const [col, setCol] = useState<number | null>(null);
  const [date, setDate] = useState<{ x: number; w: number } | null>(null);
  useEffect(() => {
    if (onDateInset && col !== null && date !== null) onDateInset(6 + Math.max(0, col - (date.x + date.w)));
  }, [col, date?.x, date?.w]);   // eslint-disable-line react-hooks/exhaustive-deps -- the measures
  return (
    <CoachSpot k="regs:date">
    <RegsPress copies testID="regs-date" onPress={onDate} accessibilityRole="button" accessibilityLabel={h.dateAria} box={{ w: 44, h: 44 }}
               style={{ minHeight: 44, paddingHorizontal: 6, gap: 6, flexDirection: "row", alignItems: "center" }}>
      <View testID="regs-dot" style={{ width: 8, height: 8, backgroundColor: dot }} />
      <View onLayout={onDateInset ? (e) => setCol(e.nativeEvent.layout.width) : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaHeavy, { color: palette.accent }]}>{h.dayWord}</Text>
          <Icon name="expand" colour={palette.accent} size={16} />
        </View>
        <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaSemi, { lineHeight: 14.98, color: palette.sub, alignSelf: "flex-start" }]}
              onLayout={onDateInset ? (e) => setDate({ x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }) : undefined}>{h.date}</Text>
      </View>
    </RegsPress>
    </CoachSpot>
  );
}

/**
 * (T2101, owner 2026-12-28, ui-read-11 "A: One row") THE PART'S NAME AND THE WAY TO THE OTHER PARTS, one large press under the water's name: it
 * opens the Map with its list of parts open, as the 24 px line above the tabs did. A lake's area whose name is the title already
 * has the words alone.
 */
function PartRow({ place, words, palette, onParts }: { place: HeaderVM["place"]; words: string; palette: Palette; onParts: NonNullable<WaterViews["onParts"]> }) {
  return (
    <RegsPress copies testID="regs-parts-row" onPress={onParts} accessibilityRole="button" accessibilityLabel={place ? `${place.aria ?? place.full}. ${words}` : words} box={{ w: 44, h: 48 }}
               style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: GUTTER, paddingBottom: SPACE.s1 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {!!place && <Place place={place} palette={palette} ink bare />}
        <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaHeavy, { color: palette.accent }]}>{words}</Text>
      </View>
      <Icon name="next" colour={palette.accent} size={20} />
    </RegsPress>
  );
}

/**
 * The place row: one line, two when the label wraps (T878: the header draws it only when there is a label; the Conditions
 * view too). At the reader's text size (T40: the slot and the fit's line height grow with the scale, so a label at 2× is not
 * cut to one line); the measuring twin lays out again at the new size and the fit re-runs on its new height.
 * (T367) Also the Conditions view's, under its name, so both views say where alike.
 */
export function Place({ place, palette, coach: coachKey = "regs:place", ink = false, bare = false }: { place: HeaderVM["place"]; palette: Palette;
                                                                          /** the walkthrough's key (null: none) */
                                                                          coach?: string | null;
                                                                          /** (T1494) in ink, read with the name as one title (the Rules page top) */
                                                                          ink?: boolean;
                                                                          /** (T2101) inside a row that has the paddings */
                                                                          bare?: boolean }) {
  const [measured, setMeasured] = useState<number | null>(null);
  const [measuredLabel, setMeasuredLabel] = useState<number | null>(null);
  const scale = useCappedScale();
  const lh = PLACE_LH * scale, left = bare ? 0 : GUTTER, right = bare ? 0 : 12;
  const shown = place ? pickPlace(place, measured, lh) : "";
  // (owner 2026-10-27) one line when the name fits, more only when it wraps. Before the measuring twin has laid out, a
  // guess from the text's length (no jump for the common short name); the measure then settles it. (T517) A part's
  // name is its two ends' words and may be long ("Mouth → Cable car crossing (200 m downstream of Vedder Crossing
  // bridge)"): the row takes as many lines as the name shown needs, so nothing is ever cut (T40 at 200 % text)
  const labelHeight = place && shown === place.full ? measured : measuredLabel;
  const lines = !place ? 1 : labelHeight ? Math.max(1, Math.round(labelHeight / lh))
    : Math.max(1, Math.ceil((shown.length * scale) / ONE_LINE_CHARS));
  const coach = useCoachTarget(coachKey ?? undefined);   // (T293) the walkthrough: which part of the water this is
  return (
    <View ref={coach} collapsable={false} style={bare ? undefined : { paddingLeft: GUTTER, paddingRight: right, paddingBottom: 6, marginTop: -2 }}>
      {/* in the row that is one press the name takes the lines it needs: the row is narrower than the guess of `lines`, which cut its last line */}
      <Text testID="regs-place" numberOfLines={bare ? undefined : lines} accessibilityLabel={place?.aria ?? place?.full} maxFontSizeMultiplier={CAPPED_SCALE}
            style={[TYPE.metaSemi, { ...(bare ? {} : { height: lh * lines }), color: ink ? palette.ink : palette.sub }]}>{shown}</Text>
      {place && (
        // the measuring twin: the full label at the same width, invisible (react-native-web has no onTextLayout)
        <Text aria-hidden pointerEvents="none" onLayout={(e) => setMeasured(e.nativeEvent.layout.height)} maxFontSizeMultiplier={CAPPED_SCALE}
              style={[TYPE.metaSemi, { position: "absolute", left, right, top: 0, opacity: 0 }]}>{place.full}</Text>
      )}
      {place && shown !== place.full && (
        // and the label shown, when it is the short one: the lines the row takes
        <Text aria-hidden pointerEvents="none" onLayout={(e) => setMeasuredLabel(e.nativeEvent.layout.height)} maxFontSizeMultiplier={CAPPED_SCALE}
              style={[TYPE.metaSemi, { position: "absolute", left, right, top: 0, opacity: 0 }]}>{shown}</Text>
      )}
    </View>
  );
}

/**
 * (T1140) THE LINE TO THE OTHER PARTS, on the Conditions head and a computer's Rules head (a phone's Rules head: `PartRow`), under
 * the part's name: a press opens the water's Map with its list of parts open (`onParts`, the water frame's) — the
 * list the Map tab's "Show all N parts" opens. (Owner 2026-11-25: "Keep but need to make sure it doesn't take up too much
 * real state") ONE short line as the class line is (`PARTS_LINE_H`, 24 px, the WCAG 2.2 minimum target), full width,
 * no slop: the place text above and the tab row below leave none — a recorded exception to 44 (`SHORT_PRESS`). With no
 * `onParts` (a frame with no Map) the words are said, not pressed.
 */
/** (T1140) the parts line's own height, px: the style's minHeight and the press's declared box, one number */
const PARTS_LINE_H = CLASS_LINE_H;
export function PartsOthers({ words, palette, onParts }: { words: string; palette: Palette; onParts?: () => void }) {
  const line = (
    <>
      <Icon name="parts" colour={onParts ? palette.accent : palette.sub} size={16} />
      <Text maxFontSizeMultiplier={CAPPED_SCALE} style={[TYPE.metaSemi, { flexShrink: 1, color: onParts ? palette.accent : palette.sub }]}>{words}</Text>
      {onParts && <Icon name="next" colour={palette.accent} size={16} />}
    </>
  );
  const box = { paddingLeft: GUTTER, paddingRight: 12, minHeight: PARTS_LINE_H, flexDirection: "row" as const, alignItems: "center" as const, gap: 6, marginTop: -3 };
  return onParts ? (
    <RegsPress copies testID="regs-parts-others" onPress={onParts} accessibilityRole="button" accessibilityLabel={words} box={{ w: 44, h: PARTS_LINE_H }}
               slop={{ top: 0, right: 0, bottom: 0, left: 0 }} style={box}>{line}</RegsPress>
  ) : (
    <View testID="regs-parts-others" accessible accessibilityLabel={words} style={box}>{line}</View>
  );
}

/**
 * (T40) A tab's known box: its row (34 px; the side list's 36) by the shortest label's run ("Gear", 12.48 px bold, about
 * 30 px; 28 is the floor). The slop (5 above and below, 8 each side) stays inside the row's 16 px gap.
 */
export const TAB_BOX = { w: 28, h: 34 } as const;

/**
 * (T1494, owner 2026-12-10 "C: underlined tabs", first tab "Keep") THE FOUR TABS ON ONE LINE at 360 px and large text: plain
 * words, each a quarter of the row (a page with fewer tabs keeps the same places: a closed water lists Keep alone), each a
 * 44 px press, a thick ink bar under the picked one (its words in ink, the others in the secondary colour). One label line
 * each, whole (`LABEL_PROPS`): the tabs grow from their words' width, so a long word is never cut (T1201); a lone tab (a
 * closed page's Keep) keeps a quarter of the row, never the whole of it.
 */
const TAB_SHARE = "25%";
function TabRow({ h, tabs, palette, onTab, ground }: { h: HeaderVM; tabs: TabSource; palette: Palette; onTab: (t: Tab) => void; ground?: string }) {
  const selected = useSyncExternalStore(tabs.subscribe, tabs.getTab, tabs.getTab);
  const coach = useCoachTarget("regs:tabs");   // (T293) the walkthrough: Gear, Methods, Licence
  return (
    <View ref={coach} collapsable={false} testID="regs-tabs" accessibilityRole="tablist" accessibilityLabel={WORDS.TABS_LABEL}
          style={{ flexDirection: "row", paddingHorizontal: GUTTER, marginTop: SPACE.s1 }}>
      {h.tabs.map((t) => {
        const on = t.tab === selected;
        return (
          <RegsPress key={t.tab} testID={`regs-tab:${t.tab}`} accessibilityRole="tab" aria-selected={on} accessibilityLabel={t.label}
                     onPress={() => onTab(t.tab)} box={{ w: 44, h: 44 }}
                     style={{ ...(h.tabs.length === 1 ? { width: TAB_SHARE } : { flexGrow: 1 }), minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: SPACE.s1,
                              borderBottomWidth: 3, borderBottomColor: on ? palette.ink : ground ?? palette.card }}>
            <Text {...LABEL_PROPS} style={[TYPE.metaHeavy, { color: on ? palette.ink : palette.sub }]}>{t.label}</Text>
          </RegsPress>
        );
      })}
    </View>
  );
}
