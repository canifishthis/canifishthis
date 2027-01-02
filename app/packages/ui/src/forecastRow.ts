/**
 * (T1189) THE CONDITIONS FOOT'S FORECAST ROW, headless: for the watershed group the map shows (`col.viewBasin`, the same one
 * `useBasinDays` asks for a water's rows), core's `forecastRowVM` over the group's gauges' days (`basinForecastDays`, @app/data):
 * a sentence, a tile per day, a key. Read from the SAME gauge feed and standing classes the Conditions map already holds
 * (`source.standingClasses()`, `feed.index()`: one load path, no second fetch). Core words it; a tap on a tile is the day pick
 * (`col.pickDay`), handed in by the caller. The clock is read (`bcNow()`) with the feed, so a day's name and its value are of one ask (T1689).
 *
 * States, ALL SHOWN: loading; failed (the classes or the feed could not be read: reported where it was caught, `useAsync`);
 * none (the place is in no group: a fact, said); ready, whose `vm.offline` is true when the gauge feed is simply not here
 * ("<name>: no gauge feed to read": said apart from "no reading now").
 *
 * (T417) NO FLICKER BETWEEN GROUPS: when the view moves to another group the last group's row STAYS up, under its own name,
 * until the new group's days are in, then swaps in one render; only a first ask or another quantity draws `loading`.
 */
import { useCallback, useMemo, useRef } from "react";
import { BASIN_DAYS_WORDS, bcNow, forecastRowVM, FORECAST_ROW_DAYS, type ForecastRowVM, type GroupChange, type GroupForecastDay,
         type Horizon, wallIso } from "@app/core";
import { basinChange, basinForecastDays, type Basin, type Parameter, type WaterSource } from "@app/data";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, type Async } from "./async";
import { sourceKey } from "./conditionsColour";
import { askGaugesAgain, useFeedVersion } from "./feedVersion";
import type { PanelFeed } from "./panel";
import { useBcToday } from "./today";

export type ForecastRowState =
  | { readonly state: "loading"; /** (T2211) what sends the gauges' files again where they hang (`GaugeFeed.stuck`) */ readonly stuck?: PanelFeed["stuck"] }
  | { readonly state: "failed"; readonly error: Error; /** (T2005) read the days again now */ readonly again?: () => void }
  | { readonly state: "none"; readonly line: string }
  | { readonly state: "ready"; readonly basin: Basin; readonly vm: ForecastRowVM; /** (T2211) read the feed again now, where it is not here (`vm.offline`) */ readonly again?: () => void };

export function useForecastRow(i: {
  source: WaterSource; feed: PanelFeed | undefined;
  /** The group asked: the map's (`viewBasinAsk`). */
  basin: Async<Basin | null>;
  quantity: Parameter;
  /** The horizon shown: its tile is lit. */
  horizon: Horizon;
  /** Off (another tab, no proven pair, temperature): nothing is asked. */
  enabled: boolean;
  /** The sync epoch: a refreshed feed re-asks. */
  epoch?: number;
  /** The day the tiles count from (default: the B.C. day they were read on). */
  now?: Date;
}): ForecastRowState {
  const { source, feed, basin, quantity, horizon, enabled } = i;
  const group = basin.state === "ready" ? basin.value : null;
  const id = group?.id ?? "";
  const asks = enabled && group !== null;
  const v = useFeedVersion("gauges"), today = wallIso(useBcToday());   // (T1689) a new feed or a new B.C. day is asked again (`useBasinDays`)
  const ask = useAskAgain();   // (T2005) a lost file is asked again by itself, and on Try again
  const days = useAsync(async () => {
    // no feed at all (offline, no pair): the row says so, apart from "no reading now"
    if (!feed) return { id, quantity, from: bcNow(), days: null as GroupForecastDay[] | null, change: null as GroupChange | null };
    const [classes, idx] = await Promise.all([source.standingClasses(), feed.index()]);
    const members = classes.basins.get(id) ?? [];
    return { id, quantity, from: bcNow(), days: basinForecastDays(members, idx, quantity, FORECAST_ROW_DAYS), change: basinChange(members, idx) };
  }, `forecast-row:${sourceKey(source)}:${id}:${quantity}:${i.epoch ?? 0}:${feed ? 1 : 0}#${v}:${today}${ask.n ? `#${ask.n}` : ""}`, asks,
     `forecast-row:${sourceKey(source)}:${id}:${quantity}`);
  useRetried(ask, days.state, id);
  // (T2211) a request that hangs is given up first: the new ask would only join it. The colours and the dots on the map ask with the days
  const askAgain = ask.again, again = useCallback(() => { feed?.stuck?.()?.(); askGaugesAgain(); askAgain(); }, [feed, askAgain]);
  const now = i.now;
  const shown = useRef<{ src: number; basin: Basin; quantity: Parameter; from: Date; days: GroupForecastDay[] | null; change: GroupChange | null } | null>(null);
  return useMemo((): ForecastRowState => {
    if (basin.state === "failed") return { state: "failed", error: basin.error };
    if (group === null && basin.state === "ready") {
      shown.current = null;
      return { state: "none", line: BASIN_DAYS_WORDS.noGroup.browse };
    }
    if (days.state === "failed" && group !== null && basin.state === "ready") return { state: "failed", error: days.error, again };
    if (group !== null && days.state === "ready" && days.value.id === group.id && days.value.quantity === quantity) {
      shown.current = { src: sourceKey(source), basin: group, quantity, from: days.value.from, days: days.value.days, change: days.value.change };
      return { state: "ready", again, basin: group, vm: forecastRowVM(group.name, days.value.days, horizon, quantity, now ?? days.value.from, days.value.change) };
    }
    const held = shown.current;
    if (held && held.quantity === quantity && held.src === sourceKey(source))
      return { state: "ready", again, basin: held.basin, vm: forecastRowVM(held.basin.name, held.days, horizon, quantity, now ?? held.from, held.change) };
    return { state: "loading", stuck: feed?.stuck };
  }, [source, feed, basin, group, days, horizon, quantity, now, again]);
}
