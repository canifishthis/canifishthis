/**
 * (T261) THE RUNS TAB'S CONTROLS (owner 2026-10-29: "really nice"): the SPECIES chips over the map — several at once,
 * each with the fish the regulations already draw (`FISH_IMAGES`, by `RUN_SPECIES_CODE`; a species with no picture is
 * its name alone) — and the DATE SLIDER under it, which scrubs the year by pentad (five days), marks today, plays
 * through the year, and wears the season at a glance behind its track (the share of watershed groups with these runs
 * in the water, `RunTimingFacts.season`). Every word is core's (`RUN_WORDS`); every colour a palette or map token.
 */
import { labelled, DAY_LABELS, FISH, MONTH_PENTADS, RUN_SPECIES_CODE, RUN_WORDS, pentadLabel, seasonPeak, sliderKey, type RunSpecies } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { useLayoutClass } from "@app/ui";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Image, PanResponder, Platform, ScrollView, View } from "react-native";
import { InkMark } from "./InkMark";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { useCoachTarget } from "./CoachMarks";
import { Icon } from "./icons";
import { hitProps } from "./regs/hit";
import { DESK_SPLIT_ON } from "./shell/deskSplitOn";
import { SIDEWAYS_MIN, useAreaWidth, useSidePanel } from "./sidePanel";
import type { FishImages } from "./regs/types";
import { LEGEND_TEXT, TYPE } from "./type";
import { GUTTER, round, type Palette } from "./theme";

const CHIP_HIT = hitProps({ w: 72, h: 40 });

/**
 * THE SPECIES CHIPS (T367, owner 2026-11-04: "relocated to the bar at the bottom"): compact square buttons in the
 * Runs bar, each with its colour — the histogram's, so a chip names its band — and (where the app hands them) its
 * spawning fish. (T2120, ui-water-4) A TAP SHOWS THAT FISH ALONE: a tap on Coho left Steelhead, the one the app starts with, on and out
 * of sight, both in the map's one purple. "All" (first) shows every fish.
 */
export function RunSpeciesChips({ species, chosen, onOnly, onAll, fishImages, palette }: {
  species: readonly RunSpecies[]; chosen: readonly RunSpecies[]; onOnly: (name: string) => void; onAll?: () => void;
  fishImages?: FishImages; palette: Palette;
}) {
  const everyOn = chosen.length === species.length;
  // (T1372 13, UI-SPEC 6.11) a chip is never squeezed inside its box: it keeps its whole width and the row scrolls between chips,
  // stopping at each chip's start (the offsets are the chips' measured x)
  const starts = useRef<Record<string, number>>({});
  const [offsets, setOffsets] = useState<number[]>([]);
  const chip = (key: string, on: boolean, body: ReactNode, said: string, press: () => void, enabled = true) => (
    <Pressable key={key} testID={`run-species-${key}`} onPress={press} disabled={!enabled}
               accessibilityRole="button" {...(key === "all" ? {} : { "aria-pressed": on })} aria-disabled={!enabled}
               accessibilityLabel={said} {...CHIP_HIT} style={{ flexShrink: 0 }}
               onLayout={(e) => { starts.current[key] = e.nativeEvent.layout.x; setOffsets(Object.values(starts.current).sort((a, b) => a - b)); }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 10, flexShrink: 0,
                     borderRadius: palette.r.chip, borderWidth: 1, borderColor: on ? palette.ink : palette.line2,
                     backgroundColor: on ? palette.wash : palette.card, opacity: enabled ? 1 : 0.45 }}>
        {body}
      </View>
    </Pressable>
  );
  // (T902) a phone is narrower than six species: the row scrolls sideways. From the tablet class up the panel is wide,
  // so the row WRAPS inside it instead (to a second line only where it must; the desktop panel is widened to fit one): every chip shows, in
  // the same order and look, and the bar keeps its width, so the day controls under it do not move sideways.
  // (T2105) and on the website wherever there is height for a second line: an upright tablet, and the panel beside the map of a phone held sideways
  const area = useAreaWidth(), side = useSidePanel();
  const wide = useLayoutClass() !== "phone" || side || (DESK_SPLIT_ON && area >= SIDEWAYS_MIN);
  const row = (
    <View testID="run-species" accessibilityRole="toolbar" accessibilityLabel={RUN_WORDS.speciesLabel}
          style={wide ? { flexDirection: "row", flexWrap: "wrap", gap: 6, width: "100%" } : { flexDirection: "row", gap: 6, flexShrink: 0 }}>
        {onAll && chip("all", false,
          <Text style={{ ...TYPE.micro, fontSize: 13, lineHeight: 17, fontWeight: "600", color: palette.ink }}>{RUN_WORDS.allSpecies}</Text>,
          RUN_WORDS.allSpeciesSaid, onAll, !everyOn)}
        {species.map((s) => {
          const on = chosen.some((c) => c.name === s.name);
          // (T367, owner 2026-11-03) the run's own look: the spawning picture, where the species has one
          const code = RUN_SPECIES_CODE[s.name] ?? "";
          const art = fishImages?.[code]?.[Math.max(0, (FISH[code] ?? []).findIndex((l) => l.phase === "spawning"))]?.thumb;
          const colour = palette.runSpecies[s.name] ?? palette.sub;
          return chip(s.name, on, <>
            <View testID={`run-species-swatch-${s.name}`}
                  style={{ width: 10, height: 10, borderWidth: 2, borderColor: colour, backgroundColor: on ? colour : "transparent" }} />
            {art && (
              <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors
                     style={{ width: 32, height: 16, opacity: on ? 1 : 0.55 }} />
            )}
            <Text style={{ ...TYPE.micro, fontSize: 13, lineHeight: 17, fontWeight: on ? "700" : "500",
                           color: on ? palette.ink : palette.sub }}>{s.name}</Text>
          </>, RUN_WORDS.chipSaid(s.name, on), () => onOnly(s.name));
        })}
      </View>
  );
  if (wide) return row;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: "100%", flexGrow: 0 }}
                snapToOffsets={offsets.length > 1 ? offsets : undefined} decelerationRate="fast"
                contentContainerStyle={{ gap: 6, paddingRight: GUTTER }}>
      {row}
    </ScrollView>
  );
}

const MONTH_LETTER = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const PLAY_HIT = hitProps({ w: 48, h: 48 });
/** (T276) a phone-sized slider: a 48 px touch row, a 28 px thumb, a 5 px track */
const TRACK_H = 48, THUMB = 28, LINE = 5;
/** (T377) a peak marker's dot, over the histogram's top edge */
const PEAK = 8;
/** (T2125) the least height of a bar of a run that is in, px, and where many fish are in, so that the busiest days still stand out */
const LEAST = 3, LEAST_BUSY = 2;
/** (T2125) the busiest day's stack, px: clear of the peak dots */
const TALL = 16;
/** (T2125) under this share of its areas a run is not worth a bar of the least height */
const FEW = 0.1;
/** the scrubber date label's width: the longest pentad label fits whole at 1x */
const SCRUB_W = 112;

/** (T2004) in a browser a finger moves the day across; only up and down scrolls the panel the slider may stand in */
const DRAG_ACROSS = Platform.select({ web: { touchAction: "pan-y" }, default: {} }) as object;

/**
 * THE DATE SLIDER: 73 pentads on one track. A press or a drag anywhere on it moves the day; the arrow keys and a
 * screen reader's adjust step it by one. Today is a mark on the track and a button back to it.
 */
export function RunDaySlider({ pentad, today, playing, onPentad, onPlay, season, bySpecies, theme, palette }: {
  pentad: number; today: number; playing: boolean; onPentad: (p: number) => void; onPlay: (on: boolean) => void;
  season: readonly { spawn: number; pass: number }[]; theme: string; palette: Palette;
  /**
   * (T367, owner 2026-11-04: "differentiate the different species in it by color") each chosen species' own season, in
   * its colour: the histogram stacks them (spawning and passing summed) in place of the spawn / pass split. Absent:
   * the split, as before.
   */
  bySpecies?: readonly { name: string; colour: string; season: readonly { spawn: number; pass: number }[] }[];
}) {
  const target = useCoachTarget("runs:slider");
  const width = useRef(0);
  const start = useRef(0);
  // (T1372 14) while the day is being moved (a finger down, or the keyboard on the track) its date is named over the line
  const [scrub, setScrub] = useState(false);
  // (T2125) a browser focuses the track after a finger's tap: the date label is then the keyboard's, and would stay over Today
  const byFinger = useRef(false);
  const set = useRef(onPentad);
  set.current = onPentad;
  const toP = (x: number) => Math.round(Math.max(0, Math.min(1, width.current ? x / width.current : 0)) * 72);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = e.nativeEvent.locationX; byFinger.current = true; setScrub(true); set.current(toP(start.current)); },
    onPanResponderMove: (_e, g) => set.current(toP(start.current + g.dx)),
    onPanResponderRelease: () => setScrub(false),
    onPanResponderTerminate: () => setScrub(false),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs only
  }), []);
  const [w, setW] = useState(0);
  const x = (p: number) => (p / 72) * w;
  const spawn = runStateColour(theme, "spawn"), pass = runStateColour(theme, "pass");
  // the season's SHAPE: scaled to its own busiest pentad, so a species in few groups still reads as a curve
  const stacked = bySpecies && bySpecies.length > 0;
  const total = (i: number) => (stacked ? bySpecies!.reduce((t, b) => t + (b.season[i]?.spawn ?? 0) + (b.season[i]?.pass ?? 0), 0)
    : (season[i]?.spawn ?? 0) + (season[i]?.pass ?? 0));
  const peak = Math.max(0.0001, ...season.map((_s, i) => total(i)));
  // (T2125) the bars stand on the slider's line, and a run that is in at least FEW of its areas is never too low to see
  const h = (v: number, least = LEAST) => Math.max(v >= FEW ? least : 0, Math.round((v / peak) * TALL));
  // (T377) EACH SEASON'S PEAK, marked over its bar: a chosen species' own in its colour, else the season's in ink
  const peaks = (stacked ? bySpecies!.map((b) => ({ name: b.name as string | null, colour: b.colour, at: seasonPeak(b.season) }))
    : [{ name: null, colour: palette.ink, at: seasonPeak(season) }]).filter((m) => m.at !== null) as
    { name: string | null; colour: string; at: number }[];
  const step = (d: number) => onPentad(Math.max(0, Math.min(72, pentad + d)));
  const keys = { onKeyDown: (e: { key: string; preventDefault?: () => void }) => {
    const to = sliderKey(e.key, pentad);
    if (to !== null) { e.preventDefault?.(); byFinger.current = false; setScrub(true); onPentad(to); }
  } } as object;
  return (
    <View testID="run-slider" ref={target} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Pressable testID="run-play" onPress={() => onPlay(!playing)} accessibilityRole="button"
                 accessibilityLabel={playing ? RUN_WORDS.slider.pause : RUN_WORDS.slider.play} aria-pressed={playing}
                 {...PLAY_HIT}
                 style={{ width: 48, height: 48, borderRadius: round(48), alignItems: "center", justifyContent: "center",
                          backgroundColor: palette.accent }}>
        <Icon name={playing ? "pause" : "play"} colour={palette.onAccent} size={24} />
      </Pressable>
      {/* (T2104) half a thumb short of the panel's edge, so on the last days of the year the whole thumb is clear of the screen's edge, where a
          phone reads a swipe as Back; the bars and the letters are laid on the same width */}
      <View testID="run-slider-room" style={{ flex: 1, marginRight: THUMB / 2 }}>
        <View testID="run-slider-track" {...pan.panHandlers} {...keys} focusable accessible
              accessibilityRole="adjustable" accessibilityLabel={RUN_WORDS.slider.label}
              accessibilityValue={{ min: 0, max: 72, now: pentad, text: RUN_WORDS.slider.value(pentad, pentad === today) }}
              aria-valuemin={0} aria-valuemax={72} aria-valuenow={pentad}
              aria-valuetext={RUN_WORDS.slider.value(pentad, pentad === today)}
              onFocus={() => { if (!byFinger.current) setScrub(true); }} onBlur={() => { byFinger.current = false; setScrub(false); }}
              accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
              onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
              onLayout={(e) => { width.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }}
              style={{ ...DRAG_ACROSS, height: TRACK_H, justifyContent: "center", cursor: "pointer" } as object}>
          {/* the season behind the track: spawning up from the line, passing above it, both at the map's colours,
              scaled to the busiest pentad */}
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: TRACK_H / 2 + LINE / 2, height: 20,
                                               flexDirection: "row", alignItems: "flex-end" }}>
            {season.map((s, i) => (
              <View key={i} style={{ flex: 1, marginHorizontal: 0.25 }}>
                {stacked ? [...bySpecies!].reverse().map((b) => (
                  <View key={b.name} style={{ height: h((b.season[i]?.spawn ?? 0) + (b.season[i]?.pass ?? 0), total(i) / peak > 0.35 ? LEAST_BUSY : LEAST),
                                              backgroundColor: b.colour }} />
                )) : <>
                  <View style={{ height: h(s.pass), backgroundColor: pass, opacity: 0.45 }} />
                  <View style={{ height: h(s.spawn), backgroundColor: spawn, opacity: 0.7 }} />
                </>}
              </View>
            ))}
          </View>
          <View pointerEvents="none" style={{ height: LINE, borderRadius: palette.r.chip, backgroundColor: palette.line2 }} />
          {/* (T377) the peaks: a dot over the busiest bar, its colour the band's, on a card ring so it reads over bars */}
          {season.length > 0 && peaks.map((m) => (
            <View key={m.name ?? "season"} pointerEvents="none" testID={`run-peak-${m.name ?? "season"}`}
                  accessibilityLabel={RUN_WORDS.slider.peak(m.name, m.at)}
                  style={{ position: "absolute", left: `${((m.at + 0.5) / season.length) * 100}%`, marginLeft: -PEAK / 2, top: 0,
                         width: PEAK, height: PEAK, borderRadius: round(PEAK), backgroundColor: m.colour,
                         borderWidth: 1.5, borderColor: palette.card }} />
          ))}
            {/* the scrubber's line: 2 px of ink through the whole track at the chosen day, and (while moved) its date, from core */}
            <View pointerEvents="none" testID="run-scrub-line"
                  style={{ position: "absolute", left: x(pentad) - 1, top: 0, width: 2, height: TRACK_H }}>
              <InkMark palette={palette} height={TRACK_H} />
            </View>
            {scrub && (
              <View pointerEvents="none" testID="run-scrub-date"
                    style={{ position: "absolute", top: -30, left: Math.max(0, Math.min(w - SCRUB_W, x(pentad) - SCRUB_W / 2)), width: SCRUB_W,
                             paddingVertical: 4, alignItems: "center", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line }}>
                <Text style={{ ...TYPE.metaBold, color: palette.ink }}>{pentadLabel(pentad)}</Text>
              </View>
            )}
          {w > 0 && (
            <>
              {/* today: a short ink tick through the track */}
              <View pointerEvents="none" testID="run-slider-today"
                    style={{ position: "absolute", left: x(today) - 1.5, top: TRACK_H / 2 - 12, width: 3, height: 24 }}>
                <InkMark palette={palette} height={24} />
              </View>
              <View pointerEvents="none"
                    style={{ position: "absolute", left: x(pentad) - THUMB / 2, top: (TRACK_H - THUMB) / 2, width: THUMB, height: THUMB, borderRadius: round(THUMB),
                             backgroundColor: palette.card, borderWidth: 4, borderColor: palette.accent, ...palette.lift }} />
            </>
          )}
        </View>
        <View pointerEvents="none" style={{ height: 16 }}>
          {w > 0 && MONTH_PENTADS.map((p, m) => (
            <Text key={m} style={{ ...TYPE.month, lineHeight: 15, position: "absolute", left: x(p), color: palette.sub }}>
              {MONTH_LETTER[m]}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The slider's caption: the days shown, big, and a way back to today when it has moved. */
export function RunDayCaption({ pentad, today, title, onToday, palette }: {
  pentad: number; today: number; title: string | null; onToday: () => void; palette: Palette;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text testID="run-day" style={{ ...TYPE.bodyStrong, fontSize: 17, color: palette.ink }}>
          {DAY_LABELS.runs(pentad, today)}
        </Text>
        {title && (
          <Text testID="runs-legend-title" numberOfLines={1} style={{ ...TYPE.small, fontSize: LEGEND_TEXT, color: palette.sub }}>
            {title}
          </Text>
        )}
      </View>
      {pentad !== today && (
        <Pressable testID="run-today" onPress={onToday} accessibilityRole="button"
                   accessibilityLabel={labelled(RUN_WORDS.slider.today, pentadLabel(today))} {...hitProps({ w: 64, h: 36 })}
                   style={{ height: 36, paddingHorizontal: 14, borderRadius: palette.r.pill, borderWidth: 1,
                            borderColor: palette.line2, justifyContent: "center" }}>
          <Text style={{ ...TYPE.micro, fontSize: 14, fontWeight: "600", color: palette.ink }}>{RUN_WORDS.slider.today}</Text>
        </Pressable>
      )}
    </View>
  );
}
