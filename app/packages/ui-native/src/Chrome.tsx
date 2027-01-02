/**
 * The furniture that floats over a map: the legend strip and its counts and ramp.
 *
 * Separated from the screens because all four tabs use the same shapes, and because the
 * map itself must never be asked to draw UI — everything here sits above it.
 */
import { FLOW_LEGEND, legendCount, legendTickLabel, NORMAL_BAND } from "@app/core";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "./Text";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { InkMark } from "./InkMark";
import { LABEL_PROPS, LABEL_SCALE, LEGEND_TEXT, TYPE, labelMinWidth } from "./type";
import { useScaleUpTo } from "./textScale";
import { type Palette } from "./theme";

/** the wrapped strip's side padding */
const STRIP_PAD = 12;

/**
 * The strip between the map and the tabs.
 *
 * It is a legend, not decoration: whatever the map is currently colouring by has to say
 * what its colours mean, or the map is a picture rather than an answer.
 */
export function LegendStrip({ palette, children, full, wrap, card }:
  { palette: Palette; children: React.ReactNode; full?: boolean;
    /**
     * (T904, owner 2026-11-19) THE DESKTOP'S CARD: with `full`, not a bar across the window but a square-cornered card
     * floating over the map at the bottom, centred, one ramp wide, with the map's own colour showing round it — no white
     * bar. The foot it sits in is an overlay on the map already (T275), and ignores taps outside the card.
     */
    card?: boolean;
    /**
     * WRAP instead of scrolling sideways (layers menu B, the Map tab): the key measured 613 px in a 390 px phone and
     * hid "Has its own regulations" and "Base regulations only" off the edge, where nobody scrolls a caption. Wrapped,
     * every entry is on screen at any width; a second row is the price.
     */
    wrap?: boolean }) {
  if (wrap && card) {
    return (
      <View testID="legend-card"
            style={{ ...legendCard(palette), flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 6,
                     paddingVertical: 9, paddingHorizontal: STRIP_PAD }}>
        {children}
      </View>
    );
  }
  if (wrap) {
    return (
      <View testID="legend-strip"
            style={{ flexGrow: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16,
                     rowGap: 6, borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: palette.card,
                     paddingHorizontal: STRIP_PAD, paddingVertical: 9 }}>
        {children}
      </View>
    );
  }
  /*
   * ONE LINE, and it scrolls sideways rather than wrapping, so adding a category can never
   * take a second row of the map. This was a two-row block of counted swatches that ate a
   * fifth of the screen — on a map-first app the legend is a caption, not a panel.
   *
   * `full` turns the scroller off. A ramp that is meant to span the screen cannot live in
   * a horizontal ScrollView: the content sizes to itself, so `width: "100%"` resolves
   * against the content rather than the screen and the bar collapses to its minimum.
   */
  if (full && card) {
    return (
      <View testID="legend-card"
            style={{ ...legendCard(palette), width: "100%", maxWidth: LEGEND_RAMP_MAX + 2 * LEGEND_CARD_PAD,
                     paddingHorizontal: LEGEND_CARD_PAD, paddingVertical: 10 }}>
        {children}
      </View>
    );
  }
  if (full) {
    return (
      <View style={{ flexGrow: 0, borderTopWidth: 1, borderTopColor: palette.line,
                     backgroundColor: palette.card,
                     paddingHorizontal: 14, paddingVertical: 8 }}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, borderTopWidth: 1, borderTopColor: palette.line,
                         backgroundColor: palette.card }}
                contentContainerStyle={{ alignItems: "center", gap: 14,
                                         paddingHorizontal: 14, paddingVertical: 7 }}>
      {children}
    </ScrollView>
  );
}

/**
 * (T165) A DOTTED line swatch, the same 14 × 3 box as a solid one: three dashes with gaps, the map's `stream-noaccess`
 * pattern at legend size (Views, so it draws the same on web and native — `borderStyle: "dotted"` does not).
 */
export function DottedSwatch({ colour, width = 14, thick = 3 }: { colour: string; width?: number; thick?: number }) {
  const n = Math.max(2, Math.round(width / (thick + 2)));
  return (
    <View testID="swatch-dotted" style={{ width, height: thick, flexDirection: "row", justifyContent: "space-between" }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ width: thick, height: thick, backgroundColor: colour }} />)}
    </View>
  );
}

/**
 * (T377) A STRIPED line swatch, the same box as a solid one: the line's colour with short dashes of `stripe` down its
 * middle, closed's stripe at legend size (Views, so it draws the same on web and native).
 */
export function StripedSwatch({ colour, stripe, width = 14, thick = 4, casing }:
    { colour: string; stripe: string; width?: number; thick?: number;
      /** (T759) the paper under each dash, as the map draws the issue stripe (`issuePaint`): ink on `casing` on the line */
      casing?: string }) {
  const ink = Math.max(1, Math.round(thick * 0.4));
  const base = Math.max(ink, Math.round(thick * 0.85));
  return (
    <View testID={casing ? "swatch-issue" : "swatch-striped"} style={{ width, height: thick, backgroundColor: colour, flexDirection: "row",
                                            alignItems: "center", justifyContent: "space-evenly" }}>
      {[0, 1].map((i) => casing ? (
        <View key={i} style={{ width: 4, height: base, backgroundColor: casing, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 3, height: ink, backgroundColor: stripe }} />
        </View>
      ) : <View key={i} style={{ width: 2, height: ink, backgroundColor: stripe }} />)}
    </View>
  );
}

/** (T940) a swatch with a thin outline round it (the satellite key), or as it is */
export function Outlined({ outline, children }: { outline?: string; children: ReactNode }) {
  return outline ? <View testID="legend-outline" style={{ borderWidth: 1, borderColor: outline, padding: 1 }}>{children}</View> : <>{children}</>;
}

/** One entry of a colouring's key: its colour and its words. */
export function LegendCount({ palette, colour, label }: { palette: Palette; colour: string; label: string }) {
  return (
    <View testID="legend-entry" style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <View style={{ width: 12, height: 12, borderRadius: palette.r.chip, backgroundColor: colour }} />
      <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.sub }}>{label}</Text>
    </View>
  );
}

const NORMAL = NORMAL_BAND;
/** the legend's widest: past this a ramp across a desktop window is a stripe, not a scale (centred in the strip) */
export const LEGEND_RAMP_MAX = 560;
/** (T904) the desktop card's side padding and its gap above the window's bottom edge */
const LEGEND_CARD_PAD = 14;
const LEGEND_CARD_GAP = 12;
/**
 * (T904) THE DESKTOP'S ONE KEY CARD (Map, Conditions and Runs alike): centred over the map's bottom, square-cornered, bordered
 * all round, 12 px above the window's edge. The bar's rules (a top border only, the full width) are for a phone's foot.
 */
export function legendCard(palette: Palette) {
  return { flexGrow: 0, alignSelf: "center", maxWidth: "100%", marginBottom: LEGEND_CARD_GAP, borderWidth: 1, borderColor: palette.line,
           borderRadius: palette.r.box, backgroundColor: palette.card } as const;
}
const BAR = 10, TICKS = 14;
/** (T427) the width of Low / High ("Falling" is the longest) beside the ramp, and the gap to it */
const LABEL_W = 44, LABEL_GAP = 6;
/** (T2033) the bracket's height when its words stand under it */
const BRACKET = 5;

/**
 * The Conditions legend: a continuous ramp, because flow against the record is continuous.
 * Discrete swatches would imply buckets the data does not have.
 *
 * (refinement pass, owner 2026-10-22: "the histogram bar at bottom of condition map could be made a little better") —
 * what changed, and why:
 *   - THE RAMP IS THE MAP'S, STOP FOR STOP: a gradient with each colour at the percentile it names (`stops`, from the
 *     style's metadata via `flowRampStops`). Seven equal blocks put a 20th-percentile gauge's mark on f2 while the map
 *     painted it nearly f3, and squeezed "normal" into one seventh of the bar.
 *   - IT SAYS WHAT THE SCALE IS: a title ("Flow vs. past years, this date") and a bracket under the middle half marked
 *     Normal, with Low and High at the ends — the percentile's meaning without a number. It was three faint 10.5 px words.
 *   - IT SAYS HOW MANY: "12 reaches coloured" beside the title, the count the histogram is of (T176: it read "12 gauges
 *     in view", but it counts the reaches on screen with a standing — core `legendCount` says what it counts).
 *   - Words in `sub`, not `faint` (T40: a legend's words are read, so they meet the text contrast floor), at 11.5–12 px.
 *   - At most `LEGEND_RAMP_MAX` wide, centred: on a desktop the 1250 px stripe read as decoration.
 */
export function LegendRamp({ palette, stops, title, low, high, marks, mid, band = NORMAL, markWords, describe, counted = true, tickLabel }: {
  palette: Palette;
  /** the map's ramp: each colour at its percentile, 0–1, in order (`flowRampStops`) */
  stops: readonly { at: number; colour: string }[];
  /** what is being ranked, e.g. "Flow vs. past years, this date" */
  title: string;
  low: string; high: string;
  /**
   * Where the reaches currently on screen with a standing sit on this scale, 0–1 (one mark per reach, T176).
   *
   * This is what turns a legend from a key into a READING. Without them the ramp says
   * "there is a scale"; with them it says "and the rivers you are looking at are down
   * here" — which is the whole question a person opened this view to ask.
   */
  marks?: readonly number[];
  /** the word under the bracket over the middle half, e.g. "Normal" */
  mid: string;
  /** the bracket's span, 0–1 (default: the middle half of past years, NORMAL); the Change legend's is "steady" */
  band?: readonly [number, number];
  /** a mark's position for a screen reader (default: "with less water than on about 8 of 10 days") */
  markWords?: (at: number) => string;
  /** the bar's screen-reader name (default: the percentile scale's) */
  describe?: string;
  /** (T1194) false: no "N reaches coloured" count (a gauge page marks ONE gauge, not reaches on a map) */
  counted?: boolean;
  /** (T1194) a mark's name aloud, in place of "N reaches …" (`legendTickLabel`): the gauge page marks ONE GAUGE, not reaches */
  tickLabel?: (count: number, at: number) => string;
}) {
  /*
   * A DISTRIBUTION, NOT A KEY. The marks are binned so that where many gauges land the tick is TALLER rather than merely
   * repainted over itself: a narrow spike at the bottom is a province uniformly in drought, a wide spread one doing
   * several things at once. THE TICKS STAND ON THE BAR RATHER THAN CROSSING IT: crossing, they hid the very colour they
   * were pointing at.
   */
  const BINS = 40;
  const counts = new Array<number>(BINS).fill(0);
  for (const m of marks ?? []) {
    const i = Math.min(BINS - 1, Math.max(0, Math.floor(m * BINS)));
    counts[i] = (counts[i] ?? 0) + 1;
  }
  const peak = Math.max(1, ...counts);
  const n = marks?.length ?? 0;
  const count = counted ? legendCount(n) : null;
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%` as const;
  const word = { ...TYPE.caption, lineHeight: 15, color: palette.sub } as const;
  // (T1201) Low / High / Normal sit in fixed boxes: one line, whole, following the OS size to LABEL_SCALE; the boxes grow
  const scale = useScaleUpTo(LABEL_SCALE);
  const ends = scale > 1 ? Math.max(LABEL_W, labelMinWidth(low, word, scale, 0, 0.6), labelMinWidth(high, word, scale, 0, 0.6)) : LABEL_W;
  // (T2033) words too wide for the bracket ("normal for early Dec") stand under it, centred on it, with the room of the whole row
  const [track, setTrack] = useState(0);
  const [midW, setMidW] = useState(0);
  const under = track > 0 && midW + 2 > (band[1] - band[0]) * track;
  const shift = (band[0] + band[1] - 1) * track;

  return (
    <View testID="legend-ramp" style={{ width: "100%", maxWidth: LEGEND_RAMP_MAX, alignSelf: "center" }}>
      {/* (T1317) an empty title with no count draws no row: a visit's summary card carries the flow's own heading above the bar */}
      {(title !== "" || count !== null) && (
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12,
                     marginBottom: 2 }}>
        <Text numberOfLines={1} style={{ ...TYPE.bodyStrong, fontSize: 12.5, lineHeight: 17, color: palette.ink,
                                         flexShrink: 1 }}>{title}</Text>
        {count !== null && (
          <Text testID="legend-count" style={{ ...word, fontSize: 12, lineHeight: 17 }}>{count}</Text>
        )}
      </View>
      )}
      {/* (T427) LOW and HIGH flank the bar on its own row; the bracket under the middle half carries "Normal" in it */}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: LABEL_GAP }}>
        <Text {...LABEL_PROPS} style={{ ...word, width: ends, textAlign: "right" }}>{low}</Text>
        <View style={{ flex: 1, height: TICKS + BAR }}>
          {counts.map((c, i) => c === 0 ? null : (
            // (T243) a labelled picture, said as one: a label on a role-less view is ignored by screen readers (axe)
            <View key={i} accessibilityRole="image"
                  accessibilityLabel={tickLabel ? tickLabel(c, (i + 0.5) / BINS)
                    : legendTickLabel(c, markWords ? markWords((i + 0.5) / BINS) : FLOW_LEGEND.near((i + 0.5) / BINS))}
                  style={{ position: "absolute", bottom: BAR, left: pct(i / BINS), width: pct(1 / BINS),
                           paddingHorizontal: 0.5 }}>
              <InkMark palette={palette} height={Math.max(3, (c / peak) * TICKS)} style={{ opacity: 0.8 }} />
            </View>
          ))}
          <View testID="legend-bar" accessibilityRole="image" accessibilityLabel={describe ?? FLOW_LEGEND.scale(title, low, high, mid)}
                style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR }}>
            <Svg width="100%" height={BAR} viewBox={`0 0 100 ${BAR}`} preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="legend-ramp" x1="0" y1="0" x2="1" y2="0">
                  {stops.map((s) => <Stop key={s.at} offset={s.at} stopColor={s.colour} />)}
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={100} height={BAR} fill="url(#legend-ramp)" />
            </Svg>
          </View>
        </View>
        <Text {...LABEL_PROPS} style={{ ...word, width: ends }}>{high}</Text>
      </View>
      <View style={{ height: 16 * scale + (under ? BRACKET : 0) }}>
        <View onLayout={(e) => setTrack(e.nativeEvent.layout.width)} style={{ marginHorizontal: ends + LABEL_GAP }}>
          <View testID="legend-normal"
                style={{ position: "absolute", top: 2, height: under ? BRACKET : 14 * scale, left: pct(band[0]), width: pct(band[1] - band[0]),
                         borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: palette.sub }} />
        </View>
        <View testID="legend-normal-words" style={{ position: "absolute", top: under ? 2 + BRACKET : 2, alignItems: "center",
                                                    left: Math.max(0, shift), right: Math.max(0, -shift) }}>
          <Text {...LABEL_PROPS} onLayout={(e) => setMidW(e.nativeEvent.layout.width)} style={{ ...word, lineHeight: 13 }}>{mid}</Text>
        </View>
      </View>
    </View>
  );
}
