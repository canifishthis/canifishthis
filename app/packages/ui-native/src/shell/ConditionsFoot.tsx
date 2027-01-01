/**
 * TRIAL (owner 2027-01-01, "That menu should be made into the new format we just made"): THE CONDITIONS MAP'S CARD. One soft card for all of it:
 * the days (an arrow under a day on which many rivers change a lot), the key that is always there (low to high, and the two drops), how many
 * rivers in view change a lot (a press shows only those) and whose forecast it is. Flow, Level, Temp and Change are no longer four maps: a big
 * change is a sign on the map, level is on the gauge's page, temperature is in Layers. Every word in `W` is a proposal.
 */
import { LEVEL_RING_KEY, type Horizon, type Standing } from "@app/core";
import { tabsAsRail, useLayoutClass, type RiverChange } from "@app/ui";
import { gaugeOnlyColours } from "@app/map/colours";
import { useId, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Circle, ClipPath, Defs, Path, Rect } from "react-native-svg";
import { Badge } from "../Badge";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT, hitProps } from "../regs/hit";
import { Text } from "../Text";
import { flowRampStops, MAP_EDGE, rampColour, SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";
import type { MapColouring } from "./useMapColouring";
import { TemperatureRow } from "./ForecastRow";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import { LandKeyGroup } from "./LandKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { CorridorKeyGroup } from "./CorridorKey";
import { setConditionsLook, useConditionsLookState } from "./conditionsLook";

const W = {
  days: "Day", low: "Low", normal: "Normal", high: "High", stained: "Stained", dirty: "Dirty", noClarity: (day: string) => `Clarity forecast ends ${day}`, unknown: "Not known", noForecast: "No forecast", keyWord: "Key",
  key: "Map key", flow: "Flow, compared with past years on this date", sign: "A big change is coming. The colour is the flow it will reach.",
  gauge: "Gauge on this river", thin: "No gauge, estimated from other rivers", grey: "No estimate", dash: "How clear the water is: not known",
  rise: (n: number) => (n === 1 ? "1 river rises a lot" : `${n} rivers rise a lot`), drop: (n: number) => (n === 1 ? "1 river drops a lot" : `${n} rivers drop a lot`),
  most: (day: string, all: boolean) => (all ? ` on ${day}` : `, most ${day}`),
  back: "Back to flow", from: "Forecast", fromWhom: "Forecast from", beta: "BETA",
};
/** whose forecast: the strips of all but the first are EXAMPLES in this trial (the map has one forecast's days only) */
const FROM: readonly { key: string; name: string; beta?: boolean; days?: readonly (number | null)[] }[] = [
  { key: "blend", name: "B.C. blend" }, { key: "own", name: "Our own", beta: true, days: [50, 50, 50, 80, 80, 50, null] },
  { key: "clever", name: "CLEVER", days: [80, 80, 80, 80, 95, 80, 80] }, { key: "coffee", name: "COFFEE", days: [50, 20, 20, null, null, null, null] },
  { key: "elf", name: "ELF", days: [50, 50, 50, 50, 50, 50, 50] }];
const MIDDLE: Partial<Record<Standing, number>> = { "much-below": 0.05, below: 0.17, normal: 0.5, above: 0.82, "much-above": 0.95 };
const BROWN = { light: ["#522A19", "#522A19"], dark: ["#AF6528", "#F4E7DA"] } as const;

function Arrow({ down = false, colour, size = 12 }: { down?: boolean; colour: string; size?: number }) {
  return <Svg aria-hidden width={size} height={size} viewBox="0 0 12 12"><Path d={down ? "M6 1V10.5M2.2 7L6 10.5L9.8 7" : "M6 11V1.5M2.2 5L6 1.5L9.8 5"} fill="none" stroke={colour} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
/** the drop as the map draws it: half full is stained, full is dirty */
function Drop({ full, dark }: { full: boolean; dark: boolean }) {
  const id = `mapdrop${useId().replace(/\W/g, "")}`, [fill, rim] = BROWN[dark ? "dark" : "light"], d = "M9 2C6.2 6.5 3 9.8 3 14a6 6 0 0 0 12 0C15 9.8 11.8 6.5 9 2z";
  return (
    <Svg aria-hidden width={14} height={17} viewBox="2 1 14 20">
      <Defs><ClipPath id={id}><Path d={d} /></ClipPath></Defs>
      <Rect x={2} y={full ? 0 : 12} width={14} height={22} fill={fill} clipPath={`url(#${id})`} />
      <Path d={d} fill="none" stroke={rim} strokeWidth={1.8} />
    </Svg>
  );
}

export const changeKeyOn = (horizon: Horizon, flowParam: string): boolean => horizon === "change" && flowParam === "discharge";

export function ConditionsFoot({ col, palette, theme, onLine }: { col: MapColouring; palette: Palette; theme: string; onLine?: (h: number) => void }) {
  const desktop = tabsAsRail(useLayoutClass()), { width, height, fontScale } = useWindowDimensions();
  // a narrow phone, or large text on any: the words that only name a control go first
  const small = !desktop && width / Math.min(fontScale, 2) < 370;
  const look = useConditionsLookState();
  const [open, setOpen] = useState<"key" | "from" | null>(null);
  const [from, setFrom] = useState("blend");
  const tall = useRef({ w: 0, h: 0 });
  const dark = theme === "dark";
  const row = col.forecastRow, vm = row?.state === "ready" ? row.vm : null, tiles = vm?.tiles ?? [];
  const stops = flowRampStops(theme), at = (p: number) => rampColour(stops, p);
  const day = typeof col.horizon === "number" ? col.horizon : 0, chip = (d: number) => tiles.find((t) => t.day === d)?.chip ?? "";
  // the rivers in view, each once
  const rivers = [...new Map((col.bigChanges ?? []).filter((c) => look.seen.includes(c.station)).map((c) => [c.river + c.dir, c])).values()];
  const ups = rivers.filter((c) => c.dir === "up"), downs = rivers.filter((c) => c.dir === "down"), said = ups.length ? ups : downs;
  const per = (rs: readonly RiverChange[]) => { const n = new Map<number, number>(); for (const r of rs) n.set(r.day, (n.get(r.day) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
  // a day is marked only where it is a good part of them: an arrow under every day says nothing
  const marked = (rs: readonly RiverChange[]) => new Set(per(rs).filter(([, n]) => n >= Math.max(1, rivers.length * 0.15)).map(([d]) => d));
  const up = marked(ups), down = marked(downs), top = per(said);
  const body = { ...TYPE.metaSemi, color: palette.ink } as const;
  const line = { height: 1, backgroundColor: palette.line } as const;
  const shut = { flexDirection: "row", alignItems: "center", columnGap: 5, minHeight: MIN_HIT } as const;
  const temperature = col.flowParam === "temperature";

  const days = (
    <View testID="conditions-days" accessibilityRole="radiogroup" accessibilityLabel={W.days} {...radioKeyProps()}
          style={{ flexDirection: "row", backgroundColor: palette.tint, borderRadius: palette.r.softIn + 2, padding: 3 }}>
      {tiles.map((t) => {
        const on = t.day === day, signs = [...(up.has(t.day) ? ["up" as const] : []), ...(down.has(t.day) ? ["down" as const] : [])];
        return (
          <Pressable key={t.day} testID={`conditions-day-${t.day}`} accessibilityRole="radio" accessibilityLabel={t.label} aria-checked={on} onPress={() => col.pickDay(t.day)} {...hitProps({ w: 40, h: MIN_HIT })}
                     style={{ flex: 1, minHeight: MIN_HIT, alignItems: "center", justifyContent: "center", borderRadius: palette.r.softIn, borderWidth: 1,
                              borderColor: on ? palette.quiet : palette.tint, backgroundColor: on ? palette.card : palette.tint, ...(on ? palette.softLift : {}) }}>
            <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.metaSemi), color: on ? palette.ink : palette.sub }}>{t.chip}</Text>
            <View style={{ flexDirection: "row", height: 12 }}>{signs.map((s) => <Arrow key={s} down={s === "down"} colour={palette.ink} />)}</View>
          </Pressable>
        );
      })}
    </View>
  );
  const word = (full: boolean) => <View style={{ flexDirection: "row", alignItems: "center", columnGap: 5 }}><Drop full={full} dark={dark} /><Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.ink }}>{full ? W.dirty : W.stained}</Text></View>;
  const sample = (c: string, t: string, dash?: string) => <View style={{ flexDirection: "row", alignItems: "center", columnGap: 5, flexShrink: 1 }}>
    <Svg aria-hidden width={16} height={12}><Path d="M0 6H16" stroke={c} strokeWidth={4} {...(dash ? { strokeDasharray: dash } : {})} /></Svg><Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.ink }}>{t}</Text></View>;
  const keyRow = (
    <Pressable testID="conditions-key" accessibilityRole="button" aria-expanded={open === "key"} accessibilityLabel={W.key} onPress={() => setOpen(open === "key" ? null : "key")}
               style={{ rowGap: 6, paddingTop: 10, paddingBottom: SPACE.s2 }}>
      <View>
        <View style={{ flexDirection: "row", columnGap: 2, height: 9, borderRadius: 5, overflow: "hidden" }}>
          {([[0.05, 1], [0.17, 1.1], [0.5, 2], [0.82, 1.1], [0.95, 1]] as const).map(([p, w]) => <View key={p} style={{ flex: w, backgroundColor: at(p) }} />)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
          <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.low}</Text><Text {...LABEL_PROPS} style={body}>{W.normal}</Text><Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.high}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: small ? 10 : SPACE.s4, minHeight: 20 }}>
        {day > 3 ? <>{sample(palette.sub, W.noForecast)}<Text style={{ ...TYPE.meta, color: palette.sub, flexShrink: 1 }}>{W.noClarity(chip(3))}</Text></>
          : <>{word(false)}{word(true)}{sample(at(0.5), W.unknown, "4,2")}</>}
        <View style={{ flexGrow: 1 }} />
        {!small && <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub, marginRight: -10 }}>{W.keyWord}</Text>}
        <Icon name={open === "key" ? "expand" : "collapse"} colour={palette.sub} size={16} />
      </View>
    </Pressable>
  );
  const stroke = (w: number, c: string, dash?: string) => <Svg aria-hidden width={32} height={12}><Path d="M2 6H30" stroke={c} strokeWidth={w} strokeLinecap={dash ? "butt" : "round"} {...(dash ? { strokeDasharray: dash } : {})} /></Svg>;
  const ring = gaugeOnlyColours(theme);
  const keyLines: readonly (readonly [string, ReactNode])[] = [
    [W.sign, <Svg key="s" aria-hidden width={20} height={20} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={9.5} fill={at(0.95)} /><Path d="M10 15V5.5M5.8 9.5L10 5.5L14.2 9.5" fill="none" stroke={palette.card} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></Svg>],
    [W.gauge, stroke(5, at(0.5))], [W.thin, stroke(2, at(0.5))], [W.dash, stroke(3, at(0.5), "4,4")], [W.grey, stroke(3, palette.sub)],
    [LEVEL_RING_KEY, <Svg key="r" aria-hidden width={14} height={14} viewBox="0 0 14 14"><Circle cx={7} cy={7} r={5.5} fill={ring.fill} stroke={ring.ring} strokeWidth={2.5} /></Svg>]];
  const whole = (
    <ScrollView style={{ maxHeight: Math.max(160, height * 0.34) }} contentContainerStyle={{ rowGap: SPACE.s3, paddingVertical: SPACE.s3 }}>
      <Text style={{ ...TYPE.metaSemi, color: palette.ink }}>{W.flow}</Text>
      <View style={{ rowGap: SPACE.s2 }}>{keyLines.map(([t, pic]) => (
        <View key={t} style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s3 }}><View style={{ width: 32, alignItems: "center" }}>{pic}</View><Text style={{ ...TYPE.meta, color: palette.ink, flex: 1 }}>{t}</Text></View>))}</View>
      {col.layers.effective.groups.obstacles === true && <ObstacleKeyGroup palette={palette} far={col.obstaclesFar} />}
      <RiverPlaceKeyRow col={col} palette={palette} />
      <LandKeyGroup palette={palette} theme={theme} />
      {col.layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} far={col.landFar} />}
      <CorridorKeyGroup palette={palette} corridors={col.corridors} />
    </ScrollView>
  );
  const forecasts = (
    <View testID="conditions-from-list" accessibilityRole="radiogroup" accessibilityLabel={W.fromWhom} style={{ paddingVertical: SPACE.s1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 28 }}>
        <Text numberOfLines={1} style={{ ...TYPE.metaSemi, color: palette.sub, flex: 1 }}>{col.viewBasin?.name ?? W.fromWhom}</Text>
        {tiles.slice(1).map((t) => <Text key={t.day} {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.sub, width: 27, textAlign: "center" }}>{t.chip.slice(0, 2)}</Text>)}
      </View>
      {FROM.map((f) => {
        const on = f.key === from, strip = f.days ? f.days.map((p) => (p === null ? null : p / 100)) : tiles.slice(1).map((t) => (t.standing ? MIDDLE[t.standing] ?? null : null));
        return (
          <Pressable key={f.key} testID={`conditions-from-${f.key}`} accessibilityRole="radio" accessibilityLabel={f.name} aria-checked={on} onPress={() => { setFrom(f.key); setOpen(null); }}
                     style={{ flexDirection: "row", alignItems: "center", minHeight: MIN_HIT, borderRadius: palette.r.softIn, marginHorizontal: -SPACE.s2, paddingHorizontal: SPACE.s2, backgroundColor: on ? palette.tint : palette.card }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
              <Text style={{ ...(on ? TYPE.metaBold : TYPE.metaSemi), color: palette.ink }}>{f.name}</Text>{f.beta && <Badge palette={palette} label={W.beta} />}
            </View>
            {strip.map((p, i) => <View key={i} style={{ width: 25, marginHorizontal: 1, height: 16, borderRadius: 4, backgroundColor: p === null ? "transparent" : at(p), borderWidth: p === null ? 1 : 0, borderColor: palette.line2 }} />)}
          </Pressable>
        );
      })}
    </View>
  );
  const last = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: 6 }}>
      {said.length > 0
        ? <Pressable testID="conditions-big" accessibilityRole="button" aria-pressed={look.only} onPress={() => setConditionsLook({ only: !look.only })} {...hitProps({ w: 120, h: MIN_HIT })}
                     style={{ ...shut, flexShrink: 1, ...(look.only ? { backgroundColor: palette.tint, borderRadius: palette.r.softIn, marginLeft: -6, paddingHorizontal: 6 } : {}) }}>
            <Arrow down={!ups.length} colour={palette.ink} />
            <Text style={{ ...body, flexShrink: 1 }}>{(ups.length ? W.rise(ups.length) : W.drop(downs.length)) + (top[0] && (!small || top.length === 1) ? W.most(chip(top[0][0]), top.length === 1) : "")}</Text>
            {look.only ? <Icon name="close" colour={palette.ink} size={16} /> : <Icon name="next" colour={palette.sub} size={16} />}
          </Pressable>
        // nothing is said of no change: a dam can let water go without a warning
        : <View style={shut} />}
      <Pressable testID="conditions-from" accessibilityRole="button" aria-expanded={open === "from"} accessibilityLabel={`${W.fromWhom} ${FROM.find((f) => f.key === from)!.name}`} onPress={() => setOpen(open === "from" ? null : "from")} {...hitProps({ w: 90, h: MIN_HIT })} style={shut}>
        {!small && <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.from}</Text>}
        <Text {...LABEL_PROPS} style={body}>{FROM.find((f) => f.key === from)!.name}</Text>
        <Icon name={open === "from" ? "expand" : "collapse"} colour={palette.ink} size={16} />
      </Pressable>
    </View>
  );
  // the map's data is not proven, or the file is lost: the card says nothing it does not know
  if (!temperature && row === null) return null;
  return (
    <View pointerEvents="box-none" style={{ padding: desktop ? MAP_EDGE : 10, alignItems: desktop ? "flex-start" : "stretch" }}
          onLayout={(e) => { onLine?.(0); // the tallest it has stood at this width: what the card says must not move what it counts
            const h = Math.round(e.nativeEvent.layout.height), w = Math.round(width); if (open === null && !desktop) { tall.current = tall.current.w === w ? { w, h: Math.max(h, tall.current.h) } : { w, h }; setConditionsLook({ cover: tall.current.h }); } else if (desktop) setConditionsLook({ cover: 0 }); }}>
      <View testID="conditions-card" style={{ width: desktop ? 400 : undefined, backgroundColor: palette.card, borderRadius: palette.r.soft, paddingHorizontal: SPACE.s3, paddingTop: 10, ...palette.softLift }}>
        {temperature ? <>
          <Pressable testID="conditions-temp-off" accessibilityRole="button" accessibilityLabel={W.back} onPress={() => col.setFlowParam("discharge")} {...hitProps({ w: 90, h: MIN_HIT })}
                     style={{ ...shut, position: "absolute", right: SPACE.s3, top: 2, zIndex: 1 }}>
            <Text {...LABEL_PROPS} style={body}>{W.back}</Text><Icon name="close" colour={palette.ink} size={16} />
          </Pressable>
          <View style={{ paddingBottom: SPACE.s3 }}><TemperatureRow palette={palette} sat={col.mm.waterOnImagery} keyOpen={false} /></View>
        </> : <>
          {open === "key" && <>{whole}<View style={line} /></>}
          {open === "from" && <>{forecasts}<View style={{ ...line, marginBottom: SPACE.s2 }} /></>}
          {days}{keyRow}<View style={line} />{last}
        </>}
      </View>
    </View>
  );
}
