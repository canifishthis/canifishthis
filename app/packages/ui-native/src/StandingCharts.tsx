/**
 * (T2196, owner 2027-01-01 "Chart 3: filled with the water's clarity", "I think we need normal band plus edge bands.") THE TWO CHARTS of the river
 * page and the gauge page, drawn from `@app/ui` `standingChart`; nothing is decided here.
 *
 *   NextDaysChart  the flow over the ranges that are low, normal and high on each day, named at the side in the map's own band colours. Measured
 *                  water is a solid fill under a solid line, forecast water is striped under a dashed one. With a likely range, that range is the one soft shape round the dashed line, and no stripes. The fill takes the water's clarity where
 *                  an estimate is given, else grey. Below a dam the forecast is a soft fan between the lowest and the highest it may be.
 *
 * Nothing is said by colour alone: each range has its name and its place, each clarity its word and how far its drop is filled, and what is forecast
 * has its stripes and dashes.
 *   PastYearChart  the river as one line over the range that is normal for each day. A tap, a hold and drag, a mouse or the arrow keys read a day.
 *
 * The stripes are plain polygons cut by the water's shape, never an SVG `<Pattern>`: iOS drew a turned pattern as nothing (T935, regs/stripes.ts).
 */
import { useId, useMemo, useRef } from "react";
import { View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureConfig, type TapGestureConfig } from "react-native-gesture-handler";
import { bandShort, figureIn, OUTLOOK_WORDS as W, type ClarityStep } from "@app/core";
import type { NextDays, PastYear } from "@app/ui";
import { useChartHover } from "./chartInput";
import { withWebProps } from "./gestureWeb";
import { CHART_STROKE } from "./icons";
import { Text } from "./Text";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "./type";
import { useScaleUpTo } from "./textScale";
import { SPACE, type Palette } from "./theme";

type ViewInstance = React.ComponentRef<typeof View>;
/** one colour for each clarity step, clear to dirty. A day with no estimate is grey: no colour of its own to mistake for a step or for a flow band */
export interface ClarityColours { readonly steps: Readonly<Record<ClarityStep, string>> }

const STRIPE = { step: 9, width: 3.5 } as const;
const BODY_WEB = { touchAction: "pan-y" } as const;
const PAN_Y = { touchAction: "pan-y" } as const;
/** how long a finger rests before its drag reads the chart and no longer scrolls the page (ms): the gauge chart's */
const HOLD_MS = 350;
const useSvgId = (name: string) => `${name}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
/** a label centred on `x`, whole at any text size, kept inside the chart */
const LABEL_W = 64;
/** the room of a value's label over the line */
const TAG_W = 168, PEAK_W = 84;
const f1 = (n: number) => n.toFixed(1);
const centred = (x: number) => ({ position: "absolute" as const, width: LABEL_W, left: x - LABEL_W / 2 });

export function NextDaysChart({ vm, palette, quantity, unit, normal, said, clarity }: {
  vm: NextDays; palette: Palette; quantity: string; unit: string;
  /** the normal range today, under the normal row's name; null: none */
  normal: string | null;
  /** the chart in words, for a screen reader */
  said: string;
  clarity?: ClarityColours;
}) {
  const past = useSvgId("past"), next = useSvgId("next"), water = useSvgId("water");
  const { plot, width, height } = vm, base = plot.y + plot.height;
  /** below a dam there is no most likely line, only how low and how high it may go */
  const alone = vm.forecast ? null : vm.range;
  const tone = (s: ClarityStep | null) => (clarity && s !== null ? clarity.steps[s] : palette.quiet);
  const filled = !!clarity && vm.fill.length > 0;
  const paint = filled ? `url(#${water})` : palette.faint;
  const stripes = useMemo(() => {
    const d: string[] = [];
    for (let x = vm.now.x - plot.height; x < width; x += STRIPE.step) d.push(`M${f1(x)} ${base}L${f1(x + plot.height)} ${plot.y}h${STRIPE.width}L${f1(x + STRIPE.width)} ${base}Z`);
    return d.join("");
  }, [vm.now.x, plot.height, plot.y, width, base]);
  const value = (v: number) => `${figureIn(v, quantity)} ${unit}`;
  const scale = useScaleUpTo(LABEL_SCALE);
  const tag = (x: number, top: number, words: string, testID: string, wide = TAG_W, w = Math.min(wide * scale, width - vm.now.x - 6)) => (
    <View pointerEvents="none" style={{ position: "absolute", width: w, left: Math.min(width - w - 4, Math.max(vm.now.x + 2, x - w / 2)), top,
                                        alignItems: x > width - w / 2 - 4 ? "flex-end" : "center" }}>
      <Text {...LABEL_PROPS} testID={testID} style={{ ...TYPE.metaBold, color: palette.ink, ...(wide === TAG_W ? { backgroundColor: palette.card, borderRadius: palette.r.chip, paddingHorizontal: SPACE.s1 } : null) }}>{words}</Text>
    </View>
  );
  return (
    <View testID="next-days-chart" role="img" aria-label={said} style={{ height, width, overflow: "hidden" }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <ClipPath id={past}><Path d={vm.measured.area || "M0 0Z"} /></ClipPath>
          <ClipPath id={next}><Path d={vm.forecast?.area ?? vm.range?.area ?? "M0 0Z"} /></ClipPath>
          {filled && (
            <LinearGradient id={water} gradientUnits="userSpaceOnUse" x1={plot.x} y1={0} x2={plot.x + plot.width} y2={0}>
              {vm.fill.map((s, k) => <Stop key={k} offset={s.at} stopColor={tone(s.step)} />)}
            </LinearGradient>
          )}
        </Defs>
        <Path testID="normal-band" d={vm.normal} fill={palette.band.normal} opacity={0.15} />
        {vm.rows.map((r) => <Rect key={r.key} x={0} y={r.y + 2} width={5} height={r.height - 4} rx={2} fill={palette.band[r.key]} />)}
        <G clipPath={`url(#${past})`}><Rect testID="measured-water" x={plot.x} y={plot.y} width={plot.width} height={plot.height} fill={paint} opacity={filled ? 0.85 : 0.4} /></G>
        {alone ? (
          <G testID="forecast-range">{alone.soft.map((d, k) => <Path key={k} d={d} fill={paint} opacity={filled ? 0.2 : 0.1} />)}</G>
        ) : vm.range ? (
          <G testID="likely-range">
            <Path d={vm.range.area} fill={paint} opacity={filled ? 0.38 : 0.26} />
          </G>
        ) : vm.forecast && (
          <G testID="forecast-water" clipPath={`url(#${next})`}>
            <Rect x={plot.x} y={plot.y} width={plot.width} height={plot.height} fill={paint} opacity={filled ? 0.55 : 0.28} />
            <Path d={stripes} fill={palette.card} opacity={0.6} />
          </G>
        )}
        {vm.limits.map((d, k) => <Path key={k} d={d} fill="none" stroke={palette.ink} strokeOpacity={k === 1 || k === 2 ? 0.3 : 0.14} {...CHART_STROKE.grid} />)}
        {vm.midnights.map((x) => <Line key={x} x1={x} x2={x} y1={base} y2={base + 5} stroke={palette.quiet} {...CHART_STROKE.grid} />)}
        <Line x1={plot.x} x2={width} y1={base} y2={base} stroke={palette.quiet} {...CHART_STROKE.grid} />
        {alone ? [alone.high, alone.low].map((d) => <Path key={d} d={d} fill="none" stroke={palette.ink} strokeOpacity={0.75} {...CHART_STROKE.edge} strokeDasharray="2,4" strokeLinecap="round" />)
          : vm.forecast && <Path d={vm.forecast.line} fill="none" stroke={palette.ink} {...CHART_STROKE.forecast} strokeDasharray="5,4" strokeLinejoin="round" />}
        {vm.peak && <Circle testID="peak-dot" cx={vm.peak.x} cy={vm.peak.y} r={4} fill={palette.ink} />}
        <Path d={vm.measured.line} fill="none" stroke={palette.ink} {...CHART_STROKE.measured} strokeLinejoin="round" strokeLinecap="round" />
        <Line x1={vm.now.x} x2={vm.now.x} y1={2} y2={base} stroke={palette.ink} {...CHART_STROKE.edge} />
        <Circle cx={vm.now.x} cy={vm.now.y} r={5.5} fill={palette.card} stroke={palette.ink} {...CHART_STROKE.measured} />
      </Svg>
      {vm.rows.map((r) => (
        <View key={r.key} pointerEvents="none" style={{ position: "absolute", left: 13, top: r.y, height: r.height, width: plot.x - 15, justifyContent: "center" }}>
          <Text maxFontSizeMultiplier={1.15} style={{ ...(r.key === "normal" ? TYPE.metaBold : TYPE.meta), color: palette.ink }}>{bandShort(r.key)}</Text>
          {r.key === "normal" && normal && <Text testID="normal-range" maxFontSizeMultiplier={1.15} style={{ ...TYPE.micro, color: palette.sub, letterSpacing: 0 }}>{normal}</Text>}
        </View>
      ))}
      <Text {...LABEL_PROPS} pointerEvents="none" style={{ ...TYPE.metaBold, color: palette.ink, position: "absolute", top: 0, right: width - vm.now.x + 8 }}>{W.measured}</Text>
      {(vm.forecast || vm.range) && <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.sub, position: "absolute", top: 0, left: vm.now.x + 8 }}>{W.forecast}</Text>}
      {alone ? (
        <>
          {tag(alone.most.x, Math.max(17 * scale, alone.most.y - 24), W.upTo(value(alone.most.value)), "next-days-most")}
          {tag(alone.least.x, Math.min(base - 20, alone.least.y + 8), W.downTo(value(alone.least.value)), "next-days-least")}
        </>
      ) : vm.peak && tag(vm.peak.x, Math.max(17 * scale, (vm.peak.y - vm.peak.top > 30 * scale ? vm.peak.y : Math.min(vm.peak.y, vm.peak.top)) - 9 - 17 * scale), value(vm.peak.value), "next-days-peak", PEAK_W)}
      {vm.days.map((d, k) => (
        <Text key={d.day} {...LABEL_PROPS} style={{ ...(k ? TYPE.meta : TYPE.metaBold), color: k ? palette.sub : palette.ink, ...centred(d.x), top: base + 7, textAlign: "center" }}>{d.label}</Text>
      ))}
    </View>
  );
}

/** how far the drop is filled: empty when clear, half when stained, full when dirty. Told without colour too, and the same on the map */
const DROP_FILL: Readonly<Record<ClarityStep, number>> = { 0: 0, 1: 0, 2: 0.5, 3: 1 };
const DROP = "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z";
/** HOW CLEAR THE WATER IS, as a drop. (jasij 2027-01-02, "A: empty drop, dash for not known") Null, not known: a short dash and never a drop, so a drop always means an estimate. */
export function ClarityDrop({ palette, clarity, step, size = 22 }: { palette: Palette; clarity: ClarityColours; step: ClarityStep | null; size?: number }) {
  const id = useSvgId("drop");
  if (step === null) return (
    <Svg testID="clarity-unknown" aria-hidden width={size} height={size} viewBox="0 0 24 24"><Path d="M8 13H16" stroke={palette.faint} {...CHART_STROKE.mark} strokeLinecap="round" /></Svg>
  );
  const tone = clarity.steps[3], filled = DROP_FILL[step];
  return (
    <Svg testID={`clarity-drop-${step}`} aria-hidden width={size} height={size} viewBox="0 0 24 24">
      {filled > 0 && <Defs><ClipPath id={id}><Path d={DROP} /></ClipPath></Defs>}
      {filled > 0 && <G clipPath={`url(#${id})`}><Rect testID="clarity-drop-fill" x={0} y={22 - 19.5 * filled} width={24} height={24} fill={tone} /></G>}
      <Path d={DROP} fill="none" stroke={tone} {...CHART_STROKE.mark} strokeLinejoin="round" />
    </Svg>
  );
}

/** The clarity of each day, under the chart's own day names: a drop a day, one word for days that are alike. Drawn only where an estimate is given. */
export function ClarityDays({ vm, palette, clarity }: { vm: NextDays; palette: Palette; clarity: ClarityColours }) {
  return (
    <View testID="clarity-days" style={{ height: 54, width: vm.width, overflow: "hidden", borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink, position: "absolute", left: 13, top: 18 }}>{W.clarity}</Text>
      {vm.days.map((d) => (
        <View key={d.day} accessible accessibilityLabel={`${d.label}: ${d.step === null ? W.noStep : W.steps[d.step]}`}
              style={{ ...centred(d.x), top: 7, alignItems: "center" }}>
          <ClarityDrop palette={palette} clarity={clarity} step={d.step} />
        </View>
      ))}
      {vm.clarityRuns.map((r) => r.step !== null && (
        <Text key={r.from} {...LABEL_PROPS} aria-hidden style={{ ...TYPE.micro, letterSpacing: 0, color: palette.ink, ...centred((r.from + r.to) / 2), top: 31, textAlign: "center" }}>{W.steps[r.step]}</Text>
      ))}
    </View>
  );
}

export function PastYearChart({ vm, palette, quantity, unit, onRead }: {
  vm: PastYear; palette: Palette; quantity: string; unit: string; onRead: (index: number) => void;
}) {
  const ref = useRef<ViewInstance>(null);
  const { plot, width, height, read } = vm, base = plot.y + plot.height;
  const live = useRef({ vm, onRead });
  live.current = { vm, onRead };
  const at = useMemo(() => (x: number) => live.current.onRead(live.current.vm.indexAt(x)), []);
  const hold = useMemo((): PanGestureConfig => withWebProps({
    runOnJS: true, disableReanimated: true, testID: "year-hold", maxPointers: 1, activateAfterLongPress: HOLD_MS,
    onActivate: (e) => at(e.x), onUpdate: (e) => at(e.x),
  } satisfies PanGestureConfig, BODY_WEB), [at]);
  const tap = useMemo((): TapGestureConfig => withWebProps({
    runOnJS: true, disableReanimated: true, testID: "year-tap", onDeactivate: (e) => { if (!e.canceled) at(e.x); },
  } satisfies TapGestureConfig, BODY_WEB), [at]);
  const gesture = useSimultaneousGestures(usePanGesture(hold), useTapGesture(tap));
  const hover = useMemo(() => (x: number | null) => { if (x !== null) at(x); }, [at]);
  useChartHover(ref, hover, true);
  const word = bandShort(read.standing), value = `${figureIn(read.value, quantity)} ${unit}`;
  const step = (by: number) => onRead(vm.step(read.index, by));
  return (
    <View ref={ref} collapsable={false}>
      <GestureDetector gesture={gesture} {...PAN_Y}>
        <View testID="past-year-chart" collapsable={false} accessible role="slider" tabIndex={0} aria-label={W.pickDay} aria-valuetext={W.yearAloud(W.date(read.day), word, value)}
              accessibilityActions={[{ name: "increment", label: W.later }, { name: "decrement", label: W.earlier }]}
              onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 7 : -7)}
              {...{ onKeyDown: (e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
                const k = e.nativeEvent.key;
                if (k !== "ArrowRight" && k !== "ArrowLeft") return;
                e.preventDefault?.();
                step(k === "ArrowRight" ? 1 : -1);
              } }} style={{ width, height }}>
          <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            <Path d={vm.low} fill={palette.band.below} opacity={0.45} />
            <Path d={vm.normal} fill={palette.band.normal} opacity={0.4} />
            <Path d={vm.high} fill={palette.band.above} opacity={0.4} />
            {[vm.low, vm.normal, vm.high].map((d) => <Path key={d} d={d} fill="none" stroke={palette.card} {...CHART_STROKE.grid} />)}
            {vm.yTicks.map((t) => <Line key={t.value} x1={plot.x} x2={width} y1={t.at} y2={t.at} stroke={palette.ink} strokeOpacity={0.14} {...CHART_STROKE.grid} />)}
            <Line x1={plot.x} x2={width} y1={base} y2={base} stroke={palette.line2} {...CHART_STROKE.grid} />
            <Path d={vm.line} fill="none" stroke={palette.ink} {...CHART_STROKE.year} strokeLinejoin="round" strokeLinecap="round" />
            <Line x1={read.x} x2={read.x} y1={plot.y - 6} y2={base} stroke={palette.ink} {...CHART_STROKE.edge} />
            <Circle cx={read.x} cy={read.y} r={5} fill={palette.card} stroke={palette.ink} {...CHART_STROKE.measured} />
          </Svg>
          <Text {...LABEL_PROPS} style={{ ...TYPE.micro, color: palette.sub, position: "absolute", left: 0, top: 0 }}>{unit}</Text>
          {vm.yTicks.map((t) => (
            <Text key={t.value} {...LABEL_PROPS} style={{ ...TYPE.figureSmall, color: palette.sub, position: "absolute", left: 0, width: plot.x - 6, textAlign: "right", top: t.at - 8 }}>{figureIn(t.value, quantity)}</Text>
          ))}
          {vm.xTicks.map((t) => (
            <Text key={t.label} {...LABEL_PROPS} style={{ ...TYPE.micro, color: palette.sub, ...centred(t.at), top: base + 6, textAlign: "center" }}>{t.label}</Text>
          ))}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s4, rowGap: SPACE.s1, marginTop: SPACE.s2 }}>
        {(["below", "normal", "above"] as const).map((b) => (
          <View key={b} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
            <View style={{ width: 14, height: 10, backgroundColor: palette.band[b], opacity: 0.55 }} />
            <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{bandShort(b)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
