/**
 * (T2197) THE FACTS MAP'S MENU, in the card of every map (`MapCard`). Runs, Stocked or Depth stands right over the key's row and never moves; what a choice adds stands over it:
 * for Runs the year as twelve bars (a press shows that month on the map: jasij 2027-01-02 "1: a bar a month") and the fish, whose list opens over its row; for Stocked and Depth
 * nothing ("they take up way too much space of the map for nothing"), or the line that no stocked lake is in sight, with the way to the nearest.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import { depthBarEnds, depthWaitAria, FACTS_CARD_WORDS as W, FISH, INFO_PICKER, LAYER_WORDS, MAP_KEY, midPentad, monthAbbr, monthOfPentad, MONTHS, pentadLabel, RUN_SPECIES_CODE, RUN_WORDS, runYear, slotsFor, STOCK_RECENCY, STOCKING_WORDS,
         type InfoSegment, type RunMonth, type RunSpecies } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { useDepthUnit } from "@app/ui";
import { useCoachTarget } from "../CoachMarks";
import { useHeldStep } from "../heldMap";
import { Icon } from "../icons";
import { LoadingState } from "../LoadingState";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT, hitProps } from "../regs/hit";
import type { FishImages } from "../regs/types";
import { KeyBar, MapCard, type KeyPart } from "../shell/MapCard";
import { useMapKey } from "../shell/MapKey";
import type { MapColouring } from "../shell/useMapColouring";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

/** the chart: its bars' height; its title's row and its months' (larger with the text) */
const BARS = 76, TITLE = 28, MONTH = 20;
/** from this window on, at this text size, a month has its three letters; under it one */
const LONG = { width: 380, scale: 1.1 } as const;
/** on a phone lower than this the bars are lower, with larger text more so: the card would lie over the map's buttons (320 x 569).
 * With larger text its title goes too: the fish is named in the row under it, and the bars show their own highest month */
const SHORT = { window: 600, scale: 1.3, bars: 60, large: 36 } as const;
/** a fish in its row, and in the list */
const FACE = { width: 64, height: 28 } as const, LISTED = { width: 72, height: 32 } as const;
/** a fish's small year in the list */
const YEAR_W = 94, YEAR_H = 28;

/** the year: in how much of the province the fish are, in the map's own two colours */
function RunChart({ year, month, now, days, title, palette, theme, onMonth }: { year: ReturnType<typeof runYear>; month: number; now: number; /** the days on the map, where they are not today's */ days: string | null; title: string; palette: Palette; theme: string; onMonth: (m: number) => void }) {
  const scale = Math.max(1, useCappedScale()), { width, height } = useWindowDimensions(), low = height < SHORT.window, bare = low && scale > SHORT.scale, bars = !low ? BARS : scale > 1 ? SHORT.large : SHORT.bars, long = scale < LONG.scale && width >= LONG.width, spawn = runStateColour(theme, "spawn"), pass = runStateColour(theme, "pass");
  return (
    <View testID="facts-run-chart" accessibilityRole="radiogroup" accessibilityLabel={W.month} {...radioKeyProps()}>
      {!bare && <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: SPACE.s2, paddingHorizontal: SPACE.s3, paddingTop: SPACE.s1, minHeight: TITLE }}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink }}>{title}</Text>
        {(days ?? year.most) !== null && <Text testID="facts-run-days" {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{days ?? W.mostIn(MONTHS[year.most!]!)}</Text>}
      </View>}
      <View style={{ flexDirection: "row", paddingHorizontal: SPACE.s1 }}>
        {year.months.map((v, m) => {
          const on = m === month;
          return (
            <Pressable key={m} testID={`facts-card-month-${m + 1}`} accessibilityRole="radio" aria-checked={on} accessibilityLabel={m === now ? `${MONTHS[m]}, ${W.now}` : MONTHS[m]!} onPress={() => onMonth(m)} {...hitProps({ w: 24, h: bars })}
                       style={{ flex: 1, backgroundColor: on ? palette.wash : undefined, borderWidth: 1.5, borderColor: on ? palette.ink : "transparent" }}>
              <View style={{ height: bars, justifyContent: "flex-end", paddingHorizontal: SPACE.s1, paddingTop: SPACE.s1, borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
                <View style={{ height: `${v.pass * 100}%`, backgroundColor: pass }} /><View style={{ height: `${v.spawn * 100}%`, backgroundColor: spawn }} />
              </View>
              <View style={{ minHeight: Math.round(MONTH * scale), alignItems: "center", justifyContent: "center" }}>
                {/* the month we are in is underlined */}
                <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.meta), color: on ? palette.ink : palette.sub, textDecorationLine: m === now ? "underline" : "none" }}>{long ? monthAbbr(m) : MONTHS[m]![0]}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** a fish's year, small, the month shown strong */
function SmallYear({ months, month, theme }: { months: readonly RunMonth[]; month: number; theme: string }) {
  return (
    <View aria-hidden style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", width: YEAR_W, height: YEAR_H }}>
      {months.map((v, m) => <View key={m} style={{ width: 6, height: Math.max(1, YEAR_H * (v.spawn + v.pass)), backgroundColor: runStateColour(theme, m === month ? "spawn" : "off") }} />)}
    </View>
  );
}

export function FactsMapCard({ col, segments, wait, picked, palette, theme, fishImages, shut, keys, fault }: {
  col: MapColouring; segments: readonly InfoSegment[]; /** Depth is asked for and not there yet, or failed */ wait: "loading" | "load-failed" | null;
  picked: InfoSegment; palette: Palette; theme: string; fishImages?: FishImages;
  /** the map shown could not be read: nothing to choose or to key */ shut: boolean; keys: ReactNode; fault: ReactNode;
}) {
  const r = col.runs, key = useMapKey(), list = useMapKey(), held = useHeldStep() !== null, unit = useDepthUnit(), target = useCoachTarget("runs:species");   // (T261) the tour points at the fish by this key
  const [low, setLow] = useState(0), runs = picked === "runs";
  const yearOf = (chosen: readonly RunSpecies[]) => runYear(r.facts ? r.facts.season(slotsFor(r.facts, chosen, r.year)) : []);
  const year = useMemo(() => yearOf(r.chosen), [r.facts, r.chosen, r.year]);   // eslint-disable-line react-hooks/exhaustive-deps
  const every = r.chosen.length === r.species.length, one = !every && r.chosen.length === 1 ? r.chosen[0]! : null, month = monthOfPentad(r.pentad), now = monthOfPentad(r.today);
  const thumb = (s: RunSpecies) => { const c = RUN_SPECIES_CODE[s.name] ?? ""; return fishImages?.[c]?.[Math.max(0, (FISH[c] ?? []).findIndex((l) => l.phase === "spawning"))]?.thumb ?? null; };
  const face = (s: RunSpecies | null, size: { readonly width: number; readonly height: number }) => {
    const art = s && thumb(s);
    if (s) return <View style={size}>{art && <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={size} />}</View>;
    // every fish: three of them, one behind the other
    return (
      <View style={size}>
        {r.species.filter((_, i) => i % 2 === 1).slice(0, 3).map((x, i) => { const a = thumb(x); return a && <Image key={x.name} source={a} resizeMode="contain" accessibilityIgnoresInvertColors style={{ position: "absolute", left: [14, 0, 20][i], top: [0, 7, 13][i], width: 44, height: 15 }} />; })}
      </View>
    );
  };
  const shutAll = () => { if (key.open) key.toggle(); if (list.open) list.toggle(); };
  const menu = !shut && !held, name = one?.name ?? W.allFish;
  const parts: readonly KeyPart[] = runs ? (["spawn", "pass", "off"] as const).map((s) => ({ colour: runStateColour(theme, s), word: MAP_KEY.runsBar[s], dashed: s === "pass" }))
    : picked === "depth" ? palette.depthBands.map((colour) => ({ colour })) : STOCK_RECENCY.filter((b) => b.band !== "old").map((_, i) => ({ colour: palette.stock[i]! }));
  const row = { flexDirection: "row", alignItems: "center", gap: SPACE.s3, paddingHorizontal: SPACE.s3, borderTopColor: palette.line } as const;

  const fishList = (
    <View testID="run-species" accessibilityRole="radiogroup" accessibilityLabel={W.fishOnMap} {...radioKeyProps()}>
      {[null, ...r.species].map((s, i) => {
        const on = s ? one?.name === s.name : every;
        return (
          <Pressable key={s?.name ?? "all"} testID={`run-species-${s?.name ?? "all"}`} accessibilityRole="radio" aria-checked={on} accessibilityLabel={s?.name ?? W.allFish}
                     onPress={() => { if (s) r.only(s.name); else r.all(); list.toggle(); }} {...hitProps({ w: 200, h: 52 })} style={{ ...row, minHeight: 52, borderTopWidth: i ? 1 : 0 }}>
            {face(s, LISTED)}
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{s?.name ?? W.allFish}</Text>
            {s && r.facts && <SmallYear months={yearOf([s]).months} month={month} theme={theme} />}
            <View style={{ width: 16 }}>{on && <Icon name="check" size={16} colour={palette.accent} />}</View>
          </Pressable>
        );
      })}
    </View>
  );
  const tabs = [...segments.map((k) => ({ k, busy: false, note: null as string | null, said: INFO_PICKER.segments[k].said as string })),
                ...(wait ? [{ k: "depth" as const, busy: wait === "loading", note: LAYER_WORDS.tags[wait] as string, said: depthWaitAria(wait) }] : [])];
  return (
    <MapCard testID="facts-map-card" palette={palette}
             popup={key.open && menu ? { title: W.key, onShut: key.toggle, body: keys } : list.open && menu && runs ? { title: W.fishPick, onShut: list.toggle, list: true, above: low, body: fishList } : null}
             bar={menu ? <KeyBar palette={palette} parts={parts} ends={runs ? undefined : picked === "depth" ? depthBarEnds(unit) : STOCKING_WORDS.scale} open={key.open} toggle={() => { if (list.open) list.toggle(); key.toggle(); }} /> : undefined}>
      {fault}
      {menu && runs && <RunChart year={year} month={month} now={now} days={r.pentad === r.today ? null : pentadLabel(r.pentad)} title={r.loading && !r.problem ? RUN_WORDS.loading : W.areasWith(one?.name ?? null)} palette={palette} theme={theme} onMonth={(m) => r.setPentad(m === now ? r.today : midPentad(m))} />}
      {/* the list of fish opens over this */}
      <View onLayout={(e) => setLow(Math.round(e.nativeEvent.layout.height))}>
        {menu && runs && r.species.length > 0 && (
          <Pressable ref={target} testID="facts-card-pick" accessibilityRole="button" aria-expanded={list.open} accessibilityLabel={`${W.fishPick}: ${name}`} onPress={() => { if (key.open) key.toggle(); list.toggle(); }} style={{ ...row, minHeight: 48, borderTopWidth: 1 }}>
            {face(one, FACE)}
            <Text style={{ ...TYPE.regsBodyBold, color: palette.ink, flex: 1 }}>{name}</Text>
            <Icon name={list.open ? "expand" : "collapse"} colour={palette.accent} size={16} />
          </Pressable>
        )}
        {menu && picked === "stocked" && col.noStocked && (
          <View testID="info-stocked-none" style={{ ...row, flexWrap: "wrap", rowGap: 0 }}>
            <Text style={{ ...TYPE.regsBodySemi, color: palette.ink, flexGrow: 1, flexShrink: 1, flexBasis: 140 }}>{STOCKING_WORDS.mapNone}</Text>
            <Pressable testID="info-stocked-nearest" accessibilityRole="button" accessibilityLabel={STOCKING_WORDS.mapNearest} onPress={col.showNearest} {...hitProps({ w: 120, h: MIN_HIT })} style={{ minHeight: MIN_HIT, justifyContent: "center" }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.accent }}>{STOCKING_WORDS.mapNearest}</Text>
            </Pressable>
          </View>
        )}
        {/* one thing to see: a word, not a button that does nothing */}
        {tabs.length === 1 ? (
          <View testID="info-show" accessible accessibilityLabel={tabs[0]!.said} style={{ ...row, minHeight: MIN_HIT, borderTopWidth: 1 }}><Text style={{ ...TYPE.regsBodyBold, color: palette.ink }}>{INFO_PICKER.segments[tabs[0]!.k].chip}</Text></View>
        ) : (
          <View testID="info-show" accessibilityRole="radiogroup" accessibilityLabel={INFO_PICKER.label} {...radioKeyProps()} style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: palette.line }}>
            {tabs.map(({ k, busy, note, said }, i) => {
              const on = k === picked && note === null;
              return (
                <Pressable key={k} testID={`info-show-${k}`} accessibilityRole="radio" aria-checked={on} aria-busy={busy} disabled={note !== null} aria-disabled={note !== null} accessibilityLabel={said} onPress={() => { shutAll(); col.chooseInfo(k); }}
                           style={{ flexGrow: 1, flexBasis: 0, minWidth: "auto", minHeight: MIN_HIT, flexDirection: "row", gap: SPACE.s1, paddingHorizontal: SPACE.s1, alignItems: "center", justifyContent: "center", borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.line2, backgroundColor: on ? palette.ink : palette.card }}>
                  {busy && <LoadingState palette={palette} size={15} colour={palette.sub} />}
                  <View style={{ alignItems: "center" }}>
                    <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.regsBodyBold : TYPE.regsBodySemi), color: on ? palette.card : note ? palette.sub : palette.ink }}>{INFO_PICKER.segments[k].chip}</Text>
                    {note && <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.sub }}>{note}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </MapCard>
  );
}
