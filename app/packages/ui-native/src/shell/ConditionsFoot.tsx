/**
 * (T2198, jasij 2027-01-02 "1. Arrow at the gauge") THE CONDITIONS MAP'S CARD, one for all of it: the days (an arrow under a day on which many
 * rivers in view change a lot, a "?" under one whose forecast is unsure), the colours from low to high and what the drops say, how many rivers in view change a lot (a press leaves
 * only those in colour) and whose forecast it is. The card is the one of every map (`MapCard`): the whole
 * key and the list of forecasts open over the row that opened them.
 *
 * Flow, Level, Temp and Change are no longer four maps: a big change is a sign on the map, the level is on the gauge's page and the water's
 * temperature is a switch in Layers. WHAT IS NOT KNOWN IS NOT SAID: with no clarity file there is no word of clarity, and with no change known the
 * line is empty (a dam can let water go without a warning).
 */
import { BASIN_DAYS_WORDS, BAND_SHORT_ORDER, CONDITIONS_MAP_WORDS as W, dayChip, FORECAST_FROM_WORDS, forecastFromName, horizonChipLabel, LEVEL_RING_KEY, NET_WORDS, ROW_HORIZONS, TEMP_LEGEND } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { tabsAsRail, useBcToday, useLayoutClass, useUnits } from "@app/ui";
import { useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions, type ViewStyle } from "react-native";
import { ErrorState } from "../ErrorState";
import { ForecastFromList } from "../ForecastFrom";
import { Icon, RiverLine, WaterDrop } from "../icons";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT, hitProps } from "../regs/hit";
import { PartPending, StillLoading } from "../regs/NetWaiting";
import { useSidePanel } from "../sidePanel";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { dropColours, inkOn, round, SPACE, ungaugedColour, type Palette, type StandingBand } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";
import { CorridorKeyGroup } from "./CorridorKey";
import { KeyBody, landGroup, notFishingEntry } from "./KeyBody";
import { useMapKey } from "./MapKey";
import { KeyBar, MapCard } from "./MapCard";
import { useNarrowWindow } from "../NameValue";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import type { MapColouring } from "./useMapColouring";

/** a phone this narrow at its text size drops the words that only name a control */
const SMALL = 370;
/** the five colours' widths in the bar: normal is the middle half of the past years */
export const BAND_SHARE: Readonly<Record<StandingBand, number>> = { "much-below": 1, below: 1.1, normal: 2, above: 1.1, "much-above": 1 };

/** a true circle, as the map draws its arrows and its gauges */
function Round({ size, style, children }: { size: number; style: ViewStyle; children?: ReactNode }) {
  return <View style={{ width: size, height: size, borderRadius: round(size), alignItems: "center", justifyContent: "center", ...style }}>{children}</View>;
}

/** what a drop or the dash says, side by side */
function Entry({ mark, children, palette }: { mark: ReactNode; children: string; palette: Palette }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, flexShrink: 1 }}>
      {mark}
      <Text style={{ ...TYPE.meta, color: palette.ink, flexShrink: 1 }}>{children}</Text>
    </View>
  );
}

function Days({ col, palette }: { col: MapColouring; palette: Palette }) {
  const four = useNarrowWindow();   // (T2212) two rows of four: at 200 % zoom the last two days were off the screen
  const today = useBcToday(), { line } = col.over, tiles = col.forecastRow?.state === "ready" ? col.forecastRow.vm.tiles : [];
  return (
    <View testID="conditions-days" accessibilityRole="radiogroup" accessibilityLabel={W.days} {...radioKeyProps()}
          style={{ flexDirection: "row", flexWrap: four ? "wrap" : "nowrap", borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.box }}>
      {ROW_HORIZONS.map((d, i) => {
        const on = d === col.dayAhead, chip = dayChip(today, d), tile = tiles.find((t) => t.day === d), signs = [...(line?.up.has(d) ? ["moveUp" as const] : []), ...(line?.down.has(d) ? ["moveDown" as const] : [])];
        return (
          <Pressable key={d} testID={`conditions-day-${d}`} accessibilityRole="radio" accessibilityLabel={[tile?.label ?? horizonChipLabel(d, on, today), line?.up.has(d) && W.daySaid.up, line?.down.has(d) && W.daySaid.down].filter(Boolean).join(", ")} aria-checked={on}
                     onPress={() => col.pickDay(d)} {...hitProps({ w: 36, h: MIN_HIT })}
                     style={{ flexGrow: 1, flexShrink: 1, flexBasis: four ? "25%" : "auto", minWidth: four ? 0 : 30, minHeight: MIN_HIT, alignItems: "center", justifyContent: "center", borderLeftWidth: (four ? i % 4 : i) ? 1 : 0, borderLeftColor: palette.line2, borderBottomWidth: four && i < 4 ? 1 : 0, borderBottomColor: palette.line2,
                              borderTopWidth: 3, borderTopColor: on ? palette.accent : "transparent", backgroundColor: on ? palette.card : palette.wash }}>
            <Text {...LABEL_PROPS} style={{ ...(on ? TYPE.metaBold : TYPE.metaSemi), color: on ? palette.ink : palette.sub }}>{chip}</Text>
            <View aria-hidden style={{ flexDirection: "row", alignItems: "center", minHeight: 16 }}>
              {signs.map((s) => <Icon key={s} name={s} colour={palette.ink} size={16} />)}
              {tile?.state === "unsure" && <Text {...LABEL_PROPS} style={{ ...TYPE.metaBold, lineHeight: 16, color: palette.ink }}>{W.unsureMark}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** what of it is on the map now; `drops`: they are named here, where no card under the map names them */
export interface ConditionsKeyOn { readonly clarity: boolean; readonly only: boolean; readonly gauges: boolean; readonly temperature: boolean; readonly drops?: boolean;
  /** (T2211) the readings are not in: the grey is not named */ readonly unread?: boolean }
const DROPS = ["clear", "stained", "dirty"] as const;

/** every mark on the map now, in words; `children`: the rows of what Layers puts on it */
export function ConditionsKey({ on, palette, theme, children }: { on: ConditionsKeyOn; palette: Palette; theme: string; children?: ReactNode }) {
  const units = useUnits(), flow = palette.band.normal, high = palette.band["much-above"], ring = gaugeOnlyColours(theme);
  const warm = TEMP_LEGEND[units].filter((b) => b.band === "t5" || b.band === "t6");
  return (
    <KeyBody palette={palette} theme={theme} groups={[
      { title: W.flow, rows: [
        { key: "sign", words: W.sign, mark: { node: <Round size={22} style={{ backgroundColor: high }}><Icon name="moveUp" colour={inkOn(high, palette)} size={16} /></Round> } },
        { key: "own", words: W.own, mark: { line: flow, w: 7 } },
        { key: "estimated", words: W.estimated, mark: { line: flow, w: 3 } },
        ...(on.clarity ? [{ key: "unknown", words: W.clarityUnknown, mark: { line: flow, w: 3, dash: "4 3" } }] : []),
        // (T2211) its grey is nearly the ground's: a thin edge in the ink
        ...(on.unread ? [] : [{ key: "none", words: on.only ? W.otherRivers : W.noEstimate, mark: { line: ungaugedColour(theme), w: 3, outline: palette.ink } }]),
        // (T2211) a gauge's own dot, in the colour of its flow, and the ring of one that reports its level alone
        ...(on.gauges ? [{ key: "gauge", words: W.gauge, mark: { node: <Round size={14} style={{ borderWidth: 2, borderColor: palette.card, backgroundColor: flow }} /> } },
                         { key: "ring", words: LEVEL_RING_KEY, mark: { node: <Round size={16} style={{ borderWidth: 2.5, borderColor: ring.ring, backgroundColor: ring.fill }} /> } }] : []),
        ...(on.temperature ? warm.map((b) => ({ key: b.band, words: b.label, mark: { area: palette.temp[b.band] } })) : []),
        ...(on.drops && on.clarity ? DROPS.map((s) => ({ key: s, words: W[s], mark: { node: <WaterDrop step={s} {...dropColours(theme)} /> } })) : []),
        notFishingEntry(theme),
      ] },
      landGroup(theme),
      { body: children },
    ]} />
  );
}

function WholeKey({ col, palette, theme, unread }: { unread: boolean; col: MapColouring; palette: Palette; theme: string }) {
  const on = col.layers.effective;
  return (
    <ConditionsKey palette={palette} theme={theme} on={{ unread, clarity: col.over.clarity === "shown", only: col.over.only, gauges: on.layers.gauges === true, temperature: on.layers.temperature === true && col.dayAhead === 0 }}>
      {on.groups.obstacles === true && <ObstacleKeyGroup palette={palette} far={col.obstaclesFar} />}
      <RiverPlaceKeyRow col={col} palette={palette} />
      {on.groups.ownership === true && <PrivateLandKeyGroup palette={palette} theme={theme} far={col.landFar} />}
      <CorridorKeyGroup palette={palette} corridors={col.corridors} />
    </ConditionsKey>
  );
}

/** what the grey is on the map now */
const greyWord = (col: MapColouring): string => (col.over.only ? W.otherRivers : col.dayAhead > 0 ? W.noForecast : W.noEstimate);

/** how many rivers in view change a lot, as the button that leaves only those in colour; and whose forecast it is. (T2211) The line stands over
 * room kept for the longest it gets (`room`, drawn unseen), or the day buttons would move under the finger that steps through them */
function LastRow({ col, palette, small, open, toggle }: { col: MapColouring; palette: Palette; small: boolean; open: boolean; toggle: () => void }) {
  const { line, room, only, setOnly } = col.over, from = col.forecastFrom, name = forecastFromName(from?.use ?? null);
  if (!room && !from) return null;
  const words = { ...TYPE.metaSemi, color: palette.ink, flexShrink: 1 } as const, cell = { flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, minHeight: MIN_HIT } as const;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: SPACE.s2 }}>
      {room && (
        <View style={{ flexShrink: 1 }}>
          <View testID="conditions-big-room" aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ ...cell, paddingRight: SPACE.s2, opacity: 0 }}>
            <Icon name="moveUp" colour={palette.ink} size={16} />
            <Text style={words}>{small ? room.short : room.text}</Text>
            <Icon name="next" colour={palette.sub} size={16} />
          </View>
          {line && (
            <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center" }}>
              <Pressable testID="conditions-big" accessibilityRole="button" aria-pressed={only} accessibilityLabel={line.text} onPress={() => setOnly(!only)} {...hitProps({ w: 120, h: MIN_HIT })} style={{ ...cell, flexShrink: 1 }}>
                <Icon name={line.dir === "up" ? "moveUp" : "moveDown"} colour={palette.ink} size={16} />
                <Text style={words}>{small ? line.short : line.text}</Text>
                <Icon name={only ? "close" : "next"} colour={only ? palette.accent : palette.sub} size={16} />
              </Pressable>
            </View>
          )}
        </View>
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
  const desktop = tabsAsRail(useLayoutClass()), side = useSidePanel(), { width } = useWindowDimensions(), scale = useCappedScale();
  const small = !desktop && width / scale < SMALL;
  const key = useMapKey(), from = useMapKey(), row = col.forecastRow, [low, setLow] = useState(0);
  // the map's data is not a proven pair: it draws no colour, its banner says why, and there is nothing to key
  // (beside the map its panel stays, empty: the map has made room for it)
  if (row === null) return side ? <ScrollView testID="side-panel" style={{ flex: 1 }} /> : null;
  const one = (a: typeof key, b: typeof key) => () => { if (b.open) b.toggle(); a.toggle(); };
  // (T2211) with the readings not in, the grey is no "No estimate"
  const unread = row.state === "loading" || row.state === "failed" || (row.state === "ready" && row.vm.offline);
  const { clarity } = col.over, ends = typeof clarity === "object" ? clarity.ends : null, toggleKey = one(key, from), toggleFrom = one(from, key);
  return (
    <MapCard testID="conditions-card" palette={palette}
             popup={key.open ? { title: W.key, onShut: toggleKey, body: <WholeKey col={col} palette={palette} theme={theme} unread={unread} /> }
               : from.open && col.forecastFrom ? { title: FORECAST_FROM_WORDS.from, onShut: toggleFrom, list: true, above: low, body: <ForecastFromList from={col.forecastFrom} palette={palette} onPicked={from.toggle} where={col.viewBasin ? BASIN_DAYS_WORDS.title(col.viewBasin.name) : undefined} /> } : null}
             bar={<KeyBar palette={palette} parts={BAND_SHORT_ORDER.map((b) => ({ colour: palette.band[b], flex: BAND_SHARE[b] }))} ends={[W.low, W.normal, W.high]}
                          last={small || clarity === "shown" || unread ? undefined : { colour: ungaugedColour(theme), word: greyWord(col), edge: palette.ink }}
                          open={key.open} toggle={toggleKey} said={ends === null ? W.keySaid : `${W.keySaid}. ${W.clarityEnds(ends)}`} />}>
      <View style={{ paddingHorizontal: SPACE.s3, paddingTop: SPACE.s3 }}>
        {row.state === "failed" ? <PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state="failed" onRetry={row.again} testID="conditions-failed" />
          : row.state === "ready" && row.vm.offline ? <View testID="conditions-offline" style={{ paddingBottom: SPACE.s2 }}><ErrorState palette={palette} message={row.vm.sentence} onRetry={row.again} retryLabel={NET_WORDS.part.retry} /></View>
          : <>
              <Days col={col} palette={palette} />
              {row.state === "ready" && row.vm.tiles.some((t) => t.state === "unsure") && (
                <View testID="conditions-unsure" style={{ paddingTop: SPACE.s2 }}>
                  <Entry palette={palette} mark={<Text aria-hidden style={{ ...TYPE.metaBold, color: palette.ink }}>{W.unsureMark}</Text>}>{W.unsure}</Entry>
                </View>
              )}
            </>}
        {/* the list of forecasts opens over this */}
        <View style={{ paddingBottom: SPACE.s1 }} onLayout={(e) => setLow(Math.round(e.nativeEvent.layout.height))}>
          {/* (T2211) as tall as the line that comes after it, so the days stay where they are */}
          {row.state === "loading" && <StillLoading palette={palette} feed={row} line />}
          <LastRow col={col} palette={palette} small={small} open={from.open} toggle={toggleFrom} />
          {clarity !== "none" && (
            <View>
              <View testID={clarity === "shown" ? "conditions-clarity" : undefined} aria-hidden={clarity !== "shown" || undefined} style={{ opacity: clarity === "shown" ? 1 : 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: small ? SPACE.s2 : SPACE.s4, rowGap: SPACE.s1, paddingTop: SPACE.s1, paddingBottom: SPACE.s2 }}>
                {DROPS.map((s) => <Entry key={s} palette={palette} mark={<WaterDrop step={s} {...dropColours(theme)} />}>{W[s]}</Entry>)}
                <Entry palette={palette} mark={<RiverLine w={16} width={4} dashed colour={palette.band.normal} />}>{W.unknown}</Entry>
              </View>
              {/* (T2211) past the clarity's last day this stands in the drops' room */}
              {ends !== null && <Text style={{ ...TYPE.meta, color: palette.sub, position: "absolute", left: 0, right: 0, top: SPACE.s1 }}>{W.clarityEnds(ends)}</Text>}
            </View>
          )}
        </View>
      </View>
    </MapCard>
  );
}
