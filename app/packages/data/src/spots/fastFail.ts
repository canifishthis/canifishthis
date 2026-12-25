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
/** (T1956) ...and once our own host has missed it in a save the line is dead: the asks that come after get this, so they do not add up */
export const DEAD_LINE_MS = 500;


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
 * The ports for a capture: the same, with the network asks failing fast. Absent ports stay absent. `history` too (T1956, isbug-r63-dawn-1): the
 * past day's flow from our data host had no limit, so on one bar a visit of yesterday held a white screen for 35 seconds; it reads as offline
 * then, and the refresh fills it in.
 */
export function fastPorts<F extends { index(): Promise<any> }, H extends { hydat?: HydatDaily; online?: () => boolean }>(
  ports: { source: WaterSource; weather?: WeatherSource; feed?: F; history?: H }, online?: () => boolean, ms = DEADLINE_MS):
  { source: WaterSource; weather: WeatherSource | undefined; feed: F | undefined; history?: H } {
  let dead = false;
  /** an ask of our own data host. The weather is another host: a slow one says nothing of ours, so it neither marks the line dead nor is cut shorter */
  const ours = <T>(p: () => Promise<T>, fallback: (why: "offline" | "deadline", limit: number) => T | Promise<T>): Promise<T> => {
    const limit = dead ? Math.min(ms, DEAD_LINE_MS) : ms;
    return fastFail(p, online, (why) => { if (why === "deadline") dead = true; return fallback(why, limit); }, limit);
  };
  const { weather } = ports, { source, feed } = toKeep(ports.source, ports.feed);
  const refuse = (): Promise<never> => Promise.reject(environmentError(new Error("offline")));   // (T368) the device offline: never reported
  const fast: WaterSource = new Proxy(source, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv);
      if (typeof v !== "function") return v;
      // (T1951) it reads by `toKeep` already: asked again further in (`fillDayFlow`), the limited source answers, never the plain one under it
      if (key === "toKeep") return () => fast;
      if (key === "gaugeNow") return (...a: unknown[]) => ours(() => v.apply(target, a), () => null);
      // (T1317 review, W46) a series that missed the deadline is REPORTED, not a silent null: the capture keeps what it
      // could not read empty for a refresh (the week's days, the visit's flow hours), and the report says why
      if (key === "gaugeSeries") return (...a: unknown[]) => ours(() => v.apply(target, a), (why, limit) => {
        if (why !== "deadline") return null;
        reportFailure(new Error(`The gauge series for ${String(a[0])} did not answer in ${limit} ms`));
        return refuse();   // (T1956) not read, which is not an empty record: a null settled a past day as "not published" for good
      });
      if (key === "gaugeParameters") return (...a: unknown[]) => ours(() => v.apply(target, a), refuse);
      return v.bind(target);
    },
  });
  const sky: WeatherSource | undefined = weather && {
    at: (...a) => fastFail(() => weather.at(...a), online, () => null, ms),
    ...(weather.days ? { days: (...a: Parameters<NonNullable<WeatherSource["days"]>>) =>
      fastFail(() => weather.days!(...a), online, () => null, ms) } : {}),
    ...(weather.ahead ? { ahead: (...a: Parameters<NonNullable<WeatherSource["ahead"]>>) =>
      fastFail(() => weather.ahead!(...a), online, () => null, ms) } : {}),
  };
  const live = feed && ({ ...feed, index: () => ours(() => feed.index(), refuse) } as F);
  const { history } = ports, hydat = history?.hydat;
  const past = history && (hydat ? { ...history, hydat: { day: (...a: Parameters<HydatDaily["day"]>) => ours(() => hydat.day(...a), refuse) } } : history);
  return { source: fast, weather: sky, feed: live, ...(past ? { history: past } : {}) };
}
