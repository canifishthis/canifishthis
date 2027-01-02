/**
 * (T2187, owner 2027-01-01 "Keep it, page 2: numbers first") THE GAUGE PAGE'S OWN PART in the app: the numbers, the next days, the past years, then
 * the plain chart in a fold. The website's gauge page still draws `GaugeReading`. What a reading may say (no reading, no signal, no record, the tide's
 * average) is `gaugeReadingVM`'s, the same as there. Flow is charted where the gauge measures it, else level.
 */
import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { bcClockWords, bcDayWords, GAUGE_PAGE_WORDS, localDate, now as clockNow, OUTLOOK_WORDS as W, standing as standingOf, type ClarityStep } from "@app/core";
import type { StationId } from "@app/data";
import { gaugeReadingVM, noRecordLine, readingAt, readingQuantityOf, useBig, useDam, useGaugeOutlook, useNoSignal, useSeries, useStationChart, useStationReading, type PanelFeed } from "@app/ui";
import { ErrorState } from "./ErrorState";
import { NextDaysCard, NowHead, PastYearCard } from "./GaugeOutlookCards";
import type { GaugeReadingSource } from "./GaugeReading";
import { LoadingState } from "./LoadingState";
import { SoftCard } from "./Soft";
import { About, StationChart } from "./StationChart";
import type { ClarityColours } from "./StandingCharts";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

export interface ClarityHere { readonly on: (day: string) => ClarityStep | null; readonly colours: ClarityColours }

export function GaugeBody({ source, station, palette, feed, notes, tidal = false, clarity }: {
  source: GaugeReadingSource; station: StationId; palette: Palette;
  feed?: Partial<PanelFeed> | null;
  notes?: (quantity: "discharge" | "level" | null) => readonly string[];
  tidal?: boolean;
  /** the clarity of the gauge's own stretch by day; absent: none is offered */
  clarity?: ClarityHere;
}) {
  const [width, setWidth] = useState(0);
  const measure = (e: LayoutChangeEvent) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== width) setWidth(w); };
  const got = useStationReading(source, station);
  const c = got.state === "ready" ? got.value : null, rq = c ? readingQuantityOf(c) : null;
  const plain = useStationChart(source, station, { width, feed: feed ?? null, offRecord: c?.offRecord ?? null,
                                                  ...(rq ? { reports: c!.reports ?? null, readingQuantity: rq.quantity } : {}) });
  const quantity = rq?.quantity ?? plain.shown;
  const dam = useDam(feed, station), o = useGaugeOutlook(source, station, quantity, clarity?.on, plain.known, dam, feed), big = useBig(feed, station, quantity);
  const day = useSeries(source, station, "72h", rq?.quantity, undefined, rq !== null);
  const lost = useNoSignal(feed, station), noSignal = lost.state === "ready" ? lost.value : null;
  const r = got.state === "ready" ? gaugeReadingVM(c, day.state === "ready" ? day.value ?? null : null, undefined, tidal, noSignal) : null;
  const noRecord = noSignal ? null : noRecordLine(quantity, plain.banded, plain.known, rq ? c!.reports : null, c?.offRecord ?? null);
  const off = !!c?.offRecord?.includes(quantity);
  const ranked = !!r?.ranked && !noRecord && !off;
  const today = localDate(clockNow());
  const drawn = ranked && o.state === "ready" && o.outlook.rows.length > 0;
  const failed = got.state === "failed" || plain.chart.state === "failed" || o.state === "failed";
  const current = !!r?.figure;
  const read = c && rq ? Date.parse(readingAt(c, rq.quantity) ?? "") : NaN;
  const when = Number.isFinite(read) ? `${localDate(read) === today ? W.today : bcDayWords(read)}, ${bcClockWords(read)}` : null;
  const noted = notes?.(c ? quantity : null) ?? [];
  const chart = <View onLayout={measure} style={{ gap: SPACE.s3 }}><StationChart vm={plain} palette={palette} colour={palette.live} /></View>;
  return (
    <View testID="gauge-body" style={{ gap: SPACE.s4 }}>
      {got.state === "loading" && <LoadingState palette={palette} size={48} label={GAUGE_PAGE_WORDS.reading} style={{ alignItems: "center", paddingVertical: SPACE.s3 }} />}
      {failed && <ErrorState palette={palette} size="body" testID="gauge-feed-failed" message={GAUGE_PAGE_WORDS.feedFailed} />}
      {r?.noReading && <SoftCard palette={palette}><Text testID="gauge-no-reading" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.noReading}</Text></SoftCard>}
      {current && (
        <NowHead palette={palette} standing={ranked && r!.percentile !== null ? standingOf(r!.percentile) : "no-record"} at={ranked ? r!.percentile : null} day={today} said={r!.standing ?? W.normalFor(today)}
                 flow={c!.discharge ?? null} level={c!.level ?? null} step={clarity?.on(today) ?? null} clarity={clarity?.colours} rise={big} dam={dam}>
          {(noRecord || (!ranked && r!.standing)) && <Text testID="gauge-standing" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{noRecord ?? r!.standing}</Text>}
          {r!.mean && !noRecord && <Text testID="gauge-mean" style={{ ...TYPE.body, color: palette.ink }}>{r!.mean}</Text>}
          {r!.age && <Text testID="gauge-age" style={{ ...TYPE.meta, color: palette.sub }}>{when ? W.measuredAt(when) : r!.age}</Text>}
        </NowHead>
      )}
      {drawn && <NextDaysCard palette={palette} o={o} quantity={quantity} rise={big} dam={dam} clarity={clarity?.colours} />}
      {o.state === "ready" && !off && <PastYearCard palette={palette} o={o} quantity={quantity} />}
      {noted.map((n) => <Text key={n} testID="gauge-note" style={{ ...TYPE.meta, color: palette.sub }}>{n}</Text>)}
      <SoftCard palette={palette}>{drawn || r?.noReading ? <About palette={palette} label={W.detailed} testID="gauge-detailed">{chart}</About> : chart}</SoftCard>
    </View>
  );
}
