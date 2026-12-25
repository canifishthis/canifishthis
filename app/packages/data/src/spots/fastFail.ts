/**
 * (T307) A SPOT SAVES AT ONCE, ONLINE OR NOT. Capturing a spot or a visit asks the network for the gauge's reading, its
 * daily series, the weather and the live feed; offline each of those used to wait out its own timeout before the
 * spot could be saved. Here the device's online word decides first: offline, those asks are not made at all and answer
 * "could not read" (null / a refusal) at once — the same answers a failed fetch gives, so the spot keeps them pending
 * and the reconnect refresh (`useReconnectRefresh`) fills them in. Online but flaky: each ask is given `DEADLINE_MS`.
 *
 * Only the NETWORK asks are wrapped; the atlas lookups (panels, lake stations, the route) are on the device.
 */
import { environmentError, reportFailure } from "@app/core";
import type { WaterSource } from "../index";
import type { WeatherSource } from "./capture";
import type { HydatDaily } from "./dayFlow";

/** how long a flaky line may hold the save, per ask (they run in parallel, so this is roughly the whole wait) */
export const DEADLINE_MS = 2_500;
/** what an ask still gets once another one missed its deadline: enough for an answer the phone holds itself */
export const LATE_MS = 150;

/**
 * `p`, or `fallback` at once when offline, or `fallback` when it has not answered in `ms`. A rejection stays a rejection.
 * The fallback is told which (`"offline"` / `"deadline"`), so a caller can report a deadline missed.
 */
export function fastFail<T>(p: () => Promise<T>, online: (() => boolean) | undefined,
                            fallback: (why: "offline" | "deadline") => T | Promise<T>, ms = DEADLINE_MS): Promise<T> {
  if (online && !online()) return Promise.resolve("offline" as const).then(fallback);
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => { Promise.resolve("deadline" as const).then(fallback).then(resolve, reject); }, ms);
    p().then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/**
 * (T1951) The source and the feed for a caller that KEEPS what it reads. On a weak line a page is handed the phone's saved copy after three
 * seconds; a visit that took it would hold an old reading as its own for good.
 */
export function toKeep<F>(source: WaterSource, feed: F): { source: WaterSource; feed: F } {
  const own = feed as { toKeep?(): F } | undefined;
  return { source: source.toKeep?.() ?? source, feed: own?.toKeep?.() ?? feed };
}

/**
 * The ports for a capture: the same, with the network asks failing fast. Absent ports stay absent.
 *
 * (T1951, r63-dawn-1) A capture asks our data host in steps: the gauges, then the series, then an earlier day's flow, then HYDAT. Once
 * one of these missed its deadline the later ones, the weather too, get `LATE_MS`: on a line that carries nothing
 * the whole save takes about 3 seconds. What was not read stays open and is asked again by the refresh.
 */
export function fastPorts<F extends { index(): Promise<any> }, H extends { hydat?: HydatDaily }>(
  ports: { source: WaterSource; weather?: WeatherSource; feed?: F; history?: H }, online?: () => boolean, ms = DEADLINE_MS):
  { source: WaterSource; weather: WeatherSource | undefined; feed: F | undefined; history: H | undefined } {
  const { weather } = ports, { source, feed } = toKeep(ports.source, ports.feed);
  const refuse = () => Promise.reject(environmentError(new Error("offline")));   // (T368) the device offline: never reported
  let late = false;
  const left = () => (late ? Math.min(LATE_MS, ms) : ms);
  /** one ask of our data host */
  const host = <T>(p: () => Promise<T>, fallback: (why: "offline" | "deadline", had: number) => T | Promise<T>): Promise<T> => {
    const had = left();
    return fastFail(p, online, (why) => { if (why === "deadline") late = true; return fallback(why, had); }, had);
  };
  /** the weather's own service: its lateness says nothing about our host, ours says that the line is bad */
  const weatherAsk = <T>(p: () => Promise<T | null>): Promise<T | null> => fastFail(p, online, () => null, left());
  const fast: WaterSource = new Proxy(source, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv);
      if (typeof v !== "function") return v;
      // (T1951) it reads by `toKeep` already: asked again further in (`fillDayFlow`), the limited source answers, never the plain one under it
      if (key === "toKeep") return () => fast;
      if (key === "gaugeNow") return (...a: unknown[]) => host(() => v.apply(target, a), () => null);
      // (T1317 review, W46) a series that missed the deadline is REPORTED, not a silent null: the capture keeps what it
      // could not read empty for a refresh (the week's days, the visit's flow hours), and the report says why
      if (key === "gaugeSeries") return (...a: unknown[]) => host(() => v.apply(target, a), (why, had) => {
        if (why === "deadline") reportFailure(new Error(`The gauge series for ${String(a[0])} did not answer in ${had} ms`));
        return null;
      });
      if (key === "gaugeParameters") return (...a: unknown[]) => host(() => v.apply(target, a), refuse);
      return v.bind(target);
    },
  });
  const sky: WeatherSource | undefined = weather && {
    at: (...a) => weatherAsk(() => weather.at(...a)),
    ...(weather.days ? { days: (...a: Parameters<NonNullable<WeatherSource["days"]>>) =>
      weatherAsk(() => weather.days!(...a)) } : {}),
    ...(weather.ahead ? { ahead: (...a: Parameters<NonNullable<WeatherSource["ahead"]>>) =>
      weatherAsk(() => weather.ahead!(...a)) } : {}),
  };
  const live = feed && ({ ...feed, index: () => host(() => feed.index(), refuse) } as F);
  const hydat = ports.history?.hydat;
  const history = ports.history && (hydat
    ? { ...ports.history, hydat: { day: (...a: Parameters<HydatDaily["day"]>) => host(() => hydat.day(...a), refuse) } } : ports.history);
  return { source: fast, weather: sky, feed: live, history };
}
