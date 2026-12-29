/**
 * (T1039) ONE GAUGE'S CHART: the chart's two toggles (Flow | Level, 72 h | Year), the hydrograph with its legend (each
 * forecast model a switch, and "Real-time only"), and what the run says about itself. Drawn from `@app/ui`'s
 * `useStationChart`; computes nothing.
 *
 * Two callers, one chart (owner 2026-11-23: "the gauge website … should also have the same chart as the website"): the gauge
 * card of a water's Conditions view (`ConditionsPanel`) and the public gauge page (tools/seo `gaugeChart.tsx`).
 */
import { useState } from "react";
import { View } from "react-native";
import { CHANGE_LOW_WATER, lowWaterCaveatOf, chartLabel, CONDITIONS_WORDS, forecastChartLabel, forecastModelOption, forecastRunLine, noChartSentence,
         NET_WORDS, type ChartSpan } from "@app/core";
import type { Parameter } from "@app/data";
import { pickModel, realtimeOnly, type StationChartVM } from "@app/ui";
import { ChartControls } from "./ChartControls";
import { useCoachTarget } from "./CoachMarks";
import { Hydrograph } from "./Hydrograph";
import { Icon } from "./icons";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

const W = CONDITIONS_WORDS;

export function StationChart({ vm, palette, colour, hideChart = false, oneControl = false }: {
  vm: StationChartVM; palette: Palette;
  /** the trace colour, so a sheet can tint the chart to its own outcome */
  colour: string;
  /** (T367) under Change the Change chart above is the one chart: the flow chart is not drawn, nor its time cells (T2104) */
  hideChart?: boolean;
  /** (T1561, owner 2026-12-13: "one control driving it ... it should drive all") the card's own Flow | Level | Change strip drives this chart: its Flow | Level is not drawn a second time */
  oneControl?: boolean;
}) {
  const chartRing = useCoachTarget("cond:chart");
  const { chart, charts, shown, options, span, runs, switches, run, drawsForecast } = vm;
  const view = charts && chart.state === "ready" ? chart.value : null;
  const forecast = chart.state === "ready" ? chart.value?.shape.forecast : null;
  // (T1511) the chart draws the forecast days too, so the chip's spoken name says it. (T1206, proposal) the chips are the short
  // words alone: "72 h + forecast | 1 week + forecast | Year" ran off a 320 px phone at larger text (T1203 sweep)
  const said72 = drawsForecast ? W.span72Forecast.spoken : W.span["72h"];
  // (T2104) the time cells only while their chart is on the page: under Change, or a quantity this gauge does not measure, they changed nothing
  const spans = !hideChart && !vm.silent;
  const saidWeek = drawsForecast ? W.spanWeekForecast.spoken : W.span.week;
  return (
    <>
      {/* (T920, owner 2026-11-19: "level/flow selector is messy"; T1938) THE CHART'S TWO CONTROLS, together directly over the
          chart they change: the quantity's tabs over the time's cells (Flow | Level only where both are offered). The tabs are drawn whether or not
          a chart is: a gauge silent in the quantity asked keeps the other one tap away (T817) */}
      {(!oneControl || spans) && <View testID="chart-toggles" style={{ gap: SPACE.s1 }}>
        {!oneControl && <ChartControls<Parameter> look="tabs" palette={palette} value={shown} testID="chart-quantity" coach="cond:quantity"
                                  label={W.controls.quantity} onPick={vm.pick}
                                  options={options.map((p) => [p, W.quantity[p]] as const)} />}
        {spans && <ChartControls<ChartSpan> look="cells" palette={palette} value={span} label={W.controls.span} testID="chart-span" coach="cond:span"
                                  onPick={vm.setSpan}
                                  options={[["72h", W.spanShort["72h"], said72],
                                            ["week", W.spanShort.week, saidWeek],
                                            ["year", W.spanShort.year, W.span.year]] as const} />}
      </View>}
      {vm.recordLost && (
        <ErrorState palette={palette} size="small" message={NET_WORDS.part.failed(NET_WORDS.part.pastYears)} testID="chart-record-lost"
                    onRetry={vm.recordAgain} retryLabel={NET_WORDS.part.retry} retryTestID="chart-record-retry" />
      )}
      {chart.state === "loading" && charts && (
        <LoadingState palette={palette} size={72} label={W.loadingRecord} style={{ alignItems: "center", paddingVertical: SPACE.s4 }} />
      )}
      {/* THE LAST CHART STAYS UP, DIMMED, while a gauge not yet in hand loads — never a spinner in its place. */}
      {view && !hideChart && (
        <View ref={chartRing} collapsable={false} style={{ opacity: view.pending ? 0.45 : 1 }} aria-busy={view.pending}>
          <Hydrograph shape={view.shape} palette={palette} colour={colour}
                      unit={W.unit[shown]} view={view}
                      forecastLabel={run && forecast ? forecastChartLabel(run) : undefined}
                      models={switches.length > 0 ? switches.map((f) => {
                        // (T377) several at once: each entry says whether its trace is on the chart; (T895) its colour and
                        // dash are the model's own (`modelLook`, in the Hydrograph), whichever others are on
                        const also = view.shape.alsoForecasts.some((a) => a.key === f.model);
                        return { key: f.model, label: forecastModelOption(f), on: f.model === run?.model || also,
                                 onPress: () => vm.setPick((p) => pickModel(p, f.model, run?.model ?? null, drawsForecast)) };
                      }) : undefined}
                      realtime={switches.length > 0 ? { on: !drawsForecast, onPress: () => vm.setPick(realtimeOnly) } : undefined}
                      label={chartLabel(span)} />
        </View>
      )}
      {/* (T1206) the week's days before its 30-minute readings are one average a day: said, never mixed in silently */}
      {view && !hideChart && vm.coarseNote && (
        <Text testID="chart-coarse" style={{ ...TYPE.meta, color: palette.sub }}>{vm.coarseNote}</Text>
      )}
      {view?.pending && (
        <Text style={{ ...TYPE.meta, color: palette.faint }} accessibilityLiveRegion="polite">{W.loadingRecord}</Text>
      )}
      {view && !view.pending && view.draft && (
        <Text style={{ ...TYPE.meta, color: palette.faint }} accessibilityLiveRegion="polite">{W.envelopeLoading}</Text>
      )}
      {chart.state === "ready" && !view && charts && (
        <Text style={{ ...TYPE.body, color: palette.sub }}>{noChartSentence(span)}</Text>
      )}
      {/* (T300) ONLY ELF: the one model drawn is the low-water one because no other has a forecast here — said, not hidden */}
      {run && forecast && run.model === "ELF" && runs.length === 1 && (
        <Text testID="only-elf" style={{ ...TYPE.meta, color: palette.sub }}>{W.onlyModel(run.model)}</Text>
      )}
      {/* (T300) THE MODEL'S OWN INFORMATION, shut by default: when the run was made (local, labelled — core), and for ELF
          what it is. The Centre's disclaimer and the credits are under Sources and notes at the foot of the page. */}
      {run?.series && run.issuedAt && (
        <About palette={palette} label={W.aboutForecast}>
          <Text style={{ ...TYPE.meta, color: palette.sub }}>
            {forecastRunLine({ model: run.model, issuedAt: run.issuedAt, horizonDays: run.horizonDays })}
          </Text>
          {run.model === "ELF" && <Text style={{ ...TYPE.meta, color: palette.sub }}>{run.change ? lowWaterCaveatOf(run.change) : CHANGE_LOW_WATER}</Text>}
        </About>
      )}
    </>
  );
}

/** (T300) A shut-by-default line of detail: one toggle, its text when opened. */
export function About({ palette, label, children, testID = "about-forecast" }: { palette: Palette; label: string; children: React.ReactNode; testID?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: SPACE.s2 }}>
      <Pressable {...hitProps({ w: 200, h: 36 })} onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, alignSelf: "flex-start" }}>
        <Text style={{ ...TYPE.metaBold, color: palette.sub }}>{label}</Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View testID={testID} style={{ gap: SPACE.s1 }}>{children}</View>}
    </View>
  );
}
