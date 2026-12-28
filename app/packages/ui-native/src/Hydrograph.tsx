/**
 * Draws a hydrograph. Computes nothing.
 *
 * Every number here arrived from `@app/ui`'s `buildHydrograph`. That is what makes the
 * desktop chart free: it is a different renderer over identical arithmetic, so the two
 * cannot disagree about what the water did.
 *
 * ZOOMABLE AND READABLE (owner 2026-10-21: "look at data better"). Given a `ChartView`'s actions (`view`), the plot
 * takes a pinch or a mouse wheel to zoom where it is, a drag to move along a zoomed window, a tap or a hover to read
 * the value under it, and a double-tap to see the whole chart again — with − / + / "Whole chart" buttons, small in the
 * plot's top-right corner (T920), for anyone who does not gesture. The recognisers only MEASURE: what a zoom, a pan and a nearest sample are
 * is core's (`chartZoom.ts`), the state is @app/ui's (`useChartView`), and the words are core's.
 */
import { useId, useMemo, useRef } from "react";
import { useChartGestures } from "./chartGestures";
import { chartReadoutLine, CONDITIONS_WORDS, isForecastModel, wheelFactor } from "@app/core";
import { forecastDash, MARK_FONT, type ChartView, type Hydrograph as Shape } from "@app/ui";
import { View, type ViewInstance } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Chip } from "./Chip";
import { GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { chartPointer, useChartHover, useChartWheel } from "./chartInput";
import { TYPE } from "./type";
import { SwipeShield } from "./ViewSwipe";
import { RANGE_FILL, SPACE, type Palette } from "./theme";
import { hitProps } from "./regs/hit";

/** The axis labels' size: the chart is built at the width it is drawn, so a label is drawn at its own size. */
const TICK = 11;
/** (T985 #4) `touch-action` for the body (the page keeps vertical scrolling) and for what owns every touch */
const BODY_TOUCH = { touchAction: "pan-y" } as const;
const OWN_TOUCH = { touchAction: "none" } as const;

/** What the chart can be asked to do: `useChartView`'s actions, its read-out, and whether it is zoomed. */
export type ChartActions = Pick<ChartView, "zoomed" | "readout" | "zoomIn" | "zoomOut" | "fit" | "zoomAt" | "zooms" | "panBy"
                                | "probeAt" | "step" | "rest">;

/**
 * (T367) a forecast model in the legend: tap to draw it; (T377) several are drawn at once, a tap on one drawn hides it.
 * (T895) Its colour and dash are the MODEL's (`modelLook`, from `key`), the same as its trace's, never handed in.
 */
export interface LegendModel { readonly key: string; readonly label: string; readonly on: boolean; readonly onPress: () => void }

/**
 * (T895) HOW A MODEL IS DRAWN: its own colour token (`Palette.forecast`) and its own dash (`forecastDash`), for its trace,
 * its ribbon, its end dot and its legend switch alike, so a line and its entry cannot disagree. A model with no token of
 * its own (one the publisher added after this build) is drawn in the chart's trace colour with the "other" dash.
 */
function modelLook(palette: Palette, model: string | null, colour: string): { colour: string; dash: string } {
  return { colour: model !== null && isForecastModel(model) ? palette.forecast[model] : colour, dash: forecastDash(model ?? "") };
}

export function Hydrograph({ shape, palette, colour, label, unit,
                             forecastLabel, models, realtime, view }:
  { shape: Shape; palette: Palette; colour: string; label?: string;
    /** the quantity's unit, drawn at the plot's top-left */
    unit?: string;
    /** e.g. "ELF · 30 days" — which model is drawing the dashes (when the legend has no model entries). */
    forecastLabel?: string;
    /** (T367) the running models, as legend entries: tap one to draw it. Replaces the model selector. */
    models?: readonly LegendModel[];
    /** (T398) the entry that turns the forecast off (the measured line alone), beside the models — on every gauge
        with a forecast running, so a forecast can always be switched fully off */
    realtime?: { readonly on: boolean; readonly onPress: () => void };
    /** Present, the chart zooms, pans and reads out; absent, it is a picture. */
    view?: ChartActions }) {
  const { box } = shape;
  const clip = `plot${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const windowed = !!view?.zoomed;
  const readout = view?.readout ?? null;
  const fc = shape.forecast;
  const fcLook = fc ? modelLook(palette, fc.key, colour) : null;
  const hint = CONDITIONS_WORDS.zoomHint[chartPointer()];
  const svg = (
      <Svg width="100%" height={box.height} viewBox={`0 0 ${box.width} ${box.height}`}>
        {/* THE PLOT'S RECTANGLE: a zoomed window's lines run on past its edges and are cut there. */}
        <Defs>
          <ClipPath id={clip}>
            <Rect x={shape.plot.x} y={0} width={shape.plot.width} height={box.height} />
          </ClipPath>
        </Defs>
        {/* gridlines first, so nothing draws on top of the data */}
        <G>
          {shape.yTicks.map((t) => (
            <Line key={`g${t.value}`} x1={box.padLeft} y1={t.at}
                  x2={box.width - box.padRight} y2={t.at}
                  stroke={palette.line} strokeWidth={1} />
          ))}
        </G>
        <G clipPath={windowed ? `url(#${clip})` : undefined}>
        {/* widest envelope first: min-max, then 10th-90th, then the middle half */}
        {shape.envelopes.map((e) => (
          <Path key={`e${e.band}`} d={e.d} fill={palette.ink}
                fillOpacity={e.band === "wide" ? RANGE_FILL.band : RANGE_FILL.middle} />
        ))}
        {/* EARLIER YEARS, thin and quiet. Each is a real year of record, so they are lines
            rather than another band — a reader comparing this summer with last one needs to
            see a year, not an average of years. Faded by age so the most recent reads first. */}
        {shape.priorYears.map((y, i) => (
          <Path key={y.year} d={y.d} fill="none" stroke={palette.sub}
                strokeWidth={1.1} strokeOpacity={0.65 - i * 0.2}
                strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {shape.median !== "" && (
          <Path d={shape.median} fill="none" stroke={palette.sub}
                strokeWidth={1.2} strokeDasharray={MEDIAN_DASH} />
        )}
        {shape.line !== "" && (
          <Path d={shape.line} fill="none" stroke={colour} strokeWidth={2.4}
                strokeLinejoin="round" strokeLinecap="round" />
        )}
        {/* THE FORECAST, VISIBLY NOT A MEASUREMENT. It sits past the boundary rule, its
            band is fainter than the record's, and its line is dashed — three cues, because
            one is a legend nobody read. A model run drawn in the same stroke as an
            observation is the worst thing this chart could do. */}
        {/* TODAY, drawn whether or not a forecast follows it. On the seasonal chart the
            record simply stops here and the rest of the frame is band; without the rule a
            reader cannot tell where the measuring ended and the season's shape took over. */}
        {/* (T604) THE DAY MARKS: today first and strongest (solid, ink, bold) where the reading line ends; the Conditions
            day in the line's colour; the regulations day quiet. Where each label sits is core's `layoutDayMarks`
            (placed in `buildHydrograph`, so web and phone agree and no two labels meet). */}
        {shape.marks.map((m) => {
          const today = m.kind === "today";
          const stroke = today ? palette.ink : m.kind === "conditions" ? colour : palette.sub;
          return (
            <G key={`${m.kind}${m.x}`} testID={`chart-mark-${m.kind}`}>
              <Line x1={m.x} y1={box.padTop} x2={m.x} y2={box.height - box.padBottom} stroke={stroke}
                    strokeWidth={today ? 1.6 : m.kind === "conditions" ? 1.4 : 1}
                    strokeDasharray={today ? undefined : "2,3"} />
              {m.placed && (
                <SvgText x={m.tx} y={m.ty} textAnchor={m.anchor} fontSize={MARK_FONT}
                         fontFamily={today ? TYPE.metaBold.fontFamily : TYPE.meta.fontFamily} fill={today ? palette.ink : palette.sub}>{m.text}</SvgText>
              )}
            </G>
          );
        })}
        {/* (T895) the chosen model in ITS colour and dash: its ribbon, trace and end dot */}
        {fc && (
          <G testID={`chart-forecast-${fc.key ?? "model"}`}>
            {fc.band !== "" && (
              <Path d={fc.band} fill={fcLook!.colour} fillOpacity={0.13} />
            )}
            <Path d={fc.line} fill="none" stroke={fcLook!.colour} strokeWidth={1.8}
                  strokeDasharray={fcLook!.dash} strokeLinecap="round" strokeLinejoin="round" />
            {fc.end && (
              <Circle cx={fc.end.x} cy={fc.end.y} r={2.6}
                      fill={palette.card} stroke={fcLook!.colour} strokeWidth={1.6} />
            )}
          </G>
        )}
        {/* (T377) THE OTHER MODELS DRAWN AT ONCE: each its trace alone, thinner (the ribbon is the chosen model's);
            (T895) each in its own colour and dash */}
        {shape.alsoForecasts.map((a) => {
          const look = modelLook(palette, a.key, colour);
          return (
            <G key={a.key} testID={`chart-also-${a.key}`}>
              <Path d={a.line} fill="none" stroke={look.colour} strokeWidth={1.4} strokeDasharray={look.dash}
                    strokeLinecap="round" strokeLinejoin="round" />
              {a.end && <Circle cx={a.end.x} cy={a.end.y} r={2.2} fill={palette.card} stroke={look.colour} strokeWidth={1.3} />}
            </G>
          );
        })}
        {shape.now && (
          <Circle cx={shape.now.x} cy={shape.now.y} r={4}
                  fill={colour} stroke={palette.card} strokeWidth={2} />
        )}
        </G>
        {/* THE READ-OUT'S CROSSHAIR: where the value said above the chart sits. Dashed, as an annotation. */}
        {readout && (
          <G>
            <Line x1={readout.x} y1={box.padTop} x2={readout.x} y2={box.height - box.padBottom}
                  stroke={palette.ink} strokeOpacity={0.5} strokeWidth={1} strokeDasharray="3,2" />
            <Circle cx={readout.x} cy={readout.y} r={4.5} fill={palette.card} stroke={palette.ink}
                    strokeWidth={2} />
          </G>
        )}
        <G>
          {/* (T920) THE VALUES INSIDE THE PLOT, ON ITS RIGHT, each sitting on its gridline; the top one hangs under its
              line, clear of the band over the plot (the unit and the zoom buttons). (T920 round 3) In the app's face: an
              svg text with no family was the browser's serif on the web */}
          {shape.yTicks.map((t) => (
            <SvgText key={`y${t.value}`} x={box.width - box.padRight - 2}
                     y={t.at - TICK - 2 < box.padTop ? t.at + TICK + 1 : t.at - 4}
                     fontSize={TICK} fontFamily={TYPE.meta.fontFamily} fill={palette.faint} textAnchor="end">
              {t.label}
            </SvgText>
          ))}
          {shape.xTicks.map((t) => (
            <SvgText key={`x${t.value}`} x={t.at} y={box.height - 7}
                     fontSize={TICK} fontFamily={TYPE.meta.fontFamily} fill={palette.faint} textAnchor={t.anchor ?? "middle"}>
              {t.label}
            </SvgText>
          ))}
        </G>
      </Svg>
  );
  // (T1684) the image is the drawing alone: a screen reader skips what is inside one, and the date bar was
  // (T2006) `accessible`: an iPhone's VoiceOver reaches a drawn part only with it
  const picture = <View accessible accessibilityRole="image" accessibilityLabel={label ?? CONDITIONS_WORDS.hydrograph.label}>{svg}</View>;
  return (
    <View style={{ gap: SPACE.s2 }}>
      {view && <ReadoutRow palette={palette} view={view} />}
      {/* THE PLOT IS READ WITH A FINGER: inside a water's view swipe a drag on it is the chart's (zoom, pan, read-out;
          see ViewSwipe); the band over it and the key are controls and text, and swipe with the page */}
      <View>
        <SwipeShield>
          {view ? <Gestures view={view} plotX={shape.plot.x} box={box} palette={palette}>{picture}</Gestures> : picture}
        </SwipeShield>
        <PlotBand palette={palette} view={view} unit={unit} height={box.padTop} />
      </View>
      {/* (T1511, owner: "own line under chart") how to work the chart, whole on its own line at any text size; it stays
          while a value is read, so reading one never moves the key */}
      {view && <Text testID="chart-hint" style={{ ...TYPE.micro, color: palette.sub }}>{hint}</Text>}
      {/* A KEY, because four things share one frame and only one of them is a measurement. Drawn from the same palette
          and the same `colour` the paths use, so a swatch cannot end up describing a line of a different shade. */}
      <View testID="chart-legend" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14,
                                           rowGap: 6 }}>
        <Key palette={palette} label={CONDITIONS_WORDS.key.reading} swatch="line" colour={colour} />
        {shape.envelopes.length > 0 && (
          <>
            <Key palette={palette} label={CONDITIONS_WORDS.key.middleHalf} swatch="fill" colour={palette.ink} />
            <Key palette={palette} label={CONDITIONS_WORDS.key.band} swatch="faintfill"
                 colour={palette.ink} />
            <Key palette={palette} label={CONDITIONS_WORDS.key.median} swatch="dash" colour={palette.sub} dash={MEDIAN_DASH} />
          </>
        )}
        {shape.envelopes.length === 0 && (
          <Text style={{ ...TYPE.micro, color: palette.sub }}>{CONDITIONS_WORDS.key.noEnvelope}</Text>
        )}
        {shape.priorYears.map((y) => (
          <Key key={y.year} palette={palette} label={String(y.year)} swatch="line"
               colour={palette.sub} />
        ))}
        {/* (T367) THE MODELS ARE LEGEND ENTRIES: the one drawn is filled, a tap on another draws it (the model
            selector they replace was a third row of controls); one model running is a plain entry */}
        {models && (models.length > 1 || realtime) ? (
          <>
            {models.map((m) => {
              // (T895) on: the model's own colour, on its border and its swatch, as its trace; off: grey, in its own dash
              const look = modelLook(palette, m.key, colour);
              return (
                <Chip key={m.key} palette={palette} look="toggle" role="checkbox" label={m.label} on={m.on} onPress={m.onPress}
                      testID={`chart-model-${m.key}`} a11yLabel={CONDITIONS_WORDS.key.model(m.label, m.on)}
                      leading={<KeyMark swatch="dash" dash={look.dash} colour={m.on ? look.colour : palette.sub} />} />
              );
            })}
            {/* (T398) the forecast fully off: the measured line alone */}
            {realtime && (
              <Chip palette={palette} look="toggle" role="radio" label={CONDITIONS_WORDS.key.realtime} on={realtime.on} onPress={realtime.onPress}
                    testID="chart-model-off" a11yLabel={CONDITIONS_WORDS.key.realtimeLabel(realtime.on)}
                    leading={<KeyMark swatch="line" colour={realtime.on ? colour : palette.sub} />} />
            )}
          </>
        ) : fcLook && (
          <Key palette={palette} label={forecastLabel ?? "forecast"} swatch="dash" dash={fcLook.dash}
               colour={fcLook.colour} />
        )}
      </View>

      {/* THE CENTRE'S OWN WORDS (the CSV header's disclaimer) are drawn by the caller, in
          the Conditions fold, while a forecast is on screen (P16 item 3). */}
    </View>
  );
}

/** (T920; T1395) the zoom buttons' size: 44 x 44 drawn, the touch rule, in the plot's top band */
const ZOOM = 44;

/**
 * (T920) THE BAND OVER THE PLOT, inside the chart's top margin: the unit at the left, and the zoom buttons, small, in the
 * top-right corner, for anyone who does not gesture. (T1568, owner 2026-12-14: "Cant see number here. It is cut off") The value
 * under the finger is NOT here: on a narrow phone it ran under the buttons. It has its own row over the chart (`ReadoutRow`).
 */
function PlotBand({ palette, view, unit, height }: { palette: Palette; view?: ChartActions; unit?: string; height: number }) {
  return (
    <View pointerEvents="box-none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, height, flexDirection: "row", alignItems: "center",
                   gap: SPACE.s2, paddingLeft: 4 }}>
      {unit ? <Text testID="chart-unit" style={{ ...TYPE.micro, color: palette.sub }}>{unit}</Text> : null}
      {view && <ZoomButtons palette={palette} view={view} />}
    </View>
  );
}

function ZoomButtons({ palette, view }: { palette: Palette; view: ChartActions }) {
  const W = CONDITIONS_WORDS;
  return (
    <View style={{ flexDirection: "row", gap: SPACE.s1, marginLeft: "auto" }} accessibilityRole="toolbar"
          accessibilityLabel={W.zoom.group}>
      <ZoomButton palette={palette} label={W.zoom.out} glyph="−" onPress={view.zoomed ? view.zoomOut : undefined} />
      <ZoomButton palette={palette} label={W.zoom.in} glyph="+" onPress={view.zoomIn} />
      <ZoomButton palette={palette} label={W.zoom.fit} glyph="⤢" onPress={view.zoomed || view.readout ? view.fit : undefined} />
    </View>
  );
}

/**
 * (T1568, owner 2026-12-14: option A) THE READ-OUT, on its own row over the chart: the value first, then when (core's
 * `chartReadout`). The row is always two lines tall, so reading a value never moves the chart; each line wraps whole, never
 * cut, at any width or text size.
 */
function ReadoutRow({ palette, view }: { palette: Palette; view: ChartActions }) {
  const r = view.readout?.said ?? null;
  return (
    <View testID="chart-readout" accessibilityLiveRegion="polite" style={{ minHeight: 2 * (TYPE.metaBold.lineHeight ?? 18) }}>
      {r && (
        <>
          <Text testID="chart-readout-value" style={{ ...TYPE.metaBold, color: palette.ink }}>{r.norm ? `${r.what} · ${r.norm}` : r.what}</Text>
          <Text testID="chart-readout-when" style={{ ...TYPE.meta, color: palette.sub }}>{r.when}</Text>
        </>
      )}
    </View>
  );
}

/** A zoom control. `onPress` omitted means disabled, said to a screen reader (AGENTS 34). */
function ZoomButton({ palette, label, glyph, onPress }: {
  palette: Palette; label: string; glyph: string; onPress?: () => void;
}) {
  const off = !onPress;
  return (
    <Pressable {...hitProps({ w: ZOOM, h: ZOOM })} onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label}
               aria-disabled={off}
               style={{ width: ZOOM, height: ZOOM, alignItems: "center",
                        justifyContent: "center", borderRadius: palette.r.pill, borderWidth: 1,
                        borderColor: palette.line, backgroundColor: palette.card, opacity: off ? 0.45 : 1 }}>
      <Text style={{ ...TYPE.meta, color: palette.sub }}>{glyph}</Text>
    </Pressable>
  );
}

/**
 * THE PLOT'S GESTURES. A pinch zooms about its centre; a one-finger (or mouse) drag moves along a ZOOMED window and is
 * not claimed otherwise, so the page still scrolls and a sideways swipe still reaches whatever owns it; a tap reads
 * the value under it; a double-tap shows the whole chart; a mouse reads as it moves and its wheel zooms where it
 * points — only while there is zoom left to do, else the page scrolls (both `chartInput.web.ts`). `touchAction` leaves vertical scrolling to the browser.
 */
/** (T985 #4) the handle on the date bar: its visible disc, and the 44-wide touch strip around it */
const HANDLE = 18;
const HANDLE_HIT = 44;

function Gestures({ view, plotX, box, palette, children }: {
  view: ChartActions; plotX: number; box: Shape["box"]; palette: Palette; children: React.ReactNode;
}) {
  const ref = useRef<ViewInstance>(null);
  const live = useRef(view);
  live.current = view;
  // A wheel the window cannot use (out at the whole chart, in at the narrowest) is NOT taken: the page scrolls on.
  const wheel = useMemo(() => (x: number, dy: number) => {
    const f = wheelFactor(dy);
    if (!live.current.zooms(f)) return false;
    live.current.zoomAt(x, f);
    return true;
  }, []);
  useChartWheel(ref, wheel, true);
  // A MOUSE READS AS IT MOVES (the browser's own pointer events: RNGH's Hover never fired under a desktop mouse here).
  const hover = useMemo(() => (x: number | null) => live.current.probeAt(x === null || x < plotX ? null : x), [plotX]);
  useChartHover(ref, hover, true);
  const plotWidth = box.width - box.padRight - plotX;
  const { body, handle, axis } = useChartGestures(view, plotX, plotWidth);
  const r = view.readout;
  const W = CONDITIONS_WORDS.scrub;
  return (
    // The browser listeners hang on an OUTER view: GestureDetector takes its child's ref for its own handlers, and a ref
    // shared with it was never set here (the wheel and the mouse read-out did nothing in a browser).
    <View ref={ref} collapsable={false}>
      <View>
        <GestureDetector gesture={body} {...BODY_TOUCH}>
          <View collapsable={false}>{children}</View>
        </GestureDetector>
        {(r ?? view.rest) && (
          // THE DATE BAR'S HANDLE: drag it to scrub; arrows (keyboard) and increment / decrement (screen reader) step it. (T1684) It is
          // here before anything is read, unseen and out of the finger's way at the newest reading, so a keyboard can reach it: focus reads there
          <GestureDetector gesture={handle} {...OWN_TOUCH}>
            <View testID="chart-handle" accessible role="slider" tabIndex={0} aria-label={W.handle} aria-valuetext={chartReadoutLine((r ?? view.rest!).said)}
                  pointerEvents={r ? "auto" : "none"} onFocus={() => { if (!live.current.readout) live.current.step(0); }}
                  accessibilityActions={[{ name: "increment", label: W.later }, { name: "decrement", label: W.earlier }]}
                  onAccessibilityAction={(e) => { live.current.step(e.nativeEvent.actionName === "increment" ? 1 : -1); }}
                  {...{ onKeyDown: (e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
                    const k = e.nativeEvent.key;
                    if (k !== "ArrowRight" && k !== "ArrowLeft") return;
                    e.preventDefault?.();
                    live.current.step(k === "ArrowRight" ? 1 : -1);
                  } }}
                  style={{ position: "absolute", left: (r ?? view.rest!).x - HANDLE_HIT / 2, top: box.padTop - 6, width: HANDLE_HIT, height: HANDLE_HIT,
                           alignItems: "center", justifyContent: "flex-start" }}>
              {r && <View style={{ width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: palette.accent,
                                   borderWidth: 2, borderColor: palette.ink }} />}
            </View>
          </GestureDetector>
        )}
      </View>
      {view.zoomed && (
        // THE AXIS STRIP: a drag along it moves the zoomed window (the body's one-finger drag scrolls the page instead)
        <GestureDetector gesture={axis} {...OWN_TOUCH}>
          <View testID="chart-axis" accessibilityLabel={W.axis} style={{ height: 30, alignItems: "center", justifyContent: "center",
                                                                       borderTopWidth: 1, borderTopColor: palette.line }}>
            <Text style={{ ...TYPE.micro, color: palette.faint }}>{W.axisHint}</Text>
          </View>
        </GestureDetector>
      )}
    </View>
  );
}

/**
 * One entry in the chart's key.
 *
 * A LEGEND, not a caption, because the frame carries four different kinds of mark and three
 * of them are shades of the same colour. Without it "shaded" and "faintly shaded" are two
 * things a reader has to guess the difference between — and the difference is the middle
 * half of the record against the tenth-to-ninetieth, which is the whole point of drawing
 * both.
 */
function Key({ palette, label, swatch, colour, dash }: {
  palette: Palette; label: string; colour: string;
  swatch: "line" | "dash" | "fill" | "faintfill";
  /** (T377) a model's own dash, drawn as its trace is (an svg line: a border's dash cannot be chosen) */
  dash?: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <KeyMark swatch={swatch} colour={colour} dash={dash} />
      <Text style={{ ...TYPE.micro, color: palette.sub }}>{label}</Text>
    </View>
  );
}

/** A key entry's mark alone: a line, a dash (as the trace is drawn), or a fill. A toggle chip carries it before its words. */
/** The median line's dash, in the plot and in its key alike. */
const MEDIAN_DASH = "5,4";

function KeyMark({ swatch, colour, dash }: { swatch: "line" | "dash" | "fill" | "faintfill"; colour: string; dash?: string }) {
  return (
      <View style={{ width: dash ? 24 : 16, height: 9, justifyContent: "center" }}>
        {swatch === "dash" && dash ? (
          // (T895) as the trace is drawn: round caps (a 0.1 dash is a dot), wide enough to show the whole pattern once
          <Svg testID="key-dash" width={24} height={4}>
            <Line x1={1} y1={2} x2={23} y2={2} stroke={colour} strokeWidth={2} strokeDasharray={dash} strokeLinecap="round" />
          </Svg>
        ) : swatch === "fill" || swatch === "faintfill" ? (
          // the plot lays the middle half over the 10th-90th band, so its square is drawn the same way
          <View style={{ height: 9 }}>
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colour,
                           opacity: RANGE_FILL.band }} />
            {swatch === "fill" && (
              <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colour,
                             opacity: RANGE_FILL.middle }} />
            )}
          </View>
        ) : (
          <View style={{ height: 0, borderTopWidth: 2, borderTopColor: colour,
                         borderStyle: swatch === "dash" ? "dashed" : "solid" }} />
        )}
      </View>
  );
}
