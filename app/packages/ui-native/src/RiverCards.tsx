/**
 * (T2196, owner 2027-01-01: look A, "We really want to make what ever is easiest for a dumb user to read") THE RIVER PAGE'S CARDS.
 *
 *   CreekCards    a water with no gauge: says so, the head every page shares (`NowHead`) with a stretch in place of a point, the next days as rows of
 *                 words ("Days 1: rows"), then the best gauge to check
 *
 * Words are core's `OUTLOOK_WORDS`; the facts come finished from `@app/ui`.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { bandShort, BASIN_DAYS_WORDS, bcMidnight, bcWeekdayAbbr, OUTLOOK_WORDS as W, standing as standingOf, type Standing } from "@app/core";
import type { BestGauge, CreekDay, DamAbove, ForecastFrom, Rise } from "@app/ui";
import { Badge } from "./Badge";
import { ForecastFromLine, OwnForecastNote } from "./ForecastFrom";
import { DamLine, DoubtLine, LevelBars, NowHead, RisingStrip } from "./GaugeOutlookCards";
import { Icon } from "./icons";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { PartPending } from "./regs/NetWaiting";
import { cardFace, SoftCard, SOFT_PAD } from "./Soft";
import { ClarityDrop, type ClarityColours } from "./StandingCharts";
import { Text } from "./Text";
import { THREE_COLUMNS, useStackedRows } from "./textScale";
import { LABEL_PROPS, TYPE } from "./type";
import { laid, SPACE, type Palette } from "./theme";

const dayName = (day: string): string => bcWeekdayAbbr(bcMidnight(day) + 12 * 3_600_000);

/** the middle of each word's own stretch of past years, 0 to 1: where an estimate's mark begins and ends */
const STRETCH = { "much-below": [0, 0.1], below: [0.1, 0.25], normal: [0.25, 0.75], above: [0.75, 0.9], "much-above": [0.9, 1] } as const;
type Word = keyof typeof STRETCH;
const stretchOf = (words: readonly Standing[]): [number, number] => {
  const on = words.filter((w): w is Word => w !== "no-record").map((w) => STRETCH[w]);
  return [Math.min(...on.map((r) => r[0])), Math.max(...on.map((r) => r[1]))];
};

export function CreekCards({ palette, why, days, reading = false, clarity, from = null, doubt = null, rises, dam = null, gauge }: {
  palette: Palette;
  /** the line that says why this is an estimate: no gauge here, or this water's own is silent */
  why: string; days: readonly CreekDay[]; /** the days ahead are still being read: nothing is said to be missing */ reading?: boolean; clarity?: ClarityColours;
  /** the forecast the days are from, where there is one to pick */
  from?: ForecastFrom | null;
  /** why the app is not sure of these days (`useCreekDays`) */
  doubt?: string | null;
  /** (T2213) what is coming at this water's own gauge, which is silent now */
  rises?: readonly Rise[];
  /** (T2213) what holds the water back above that gauge: told while it is silent too */
  dam?: DamAbove | null;
  /** (T2213) the way to a gauge on this very water, which the estimate does not use: right under the card it may gainsay */
  gauge?: ReactNode;
}) {
  const [now, ...next] = days, under = useStackedRows(THREE_COLUMNS);   // large text: the clarity goes under the flow
  const ahead = next.some((d) => d.standing !== null || (clarity && d.step !== null));
  const reach = now?.standing && now.standing !== "no-record" ? stretchOf([now.standing, ...now.could]) : null;
  const could = now?.could.length ? W.couldBe(now.could) : null, word = now?.standing ? bandShort(now.standing) ?? W.noStep : W.noStep;
  return (
    <>
      <View testID="no-gauge" style={{ gap: SPACE.s1, paddingHorizontal: SPACE.s1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{why}</Text>
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.estimate}</Text>
      </View>
      {now?.standing && <NowHead palette={palette} standing={now.standing} at={reach} day={now.day} said={[word, could].filter(Boolean).join(", ")} could={could} step={now.step} clarity={clarity} rises={rises} dam={dam} />}
      {!now?.standing && (dam || !!rises?.length) && <SoftCard palette={palette}>{dam && <DamLine palette={palette} dam={dam} />}<View style={dam ? null : { marginTop: -SOFT_PAD - SPACE.s4 }}><RisingStrip palette={palette} rises={rises ?? []} /></View></SoftCard>}
      {gauge}
      <SoftCard palette={palette} testID="creek-days">
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: SPACE.s2, marginBottom: SPACE.s2 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.nextDays}</Text>
          <Badge palette={palette} label={W.beta} />
        </View>
        {from && <View style={{ marginBottom: SPACE.s2 }}><ForecastFromLine from={from} palette={palette} soft /><OwnForecastNote model={from.use} palette={palette} /></View>}
        {ahead ? (
          <>
            {doubt && <View style={{ marginBottom: SPACE.s3 }}><DoubtLine palette={palette} doubt={doubt} /></View>}
            <View style={{ flexDirection: "row", gap: SPACE.s3, paddingBottom: SPACE.s1 }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub, width: 44 }}>{W.day}</Text>
              <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub, flex: 1 }}>{W.mostLikely}</Text>
              {clarity && !under && <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub, width: 92 }}>{W.clarity}</Text>}
            </View>
            {next.map((d, k) => {
              const name = dayName(d.day), said = d.standing ? bandShort(d.standing) ?? W.noEstimate : W.noEstimate, other = d.could.length ? W.couldBe(d.could) : null;
              const clear = clarity && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1, width: 92 }}>
                  <ClarityDrop palette={palette} clarity={clarity} step={d.step} />
                  <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink }}>{d.step === null ? "" : W.steps[d.step]}</Text>
                </View>
              );
              return (
                <View key={d.day} testID={`creek-day-${k + 1}`} accessible accessibilityLabel={W.dayAloud(name, said, other, clarity && d.step !== null ? W.steps[d.step] : null, d.rises)}
                      style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: d.standing ? 64 : 48, marginHorizontal: -SOFT_PAD, paddingHorizontal: SOFT_PAD, paddingVertical: SPACE.s2,
                               borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: d.rises ? laid(palette.band[d.standing === "much-above" ? "much-above" : "above"], palette.card, 0.12) : palette.card }}>
                  <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink, width: 44 }}>{name}</Text>
                  {d.standing && d.standing !== "no-record" && <LevelBars palette={palette} standing={d.standing} size={28} />}
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
                      <Text style={{ ...(d.standing ? TYPE.name : TYPE.meta), color: d.standing ? palette.ink : palette.sub, flexShrink: 1 }}>{said}</Text>
                      {d.rises && <Icon name="moveUp" size={20} colour={palette.rise} />}
                    </View>
                    {other && <Text style={{ ...TYPE.meta, color: palette.sub }}>{other}</Text>}
                    {under && clear}
                  </View>
                  {!under && clear}
                </View>
              );
            })}
          </>
        ) : reading ? <PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state="loading" testID="creek-days-pending" /> : <Text testID="creek-none-ahead" style={{ ...TYPE.body, color: palette.sub }}>{W.noneAhead}</Text>}
      </SoftCard>
    </>
  );
}

/** THE GAUGE THAT SAYS MOST about a water with none, one tap away. */
export function BestGaugeRow({ palette, best, onGauge }: { palette: Palette; best: BestGauge; onGauge?: (station: string) => void }) {
  const word = standingOf(best.percentile), line = [bandShort(word), best.far ? W.away(best.far.about, best.far.way) : null].filter(Boolean).join(" · ");
  const body = (
    <>
      <View style={{ flex: 1, gap: SPACE.s1 }}>
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.bestGauge}</Text>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{best.name}</Text>
        {!!line && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2 }}>
          {word !== "no-record" && <LevelBars palette={palette} standing={word} size={16} />}
          <Text style={{ ...TYPE.meta, color: palette.ink }}>{line}</Text>
        </View>}
      </View>
      {onGauge && <Icon name="next" size={20} colour={palette.accent} />}
    </>
  );
  const look = { flexDirection: "row", alignItems: "center", gap: SPACE.s3, padding: SOFT_PAD, ...cardFace(palette) } as const;
  return onGauge
    ? <Pressable testID="best-gauge" onPress={() => onGauge(best.station)} accessibilityRole="button" accessibilityLabel={`${W.bestGauge}: ${best.name}`} {...hitProps({ w: 300, h: 72 })} style={look}>{body}</Pressable>
    : <View testID="best-gauge" style={look}>{body}</View>;
}
