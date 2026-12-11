/**
 * The year strip (T24 shape, drawn for T21's Keep tab): the day's status word, the when/soon line, the year's per-day bar
 * (the stored strip bits: open, closed hatch, release, fly-only, artificial flies, bait ban), the selected day's marker,
 * the month initials and the legend. tokens.md §5 YearStrip. No logic: runs, marker and words are the StripVM's.
 */
import { useContext, useState, type ReactNode } from "react";
// (T910) the context lives in its own file, so the app's first script (index.ts) carries it without this strip
import { StripWidthHint } from "./stripWidth";
export { StripWidthHint };
import { View } from "react-native";
import { Text } from "../Text";
import { SourceTag, TaggedTitle } from "./SourceTag";
import Svg, { Polygon, Rect } from "react-native-svg";
import { CLOSED_STRIPES, FLIES_STRIPES, UPRIGHT_STRIPES, stripes, type StripeSet } from "./stripes";
import { keepHeadWord, salmonStripAria, legendText, type SalmonDrawn, type SalmonStripVM, type StripVM } from "@app/core";
import { useCappedScale } from "../textScale";
import { TYPE } from "../type";
import { GUTTER, SPACE, type Palette } from "../theme";
import { useCoachTarget } from "../CoachMarks";
import { InSeasonBand, InSeasonLegend, InSeasonPointer } from "./InSeasonYear";
import { stripTone, soonTone, salmonTone, salmonSoonTone } from "@app/core";
import { toneColour } from "../tone";
import { P1_WORDS } from "@app/core";
import { p1Look } from "./proposal";

export const GAP = 2, H = 10;
/** (T1514 round 3) a bar as it ships, or inside its option's answer row */
function wrapBar(look: ReturnType<typeof p1Look>, b: ReactNode, row: (l: NonNullable<ReturnType<typeof p1Look>>, b: ReactNode) => ReactNode): ReactNode {
  return look ? row(look, b) : b;
}


/** The bar's drawing: measured (the app), else the hint scaled to the box (the prerender). */
export function useBarWidth() {
  const hint = useContext(StripWidthHint);
  const [w, setW] = useState(0);
  const at = w || hint;
  return {
    at, setW,
    svg: w ? { width: w, height: H } : { width: "100%", height: H, viewBox: `0 0 ${at} ${H}`, preserveAspectRatio: "none" },
    marker: (todayAt: number) => (w ? { left: w * todayAt - 1 } : { left: `${todayAt * 100}%` as const, marginLeft: -1 }),
  };
}

/** (T935) one stripe set's polygons over a run, in one fill */
function Stripes({ x, w, set, fill }: { x: number; w: number; set: StripeSet; fill: string }) {
  return <>{stripes(x, w, H, set).map((pts, i) => <Polygon key={i} points={pts} fill={fill} />)}</>;
}

/**
 * One run's fill (prototype .f-* classes): bit 1 closed hatch; else open / release stripes, + fly, flies, bait.
 * (T935) Every stripe is drawn as shapes cut to the run (`stripes.ts`), never as an SVG `<Pattern>`: iOS drew the rotated
 * closed hatch as nothing. The look is the old patterns' exactly, in the bar's own coordinates.
 */
export function RunRect({ x, w, bits, palette }: { x: number; w: number; bits: number | null; palette: Palette }) {
  const f = bits ?? 0;
  if (f & 1) {
    return (
      <>
        <Rect x={x} y={0} width={w} height={H} fill={palette.card} />
        <Rect x={x} y={0} width={w} height={H} fill={palette.closed} opacity={0.3} />
        <Stripes x={x} w={w} set={CLOSED_STRIPES} fill={palette.closed} />
      </>
    );
  }
  const base = f & 2 ? <Stripes x={x} w={w} set={UPRIGHT_STRIPES} fill={palette.restricted} />
    : f & 4 ? <><Rect x={x} y={0} width={w} height={H} fill={palette.card} /><Stripes x={x} w={w} set={UPRIGHT_STRIPES} fill={palette.salmon.open} /></>
    : f & 8 ? <><Rect x={x} y={0} width={w} height={H} fill={palette.card} /><Stripes x={x} w={w} set={FLIES_STRIPES} fill={palette.salmon.open} /></>
    : <Rect x={x} y={0} width={w} height={H} fill={palette.salmon.open} />;
  return (
    <>
      {base}
      {f & 16 ? <Rect x={x} y={H - 5} width={w} height={5} fill={palette.restricted} /> : null}
    </>
  );
}

/** (T227) The bar's name above its status line when a second (salmon) bar is drawn under it: "Game fish (B.C. rules)". */
function BarTitle({ text, palette, testID, tag = null, one = null }: { text: string; palette: Palette; testID: string; tag?: string | null;
  /** (T1207) the merged block: its screen-reader label (the name wraps) */ one?: string | null }) {
  // a block's name and whose rules it is, the tag its rows wear
  if (tag) return <TaggedTitle text={text} tag={tag} palette={palette} testID={testID} wrap={one !== null} label={one ?? undefined} />;
  return <Text testID={testID} accessibilityRole="header" style={[TYPE.kicker, { color: palette.sub, marginBottom: 2 }]}>{text}</Text>;
}

/**
 * (T1286, owner 2026-11-28: "B: two bars, one axis") THE HEAD OF A CALENDAR BAR: its name and tag on the left, the day's big status word
 * on the right (the row wraps, the word under the name, at a large text size), then the "when" and the next change on a line of their
 * own. The same head for the game-fish bar and the salmon bar.
 */
function BarHead({ title, tag, one, word, wordID, tone, palette, titleID, meta, soon, when = null, date = "" }: {
  title: string | null; tag: string | null; one: string | null; word: string; wordID: string; tone: string; palette: Palette; titleID: string;
  /** the "when" words ("today", "on Fri, Oct 10") */ meta: ReactNode;
  /** the next change's pill */ soon: ReactNode;
  /** (0.12.1 proposal T1514) the "when" words as text and the day's date, for the options' "today · Dec 10" */
  when?: string | null; date?: string }) {
  const look = p1Look("1514");
  // (T1514 round 3, owner 12-11: "maybe the big open or closed could live inline with the calendar") the head keeps the
  // name and its tag (round 2 A's heading); the big answer moves to the bar's row (`P1BarRow`)
  if (look) return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: SPACE.s1 }}>
      {title ? <Text testID={titleID} accessibilityRole="header" accessibilityLabel={one ?? undefined} style={[TYPE.sectionHead, { color: palette.ink, flexShrink: 1 }]}>{title}</Text> : null}
      {tag ? <SourceTag text={tag} palette={palette} testID={`${titleID}:tag`} /> : null}
      {soon}
    </View>
  );
  const name = title && <View style={{ flexShrink: 1 }}><BarTitle text={title} palette={palette} testID={titleID} tag={tag} one={one} /></View>;
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8, rowGap: 0 }}>
        {name}
        <Text testID={wordID} style={[TYPE.answer, { color: tone, marginLeft: "auto" }]}>{word}</Text>
      </View>
      {(meta || soon) && (
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 8, rowGap: 4, marginTop: 2 }}>
          {meta}{soon}
        </View>
      )}
    </>
  );
}

/** (0.12.1 proposal T1514 round 3) the answer's column beside the bar (A: left, B: right), one width for every bar of the
 *  block so the bars and the month initials line up: "✕Closed" in the answer face, grown with the text size */
const P1_ANSWER_W = 120;

/**
 * (T1514 round 3) THE BIG ANSWER ON THE BAR'S ROW. A: the answer and "today · Dec 10" in a column at the bar's left, the
 * bar fills the rest. B: the bar first, the answer at its end (right). C: the answer over the bar at today's mark (the
 * tick runs from it into the bar), kept inside the bar's ends.
 */
function P1BarRow({ look, word, wordID, tone, when, todayAt, w, palette, children }: {
  look: "a" | "b" | "c" | "d"; word: string; wordID: string; tone: string; when: string; todayAt: number; w: number; palette: Palette; children: ReactNode }) {
  const scale = useCappedScale();
  const col = P1_ANSWER_W * scale;
  const big = <Text testID={wordID} style={[TYPE.answer, { color: tone }]}>{word}</Text>;
  const whenT = <Text testID="p1514-when" style={[TYPE.metaSemi, { color: palette.sub }]}>{when}</Text>;
  if (look === "a" || look === "b") return (
    <View style={{ flexDirection: look === "a" ? "row" : "row-reverse", alignItems: "center", columnGap: SPACE.s3, marginTop: SPACE.s2 }}>
      <View style={{ width: col, alignItems: look === "a" ? "flex-start" : "flex-end", rowGap: SPACE.s1 }}>{big}{whenT}</View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
  // the room around the label shared out by today's place in the year (none measured): Jan 1 at the left end, Dec 31 at
  // the right, always inside the bar's ends
  return (
    <View style={{ marginTop: SPACE.s2 }}>
      <View style={{ flexDirection: "row", marginBottom: SPACE.s2 }}>
        <View style={{ flexGrow: todayAt, flexShrink: 1 }} />
        <View style={{ alignItems: "center", flexShrink: 0, maxWidth: "100%" }}>{big}{whenT}</View>
        <View style={{ flexGrow: 1 - todayAt, flexShrink: 1 }} />
      </View>
      {children}
    </View>
  );
}

/** the day's mark over the bar, once for the whole calendar block (the first bar draws it; `dated`) */
function DateRow({ todayAt, dateLabel, palette, show }: { todayAt: number; dateLabel: string; palette: Palette;
  /** the bar's width is measured (as the tick's is): the row's room is there before, so the block does not jump */ show: boolean }) {
  // (T1418) the label is read at the OS text size (up to the page's cap): its row, box and centring grow with it, so at the largest
  // size "Dec 6" no longer lies over the bar's name and tag
  const scale = useCappedScale();
  return (
    <View testID="calendar-date" aria-hidden importantForAccessibility="no-hide-descendants" style={{ height: 16 * scale, marginBottom: 2 }}>
      {show && <Text style={[TYPE.metaSemi, { position: "absolute", top: 0, left: `${todayAt * 100}%` as const, marginLeft: -41 * scale, width: 82 * scale, textAlign: "center",
                                     lineHeight: 12.48, color: palette.ink }]}>{dateLabel}</Text>}
    </View>
  );
}

/** the day's tick on a bar: the same x on every bar of the block, so the two bars read as one calendar */
function Tick({ bar, todayAt, palette }: { bar: ReturnType<typeof useBarWidth>; todayAt: number; palette: Palette }) {
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", top: -4, ...bar.marker(todayAt), width: 2, height: H + 8, backgroundColor: palette.ink }} />
  );
}

export function YearStrip({ strip, dateLabel, palette, title = null, hours = null, tag = null, one = null, dated = true }: { strip: StripVM; dateLabel: string; palette: Palette; title?: string | null;
  /** (T1207) the ONE block for both fish (core `banner.schedule.label`): its title row wraps and a screen reader hears this */
  one?: string | null;
  /** whose rules the bar is, beside its name */
  tag?: string | null;
  /** (T473) a daylight-only closure's real hours on the day, said with the status ("Daylight only · fishing 7:04–18:37") */
  hours?: string | null;
  /** (T1286) this bar carries the block's one date label (the first bar of the calendar block) */
  dated?: boolean }) {
  const bar = useBarWidth(), w = bar.at;
  const total = strip.runs.reduce((a, r) => a + r.days, 0) || 365;
  const room = Math.max(0, w - GAP * (strip.runs.length - 1));
  let x = 0;
  const rects = strip.runs.map((r, i) => { const rw = (room * r.days) / total, at = x; x += rw + GAP; return { at, rw, bits: r.bits, i }; });
  // (owner 2026-11-25) the game-fish block's OPEN is the salmon block's open (`palette.salmon.open`): one "open" on both bars, word and swatch
  const tone = toneColour(palette, stripTone(strip.status));
  const [status, ...rest] = strip.line;
  const coach = useCoachTarget("regs:answer");   // (T293) the walkthrough: today's answer and the year
  const when = rest.find((l) => l.kind === "when"), soon = rest.find((l) => l.kind !== "when");
  const look = p1Look("1514");
  return (
    <View ref={coach} collapsable={false} style={{ paddingTop: dated ? 10 : 14, paddingHorizontal: GUTTER, paddingBottom: 2 }} testID="keep-strip">
      {dated && !p1Look("1514") && <DateRow todayAt={strip.todayAt} dateLabel={dateLabel} palette={palette} show={w > 0} />}
      <BarHead title={title} tag={tag} one={one} titleID="keep-strip-title" palette={palette} tone={tone} wordID={`st:${strip.status}`}
               word={keepHeadWord(strip.status, status?.text ?? "")}
               when={when?.text ?? null} date={dateLabel}
               meta={when ? <Text style={[TYPE.meta, { color: palette.sub }]}>{when.text}</Text> : null}
               soon={soon ? <Text testID={soon.kind === "soonOpen" ? "st:open" : "st:closed"} style={[TYPE.metaBold, { marginLeft: "auto", paddingVertical: 2, paddingHorizontal: 8, borderWidth: 1.5,
                 color: toneColour(palette, soonTone(soon.kind)), borderColor: toneColour(palette, soonTone(soon.kind)) }]}>{soon.text}</Text> : null} />
      {/* (T1167) a notice in force on the page: the status line points at it (the answer stays the book's) */}
      <InSeasonPointer palette={palette} on="strip" />
      {!!hours && <Text testID="keep-daylight" style={[TYPE.metaBold, { color: palette.ink, marginTop: 2 }]}>{hours}</Text>}
      {/* (T40) the bar is one picture to a screen reader, named by the status line ("Open today"); the marker's date is the
          header pill's, so it is hidden inside it. The key and the months are the block's, under the last bar. */}
      {wrapBar(look, <View testID="strip-bar" style={{ marginTop: look ? 0 : 12, height: H }} onLayout={(e) => bar.setW(e.nativeEvent.layout.width)}
            accessible accessibilityRole="image" accessibilityLabel={strip.line.map((l) => l.text).join(" ")}>
        {w > 0 && (
          <Svg {...bar.svg}>
            {rects.map((r) => <RunRect key={r.i} x={r.at} w={r.rw} bits={r.bits} palette={palette} />)}
          </Svg>
        )}
        {/* (T1167) a dated notice's range, over its days */}
        {w > 0 && <InSeasonBand palette={palette} />}
        {w > 0 && <Tick bar={bar} todayAt={strip.todayAt} palette={palette} />}
      </View>, (l, b) => <P1BarRow look={l} word={keepHeadWord(strip.status, status?.text ?? "")} wordID={`st:${strip.status}`} tone={tone}
                                    when={when ? P1_WORDS.whenDate(when.text, dateLabel) : dateLabel} todayAt={strip.todayAt} w={w} palette={palette}>{b}</P1BarRow>)}
    </View>
  );
}

// ── (T227) THE SALMON BAR ───────────────────────────────────────────────────────────────────────────────────────────

/** A salmon run's fill: the game-fish bar's own (open, release stripes, closed hatch); `unknown` a plain neutral fill. */
function SalmonRect({ x, w, drawn, gear = 0, palette }: { x: number; w: number; drawn: SalmonDrawn; gear?: number; palette: Palette }) {
  if (drawn === "unknown") return <Rect x={x} y={0} width={w} height={H} fill={palette.line2} />;
  if (drawn === "closed") return <RunRect x={x} w={w} bits={1} palette={palette} />;
  // (T934) release: the shared release stripes, with the B.C. bait band as the game-fish bar draws it
  if (drawn === "release") return <RunRect x={x} w={w} bits={2 | (gear & 16)} palette={palette} />;
  // (T887) keep wears the Salmon map's keep colour (light: its own green); (T934) the B.C. fly-only / artificial-flies
  // stripes in that colour on the card, and the bait band, as the game-fish bar draws them in its own
  const base = gear & 4 ? <><Rect x={x} y={0} width={w} height={H} fill={palette.card} /><Stripes x={x} w={w} set={UPRIGHT_STRIPES} fill={palette.salmon.open} /></>
    : gear & 8 ? <><Rect x={x} y={0} width={w} height={H} fill={palette.card} /><Stripes x={x} w={w} set={FLIES_STRIPES} fill={palette.salmon.open} /></>
    : <Rect x={x} y={0} width={w} height={H} fill={palette.salmon.open} />;
  return <>{base}{gear & 16 ? <Rect x={x} y={H - 5} width={w} height={5} fill={palette.restricted} /> : null}</>;
}

/**
 * (T227, owner 2026-10-28: "exactly like the game-fish bar") DFO's salmon year under the provincial bar, drawn as
 * `YearStrip` draws: its name, the day's mark and word, the when and the next change, ONE bar for the viewed part with
 * the day's marker and date, the month initials and the legend. Nothing else: the breakdown is the Salmon row's. No
 * logic: everything is core `salmonStripOf`'s.
 */
export function SalmonYearStrip({ strip, todayAt, dateLabel, palette, head = null, dated = true }: {
  strip: SalmonStripVM; todayAt: number; dateLabel: string; palette: Palette;
  /** the block's name and tag in place of the bar's title */
  head?: { readonly text: string; readonly tag: string } | null;
  /** (T1286) this bar carries the block's one date label (the first bar of the calendar block) */
  dated?: boolean }) {
  const bar = useBarWidth(), w = bar.at;
  const total = strip.runs.reduce((a, r) => a + r.days, 0) || 365;
  const room = Math.max(0, w - GAP * (strip.runs.length - 1));
  let x = 0;
  const rects = strip.runs.map((r, i) => { const rw = (room * r.days) / total, at = x; x += rw + GAP; return { at, rw, drawn: r.drawn, gear: r.gear, i }; });
  const tone = toneColour(palette, salmonTone(strip.status));
  const soonColour = toneColour(palette, salmonSoonTone(strip.soon?.kind));
  const look = p1Look("1514");
  return (
    <View style={{ paddingTop: dated ? 10 : 14, paddingHorizontal: GUTTER, paddingBottom: 2 }} testID="salmon-strip">
      {dated && !p1Look("1514") && strip.runs.length > 0 && <DateRow todayAt={todayAt} dateLabel={dateLabel} palette={palette} show={w > 0} />}
      <BarHead title={head?.text ?? strip.title} tag={head?.tag ?? null} one={null} titleID="salmon-strip-title" palette={palette} tone={tone}
               wordID={`salmon-strip-st:${strip.status}`} word={strip.mark + strip.word}
               when={strip.when ?? null} date={dateLabel}
               meta={strip.when ? <Text style={[TYPE.meta, { color: palette.sub }]}>{strip.when}</Text> : null}
               soon={strip.soon ? <Text style={[TYPE.metaBold, { marginLeft: "auto", paddingVertical: 2, paddingHorizontal: 8, borderWidth: 1.5, color: soonColour, borderColor: soonColour }]}>{strip.soon.text}</Text> : null} />
      {/* (T820, owner 2026-11-16 21:37: "empty with no color on the calendar bar") a bar is its days: no runs, no track —
          an empty track is never drawn (core gives every card its year, a closed one the full closed bar) */}
      {wrapBar(look, strip.runs.length > 0 ? <View testID="salmon-strip-bar" style={{ marginTop: look ? 0 : 12, height: H }} onLayout={(e) => bar.setW(e.nativeEvent.layout.width)}
            accessible accessibilityRole="image" accessibilityLabel={salmonStripAria(strip.title, strip.word, strip.when)}>
        {w > 0 && (
          <Svg {...bar.svg}>
            {rects.map((r) => <SalmonRect key={r.i} x={r.at} w={r.rw} drawn={r.drawn} gear={r.gear} palette={palette} />)}
          </Svg>
        )}
        {w > 0 && <InSeasonBand palette={palette} />}
        {w > 0 && <Tick bar={bar} todayAt={todayAt} palette={palette} />}
      </View> : null, (l, b) => <P1BarRow look={l} word={strip.mark + strip.word} wordID={`salmon-strip-st:${strip.status}`} tone={tone}
                                   when={strip.when ? P1_WORDS.whenDate(strip.when, dateLabel) : dateLabel} todayAt={todayAt} w={w} palette={palette}>{b}</P1BarRow>)}
    </View>
  );
}

/** the order a key lists its states in, whichever bar they came from: open, closed, release, to be set, then the B.C. gear marks */
const KEY_ORDER = ["open", "closed", "release", "unknown", "gear:4", "gear:8", "gear:16"] as const;

/**
 * (T1286) THE CALENDAR'S ONE AXIS: the month initials once, under the last bar, and ONE key listing only the states that occur in either
 * bar (an entry the two bars share, same look and same words, is listed once; two different words for one look are both listed, so no
 * wording is lost), then the in-season band's entry. Nothing here decides anything: the entries are the two bars' own legends.
 */
export function CalendarAxis({ months, game, salmon, palette }: {
  months: readonly string[]; palette: Palette;
  /** the game-fish bar's legend (core `StripVM.legend`); null: no such bar */
  game: StripVM["legend"] | null;
  /** the salmon bar's legend (core `SalmonStripVM.legend`); null: no such bar */
  salmon: SalmonStripVM["legend"] | null }) {
  type Item = { sig: string; text: string; swatch: ReactNode; w: number };
  const items: Item[] = [];
  const add = (it: Item) => { if (!items.some((x) => x.sig === it.sig && x.text === it.text)) items.push(it); };
  for (const l of game ?? []) {
    const sig = l.bit === 0 ? "open" : l.bit === 1 ? "closed" : l.bit === 2 ? "release" : `gear:${l.bit}`, wd = l.bit <= 1 ? 14 : 12;
    add({ sig, text: legendText(l), w: wd, swatch: <RunRect x={0} w={wd} bits={l.bit === 0 ? 0 : l.bit} palette={palette} /> });
  }
  for (const l of salmon ?? []) {
    const sig = l.bit ? `gear:${l.bit}` : l.drawn, wd = l.drawn === "release" || l.bit ? 12 : 14;
    add({ sig, text: l.label, w: wd, swatch: <SalmonRect x={0} w={wd} drawn={l.drawn} gear={l.bit ?? 0} palette={palette} /> });
  }
  const rank = (sig: string) => KEY_ORDER.indexOf(sig as (typeof KEY_ORDER)[number]);
  items.sort((a, b) => rank(a.sig) - rank(b.sig));   // stable: the same look keeps game-fish words first
  // (0.12.1 proposal T1514 round 3) the months under the bars' own width (the answer's column beside them in A and B); a
  // calendar of one kind only (all closed, all open) draws no key: the big answer says it (owner 12-11)
  const look = p1Look("1514"), scale = useCappedScale(), inset = look === "a" || look === "b" ? (P1_ANSWER_W * scale) + SPACE.s3 : 0;
  const keyed = !look || items.length > 1;
  return (
    <View testID="calendar-axis" style={{ paddingHorizontal: GUTTER, ...(look === "a" ? { paddingLeft: GUTTER + inset } : look === "b" ? { paddingRight: GUTTER + inset } : {}) }}>
      <View testID="strip-months" style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
        {months.map((m, i) => <Text key={i} style={[TYPE.month, { color: palette.sub }]}>{m}</Text>)}
      </View>
      <View testID="strip-legend" style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 2, columnGap: 14, marginTop: 8 }}>
        {keyed && items.map((l) => (
          <View key={`${l.sig}|${l.text}`} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Svg width={l.w} height={10}>{l.swatch}</Svg>
            <Text testID="strip-legend-item" style={[TYPE.legend, { color: palette.ink }]}>{l.text}</Text>
          </View>
        ))}
        <InSeasonLegend palette={palette} />
      </View>
    </View>
  );
}
