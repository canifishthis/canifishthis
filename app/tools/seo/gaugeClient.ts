/**
 * T487 — THE GAUGE PAGE'S LIVE HALF, in the reader's browser (no worker compute: the page itself is a static file).
 *
 * It reads two things and draws them:
 *   - the gauge's facts, `<data>/feeds/cards/<station>.json`: what the feeds worker drew the share card from in its gauge
 *     run (app/workers/feeds/src/gauges/card/card.ts `cardFacts`) — the reading, its standing words, its time, and the runs
 *     the app offers (for the credit line). The words were chosen there (core); this file lays them out and says the
 *     reading's age line the app's way, at the reader's own time, from the instants given.
 *     (T1039) THE CHART IS NOT DRAWN HERE: it is the app's own, drawn by gaugeChart.tsx (its own deferred script) into
 *     #gauge-chart from the live feed file and the station's climatology.
 *   - the weather at the gauge, from Open-Meteo (the one outside source the app uses for weather), at the URL the build
 *     wrote (rounded to ~1 km, data/spots/weather.ts `weatherPlace`).
 * A file that cannot be read is SHOWN as such where its section is AND reported (the app's crash endpoint, crash/2,
 * route "conditions") — unless it is the reader's own line (offline): shown, not reported (core failure.ts rule).
 *
 * ONE IMPORT, from core: the build (gauges.ts `clientScript`) transpiles this file to one plain script and writes the
 * core functions it names (and the ones they call) into it from their own source, so the page cannot round, stamp or age
 * a value differently from the app (T622; `gauges.test.ts` holds the names and the output to core's). Everything else it
 * needs (the weather URL, attributions, the sky words) arrives in the page's config.
 */
import { BC_TIME_LABEL, bcDayWords, bcFields, bcIsoDayWords, bcStampWords, sunLine, SPOT_WINDOW, weatherFigure } from "@app/core";

export interface GaugeConfig {
  readonly station: string;
  /** the facts file, absolute */
  readonly facts: string;
  /** the Open-Meteo request, or null (a gauge with no position) */
  readonly weather: string | null;
  readonly weatherAttribution: string;
  /** WMO weather code -> the app's sky word (data/spots/words.ts `skyWord`) */
  readonly sky: Readonly<Record<string, string>>;
  /** the crash endpoint (null: reports off) and what a report names */
  readonly crash: string | null;
  readonly env: string;
  readonly release: string;
  /** (T1039) the live gauge feed's base (`<data>/feeds/live`, the app's `httpFeed` base): the chart's observations and runs */
  readonly live: string;
  /** (T1039) the station's climatology from the release (`gauge_clim`: a quantity, its clim/3 bands in base64) */
  readonly clim: readonly { readonly parameter: "discharge" | "level"; readonly bands: string }[];
  /** (T1039) the app's faces as `@font-face` rules (the web export's own files), or null: the build had no export */
  readonly fonts: string | null;
  /** (T1039) the app's contact (core `STORE_CONTACT`): the "Get the app" block's Join the test emails it */
  readonly contact: string | null;
  /** (T1039) the gauge's point, for the day's sunrise and sunset; null: no position on file */
  readonly place: { readonly lat: number; readonly lon: number } | null;
  /** (T1194) where the readings come from (core `authorityWeb("eccc")`): the failure line links it, so a page with no reading still points at the source */
  readonly source: { readonly name: string; readonly url: string };
  /** (owner 2026-11-27) the station's release flags (tidal, backwater, diversion) */
  readonly flags: { readonly tidal: boolean; readonly backwater: boolean; readonly diversion: boolean };
}

export interface Run { model: string; issuedAt: string; issued: string; dueBy: number; points: [number, number][]; attribution: string; horizonDays?: number }

export interface Facts {
  format: string; station: string; name: string; drawnAt: string;
  parameter: "discharge" | "level" | null; unit: string | null; reading: number | null; value: string | null; standing: string | null;
  at: string | null; atText: string | null; staleAfterMs: number;
  /** when the feed wrote our copy (ISO), or null: the age the reading's line is judged by (the app's rule) */
  fetchedAt: string | null;
  /** core's words for a forecast run past its line ("likely out of date") */
  runOld: string;
  /** the station's expected change, in core's short words ("rises to 4× (Wed)"), or null */
  change: string | null;
  week: [number, number][];
  /** the climatology's normal range a day over the chart's window: [epoch ms, p10, p25, p50, p75, p90]; null: none for this gauge */
  normal?: [number, number, number, number, number, number][] | null;
  forecast: Run | null;
  /** (T908) every model with a current run, the station's own order (the page's forecast options); absent in a file the worker wrote before T908 */
  forecasts?: Run[];
  /** (T908) the reading's rank 0-1, what the standing was worded from; absent: no marker on the colour bar */
  percentile?: number | null;
  forecastOld: { model: string; issued: string } | null;
}

/** (T1039) what the page says where the chart goes when it could not be drawn (gaugeChart.tsx says the same) */
export const CHART_FAILED = "Could not load this gauge's reading. Reload the page.";
/** (T1194 review) after this long with no chart yet the page says it is still loading (a slow line): NOT a failure, no report */
export const CHART_WAIT_MS = 15_000;
export const CHART_STILL = "Still loading this gauge's reading…";
/** the failure where the reading and chart go, with the link to the source (`cfg.source`) */
export const chartFailedHtml = (cfg: Pick<GaugeConfig, "source">): string =>
  `<p class="warn">${esc(CHART_FAILED)} <a href="${esc(cfg.source.url)}">${esc(cfg.source.name)}</a></p>`;

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// (T1194) THE READING, ITS STANDING AND THE COLOUR BAR ARE THE SHARED PIECE'S (ui-native `GaugeReading`, mounted by gaugeChart.tsx):
// this script draws only what the app does not: the credit, the weather and the sun.

/** (T1837, r33-site-1, Dawson 2026-12-24: "yes", "Maybe hyperlink it?") A credit's web address as a link: the words before "(https://…)" that name the
 *  page carry it, and an address with no such words is the link itself. The Province's address was one unbroken piece wider than a phone. */
const linked = (words: string): string => esc(words)
  .replace(/(copyright terms) \((https:\/\/[^\s()]+)\)|https:\/\/[^\s()]*[^\s().,;]/g, (all, name?: string, url?: string) => `<a href="${url ?? all}">${name ?? all}</a>`);

/** the credit under the chart: the readings', and the Province's for the forecast runs the facts name (the app's chart draws them) */
export function creditHtml(f: Pick<Facts, "forecast" | "forecasts">): string {
  const run = f.forecasts?.[0] ?? f.forecast;
  return `<p class="small">Readings: Water Survey of Canada real-time data (Environment and Climate Change Canada), provisional.` +
    `${run ? ` ${linked(run.attribution)}` : ""}</p>`;
}

interface Meteo {
  current?: { time?: string; temperature_2m?: number; precipitation?: number; weather_code?: number; wind_speed_10m?: number;
             cloud_cover?: number; pressure_msl?: number; relative_humidity_2m?: number };
  daily?: { time?: string[]; weather_code?: number[]; temperature_2m_max?: number[]; temperature_2m_min?: number[];
            precipitation_sum?: number[]; wind_speed_10m_max?: number[] };
}

/** the weather now and the coming days; throws on an answer with neither (shown + reported by the caller) */
export function weatherHtml(m: Meteo, sky: Readonly<Record<string, string>>, attribution: string, fetchedAt: number): string {
  const d = m.daily, c = m.current;
  if (!c && !d?.time?.length) throw new Error("weather: Open-Meteo answered with no current or daily rows");
  // (T1704) every figure is the app's own (core `weatherFigure`): this page rounded for itself, said "-0°C", and could be a degree off
  const fig = (kind: Parameters<typeof weatherFigure>[0], v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? weatherFigure(kind, v) : "—");
  /** a table cell's temperature: the row's heading says what it is, so the degree sign alone */
  const deg = (v: number | undefined) => fig("temp", v).replace(/C$/, "");
  const word = (code: number | undefined) => (typeof code === "number" ? sky[String(code)] ?? "—" : "—");
  const head = c ? `Weather at the gauge: ${fig("temp", c.temperature_2m)} ${word(c.weather_code)}` : "Weather at the gauge";
  // (T1039) and the measures a spot's weather window shows (its words, core `SPOT_WINDOW`; its figures, core `weatherFigure`)
  const more = c ? ([[SPOT_WINDOW.cloud, fig("cloud", c.cloud_cover)], [SPOT_WINDOW.pressure, fig("pressure", c.pressure_msl)],
                     [SPOT_WINDOW.humidity, fig("humidity", c.relative_humidity_2m)]] as const).map(([w, v]) => ` · ${w.toLowerCase()} ${v}`).join("") : "";
  const now = c ? `<p class="small">Wind ${fig("wind", c.wind_speed_10m)} · precipitation ${fig("rain", c.precipitation)}${more}${c.time ? ` · as of ${esc(c.time.replace("T", " "))} ${BC_TIME_LABEL}` : ""}</p>` : "";
  const rows = (d?.time ?? []).map((day, i) => {
    return `<tr><th scope="row">${esc(bcIsoDayWords(day))}</th><td>${esc(word(d!.weather_code?.[i]))}</td><td>${deg(d!.temperature_2m_max?.[i])} / ${deg(d!.temperature_2m_min?.[i])}</td>` +
      `<td>${fig("rain", d!.precipitation_sum?.[i])}</td><td>${fig("wind", d!.wind_speed_10m_max?.[i])}</td></tr>`;
  }).join("");
  return `<details class="wxfold"><summary>${esc(head)}</summary>` + now + (rows ? `<table class="wx"><thead><tr><th>Day</th><th>Sky</th><th>High / low</th><th>Rain</th><th>Wind</th></tr></thead><tbody>${rows}</tbody></table>` : "") +
    `<p class="small">${esc(attribution)}, fetched ${esc(bcStampWords(fetchedAt))}.</p></details>`;
}

/**
 * (T1039, owner 2026-11-23: "could add other almanac info too?") THE DAY'S SUN AT THE GAUGE: the water page's sunrise and
 * sunset (core `sunLine`, in its screen-reader words, "Sunrise 7:23, sunset 16:21 PT"), for the reader's B.C. day, worked out
 * here (a day's value on a page built once a release would be wrong the next day: T605). Null: no point, or no rise or set.
 */
export function sunHtml(place: GaugeConfig["place"], now: number): string | null {
  if (!place) return null;
  const f = bcFields(now), sun = sunLine(place.lat, place.lon, { y: f.year, m: f.month, d: f.day });
  return sun ? `<p class="small">${esc(sun.aria)} (${esc(bcDayWords(now))}).</p>` : null;
}

/** the reader's own line (offline, dropped) or a failure marked the environment's (`environment: true`, a permission the
 *  reader refused): shown, never reported — core failure.ts `isEnvironment`, the same words */
export function isEnvironment(e: unknown): boolean {
  const x = e as { environment?: unknown; name?: unknown; message?: unknown } | null;
  if (!x || typeof x !== "object") return false;
  if (x.environment === true) return true;
  if (x.name === "AbortError") return true;
  return x.name === "TypeError" && typeof x.message === "string" &&
    /^(?:Network request failed|Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?)$/.test(x.message);
}

/** a crash/2 report (the feeds worker's `POST /crash`, workers/feeds/src/crashes.ts validateCrash) */
export function crashReport(e: unknown, cfg: Pick<GaugeConfig, "env" | "release"> & { app?: string; route?: string }, at: Date, install: string): Record<string, unknown> {
  const err = e instanceof Error ? e : new Error(String(e));
  return {
    format: "crash/2", created: at.toISOString(), kind: "js", fatal: false, route: cfg.route ?? "conditions",
    app: cfg.app ?? "gauge-page", env: cfg.env, platform: "web", release: cfg.release.slice(0, 100),
    name: (err.name || "Error").slice(0, 60), message: err.message.slice(0, 200), stack: (err.stack ?? "").slice(0, 2000),
    background: false, install, water: null, view: (cfg.route ?? "conditions") === "conditions" ? "conditions" : null, part: null, whole: false, sheet: null,
  };
}

/**
 * THE PAGE'S ONE REPORTER: a failure the page caught is posted to the crash endpoint (crash/2), once per call, unless it is
 * the environment's (shown, not reported) or reports are off (`crash` null). The gauge page's live half, its chart
 * (gaugeChart.tsx) and a region hub's find script (gauges.ts `findScript` writes it in) report through it.
 */
export function pageReporter(cfg: Pick<GaugeConfig, "crash" | "env" | "release"> & { app?: string; route?: string }, fetchImpl: typeof fetch, now: () => number): (e: unknown) => void {
  const install = Array.from({ length: 16 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  return (e: unknown) => {
    if (!cfg.crash || isEnvironment(e)) return;
    void fetchImpl(cfg.crash, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(crashReport(e, cfg, new Date(now()), install)) }).catch(() => { /* the report itself is best effort */ });
  };
}

async function readJson(fetchImpl: typeof fetch, url: string): Promise<unknown> {
  const r = await fetchImpl(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);   // (T1699) the status first: a report keeps 200 characters, and a 5xx is not the app's fault
  return await r.json();
}

/** the page's live half: fills #gauge-credit, #gauge-weather and #gauge-sun (the chart is gaugeChart.tsx's); resolves when both reads have settled */
export async function gaugePage(doc: Document, now: () => number, fetchImpl: typeof fetch): Promise<void> {
  const cfgEl = doc.getElementById("gauge-config");
  if (!cfgEl?.textContent) throw new Error("gauge page: no #gauge-config");
  const cfg = JSON.parse(cfgEl.textContent) as GaugeConfig;
  const report = pageReporter(cfg, fetchImpl, now);
  const put = (id: string, html: string) => { const el = doc.getElementById(id); if (el) el.innerHTML = html; };
  const failed = (id: string, what: string, e: unknown) => {
    put(id, `<p class="warn">${esc(what)} could not be read${isEnvironment(e) ? " (no connection)" : ""}. Try again later.</p>`);
    report(e);
  };
  const facts = readJson(fetchImpl, cfg.facts).then((raw) => {
    const f = raw as Facts;
    if (f.format !== "gauge-card/1") throw new Error(`${cfg.facts}: format ${String(f.format)}, not gauge-card/1`);
    put("gauge-credit", creditHtml(f));
  }).catch((e) => failed("gauge-credit", "The data credit", e));
  const sun = sunHtml(cfg.place ?? null, now());
  if (sun) put("gauge-sun", sun);
  const weather = cfg.weather === null
    ? Promise.resolve(put("gauge-weather", `<p class="small">This gauge has no position on file, so no weather is shown.</p>`))
    : readJson(fetchImpl, cfg.weather).then((m) => put("gauge-weather", weatherHtml(m as Meteo, cfg.sky, cfg.weatherAttribution, now())))
        .catch((e) => failed("gauge-weather", "The weather forecast", e));
  // (T1039 review, W46) THE CHART'S OWN SCRIPT (gaugeChart.tsx) marks #gauge-chart the moment it runs. Once the page has
  // loaded (every deferred script run, or failed), a box it never marked means that script did not load or did not parse:
  // said where the chart goes, and reported
  // (T1194, review 2026-11-27) A SLOW LINE IS NOT A FAILURE. After `CHART_WAIT_MS` the page says plainly it is still loading (no report). It says
  // FAILED, and reports, only when the browser says so: the chart script's own `error` event, or the window's `load` (every deferred script has
  // run or failed by then — the hard limit is the browser's own request timeout). A script that arrives late replaces whatever line is
  // there (`mountGaugeChart` draws into the box).
  let said = false;
  const mounted = () => { const box = doc.getElementById("gauge-chart"); return !box || box.hasAttribute("data-mounted"); };
  const failedNow = () => {
    const box = doc.getElementById("gauge-chart");
    if (said || !box || mounted()) return;
    said = true;
    box.innerHTML = chartFailedHtml(cfg);
    report(new Error("gauge page: the chart's script did not run (not loaded, or did not parse)"));
  };
  const stillLoading = () => {
    const box = doc.getElementById("gauge-chart");
    if (said || !box || mounted()) return;
    box.innerHTML = `<p class="small">${esc(CHART_STILL)}</p>`;
  };
  // a document with no window (no load to wait for) is judged now
  const win = doc.defaultView;
  if (doc.readyState === "complete" || !win) failedNow();
  else {
    win.addEventListener("load", failedNow, { once: true });
    doc.querySelector('script[src*="gauge-chart"]')?.addEventListener("error", failedNow, { once: true });
    win.setTimeout(stillLoading, CHART_WAIT_MS);
  }
  await Promise.all([facts, weather]);
}
