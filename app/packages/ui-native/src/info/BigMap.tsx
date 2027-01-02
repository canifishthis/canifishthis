/**
 * (T2197; jasij 2027-01-02 "the facts map is too small") THE SMALL FACTS MAP GROWN OVER THE PAGE: its corner button makes it as tall as the page, and what is
 * marked on it stands as cards along its foot; a card shows its place close up. Back, or the corner's cross, makes it small again. One for a lake's map and a river's.
 * A map that fills its own pane (`fill`) never grows, but goes to a place that the page asks for (`go`).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { ACCESS_ICON, FACTS_CARD_WORDS as W, INFO_CARD_WORDS, reportFailure, type AccessPoint } from "@app/core";
import type { Camera, MapProps } from "@app/map";
import { infoMarkColours } from "@app/map/colours";
import { infoOverlay, type InfoMapProp } from "@app/map/info-marks";
import { useBackLayer, type StreamMapModel } from "@app/ui";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { round, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { AccessSwatch } from "./AccessSwatch";

export interface MapPlace { readonly key: string; readonly badge: ReactNode; readonly title: string; readonly sub: string | null; readonly said: string; readonly at: readonly [number, number] }
/** a place asked for by the page beside or under the map; each press is a new `tick` */
export interface GoTo { readonly n: number; readonly tick: number }

/** half of what is shown round a place, degrees */
const ROUND = { lon: 0.007, lat: 0.0045 } as const;
/** the big map's top row: the switch and the cross */
const TOP = 60;
const DISC = 28, CARD = 208;
type Box = readonly [number, number, number, number];

export function useBigMap({ places, box, rest, page, fill, off = false, go = null }: {
  places: readonly MapPlace[]; box: Box | null; /** the small map's camera, and its height */ rest: { readonly camera: Camera; readonly height: number } | null;
  /** the height it may grow to */ page: number | null; fill: boolean; /** something else has the map (a depth chart) */ off?: boolean; go?: GoTo | null;
}) {
  const [asked, setAsked] = useState(false), [on, setOn] = useState<string | null>(null), [footH, setFootH] = useState(0), can = !fill && !!page && !off, big = asked && can;
  const close = () => { setAsked(false); setOn(null); };
  useBackLayer(big, close);
  // each press once: a map drawn anew (the phone turned, another river) does not open again at the last one
  const tick = go?.tick ?? 0, n = go?.n, done = useRef(tick);
  useEffect(() => { if (tick && tick !== done.current) { setAsked(true); setOn(String(n)); } done.current = tick; }, [tick, n]);
  const [used, setUsed] = useState(false);
  if (big && !used) setUsed(true);
  const height = big ? page! : rest?.height ?? 0, spot = places.find((q) => q.key === on) ?? null, moving = big || (fill && !off && !!spot), camera = rest?.camera ?? null;
  const fit = useMemo<MapProps["fit"]>(() => {
    if (!moving || !box) return used && !off && camera ? { key: "rest", bbox: null, camera } : null;
    return { key: spot ? `place:${spot.key}:${tick}` : "whole", bbox: spot ? [spot.at[0] - ROUND.lon, spot.at[1] - ROUND.lat, spot.at[0] + ROUND.lon, spot.at[1] + ROUND.lat] : box, maxZoom: 15,
             cover: big ? { top: TOP, sheet: footH / Math.max(1, height - TOP) } : { top: 0, sheet: 0 } };
  }, [moving, big, box, spot, tick, footH, height, used, off, camera]);
  return { big, can, moving, height, fit, on, foot: big ? footH : 0, grow: () => setAsked(true), close, pick: setOn, setFootH };
}

/** the corner's button, and along the big map's foot its places and its key */
export function BigMapOver({ of, places, keys, palette }: { of: ReturnType<typeof useBigMap>; places: readonly MapPlace[]; keys: ReactNode; palette: Palette }) {
  const toggle = of.big ? of.close : of.grow, word = of.big ? W.smaller : W.bigger;
  return (
    <>
      <Pressable testID="facts-map-big" accessibilityRole="button" accessibilityLabel={word} onPress={toggle}
                 style={{ position: "absolute", top: SPACE.s3, right: SPACE.s3, width: MIN_HIT, height: MIN_HIT, alignItems: "center", justifyContent: "center", backgroundColor: palette.card, borderWidth: 1.5, borderColor: palette.ink, ...palette.lift }}>
        <Icon name={of.big ? "close" : "whole"} size={24} colour={palette.ink} />
      </Pressable>
      {of.big && (
        <View pointerEvents="box-none" onLayout={(e) => of.setFootH(e.nativeEvent.layout.height)} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          {places.length > 0 && <PlaceCards places={places} on={of.on} onPick={of.pick} palette={palette} />}
          {keys}
        </View>
      )}
    </>
  );
}

function PlaceCards({ places, on, onPick, palette }: { places: readonly MapPlace[]; on: string | null; onPick: (key: string) => void; palette: Palette }) {
  const ref = useRef<ScrollViewInstance>(null), width = CARD * Math.min(1.2, useCappedScale()), i = places.findIndex((p) => p.key === on);
  useEffect(() => { if (i >= 0) ref.current?.scrollTo({ x: Math.max(0, i * (width + SPACE.s2) - SPACE.s5), animated: true }); }, [i, width]);
  return (
    <ScrollView ref={ref} testID="facts-map-places" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACE.s2, paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2 }}>
      {places.map((p) => (
        <Pressable key={p.key} testID={`facts-place-${p.key}`} accessibilityRole="button" accessibilityLabel={p.said} aria-pressed={p.key === on} onPress={() => onPick(p.key)} {...hitProps({ w: CARD, h: 60 })}
                   style={{ width, minHeight: 60, flexDirection: "row", alignItems: "center", gap: SPACE.s2, padding: SPACE.s2, backgroundColor: palette.card, borderWidth: p.key === on ? 3 : 1.5, borderColor: p.key === on ? palette.accent : palette.ink }}>
          {p.badge}
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{p.title}</Text>
            {p.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{p.sub}</Text>}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** the number the map draws at a place, as a true circle */
function Numbered({ n, ink, paper }: { n: number; ink: string; paper: string }) {
  return (
    <View style={{ width: DISC, height: DISC, borderRadius: round(DISC), backgroundColor: ink, alignItems: "center", justifyContent: "center" }}>
      <Text maxFontSizeMultiplier={1.1} style={{ ...TYPE.metaBold, color: paper }}>{n}</Text>
    </View>
  );
}

/** where the numbered places of a river stand on the map */
export function useStreamPlaces(url: string, model: StreamMapModel, info: InfoMapProp, theme: string): readonly MapPlace[] {
  const [at, setAt] = useState<ReadonlyMap<number, readonly [number, number]>>(new Map()), rows = model.view.along?.rows, { ink, paper } = infoMarkColours(theme);
  useEffect(() => {
    let live = true;
    // a read that fails leaves the map with its numbers and no cards: the map itself says that it could not be read
    if (info.marks.length) infoOverlay(url, info).then((g) => {
      if (live) setAt(new Map(g.numbers.features.flatMap((f) => {
        const p = (f.geometry as { coordinates?: readonly unknown[] }).coordinates;
        return typeof p?.[0] === "number" ? [[Number(f.properties?.n), p as readonly number[] as readonly [number, number]] as const] : [];
      })));
    }, reportFailure);
    return () => { live = false; };
  }, [url, info]);
  return useMemo(() => (rows ?? []).flatMap((r) => {
    const p = at.get(r.n);
    return p ? [{ key: String(r.n), at: p, title: r.words, sub: [`km ${r.kmText}`, r.sub].filter(Boolean).join(" · "), said: r.label,
                  badge: <Numbered n={r.n} ink={ink} paper={paper} /> }] : [];
  }), [at, rows, ink, paper]);
}

/** a lake's launches, docks, marinas and campgrounds, those with a name first */
export function useAccessPlaces(access: readonly AccessPoint[] | null, theme: string): readonly MapPlace[] {
  return useMemo(() => {
    const words = INFO_CARD_WORDS.access;
    return (access ?? []).map((a, i) => {
      const kind = words.kind[a.kind], word = kind.charAt(0).toUpperCase() + kind.slice(1), maybe = a.possibly_private === true, note = maybe ? words.possiblyPrivate.privateKey : null;
      const sub = [a.name ? word : null, note].filter(Boolean).join(", ") || null;
      return { key: String(i), at: [a.lon, a.lat] as const, title: a.name ?? word, sub, said: [a.name, word, note].filter(Boolean).join(", "), badge: <AccessSwatch theme={theme} icons={[ACCESS_ICON[a.kind]]} maybe={maybe} /> };
    }).sort((a, b) => Number(!access![+a.key]!.name) - Number(!access![+b.key]!.name));
  }, [access, theme]);
}
