/**
 * The year strip (T24 shape, drawn for T21's Keep tab): the day's status word, the when/soon line, the year's per-day bar
 * (the stored strip bits: open, closed hatch, release, fly-only, artificial flies, bait ban), the selected day's marker,
 * the month initials and the legend. tokens.md §5 YearStrip. No logic: runs, marker and words are the StripVM's.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
// (T910) the context lives in its own file, so the app's first script (index.ts) carries it without this strip
import { StripWidthHint } from "./stripWidth";
export { StripWidthHint };
import { View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { Text } from "../Text";
import { InkMark } from "../InkMark";
import { SourceTag } from "./SourceTag";
import Svg, { Polygon, Rect } from "react-native-svg";
import { CLOSED_STRIPES, FLIES_STRIPES, UPRIGHT_STRIPES, stripes, type StripeSet } from "./stripes";
import { answerMark, salmonStripAria, legendText, yearClosed, type SalmonDrawn, type SalmonStripVM, type StripVM } from "@app/core";
import { useCappedScale } from "../textScale";
import { TYPE } from "../type";
import { GUTTER, SPACE, type Palette } from "../theme";
import { useCoachTarget } from "../CoachMarks";
import { InSeasonBand, InSeasonLegend, InSeasonPointer } from "./InSeasonYear";
import { stripTone, soonTone, salmonTone, salmonSoonTone } from "@app/core";
import { toneColour } from "../tone";

export const GAP = 2, H = 10;

/** (T2125) a year bar's spoken name: what it said, then its closed dates ("Open today. Closed Jun 1–30.") */
export const barSaid = (words: string, runs: Parameters<typeof yearClosed>[0]): string => {
  const closed = yearClosed(runs);
  return closed ? `${words}. ${closed}.` : words;
};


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

/**
 * (T1514, owner 2026-12-11: "(A) normally except for narrow phone where calendar is smooshed then it becomes 2 line design
 * again (C)") THE BIG ANSWER BESIDE THE BAR. Every bar of the calendar block puts its answer ("✕ Closed", "✓ Open") in ONE
 * column of one width at the bar's left, centred on the bar's row; the mark has its own space, so the words start at one
 * place; the bars start at one place too, so the months line up under them. When the bar would be squeezed (a narrow phone,
 * large text: less than `MONTH_MIN` a month left), every bar of the block falls back to two lines: the answer above, the
 * bar its full width. No date in the block: the page top's day line says it once (owner 12-11 "it repeats date twice").
 * Layout only: the words and the marks are core's.
 */
export const MARK_W = 24, ANSWER_MIN = 124, MONTH_MIN = 16;

export interface AnswerCol {
  /** the answers beside the bars (A); false: above them (C) */
  readonly beside: boolean;
  /** the answer column's width, px: the widest answer of the block, at least `ANSWER_MIN` at the text size */
  readonly col: number;
  /** a bar's answer tells its natural width (mark space and words) */
  readonly report: (id: string, w: number) => void;
}
/** The calendar block's one answer column (`useAnswerColumn`, the Keep tab); none: the answers above their bars. */
export const AnswerColumn = createContext<AnswerCol | null>(null);

/** Whether the answers go beside the bars: the bar keeps at least `MONTH_MIN` px a month (at the text size) beside the column. */
export function answerBeside(row: number, col: number, scale: number): boolean {
  return row > 0 && row - col - SPACE.s3 >= 12 * MONTH_MIN * scale;
}

/** The Keep tab's answer column: measured from the tab's width (`onLayout`; before it, the window's) and its bars' answers. */
export function useAnswerColumn(): { value: AnswerCol; onLayout: (e: LayoutChangeEvent) => void } {
  const scale = useCappedScale();
  const { width } = useWindowDimensions();
  const [row, setRow] = useState<number | null>(null);
  const [ws, setWs] = useState<Readonly<Record<string, number>>>({});
  const report = useCallback((id: string, w: number) => setWs((p) => (p[id] === w ? p : { ...p, [id]: w })), []);
  const col = Math.ceil(Math.max(ANSWER_MIN * scale, ...Object.values(ws)));
  const inner = (row ?? width) - 2 * GUTTER;
  const value = useMemo(() => ({ beside: answerBeside(inner, col, scale), col, report }), [inner, col, scale, report]);
  return { value, onLayout: (e) => setRow(e.nativeEvent.layout.width) };
}

/** The bar's head: its name as a heading and the tag of whose rules it is, then the next change's pill. */
function BarHead({ title, tag, one, palette, titleID, soon }: {
  title: string | null; tag: string | null; one: string | null; palette: Palette; titleID: string;
  /** the next change's pill */ soon: ReactNode }) {
  if (!title && !tag && !soon) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: SPACE.s1 }}>
      {title ? <Text testID={titleID} accessibilityRole="header" accessibilityLabel={one ?? undefined} style={[TYPE.sectionHead, { color: palette.ink, flexShrink: 1 }]}>{title}</Text> : null}
      {tag ? <SourceTag text={tag} palette={palette} testID={`${titleID}:tag`} /> : null}
      {soon}
    </View>
  );
}

/** The big answer: the mark in its own space, then the word; a hidden twin tells the block its natural width. */
function Answer({ id, mark, word, tone, testID }: { id: string; mark: string; word: string; tone: string; testID: string }) {
  const ctx = useContext(AnswerColumn);
  const scale = useCappedScale();
  const markW = MARK_W * scale;
  return (
    <View>
      {/* the mark is drawn, not said: the word says it (a screen reader reads "Open", never "check mark Open") */}
      <View testID={testID} style={{ flexDirection: "row", alignItems: "center" }}>
        <Text testID={`${testID}:mark`} aria-hidden style={[TYPE.answer, { color: tone, width: markW }]}>{mark}</Text>
        <Text style={[TYPE.answer, { color: tone, flexShrink: 1 }]}>{word}</Text>
      </View>
      {ctx && (
        <Text testID={`${testID}:measure`} aria-hidden pointerEvents="none" onLayout={(e) => ctx.report(id, markW + e.nativeEvent.layout.width)}
              style={[TYPE.answer, { color: tone, position: "absolute", left: 0, top: 0, opacity: 0 }]}>{word}</Text>
      )}
    </View>
  );
}

/** The answer and its bar: beside it in the block's column (A), or above it with the bar full width (C). `under`: a line under
 *  the answer (T1944). Beside the bar it stands in the free room of the answer's column, next to the months, so the bar
 *  stays level with its answer. */
function AnswerRow({ answer, bar, under = null }: { answer: ReactNode; bar: ReactNode; under?: ReactNode }) {
  const ctx = useContext(AnswerColumn);
  if (ctx?.beside) return (
    <View testID="answer-row" style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s3, marginTop: SPACE.s2 }}>
      <View style={{ width: ctx.col }}>
        {answer}
        {under && <View style={{ position: "absolute", top: "100%", left: 0, right: 0 }}>{under}</View>}
      </View>
      <View style={{ flex: 1 }}>{bar}</View>
    </View>
  );
  return (
    <View testID="answer-stack" style={{ marginTop: SPACE.s2 }}>
      {answer}
      {under}
      {bar ? <View style={{ marginTop: SPACE.s2 }}>{bar}</View> : null}
    </View>
  );
}

/** (T1944) "✕ No ice fishing" under the game fish's answer, on an open winter day; the mark is drawn, the words say it. As big
 *  as the block's name (owner 2026-12-24: "But bigger"), on one line: its width counts for the block's answer column. */
function IceBan({ words, palette }: { words: string; palette: Palette }) {
  const ctx = useContext(AnswerColumn);
  const markW = MARK_W * useCappedScale();
  return (
    <View testID="keep-ice" style={{ flexDirection: "row" }}>
      <Text aria-hidden style={[TYPE.value, { color: palette.closed, width: markW, textAlign: "center" }]}>{answerMark("closed")}</Text>
      <Text style={[TYPE.value, { color: palette.ink, flexShrink: 1 }]}>{words}</Text>
      {ctx && (
        // the words' own width, whatever room the column has now: a wide row, cut to nothing (a phone wraps a text to its parent)
        <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, top: 0, height: 0, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", width: 1000 }}>
            <Text testID="keep-ice:measure" onLayout={(e) => ctx.report("ice", markW + e.nativeEvent.layout.width)} style={TYPE.value}>{words}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

/** the day's tick on a bar: the same x on every bar of the block, so the two bars read as one calendar */
function Tick({ bar, todayAt, palette }: { bar: ReturnType<typeof useBarWidth>; todayAt: number; palette: Palette }) {
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", top: -4, ...bar.marker(todayAt), width: 2, height: H + 8 }}>
      <InkMark palette={palette} height={H + 8} />
    </View>
  );
}

export function YearStrip({ strip, palette, title = null, hours = null, tag = null, one = null, dated = true }: { strip: StripVM; palette: Palette; title?: string | null;
  /** (T1207) the ONE block for both fish (core `banner.schedule.label`): its title row wraps and a screen reader hears this */
  one?: string | null;
  /** whose rules the bar is, beside its name */
  tag?: string | null;
  /** (T473) a daylight-only closure's real hours on the day, said with the status ("Daylight only · fishing 7:04–18:37") */
  hours?: string | null;
  /** (T1286) the first bar of the calendar block (its room above; T1514: no date in the block) */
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
  const soon = rest.find((l) => l.kind === "soon" || l.kind === "soonOpen");
  return (
    <View ref={coach} collapsable={false} style={{ paddingTop: dated ? 10 : 14, paddingHorizontal: GUTTER, paddingBottom: 2 }} testID="keep-strip">
      {/* (T1514) the pill sits above the answer, so its own id: the first `st:open|closed` on the page stays the answer (seo T193) */}
      <BarHead title={title} tag={tag} one={one} titleID="keep-strip-title" palette={palette}
               soon={soon ? <Text testID={soon.kind === "soonOpen" ? "st:open:soon" : "st:closed:soon"} style={[TYPE.metaBold, { paddingVertical: 2, paddingHorizontal: 8, borderWidth: 1.5,
                 color: toneColour(palette, soonTone(soon.kind)), borderColor: toneColour(palette, soonTone(soon.kind)) }]}>{soon.text}</Text> : null} />
      {/* (T1167) a notice in force on the page: the status line points at it (the answer stays the book's) */}
      <InSeasonPointer palette={palette} on="strip" />
      {!!hours && <Text testID="keep-daylight" style={[TYPE.metaBold, { color: palette.ink, marginTop: 2 }]}>{hours}</Text>}
      {/* (T40) the bar is one picture to a screen reader, named by the status line ("Open today"); the marker's date is the
          page top's day line. The key and the months are the block's, under the last bar. */}
      <AnswerRow answer={<Answer id="game" mark={answerMark(strip.status)} word={status?.text ?? ""} tone={tone} testID={`st:${strip.status}`} />}
                 under={strip.ice ? <IceBan words={strip.ice} palette={palette} /> : null}
                 bar={(
        <View testID="strip-bar" style={{ height: H }} onLayout={(e) => bar.setW(e.nativeEvent.layout.width)}
              accessible accessibilityRole="image" accessibilityLabel={barSaid(strip.line.filter((l) => l.kind !== "later").map((l) => l.text).join(" "), strip.runs.map((r) => ({ days: r.days, closed: ((r.bits ?? 0) & 1) === 1 })))}>
          {w > 0 && (
            <Svg {...bar.svg}>
              {rects.map((r) => <RunRect key={r.i} x={r.at} w={r.rw} bits={r.bits} palette={palette} />)}
            </Svg>
          )}
          {/* (T1167) a dated notice's range, over its days */}
          {w > 0 && <InSeasonBand palette={palette} />}
          {w > 0 && <Tick bar={bar} todayAt={strip.todayAt} palette={palette} />}
        </View>
      )} />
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
export function SalmonYearStrip({ strip, todayAt, palette, head = null, dated = true }: {
  strip: SalmonStripVM; todayAt: number; palette: Palette;
  /** the block's name and tag in place of the bar's title */
  head?: { readonly text: string; readonly tag: string } | null;
  /** (T1286) the first bar of the calendar block (its room above; T1514: no date in the block) */
  dated?: boolean }) {
  const bar = useBarWidth(), w = bar.at;
  const total = strip.runs.reduce((a, r) => a + r.days, 0) || 365;
  const room = Math.max(0, w - GAP * (strip.runs.length - 1));
  let x = 0;
  const rects = strip.runs.map((r, i) => { const rw = (room * r.days) / total, at = x; x += rw + GAP; return { at, rw, drawn: r.drawn, gear: r.gear, i }; });
  const tone = toneColour(palette, salmonTone(strip.status));
  const soonColour = toneColour(palette, salmonSoonTone(strip.soon?.kind));
  return (
    <View style={{ paddingTop: dated ? 10 : 14, paddingHorizontal: GUTTER, paddingBottom: 2 }} testID="salmon-strip">
      <BarHead title={head?.text ?? strip.title} tag={head?.tag ?? null} one={null} titleID="salmon-strip-title" palette={palette}
               soon={strip.soon ? <Text style={[TYPE.metaBold, { paddingVertical: 2, paddingHorizontal: 8, borderWidth: 1.5, color: soonColour, borderColor: soonColour }]}>{strip.soon.text}</Text> : null} />
      {/* (T820, owner 2026-11-16 21:37: "empty with no color on the calendar bar") a bar is its days: no runs, no track —
          an empty track is never drawn (core gives every card its year, a closed one the full closed bar) */}
      <AnswerRow answer={<Answer id="salmon" mark={strip.mark} word={strip.word} tone={tone} testID={`salmon-strip-st:${strip.status}`} />}
                 bar={strip.runs.length > 0 ? (
        <View testID="salmon-strip-bar" style={{ height: H }} onLayout={(e) => bar.setW(e.nativeEvent.layout.width)}
              accessible accessibilityRole="image" accessibilityLabel={barSaid(salmonStripAria(strip.title, strip.word, strip.when), strip.runs.map((r) => ({ days: r.days, closed: r.drawn === "closed" })))}>
          {w > 0 && (
            <Svg {...bar.svg}>
              {rects.map((r) => <SalmonRect key={r.i} x={r.at} w={r.rw} drawn={r.drawn} gear={r.gear} palette={palette} />)}
            </Svg>
          )}
          {w > 0 && <InSeasonBand palette={palette} />}
          {w > 0 && <Tick bar={bar} todayAt={todayAt} palette={palette} />}
        </View>
      ) : null} />
      <LaterLine text={strip.later} palette={palette} testID="salmon-strip-later" />
    </View>
  );
}

/** (T2144) The next closure under its bar all year, quiet; the red box says it in its last 21 days. */
function LaterLine({ text, palette, testID, inset = true }: { text: string | null; palette: Palette; testID: string; inset?: boolean }) {
  const ctx = useContext(AnswerColumn);
  return text === null ? null : (
    <Text testID={testID} style={[TYPE.meta, { color: palette.sub, marginTop: 4, ...(inset && ctx?.beside ? { marginLeft: ctx.col + SPACE.s3 } : {}) }]}>{text}</Text>
  );
}

/** the order a key lists its states in, whichever bar they came from: open, closed, release, to be set, then the B.C. gear marks */
const KEY_ORDER = ["open", "closed", "release", "unknown", "gear:4", "gear:8", "gear:16"] as const;

/**
 * (T1286) THE CALENDAR'S ONE AXIS: the month initials once, under the last bar, and ONE key listing only the states that occur in either
 * bar (an entry the two bars share, same look and same words, is listed once; two different words for one look are both listed, so no
 * wording is lost), then the in-season band's entry. Nothing here decides anything: the entries are the two bars' own legends.
 */
export function CalendarAxis({ months, game, salmon, later = null, palette }: {
  /** (T2144) the game fish's next closure, further off than its red box says: under the months of its bar */
  later?: string | null;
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
  // (T1514, owner 2026-12-10: "if a calendar only has a single type ... it doesnt need a legend because the big text says it")
  // a calendar of one kind of day only (all closed, all open) draws no key: the big answer says it; the months sit under the
  // bars' own width (the answer column beside them)
  const ctx = useContext(AnswerColumn);
  const keyed = items.length > 1;
  return (
    <View testID="calendar-axis" style={{ paddingHorizontal: GUTTER, ...(ctx?.beside ? { paddingLeft: GUTTER + ctx.col + SPACE.s3 } : {}) }}>
      {/* (T2125) twelve single letters say nothing aloud: the bar's own name has the closed dates */}
      <View testID="strip-months" aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
        {months.map((m, i) => <Text key={i} style={[TYPE.month, { color: palette.sub }]}>{m}</Text>)}
      </View>
      <LaterLine text={later} palette={palette} testID="keep-strip-later" inset={false} />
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
