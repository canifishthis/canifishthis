/**
 * Weather, from Open-Meteo — the service the Riffle prototype used.
 *
 * No key, no account, free for non-commercial use, and it has an ARCHIVE endpoint as well
 * as a current one. That second part is what makes the offline story work: a spot pinned
 * with no signal records `null`, and the same function can fill it in later from the date
 * it was pinned. A backfilled reading is honest as long as it says it was backfilled.
 *
 * https://open-meteo.com — CC-BY-4.0, attribution carried in the Layers panel.
 */
import { bcMidnight, localDate, reportFailure, now, WEATHER_CREDIT } from "@app/core";
import type { DailyWeather, SpotWeather, WeatherSample, WeatherWindow } from "./model";
import type { WeatherSource } from "./capture";
import type { WeatherAhead } from "./likeVisit";

const CURRENT = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE = "https://archive-api.open-meteo.com/v1/archive";

/**
 * (T2036, owner 2026-12-26: "Only rain counts as rain.") RAIN ALONE, never `precipitation`, which is rain and melted snow together: rain
 * lifts a river the same day and snow does not. The two endpoints name it differently (their docs, read 2026-12-26): the archive's `rain` is
 * all liquid, "including local showers"; the forecast's `rain` leaves `showers` out, so there both are asked and added (`rainOf`).
 */
const RAIN = { archive: "rain", forecast: "rain,showers" } as const, RAIN_DAY = { archive: "rain_sum", forecast: "rain_sum,showers_sum" } as const;
type Endpoint = keyof typeof RAIN;
/** Rain and showers as one figure; null when the service sent no rain. A source with no showers of its own sends none: rain is then all of it. */
const rainOf = (rain: number | null, showers: number | null): number | null =>
  (rain === null ? null : Math.round((rain + (showers ?? 0)) * 100) / 100);

/** The fields Riffle recorded, which are the ones a person actually asks about. */
const fields = (from: Endpoint) => `temperature_2m,relative_humidity_2m,${RAIN[from]},weather_code,` +
               "wind_speed_10m,wind_direction_10m,pressure_msl,cloud_cover";

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * A visit the ARCHIVE is asked about: older than its lag (`ARCHIVE_LAG_MS`), as the week before is. (T2086) From 36 hours it was
 * asked for days it had not reached. A newer visit takes its hour from the forecast endpoint, which carries the recent past.
 */
const isHistoric = (when: Date) => now() - when.getTime() > ARCHIVE_LAG_MS;

/**
 * (T819 item 1) THE VISIT IS NOW: within the hour of the clock, so the forecast's `current` reading is the visit's own.
 * Any earlier visit — a spot added at 21:30 for 17:00 — takes ITS hour from the hourly series: `current` was 6 °C at
 * 21:30 while the visit's hour had been 8 °C, and the record said the 6.
 */
const VISIT_IS_NOW_MS = 3600_000;
const isNow = (when: Date) => Math.abs(now() - when.getTime()) < VISIT_IS_NOW_MS;

const HOUR_MS = 3600_000;

/**
 * (T1317 review) THE THREE HOURS A VISIT'S WINDOW HOLDS: the whole hour nearest each of the visit − 1 h, the visit and
 * the visit + 1 h (the earlier on the half hour). B.C.'s offset is whole hours, so a UTC hour is a local one. Exported so
 * a refresh knows which hours an empty sample stands for.
 */
export function windowHours(visitedAt: number): [number, number, number] {
  const near = (t: number) => { const r = ((t % HOUR_MS) + HOUR_MS) % HOUR_MS; return t - r + (r > HOUR_MS / 2 ? HOUR_MS : 0); };
  return [near(visitedAt - HOUR_MS), near(visitedAt), near(visitedAt + HOUR_MS)];
}

/**
 * S1: the week before a visit, one row per day. (T1317 B) With the day's mean cloud and pressure, in the same request:
 * both endpoints (forecast with `past_days`, and the archive) answer these two names (checked 2026-11-30).
 */
const daily = (from: Endpoint) => `temperature_2m_max,temperature_2m_min,${RAIN_DAY[from]},wind_speed_10m_max,weather_code,` +
              "cloud_cover_mean,pressure_msl_mean";

/**
 * How far behind real time the archive's DAILY rows are complete. Open-Meteo documents its reanalysis as days behind;
 * a week inside that window is asked of the forecast endpoint with `past_days`, which carries the recent past.
 */
const ARCHIVE_LAG_MS = 5 * 86_400_000;

/** How far back the forecast endpoint's `past_days` reaches (Open-Meteo's documented maximum). */
const PAST_DAYS_MAX = 92;
/** (T2086) The same as a time: while a visit is this young, an hour the archive left empty can still come from the forecast endpoint. */
export const PAST_HOURS_REACH_MS = PAST_DAYS_MAX * 86_400_000;

/** (T2086) Does an hour of the window hold any value? The archive answers an hour it has not reached with every value null. */
export const sampleHolds = (s: WeatherSample | null | undefined): s is WeatherSample =>
  !!s && [s.tempC, s.cloudPct, s.pressureHpa, s.humidityPct, s.rainMm, s.windKph].some((v) => (v ?? null) !== null);

/** (T2086) No value at the visit's own hour: an answer that is not weather. */
const holdsNothing = (w: SpotWeather): boolean =>
  [w.tempC, w.windKph, w.windDir, w.rain3h, w.pressureHpa, w.code].every((v) => v === null);

/**
 * (T2086) Is the visit's weather still to come: never read, or saved from an answer with no values (1.0.0 kept those for good)?
 * Not once it is settled as having none (`SpotWeather.none`).
 */
export const weatherPending = (w: SpotWeather | null): boolean => w === null || (!w.none && holdsNothing(w));

/** (T2086) A window's empty hours filled from another read of the same hours. An hour that holds a value stays; the same object when nothing is learned. */
export function fillSamples(had: WeatherWindow, got: WeatherWindow | null): WeatherWindow {
  if (!got) return had;
  const take = (h: WeatherSample | null, n: WeatherSample | null) => (!sampleHolds(h) && sampleHolds(n) ? n : h);
  const before = take(had.before, got.before), at = take(had.at, got.at), after = take(had.after, got.after);
  return before === had.before && at === had.at && after === had.after ? had : { ...had, before, at, after };
}

/** T51: the hourly fields a coming day is compared at, and how many days either side of today are asked for. */
const AHEAD_HOURLY = "temperature_2m,wind_speed_10m,cloud_cover,pressure_msl";
const AHEAD_DAYS = 5;
/** (T1701) B.C.'s one clock as the service takes it: UTC-7 all year since March 2026 (core `bcOffsetHours`; `Etc/` signs are turned round). */
const BC_CLOCK = encodeURIComponent("Etc/GMT+7");
/** The rain window before today's comparison (core `LIKE_RAIN_DAYS`). */
const AHEAD_PAST_DAYS = 3;

/**
 * (T371, owner 2026-11-04) WHERE A REQUEST ASKS ABOUT, ROUNDED to 0.01° (~1 km): weather does not change across a
 * kilometre, and a spot's exact point never leaves the device for it — Play's data-safety form then lists approximate
 * location only. Every Open-Meteo request is built through this, never with the raw point.
 */
export function weatherPlace(lat: number, lon: number): string {
  return `latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`;
}

export function openMeteo(fetchImpl: typeof fetch = fetch): WeatherSource {
  return {
    /**
     * T51, "Like your visit?": the coming days from the forecast endpoint — daily rain from three days back (the rain
     * window of today's comparison), hourly air, wind and cloud — on B.C.'s clock (`BC_CLOCK`), which the visit's hour is
     * on (T1701: the place's own put Golden and Cranbrook an hour off). One request.
     * Null when it could not be read; a value the service did not send is null, never a neighbour's.
     */
    async ahead(lat, lon): Promise<WeatherAhead | null> {
      const url = `${CURRENT}?${weatherPlace(lat, lon)}&daily=${RAIN_DAY.forecast}&hourly=${AHEAD_HOURLY}` +
                  `&timezone=${BC_CLOCK}&past_days=${AHEAD_PAST_DAYS}&forecast_days=${AHEAD_DAYS}`;
      try {
        const res = await fetchImpl(url);
        if (!res.ok) return null;
        const body = await res.json() as { daily?: Record<string, unknown[]>; hourly?: Record<string, unknown[]> };
        const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
        const dt = (body.daily?.time ?? []) as string[], ht = (body.hourly?.time ?? []) as string[];
        if (!dt.length && !ht.length) return null;
        return {
          days: dt.map((date, i) => ({ date, precipMm: rainOf(num(body.daily?.rain_sum?.[i]), num(body.daily?.showers_sum?.[i])) })),
          hours: ht.map((at, i) => ({ at, tempC: num(body.hourly?.temperature_2m?.[i]),
                                      windKph: num(body.hourly?.wind_speed_10m?.[i]),
                                      cloudPct: num(body.hourly?.cloud_cover?.[i]), pressureHpa: num(body.hourly?.pressure_msl?.[i]) })),
        };
      } catch (e) {
        reportFailure(e);   // (T368 Q7) not known yet; reported unless offline
        return null;
      }
    },

    /**
     * The week before a visit (S1), DAILY: max/min temperature, rain, strongest wind and the day's WMO code.
     *
     * `timezone=auto` makes a day the PLACE's day, which for this province is the reader's. The archive for a week
     * past its lag, the forecast endpoint with `past_days` for a recent one. Only the days asked for are returned, and
     * a day the service did not send is left out — the caller holds it as a day of nulls.
     */
    async days(lat, lon, days): Promise<DailyWeather[] | null> {
      const first = days[0], last = days[days.length - 1];
      if (!first || !last) return null;
      const endOfLast = bcMidnight(last) + 86_400_000;
      const where = weatherPlace(lat, lon);
      // (owner 2026-11-04) days are B.C.'s, as everywhere
      const back = Math.round((bcMidnight(localDate(now())) - bcMidnight(first)) / 86_400_000);
      const recent = `${CURRENT}?${where}&daily=${daily("forecast")}&timezone=auto` +
                     `&past_days=${Math.min(PAST_DAYS_MAX, Math.max(1, back))}&forecast_days=1`;
      const wanted = new Set(days);
      /** One endpoint's days, only those asked for; null when it could not be read. */
      const ask = async (url: string): Promise<DailyWeather[] | null> => {
        try {
          const res = await fetchImpl(url);
          if (!res.ok) return null;
          const body = await res.json() as { daily?: Record<string, (number | null)[] | string[]> };
          const d = body.daily;
          const time = (d?.time ?? []) as string[];
          if (!d || !time.length) return null;
          const col = (k: string, i: number): number | null => {
            const v = (d[k] as (number | null)[] | undefined)?.[i];
            return typeof v === "number" && Number.isFinite(v) ? v : null;
          };
          return time.flatMap((date, i) => (wanted.has(date) ? [{
            date, maxC: col("temperature_2m_max", i), minC: col("temperature_2m_min", i),
            precipMm: rainOf(col("rain_sum", i), col("showers_sum", i)), windMaxKph: col("wind_speed_10m_max", i),
            code: col("weather_code", i),
            cloudPct: col("cloud_cover_mean", i), pressureHpa: col("pressure_msl_mean", i),
          }] : []));
        } catch (e) {
          reportFailure(e);   // (T368 Q7) not known yet; reported unless offline
          return null;
        }
      };
      if (now() - endOfLast <= ARCHIVE_LAG_MS) return ask(recent);
      const archived = await ask(`${ARCHIVE}?${where}&start_date=${first}&end_date=${last}&daily=${daily("archive")}&timezone=auto`);
      // THE ARCHIVE LAGS REAL TIME, and answers a day it has not reached with the day present and every value null
      // (owner bug 2026-10-22). Such a day, or one it left out, is asked of the forecast's `past_days` while that
      // reaches back far enough; a day neither has stays out, and the lead-up asks for it again on a refresh.
      const has = (g: DailyWeather | undefined) =>
        !!g && [g.maxC, g.minC, g.precipMm, g.windMaxKph, g.code, g.cloudPct, g.pressureHpa].some((v) => (v ?? null) !== null);
      const holes = days.filter((day) => !has(archived?.find((g) => g.date === day)));
      if (!holes.length || back > PAST_DAYS_MAX) return archived;
      const more = await ask(recent);
      if (!more) return archived;
      return days.flatMap((day) => {
        const a = archived?.find((g) => g.date === day);
        const m = more.find((g) => g.date === day);
        const pick = has(a) ? a : has(m) ? m : a ?? m;
        return pick ? [pick] : [];
      });
    },

    /**
     * The weather at the visit's hour, with the hour either side. (T2086) AN ANSWER WITH NO VALUES IS NOT WEATHER: it is null, so the
     * visit says "not recorded" and is asked for again. An hour the archive left empty is asked of the forecast endpoint while that
     * reaches back far enough, as `days` does. Past that only the archive is left, and its empty answer is settled (`none`).
     */
    async at(lat, lon, when): Promise<SpotWeather | null> {
      const historic = isHistoric(when);
      const onlyArchive = Date.parse(day(new Date(now()))) - Date.parse(day(new Date(windowHours(when.getTime())[0]))) > PAST_HOURS_REACH_MS;
      const got = await hoursFrom(fetchImpl, historic ? "archive" : "forecast", lat, lon, when);
      const empty = !got || holdsNothing(got);
      if (!historic) return empty ? null : got;
      if (onlyArchive) return got && empty ? { ...got, none: true } : got;
      const win = got?.window ?? null;
      if (!empty && win && [win.before, win.at, win.after].every(sampleHolds)) return got;
      const more = await hoursFrom(fetchImpl, "forecast", lat, lon, when);
      const base = !empty ? got : more && !holdsNothing(more) ? more : null;
      return base && { ...base, window: win ? fillSamples(win, more?.window ?? null) : base.window };
    },
  };
}

/** The visit's hour and the hours either side from one endpoint, as it answered them; null when it could not be read. */
async function hoursFrom(fetchImpl: typeof fetch, from: Endpoint, lat: number, lon: number, when: Date): Promise<SpotWeather | null> {
  try {
    const live = from === "forecast" && isNow(when);
    // BOTH ENDPOINTS ARE ASKED FOR `hourly`, not just the archive. The cloud window
    // needs the hour either side of the visit, and `current` is a single instant — so
    // a spot pinned this morning could carry a temperature but no window, which is the
    // one combination that would make the panel lie by omission. One request either
    // way; `current` rides along when it exists because it is fresher than the hour.
    // (T1317 review) the days of the hour before and the hour after too: a visit at 16:xx PDT has its hour after on
    // the next UTC day, one at 17:xx its hour before on the previous one. (T1701) By the hours the window holds, which are
    // the nearest whole ones: from 15:31 the hour after is 17:00, on the next UTC day
    const [hb, ha, hn] = windowHours(when.getTime());
    const range = `&start_date=${day(new Date(hb))}&end_date=${day(new Date(hn))}&hourly=${fields(from)}`;
    const url = from === "archive"
      ? `${ARCHIVE}?${weatherPlace(lat, lon)}${range}`
      : `${CURRENT}?${weatherPlace(lat, lon)}${range}${live ? `&current=${fields("forecast")}` : ""}`;

    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const body = await res.json() as {
      current?: Record<string, number | string>;
      hourly?: Record<string, (number | null)[] | string[]>;
    };

    const h = body.hourly;
    const times = (h?.time ?? []) as string[];
    // (T2036, owner 2026-12-26: "The box and the table say the same") the hour NEAREST the visit, as the table's own column: the hour
    // it fell in said 26° in the box at 8:45 and 28° in the table, which reads 9:00
    const want = new Date(ha).toISOString().slice(0, 13);
    // -1 when the day came back without the hour asked for, which `cloudAt` reads as
    // "no window". Defaulting to index 0 would silently report midnight's sky.
    const i = times.findIndex((t) => t.slice(0, 13) === want);
    const col = (k: string) => (h?.[k] as (number | null)[] | undefined);
    // One hour of the series, or null when that hour is off the end of what came back.
    // Never clamped to a neighbour: "we do not know" and "the same as 08:00" are
    // different claims, and only one of them is true.
    // (T1317 review) AN HOUR NOT YET OVER WHEN THIS WAS READ is null, not the forecast's figure: a visit saved at the
    // water would otherwise keep a prediction as its reading. A refresh fills it once it has passed (`./refresh`).
    const asked = now();
    const sample = (target: number): WeatherSample | null => {
      if (target > asked) return null;
      const n = times.findIndex((t) => t.slice(0, 13) === new Date(target).toISOString().slice(0, 13));
      if (n < 0) return null;
      const v = (k: string) => col(k)?.[n] ?? null;
      return {
        at: times[n] ?? null, tempC: v("temperature_2m"), cloudPct: v("cloud_cover"),
        pressureHpa: v("pressure_msl"), humidityPct: v("relative_humidity_2m"),
        // (T1317 B) the hour's rain and wind, out of the series this request already carries (FIELDS)
        rainMm: rainOf(v("rain"), v("showers")), windKph: v("wind_speed_10m"),
      };
    };
    // (T1317 review) THE COLUMNS: the whole hour nearest the visit, an hour before and an hour after (`windowHours`),
    // the same three instants the flow is read at
    const win = i < 0 ? null
      : { before: sample(hb), at: sample(ha), after: sample(hn) };
    const cloud = { window: win };

    // A spot made at the water: `current` is the better instant, the window comes from the hours. Only then (T819).
    // (T2086) A `current` with no values is no reading: the visit's hour is then read from the hours, below.
    const current = live && body.current ? read(body.current, String(body.current.time ?? ""), false) : null;
    if (current && !holdsNothing(current)) return { ...current, ...cloud };

    if (!h || i < 0) return null;
    const pick = (k: string) => col(k)?.[i] ?? null;
    return {
      tempC: pick("temperature_2m"), windKph: pick("wind_speed_10m"),
      windDir: pick("wind_direction_10m"), rain3h: rainOf(pick("rain"), pick("showers")),
      pressureHpa: pick("pressure_msl"), code: pick("weather_code"),
      at: times[i] ?? null,
      ...cloud,
      // Says so. A value fetched days later is fine; claiming it was live is not.
      backfilled: true,
    };
  } catch (e) {
    // Offline, blocked, rate-limited — all the same answer: we do not know yet, and
    // the spot records that rather than a plausible temperature. (T368 Q7) Reported unless offline.
    reportFailure(e);
    return null;
  }
}

function read(c: Record<string, number | string>, at: string,
              backfilled: boolean): SpotWeather {
  const n = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : null);
  return {
    tempC: n("temperature_2m"), windKph: n("wind_speed_10m"),
    windDir: n("wind_direction_10m"), rain3h: rainOf(n("rain"), n("showers")),
    pressureHpa: n("pressure_msl"), code: n("weather_code"),
    // The caller overwrites this from the hourly series; `current` is a single instant.
    window: null,
    at: at || null, backfilled,
  };
}

/** (T1466) the weather credit, from the source registry (core `WEATHER_CREDIT`); typed nowhere else */
export const OPEN_METEO_ATTRIBUTION = WEATHER_CREDIT;
