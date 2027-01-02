/**
 * (T2192, jasij 2027-01-02 "1. Arrow at the gauge") THE CONDITIONS MAP'S CARD, one for all of it: the days (an arrow under a day on which many
 * rivers in view change a lot), the colours from low to high and what the drops say, how many rivers in view change a lot (a press leaves
 * only those in colour) and whose forecast it is. The whole key and the list of forecasts open inside the card.
 *
 * Flow, Level, Temp and Change are no longer four maps: a big change is a sign on the map, the level is on the gauge's page and the water's
 * temperature is a switch in Layers. WHAT IS NOT KNOWN IS NOT SAID: with no clarity file there is no word of clarity, and with no change known the
 * line is empty (a dam can let water go without a warning).
 */
import { BASIN_DAYS_WORDS, BAND_SHORT_ORDER, CONDITIONS_MAP_WORDS as W, dayChip, FORECAST_FROM_WORDS, forecastFromName, horizonChipLabel, LEVEL_RING_KEY, ROW_HORIZONS, TEMP_LEGEND } from "@app/core";
import { creditsRowHeight } from "@app/map";
import { colour, gaugeOnlyColours } from "@app/map/colours";
import { tabsAsRail, useBcToday, useLayoutClass, useUnits } from "@app/ui";
import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { ClipPath, Defs, Path, Rect } from "react-native-svg";
import { ForecastFromList } from "../ForecastFrom";
import { Icon } from "../icons";
import { Swatch } from "../Legend";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT, hitProps } from "../regs/hit";
import { PartPending } from "../regs/NetWaiting";
import { useSidePanel } from "../sidePanel";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { dropColours, inkOn, MAP_EDGE, round, SPACE, ungaugedColour, type Palette, type StandingBand } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";
import { CorridorKeyGroup } from "./CorridorKey";
import { FOOT_ROW_GAP, KeyRoomContext } from "./FootLine";
import { LandKeyGroup } from "./LandKey";
import { useMapKey } from "./MapKey";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import type { MapColouring } from "./useMapColouring";

/** the card's width on a desktop, where it floats at the map's bottom left */
const DESK_WIDTH = 400;
/** a phone this narrow at its text size drops the words that only name a control */
const SMALL = 370;
/** the five colours' widths in the bar: normal is the middle half of the past years */
const SHARE: Readonly<Record<StandingBand, number>> = { "much-below": 1, below: 1.1, normal: 2, above: 1.1, "much-above": 1 };
const SAMPLE_W = 32;

/** where the water stands in the drop, in its picture's own units */
const WATER_TOP = { clear: 22, stained: 12, dirty: 0 } as const;
/** a drop as the map draws it: empty is clear, half full stained, full dirty */
function Drop({ step, theme }: { step: keyof typeof WATER_TOP; theme: string }) {
  const id = `drop${useId().replace(/\W/g, "")}`, { water, edge } = dropColours(theme), d = "M9 2C6.2 6.5 3 9.8 3 14a6 6 0 0 0 12 0C15 9.8 11.8 6.5 9 2z";
  return (
    <Svg aria-hidden width={14} height={17} viewBox="2 1 14 20">
      <Defs><ClipPath id={id}><Path d={d} /></ClipPath></Defs>
      <Path d={d} fill={colour(theme, "color.outside")} />
      <Rect x={2} y={WATER_TOP[step]} width={14} height={22} fill={water} clipPath={`url(#${id})`} />
      <Path d={d} fill="none" stroke={edge} strokeWidth={1.8} />
    </Svg>
  );
}
/** a stretch of river as the map draws it */
function Line({ colour, width, dashed = false, w = SAMPLE_W }: { colour: string; width: number; dashed?: boolean; w?: number }) {
  return <Svg aria-hidden width={w} height={12}><Path d={`M1 6H${w - 1}`} stroke={colour} strokeWidth={width} {...(dashed ? { strokeDasharray: "4,3" } : {})} /></Svg>;
}

/** the key's sample and its words, side by side; `row`: a full line of the open key */
function Entry({ mark, children, palette, row = false }: { mark: ReactNode; children: string; palette: Palette; row?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", columnGap: row ? SPACE.s3 : SPACE.s1, flexShrink: 1 }}>
      {row ? <View style={{ width: SAMPLE_W, alignItems: "center" }}>{mark}</View> : mark}
      <Text style={{ ...TYPE.meta, color: palette.ink, flexShrink: 1 }}>{children}</Text>
    </View>
  );
}

function Days({ col, palette }: { col: MapColouring; palette: Palette }) {
  const today = useBcToday(), { line } = col.over, tiles = col.forecastRow?.state === "ready" ? col.forecastRow.vm.tiles : [];
  return (
    <View testID="conditions-days" accessibilityRole="radiogroup" accessibilityLabel={W.days} {...radioKeyProps()}
          style={{ flexDirection: "row", borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.box }}>
      {ROW_HORIZONS.map((d, i) => {
        const on = d === col.dayAhead, chip = dayChip(today, d), signs = [...(line?.up.has(d) ? ["moveUp" as const] : []), ...(line?.down.has(d) ? ["moveDown" as const] : [])];
        return (
          <Pressable key={d} testID={`conditions-day-${d}`} accessibilityRole="radio" accessibilityLabel={tiles.find((t) => t.day === d)?.label ?? horizonChipLabel(d, on, today)} aria-checked={on}
                     onPress={() => col.pickDay(d)} {...hitProps({ w: 36, h: MIN_HIT })}
                     style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", minHeight: MIN_HIT, alignItems: "center", justifyContent: "center", borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.line2,
                              borderTopWidth: 3, borderTopColor: on ? palette.accent : "transparent", backgroundColor: on ? palette.card : palette.wash }}>
            <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.metaSemi), color: on ? palette.ink : palette.sub }}>{chip}</Text>
            <View aria-hidden style={{ flexDirection: "row", height: 14 }}>{signs.map((s) => <Icon key={s} name={s} colour={palette.ink} size={14} />)}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** the colours from low to high, and what the drops and the dash say on the day shown: always there, and the whole key's button */
function KeyRow({ col, palette, theme, small, open, toggle }: { col: MapColouring; palette: Palette; theme: string; small: boolean; open: boolean; toggle: () => void }) {
  const { clarity } = col.over, ends = typeof clarity === "object" ? clarity.ends : null;
  const word = { ...TYPE.meta, color: palette.sub } as const;
  return (
    <Pressable testID="conditions-key" accessibilityRole="button" aria-expanded={open} accessibilityLabel={W.keySaid} onPress={toggle} {...hitProps({ w: 200, h: MIN_HIT })}
               style={{ rowGap: 6, paddingVertical: SPACE.s2 }}>
      <View>
        <View style={{ flexDirection: "row", columnGap: 2, height: 9 }}>
          {BAND_SHORT_ORDER.map((b) => <View key={b} style={{ flex: SHARE[b], backgroundColor: palette.band[b] }} />)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
          <Text {...LABEL_PROPS} style={word}>{W.low}</Text><Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink }}>{W.normal}</Text><Text {...LABEL_PROPS} style={word}>{W.high}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: small ? 10 : SPACE.s4, rowGap: 2, minHeight: 20 }}>
          {clarity === "shown" ? <>
            {(["clear", "stained", "dirty"] as const).map((s) => <Entry key={s} palette={palette} mark={<Drop step={s} theme={theme} />}>{W[s]}</Entry>)}
            <Entry palette={palette} mark={<Line w={16} width={4} dashed colour={palette.band.normal} />}>{W.unknown}</Entry>
          </> : <>
            <Entry palette={palette} mark={<Line w={16} width={4} colour={ungaugedColour(theme)} />}>{col.dayAhead > 0 ? W.noForecast : W.noEstimate}</Entry>
            {ends !== null && <Text style={{ ...word, flexShrink: 1 }}>{W.clarityEnds(ends)}</Text>}
          </>}
        </View>
        {!small && <Text {...LABEL_PROPS} style={word}>{W.key}</Text>}
        <Icon name={open ? "expand" : "collapse"} colour={palette.sub} size={16} />
      </View>
    </Pressable>
  );
}

/** every mark on the map now, in words */
function WholeKey({ col, palette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const units = useUnits(), flow = palette.band.normal, on = col.layers.effective, high = palette.band["much-above"], ring = gaugeOnlyColours(theme);
  const warm = TEMP_LEGEND[units].filter((b) => b.band === "t5" || b.band === "t6");
  return (
    <>
      <Text style={{ ...TYPE.metaSemi, color: palette.ink }}>{W.flow}</Text>
      <View style={{ rowGap: SPACE.s2 }}>
        <Entry row palette={palette} mark={<View style={{ width: 20, height: 20, borderRadius: round(20), backgroundColor: high, alignItems: "center", justifyContent: "center" }}><Icon name="moveUp" colour={inkOn(high, palette)} size={14} /></View>}>{W.sign}</Entry>
        <Entry row palette={palette} mark={<Line width={6} colour={flow} />}>{W.own}</Entry>
        <Entry row palette={palette} mark={<Line width={3} colour={flow} />}>{W.estimated}</Entry>
        {col.over.clarity === "shown" && <Entry row palette={palette} mark={<Line width={3} dashed colour={flow} />}>{W.clarityUnknown}</Entry>}
        <Entry row palette={palette} mark={<Line width={3} colour={ungaugedColour(theme)} />}>{W.noEstimate}</Entry>
        {on.layers.gauges === true && <Entry row palette={palette} mark={<View style={{ width: 14, height: 14, borderRadius: round(14), borderWidth: 2.5, borderColor: ring.ring, backgroundColor: ring.fill }} />}>{LEVEL_RING_KEY}</Entry>}
        {on.layers.temperature === true && warm.map((b) => <Entry row key={b.band} palette={palette} mark={<Swatch kind="area" colour={palette.temp[b.band]} />}>{b.label}</Entry>)}
      </View>
      {on.groups.obstacles === true && <ObstacleKeyGroup palette={palette} far={col.obstaclesFar} />}
      <RiverPlaceKeyRow col={col} palette={palette} />
      <LandKeyGroup palette={palette} theme={theme} />
      {on.groups.ownership === true && <PrivateLandKeyGroup palette={palette} far={col.landFar} />}
      <CorridorKeyGroup palette={palette} corridors={col.corridors} />
    </>
  );
}

/** how many rivers in view change a lot, as the button that leaves only those in colour; and whose forecast it is */
function LastRow({ col, palette, small, open, toggle }: { col: MapColouring; palette: Palette; small: boolean; open: boolean; toggle: () => void }) {
  const { line, only, setOnly } = col.over, from = col.forecastFrom, name = forecastFromName(from?.use ?? null);
  if (!line && !from) return null;
  const words = { ...TYPE.metaSemi, color: palette.ink, flexShrink: 1 } as const, cell = { flexDirection: "row", alignItems: "center", columnGap: 5, minHeight: MIN_HIT } as const;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: SPACE.s2, borderTopWidth: 1, borderTopColor: palette.line }}>
      {line && (
        <Pressable testID="conditions-big" accessibilityRole="button" aria-pressed={only} accessibilityLabel={line.text} onPress={() => setOnly(!only)} {...hitProps({ w: 120, h: MIN_HIT })} style={{ ...cell, flexShrink: 1 }}>
          <Icon name={line.dir === "up" ? "moveUp" : "moveDown"} colour={palette.ink} size={16} />
          <Text style={words}>{small ? line.short : line.text}</Text>
          <Icon name={only ? "close" : "next"} colour={only ? palette.accent : palette.sub} size={16} />
        </Pressable>
      )}
      {from && (
        <Pressable testID="conditions-from" accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${FORECAST_FROM_WORDS.from} ${name}`} onPress={toggle} {...hitProps({ w: 90, h: MIN_HIT })} style={{ ...cell, marginLeft: "auto" }}>
          {!small && <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.from}</Text>}
          <Text {...LABEL_PROPS} style={words}>{name}</Text>
          <Icon name={open ? "expand" : "collapse"} colour={palette.ink} size={16} />
        </Pressable>
      )}
    </View>
  );
}

export function ConditionsFoot({ col, palette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const desktop = tabsAsRail(useLayoutClass()), side = useSidePanel(), { width } = useWindowDimensions();
  const small = !desktop && width / useCappedScale() < SMALL;
  const key = useMapKey(), from = useMapKey(), row = col.forecastRow;
  const room = useContext(KeyRoomContext), opened = key.open || (from.open && col.forecastFrom !== null);
  // the card's own height without what is opened in it: what it covers of the map, so its key never changes which rivers it counts
  const [openH, setOpenH] = useState(0), whole = useRef(0), told = useRef(room);
  told.current = room;
  const say = () => { if (whole.current > 0) told.current.onBody?.(whole.current - (opened ? openH : 0)); };
  useEffect(() => { told.current.onOver?.(opened ? openH : null); say(); });
  useEffect(() => () => { told.current.onOver?.(null); }, []);
  // the map's data is not a proven pair: it draws no colour, its banner says why, and there is nothing to key
  if (row === null) return null;
  const one = (a: typeof key, b: typeof key) => () => { if (b.open) b.toggle(); a.toggle(); };
  const part = opened && (
    <View onLayout={(e) => setOpenH(Math.round(e.nativeEvent.layout.height))} style={{ borderBottomWidth: 1, borderBottomColor: palette.line, marginBottom: SPACE.s2, marginHorizontal: -SPACE.s3 }}>
      <ScrollView testID="conditions-opened" style={side ? undefined : { maxHeight: room.max ?? 320 }} contentContainerStyle={key.open ? { rowGap: SPACE.s3, padding: SPACE.s3 } : undefined}>
        {key.open ? <WholeKey col={col} palette={palette} theme={theme} /> : <ForecastFromList from={col.forecastFrom!} palette={palette} onPicked={from.toggle} />}
      </ScrollView>
    </View>
  );
  const card = (
    <View testID="conditions-card" style={{ width: desktop ? DESK_WIDTH : undefined, maxWidth: "100%", backgroundColor: palette.card, borderRadius: palette.r.box, paddingHorizontal: SPACE.s3, paddingTop: opened ? 0 : SPACE.s3,
                                           ...(side ? {} : { borderWidth: 1.5, borderColor: palette.ink, ...palette.lift }) }}>
      {part}
      {row.state === "failed" ? <PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state="failed" onRetry={row.again} testID="conditions-failed" />
        : row.state === "ready" && row.vm.offline ? <Text testID="conditions-offline" style={{ ...TYPE.small, color: palette.ink }}>{row.vm.sentence}</Text>
        : <Days col={col} palette={palette} />}
      <KeyRow col={col} palette={palette} theme={theme} small={small} open={key.open} toggle={one(key, from)} />
      <LastRow col={col} palette={palette} small={small} open={from.open} toggle={one(from, key)} />
    </View>
  );
  if (side) return <ScrollView testID="side-panel" style={{ flex: 1 }}>{card}</ScrollView>;
  return (
    <View pointerEvents="box-none" onLayout={(e) => { whole.current = Math.round(e.nativeEvent.layout.height); say(); }}
          style={desktop ? { paddingHorizontal: MAP_EDGE, paddingBottom: creditsRowHeight() + FOOT_ROW_GAP, alignItems: "flex-start" } : { paddingHorizontal: FOOT_ROW_GAP + 2, paddingBottom: FOOT_ROW_GAP + 2 }}>
      {card}
    </View>
  );
}
