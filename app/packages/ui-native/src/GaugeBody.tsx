/**
 * (T2196, owner 2027-01-01 "Keep it, page 2: numbers first") THE GAUGE PAGE'S OWN PART in the app: the numbers, the next days, the past years, then
 * the plain chart in a fold. (T2213) The website's gauge page mounts this same piece (`tools/seo/gaugeChart.tsx`). What a reading may say (no reading, no signal, no record, the tide's
 * average) is `gaugeReadingVM`'s, the same as there. Flow is charted where the gauge measures it, else level.
 */
import { useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { GAUGE_PAGE_WORDS, gaugeTempLine, localDate, now as clockNow, OUTLOOK_WORDS as W, standing as standingOf, standingLong, tidalMean, tidalMeanLine, type ClarityStep } from "@app/core";
import type { StationId, WaterSource } from "@app/data";
import { gaugeReadingVM, measuredLine, noRecordLine, readingAt, readingQuantityOf, useBig, useDam, useDoubt, risesOf, useGaugeOutlook, useGaugeTemperature, useUnits, useNoSignal, useSeries, useStationChart, useStationReading, type ChartSource, type PanelFeed } from "@app/ui";
import { ErrorState } from "./ErrorState";
import { DoubtLine, NextDaysCard, NowHead, OutlookPending, PastYearCard, RisingStrip } from "./GaugeOutlookCards";
import { LoadingState } from "./LoadingState";
import { StillLoading } from "./regs/NetWaiting";
import { SoftCard } from "./Soft";
import { About, StationChart } from "./StationChart";
import type { ClarityColours } from "./StandingCharts";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

/** what the piece asks of its source: the chart's two questions and the station's reading */
export type GaugeReadingSource = ChartSource & Pick<WaterSource, "gaugeNow">;
export interface ClarityHere { readonly on: (day: string) => ClarityStep | null; readonly colours: ClarityColours }

export function GaugeBody({ source, station, palette, feed, notes, tidal = false, clarity, onCredit }: {
  source: GaugeReadingSource; station: StationId; palette: Palette;
  feed?: Partial<PanelFeed> | null;
  notes?: (quantity: "discharge" | "level" | null) => readonly string[];
  tidal?: boolean;
  /** the clarity of the gauge's own stretch by day; absent: none is offered */
  clarity?: ClarityHere;
  /** the Centre's own words while a forecast of its is drawn, for the page's sources; "" when none is */
  onCredit?: (credit: string) => void;
}) {
  const [width, setWidth] = useState(0);
  const measure = (e: LayoutChangeEvent) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== width) setWidth(w); };
  const got = useStationReading(source, station);
  const c = got.state === "ready" ? got.value : null, rq = c ? readingQuantityOf(c) : null;
  const dam = useDam(feed, station), temperature = useGaugeTemperature(feed, station), units = useUnits();
  const plain = useStationChart(source, station, { width, feed: feed ?? null, noForecast: dam?.warns === "no", offRecord: c?.offRecord ?? null,
                                                  ...(rq ? { reports: c!.reports ?? null, readingQuantity: rq.quantity } : {}) });
  const quantity = rq?.quantity ?? plain.shown;
  const o = useGaugeOutlook(source, station, quantity, clarity?.on, plain.known, dam, feed), big = useBig(feed, station, quantity), doubt = useDoubt(feed, station, quantity);
  const day = useSeries(source, station, "72h", rq?.quantity, undefined, rq !== null);
  const lost = useNoSignal(feed, station), noSignal = lost.state === "ready" ? lost.value : null;
  const r = got.state === "ready" ? gaugeReadingVM(c, day.state === "ready" ? day.value ?? null : null, undefined, tidal, noSignal) : null;
  const noRecord = noSignal ? null : noRecordLine(quantity, plain.banded, plain.known, rq ? c!.reports : null, c?.offRecord ?? null);
  const off = !!c?.offRecord?.includes(quantity);
  // a number newer than the one the list of gauges compared has its own rank in the gauge's file
  const own = !noSignal && !noRecord && !r?.ranked && r?.figure ? c?.ownRank ?? null : null;
  const rank = own ?? (r?.ranked && r.percentile !== null ? r.percentile : null);
  // a level the tide moves is ranked by a whole day's average, said beside the word for such a number too
  const mean = r?.mean ?? (own !== null && rq && (tidal || c?.tidal) && day.state === "ready" && day.value ? tidalMeanLine(rq.quantity, day.value) : null);
  const swings = quantity === "level" && (tidal || !!c?.tidal);
  const average = r?.average ?? (mean && swings && day.state === "ready" && day.value ? tidalMean(day.value.at, day.value.values) : null);
  const ranked = (!!r?.ranked || own !== null) && !noRecord && !off;
  const today = localDate(clockNow());
  // (T2213) the five steps are of daily averages: each tide crosses them all, so a level the tide moves has the plain chart
  const drawn = !swings && ranked && o.state === "ready" && o.outlook.rows.length > 0;
  const rises = risesOf(drawn ? o : null, big, quantity);
  const failed = got.state === "failed" || plain.chart.state === "failed";
  const current = !!r?.figure;
  // the Centre's own words while a forecast of its is drawn, here or in the detailed chart
  const said = [...new Set([drawn ? o.run?.disclaimer : null, ...plain.disclaimers].filter((t): t is string => !!t))];
  const credit = said.join("\n\n");
  useEffect(() => { onCredit?.(credit); }, [credit, onCredit]);
  const noted = notes?.(c ? quantity : null) ?? [];
  const chart = <View onLayout={measure} style={{ gap: SPACE.s3 }}>{doubt && !drawn && !o.byDam && plain.shown === "discharge" && plain.drawsForecast && plain.run && <DoubtLine palette={palette} doubt={doubt} />}<StationChart vm={plain} palette={palette} colour={palette.live} /></View>;
  return (
    <View testID="gauge-body" style={{ gap: SPACE.s4 }}>
      {got.state === "loading" && <LoadingState palette={palette} size={48} label={GAUGE_PAGE_WORDS.reading} style={{ alignItems: "center", paddingVertical: SPACE.s3 }}><StillLoading palette={palette} feed={feed} /></LoadingState>}
      {failed && <ErrorState palette={palette} size="body" testID="gauge-feed-failed" message={GAUGE_PAGE_WORDS.feedFailed} />}
      {r?.noReading && <SoftCard palette={palette}><Text testID="gauge-no-reading" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.noReading}</Text>{dam && <Text testID="now-dam" style={{ ...TYPE.body, color: palette.ink, marginTop: SPACE.s2 }}>{dam.kind === "dam" ? W.belowDam : W.belowWeir}</Text>}<RisingStrip palette={palette} rises={rises} /></SoftCard>}
      {current && (
        <NowHead palette={palette} standing={ranked && rank !== null ? standingOf(rank) : "no-record"} of={quantity} at={ranked ? rank : null} day={today} said={own !== null ? standingLong(own) : r!.standing ?? W.normalFor(today)}
                 flow={c!.discharge ?? null} level={c!.level ?? null} average={noRecord ? null : average} step={clarity?.on(today) ?? null} clarity={clarity?.colours} rises={rises} dam={dam}>
          {(noRecord || (!ranked && r!.standing)) && <Text testID="gauge-standing" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{noRecord ?? r!.standing}</Text>}
          {r!.ice && <Text testID="gauge-ice" style={{ ...TYPE.body, color: palette.ink }}>{r!.ice}</Text>}
          {mean && !noRecord && <Text testID="gauge-mean" style={{ ...TYPE.body, color: palette.ink }}>{mean}</Text>}
          {temperature && <Text testID="gauge-temperature" style={{ ...TYPE.body, color: palette.ink }}>{gaugeTempLine(temperature.c, temperature.at, units)}</Text>}
          {r!.age && <Text testID="gauge-age" style={{ ...TYPE.meta, color: palette.sub }}>{(c && rq && measuredLine(readingAt(c, rq.quantity), !!c.kept)) ?? r!.age}</Text>}
        </NowHead>
      )}
      {ranked && !swings && <OutlookPending palette={palette} o={o} />}
      {drawn && <NextDaysCard palette={palette} o={o} quantity={quantity} rises={rises} dam={dam} doubt={doubt} clarity={clarity?.colours} />}
      {o.state === "ready" && !off && <PastYearCard palette={palette} o={o} quantity={quantity} />}
      {noted.map((n) => <Text key={n} testID="gauge-note" style={{ ...TYPE.meta, color: palette.sub }}>{n}</Text>)}
      <SoftCard palette={palette}>{drawn || r?.noReading ? <About palette={palette} label={W.detailed} testID="gauge-detailed" toggleID="gauge-detailed-toggle">{chart}</About> : chart}</SoftCard>
    </View>
  );
}
