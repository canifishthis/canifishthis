/**
 * (T2151) HOW THE RIVERS' OWN WATER TEMPERATURE REACHES THE MAP, as `useConditionsColour` does for the flow: the release says once which
 * gauges stand on a section's own water (`temperatureClasses`), the live feed what they read, and the map labels each tile's sections with
 * the step. Only on a PROVEN PAIR (`paired`), and read when Conditions opens, before Temp is pressed.
 */
import { useMemo, useRef } from "react";
import { temperatureOf, type TemperatureClasses, type WaterSource } from "@app/data";
import { tempStepOf, type TempStep } from "@app/core";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, usePoll } from "./async";
import { FEED_POLL_MS, sourceKey } from "./conditionsColour";
import { useFeedVersion } from "./feedVersion";
import type { PanelFeed } from "./panel";

/** What the map is handed (`MapProps.temps`): the release's classes, and each class's step now; null steps until the feed has answered. */
export interface TemperatureColourVM { labels: TemperatureClasses; steps: readonly (TempStep | null)[] | null }

export function temperatureSteps(c: TemperatureClasses, idx: Parameters<typeof temperatureOf>[2]): (TempStep | null)[] {
  return c.classes.map((_, k) => { const t = temperatureOf(c, k, idx); return t === null ? null : tempStepOf(t); });
}

export function useTemperatureColour(i: {
  source: WaterSource; feed: PanelFeed | undefined;
  /** The proven pair (P11). Anything less colours nothing. */
  paired: boolean;
  /** The Conditions map is shown, whatever it shows. */
  on: boolean;
  /** (the sync icon) bumped by a refresh the reader asked for */
  epoch: number;
}): TemperatureColourVM | null {
  const { source, feed, paired, on, epoch } = i;
  const ask = useAskAgain();
  const classes = useAsync(() => source.temperatureClasses(), `tempclasses:${sourceKey(source)}${ask.n ? `#${ask.n}` : ""}`,
                           paired && on, `tempclasses:${sourceKey(source)}`);
  useRetried(ask, classes.state, String(sourceKey(source)));
  // kept off Conditions, as the standings' classes are: leaving it withdraws nothing, so no label is cleared on a change of tab
  const labels = paired && classes.state === "ready" ? classes.value : null;
  const came = useFeedVersion("gauges");
  const live = labels !== null && on && feed !== undefined;
  const tick = usePoll(FEED_POLL_MS, live);
  // the same index gives the same object, so the map does nothing at all
  const memo = useRef<{ labels: TemperatureClasses; idx: unknown; steps: readonly (TempStep | null)[] } | null>(null);
  const got = useAsync(async () => {
    const idx = await feed!.index();
    if (memo.current?.labels !== labels || memo.current?.idx !== idx) memo.current = { labels: labels!, idx, steps: temperatureSteps(labels!, idx) };
    return memo.current!;
  }, `tempsteps:${sourceKey(source)}:${tick}:${epoch}:${came}`, live, `tempsteps:${sourceKey(source)}`);
  const steps = got.state === "ready" && got.value.labels === labels ? got.value.steps : null;
  return useMemo(() => (labels ? { labels, steps } : null), [labels, steps]);
}
