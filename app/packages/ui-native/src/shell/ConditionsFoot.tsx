/**
 * (T2198, jasij 2027-01-02 "1. Arrow at the gauge") THE CONDITIONS MAP'S CARD, one for all of it: the days (an arrow under a day on which many
 * rivers in view change a lot), the colours from low to high and what the drops say, how many rivers in view change a lot (a press leaves
 * only those in colour) and whose forecast it is. The whole key and the list of forecasts open inside the card.
 *
 * Flow, Level, Temp and Change are no longer four maps: a big change is a sign on the map, the level is on the gauge's page and the water's
 * temperature is a switch in Layers. WHAT IS NOT KNOWN IS NOT SAID: with no clarity file there is no word of clarity, and with no change known the
 * line is empty (a dam can let water go without a warning).
 */
import { BASIN_DAYS_WORDS, BAND_SHORT_ORDER, CONDITIONS_MAP_WORDS as W, dayChip, FORECAST_FROM_WORDS, forecastFromName, horizonChipLabel, LEVEL_RING_KEY, ROW_HORIZONS, TEMP_LEGEND } from "@app/core";
import { creditsRowHeight } from "@app/map";
import { gaugeOnlyColours } from "@app/map/colours";
import { tabsAsRail, useBcToday, useLayoutClass, useUnits } from "@app/ui";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions, type ViewStyle } from "react-native";
import { ForecastFromList } from "../ForecastFrom";
import { Icon, RiverLine, WaterDrop } from "../icons";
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
import { FOOT_ROW_GAP, keyHasNoRoomOver, KeyRoomContext } from "./FootLine";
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
/** the card's own line */
const EDGE = 1.5;

/** a true circle, as the map draws its arrows and its gauges */
function Round({ size, style, children }: { size: number; style: ViewStyle; children?: ReactNode }) {
  return <View style={{ width: size, height: size, borderRadius: round(size), alignItems: "center", justifyContent: "center", ...style }}>{children}</View>;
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
          <Pressable key={d} testID={`conditions-day-${d}`} accessibilityRole="radio" accessibilityLabel={[tiles.find((t) => t.day === d)?.label ?? horizonChipLabel(d, on, today), line?.up.has(d) && W.daySaid.up, line?.down.has(d) && W.daySaid.down].filter(Boolean).join(", ")} aria-checked={on}
                     onPress={() => col.pickDay(d)} {...hitProps({ w: 36, h: MIN_HIT })}
                     style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 30, minHeight: MIN_HIT, alignItems: "center", justifyContent: "center", borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.line2,
                              borderTopWidth: 3, borderTopColor: on ? palette.accent : "transparent", backgroundColor: on ? palette.card : palette.wash }}>
            <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.metaSemi), color: on ? palette.ink : palette.sub }}>{chip}</Text>
            <View aria-hidden style={{ flexDirection: "row", height: 16 }}>{signs.map((s) => <Icon key={s} name={s} colour={palette.ink} size={16} />)}</View>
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
    <Pressable testID="conditions-key" accessibilityRole="button" aria-expanded={open} accessibilityLabel={ends === null ? W.keySaid : `${W.keySaid}. ${W.clarityEnds(ends)}`} onPress={toggle} {...hitProps({ w: 200, h: MIN_HIT })}
               style={{ rowGap: SPACE.s2, paddingVertical: SPACE.s2 }}>
      <View>
        <View style={{ flexDirection: "row", height: 9 }}>
          {BAND_SHORT_ORDER.map((b, i) => <View key={b} style={{ flex: SHARE[b], backgroundColor: palette.band[b], borderLeftWidth: i ? 2 : 0, borderLeftColor: palette.card }} />)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: SPACE.s1 }}>
          <Text {...LABEL_PROPS} style={word}>{W.low}</Text><Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink }}>{W.normal}</Text><Text {...LABEL_PROPS} style={word}>{W.high}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: small ? SPACE.s2 : SPACE.s4, rowGap: SPACE.s1, minHeight: 20 }}>
          {clarity === "shown" ? <>
            {(["clear", "stained", "dirty"] as const).map((s) => <Entry key={s} palette={palette} mark={<WaterDrop step={s} {...dropColours(theme)} />}>{W[s]}</Entry>)}
            <Entry palette={palette} mark={<RiverLine w={16} width={4} dashed colour={palette.band.normal} />}>{W.unknown}</Entry>
          </> : <>
            <Entry palette={palette} mark={<RiverLine w={16} width={4} colour={ungaugedColour(theme)} />}>{col.dayAhead > 0 ? W.noForecast : W.noEstimate}</Entry>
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
        <Entry row palette={palette} mark={<Round size={20} style={{ backgroundColor: high }}><Icon name="moveUp" colour={inkOn(high, palette)} size={16} /></Round>}>{W.sign}</Entry>
        <Entry row palette={palette} mark={<RiverLine width={6} colour={flow} />}>{W.own}</Entry>
        <Entry row palette={palette} mark={<RiverLine width={3} colour={flow} />}>{W.estimated}</Entry>
        {col.over.clarity === "shown" && <Entry row palette={palette} mark={<RiverLine width={3} dashed colour={flow} />}>{W.clarityUnknown}</Entry>}
        <Entry row palette={palette} mark={<RiverLine width={3} colour={ungaugedColour(theme)} />}>{W.noEstimate}</Entry>
        {on.layers.gauges === true && <Entry row palette={palette} mark={<Round size={14} style={{ borderWidth: 2.5, borderColor: ring.ring, backgroundColor: ring.fill }} />}>{LEVEL_RING_KEY}</Entry>}
        {on.layers.temperature === true && col.dayAhead === 0 && warm.map((b) => <Entry row key={b.band} palette={palette} mark={<Swatch kind="area" colour={palette.temp[b.band]} />}>{b.label}</Entry>)}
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
  const words = { ...TYPE.metaSemi, color: palette.ink, flexShrink: 1 } as const, cell = { flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, minHeight: MIN_HIT } as const;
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
  // what the card covers of the map is its height WITHOUT what is opened in it, measured on that part alone, so its key never changes which rivers it counts
  const told = useRef(room), foot = desktop ? creditsRowHeight() + FOOT_ROW_GAP : FOOT_ROW_GAP + 2;
  told.current = room;
  // what is opened tells its height as it is laid out, in the same go as the foot its own (`useMapRoom`): told a render later, the two never agreed,
  // the room for it went to and fro, and the iPhone closed the app
  useEffect(() => { if (!opened) told.current.onOver?.(null); }, [opened]);
  useEffect(() => () => { told.current.onOver?.(null); }, []);
  // (T2125) what is opened with no room for four lines of it takes the place of the rest, all but the row that shuts it and a failed read's "Try again"; the whole height is kept from
  // before, so nothing goes to and fro
  const [whole, setWhole] = useState(0), folds = opened && !side && keyHasNoRoomOver(room.overBar, whole - creditsRowHeight());
  // the map's data is not a proven pair: it draws no colour, its banner says why, and there is nothing to key
  // (beside the map its panel stays, empty: the map has made room for it)
  if (row === null) return side ? <ScrollView testID="side-panel" style={{ flex: 1 }} /> : null;
  const one = (a: typeof key, b: typeof key) => () => { if (b.open) b.toggle(); a.toggle(); };
  const part = opened && (
    <View onLayout={(e) => told.current.onOver?.(Math.round(e.nativeEvent.layout.height))} style={{ borderBottomWidth: 1, borderBottomColor: palette.line, marginBottom: SPACE.s2, marginHorizontal: -SPACE.s3 }}>
      <ScrollView testID="conditions-opened" style={side ? undefined : { maxHeight: room.max ?? 320 }} contentContainerStyle={key.open ? { rowGap: SPACE.s3, padding: SPACE.s3 } : undefined}>
        {key.open ? <WholeKey col={col} palette={palette} theme={theme} /> : <ForecastFromList from={col.forecastFrom!} palette={palette} onPicked={from.toggle} />}
      </ScrollView>
    </View>
  );
  const card = (
    <View testID="conditions-card" style={{ width: desktop ? DESK_WIDTH : undefined, maxWidth: "100%", backgroundColor: palette.card, borderRadius: palette.r.box, paddingHorizontal: SPACE.s3, paddingTop: opened && !side ? 0 : SPACE.s3,
                                           ...(side ? {} : { borderWidth: EDGE, borderColor: palette.ink, ...palette.lift }) }}>
      {!side && part}
      <View testID="conditions-shut" onLayout={(e) => {
        if (folds) return;
        const h = Math.round(e.nativeEvent.layout.height + SPACE.s3 + 2 * EDGE + foot);
        setWhole(h); told.current.onBody?.(h);
      }}>
        {row.state === "failed" ? <PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state="failed" onRetry={row.again} testID="conditions-failed" />
          : folds ? null
          : row.state === "ready" && row.vm.offline ? <Text testID="conditions-offline" style={{ ...TYPE.small, color: palette.ink }}>{row.vm.sentence}</Text>
          : <Days col={col} palette={palette} />}
        {(!folds || key.open) && <KeyRow col={col} palette={palette} theme={theme} small={small} open={key.open} toggle={one(key, from)} />}
        {(!folds || from.open) && <LastRow col={col} palette={palette} small={small} open={from.open} toggle={one(from, key)} />}
      </View>
      {/* (T2004) beside the map the whole panel scrolls: what is opened stands under the row that shuts it, which stays in sight */}
      {side && part}
    </View>
  );
  if (side) return <ScrollView testID="side-panel" style={{ flex: 1 }}>{card}</ScrollView>;
  return (
    <View pointerEvents="box-none" style={desktop ? { paddingHorizontal: MAP_EDGE, paddingBottom: foot, alignItems: "flex-start" } : { paddingHorizontal: FOOT_ROW_GAP + 2, paddingBottom: foot }}>
      {card}
    </View>
  );
}
