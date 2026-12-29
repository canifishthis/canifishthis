/**
 * (T1332 stage C, owner's pick F5: "i think we should just go with F5 it was good") THE FISH-RUNS TABLE of a water's Info card:
 * one table for the river, a row per fish (its name and an "in the water now" mark), twelve month cells, each cell split by the
 * seasons in the water that month in their season colours; the colours always NAMED in a key under the table; the day shown
 * is a line. A tap on a fish opens its LANES under it (G1: a thick bar per season, the season NAMED beside the bar, the day's
 * line, the dates in words, DFO counts as the run rows showed them); a second tap closes it.
 *
 * READABLE FOR BAD EYES (owner: "too hard to read. needs to be good for bad eyes too"): every text is the app's TYPE body /
 * small (never the mock's 9 px), month letters 12.5 px, the season colours are tokens at least 3:1 on the card in both themes
 * (`runSeasonContrast.test.tsx`), and colour is never the only cue: the key and each lane name the season.
 * The words and the view model are core's (`runsTable`, `INFO_CARD_WORDS.runs`); the open state is this component's only state.
 */
import { useState } from "react";
import { Divider } from "../Divider";
import { NameValue, useNarrowWindow } from "../NameValue";
import { Image, View } from "react-native";
import { runsNowLine, runsHowLine, runsSeriesLabel, INFO_CARD_WORDS, MONTH_PENTADS, PENTADS, RUN_WORDS, type RunCountsVM, type RunFish, type RunLane, type RunsTable, type Season } from "@app/core";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Disclosure } from "../Disclosure";
import { Icon } from "../icons";
import { MIN_HIT } from "../regs/hit";
import type { FishImages } from "../regs/types";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

const RW = INFO_CARD_WORDS.runs;
const CELL_HEIGHT = 30;
const BAR_HEIGHT = 22;

/** the day shown, as a line across a cell or a bar: ink with a card edge, so it stands on every season colour */
function DayLine({ at, palette, height }: { at: number; palette: Palette; height: number }) {
  return (
    <View style={{ position: "absolute", top: -2, left: `${at * 100}%`, width: 4, height: height + 4, marginLeft: -2,
                   backgroundColor: palette.ink, borderWidth: 1, borderColor: palette.card }} />
  );
}

/** a season's swatch beside its name (the key and the lanes): the colour is never the only cue */
function Swatch({ season, palette }: { season: Season; palette: Palette }) {
  return <View style={{ width: 16, height: 16, backgroundColor: palette.runSeason[season] }} />;
}

export function RunsTableView({ table, fishImages, palette }: { table: RunsTable; fishImages?: FishImages; palette: Palette }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [from, setFrom] = useState(false);
  const toggle = (name: string) => setOpen((s) => { const n = new Set(s); if (!n.delete(name)) n.add(name); return n; });
  return (
    <View testID="runs-table" style={{ gap: SPACE.s3 }}>
      <Text testID="runs-top" style={{ ...TYPE.small, color: palette.sub }}>{RUN_WORDS.top}</Text>
      <View>
        <View testID="runs-months" style={{ flexDirection: "row", gap: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {table.monthLetters.map((l, m) => (
            <Text key={m} {...LABEL_PROPS} style={{ ...TYPE.small, flex: 1, textAlign: "center", color: palette.sub }}>{l}</Text>
          ))}
        </View>
        {table.fish.map((f) => (
          <FishRow key={f.name} fish={f} table={table} open={open.has(f.name)} onPress={() => toggle(f.name)}
                   art={f.code ? fishImages?.[f.code]?.[0]?.thumb : undefined} palette={palette} />
        ))}
      </View>
      <View testID="runs-key" style={{ gap: SPACE.s1 }}>
        {table.key.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
          {table.key.map((k) => (
            <View key={k.season} testID={`runs-key-${k.season}`} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <Swatch season={k.season} palette={palette} />
              <Text style={{ ...TYPE.small, color: palette.ink }}>{k.words}</Text>
            </View>
          ))}
        </View>}
        <Text testID="runs-day-mark" style={{ ...TYPE.small, color: palette.sub }}>{RW.dayMark(table.day.words)}</Text>
      </View>
      {/* (T1508) where the runs come from: one closed fold, the river line, the counts note and the credit inside */}
      <Disclosure palette={palette} look="strong" title={RUN_WORDS.fold} open={from} onToggle={() => setFrom((o) => !o)} testID="runs-fold">
        <View style={{ gap: SPACE.s2, paddingTop: SPACE.s2 }}>
          {table.riverEntry && <Text style={{ ...TYPE.small, color: palette.sub }}>{table.riverEntry}</Text>}
          {table.countsNote && <Text testID="runs-counts-note" style={{ ...TYPE.small, color: palette.sub }}>{table.countsNote}</Text>}
          <Text testID="runs-credit" style={{ ...TYPE.small, color: palette.sub }}>{table.credit}</Text>
        </View>
      </Disclosure>
    </View>
  );
}

function FishRow({ fish, table, open, onPress, art, palette }: {
  fish: RunFish; table: RunsTable; open: boolean; onPress: () => void; art: FishImages[string][number]["thumb"] | undefined; palette: Palette;
}) {
  const narrow = useNarrowWindow(); // (T1975) the name goes under the picture there: "Steelhead" broke in two at 195 px
  return (
    <View testID="runs-fish" >
      <Divider palette={palette} />
      <Pressable testID={`runs-fish-${fish.code ?? fish.name}`} accessibilityRole="button" accessibilityLabel={fish.label} aria-expanded={open}
                 onPress={onPress} style={{ minHeight: MIN_HIT, paddingVertical: SPACE.s2, gap: SPACE.s1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
          <View testID="runs-name" style={{ flex: 1, gap: SPACE.s2, ...(narrow ? null : { flexDirection: "row", alignItems: "center" }) }}>
            {art ? <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: 44, height: 22 }} /> : null}
            <View style={{ flexDirection: "row", ...(narrow ? null : { flex: 1 }) }}>
              {/* (T1954) with no room beside it, the note goes under the name: "Steelhead" broke in two at 320 px */}
              <NameValue name={fish.name} fontSize={TYPE.bodyStrong.fontSize} gap={SPACE.s2}
                         value={fish.now && <Text testID="runs-now" style={{ ...TYPE.small, color: palette.ink, fontWeight: "600" }}>
                           {runsNowLine(fish.nowWords)}</Text>}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{fish.name}</Text>
                {fish.years && <Text testID="runs-years" style={{ ...TYPE.small, color: palette.sub }}>{fish.years}</Text>}
              </NameValue>
            </View>
          </View>
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
        </View>
        <View testID="runs-cells" style={{ flexDirection: "row", gap: 2 }}>
          {fish.months.map((c) => (
            <View key={c.month} testID={`runs-cell-${c.month}`} style={{ flex: 1, height: CELL_HEIGHT, backgroundColor: palette.wash }}>
              {c.seasons.map((s) => <View key={s} style={{ flex: 1, backgroundColor: palette.runSeason[s] }} />)}
              {c.month === table.day.month && <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}>
                <DayLine at={table.day.inMonth} palette={palette} height={CELL_HEIGHT} />
              </View>}
            </View>
          ))}
        </View>
      </Pressable>
      {open && (
        <View testID="runs-lanes" style={{ gap: SPACE.s3, paddingBottom: SPACE.s3 }}>
          {fish.lanes.map((l) => <Lane key={l.season} lane={l} table={table} palette={palette} />)}
        </View>
      )}
    </View>
  );
}

/** one season's lane (G1): its name and how, a thick bar across the year with the day's line, the dates in words, its runs */
function Lane({ lane, table, palette }: { lane: RunLane; table: RunsTable; palette: Palette }) {
  return (
    <View testID={`runs-lane-${lane.season}`} style={{ gap: SPACE.s1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: SPACE.s2, rowGap: 2 }}>
        <Swatch season={lane.season} palette={palette} />
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{lane.name}</Text>
        {lane.how.length > 0 && <Text style={{ ...TYPE.small, color: palette.sub }}>{runsHowLine(lane.how)}</Text>}
      </View>
      <View accessible accessibilityLabel={RW.dayAt(table.day.words)}>
        <View style={{ height: BAR_HEIGHT, backgroundColor: palette.wash }}>
          {lane.spans.map(([a, b]) => (
            <View key={a} style={{ position: "absolute", top: 0, bottom: 0, left: `${(a / PENTADS) * 100}%`, width: `${((b - a) / PENTADS) * 100}%`,
                                   backgroundColor: palette.runSeason[lane.season] }} />
          ))}
          <DayLine at={table.day.x} palette={palette} height={BAR_HEIGHT} />
        </View>
        <View style={{ height: 20 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {MONTH_PENTADS.map((p, m) => (
            <Text key={m} {...LABEL_PROPS} style={{ ...TYPE.small, position: "absolute", left: `${(p / PENTADS) * 100}%`, color: palette.sub }}>
              {table.monthLetters[m]}</Text>
          ))}
        </View>
      </View>
      {lane.dates.map((d) => <Text key={d} style={{ ...TYPE.small, color: palette.ink }}>{d}</Text>)}
      {/* (T1861) those dates are when fish leave the sea: said beside them, not in the fold */}
      {lane.later && <Text testID="runs-later" style={{ ...TYPE.small, color: palette.ink }}>{lane.later}</Text>}
      {lane.seen.map((d) => <Text key={d} style={{ ...TYPE.small, color: palette.ink }}>{d}</Text>)}
      {lane.runs.map((r) => (
        <View key={r.key} testID="runs-run" style={{ gap: 2 }}>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{r.population} · {r.relation}</Text>
          {/* (T1868, owner: "show the more up to date date first") the counts are newer than the years of the dates */}
          <Counts c={r.counts} palette={palette} />
          {r.survey && <Text testID="runs-survey" style={{ ...TYPE.small, color: palette.sub }}>{r.survey}</Text>}
        </View>
      ))}
    </View>
  );
}

/** a run's size: each labelled series (total, adult) as a bar per counted year on the legend's scale, its latest and trend,
 *  one under the other, never combined — or "No counts" (as the run rows said it) */
function Counts({ c, palette }: { c: RunCountsVM | null; palette: Palette }) {
  if (!c) return <Text testID="runs-no-counts" style={{ ...TYPE.small, color: palette.sub }}>{RUN_WORDS.noCounts}</Text>;
  return (
    <View testID="runs-counts" style={{ gap: SPACE.s2 }}>
      {c.series.map((s) => (
        <View key={s.label} testID="runs-series" style={{ gap: 3 }}>
          <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: "600" }}>{s.label}</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 26 }}
                accessibilityLabel={runsSeriesLabel(s.label, s.bars)}>
            {s.bars.map((b) => (
              <View key={b.year} style={{ width: 12, height: Math.max(1, Math.round(b.h * 24)), backgroundColor: palette.ink,
                                          opacity: b.n > 0 ? 0.75 : 0.25 }} />
            ))}
          </View>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{s.bars.length > 1 ? `${s.bars[0]!.year}–${s.bars[s.bars.length - 1]!.year}` : `${s.bars[0]!.year}`}</Text>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{s.latest}</Text>
          {s.trend && <Text style={{ ...TYPE.small, color: palette.sub }}>{s.trend}</Text>}
        </View>
      ))}
    </View>
  );
}
