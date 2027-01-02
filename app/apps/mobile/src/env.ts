/**
 * (T232) THE APP'S ENVIRONMENTS — where a build reads its data: the release, the tiles, the three feeds (gauges, DFO
 * salmon, in-season), the synopsis copy and sql.js's engine all hang off ONE data origin (P10), so choosing the
 * environment is choosing that origin. Pure: `config.ts` hands in the build's variables, the platform and the
 * persisted development override; tests call `resolveEnv` directly.
 *
 *   local       the dev server on this machine (`pnpm tiles`, :39217). On a phone "localhost" is the phone itself:
 *               set `EXPO_PUBLIC_DATA_BASE=http://<this machine's LAN address>:39217` for a device build.
 *   staging     data-staging.canifishthis.ca (R2 bucket bc-fishing-regulations-staging, `deploy/staging/`);
 *               the staging site (the web app + SEO pages) is staging.canifishthis.ca.
 *   production  data.canifishthis.ca (R2 bucket bc-fishing-regulations, `deploy/prod/`, owner-run); the site is
 *               canifishthis.ca. A build only reads it when made with `EXPO_PUBLIC_APP_ENV=production`.
 *
 * (T404) THE ONE SWITCH: this file owns every environment's hosts (data origin, report + crash endpoint); everything else
 * derives from them — the release, tiles, map assets, feeds, synopsis copy and sql.js (`endpointsFor`), the app's version
 * files (`<origin>/app/android/play/<versionCode>.json`, `<origin>/app/ios/<version>.json`, core `storeVersionFileUrl`), reports and crashes (`reportUrlFor` / `crashUrlFor`).
 * The public site (share links, privacy page) is `@app/core` `SITE_ORIGIN`: one site for every environment. A host spelt
 * anywhere else in app code fails `tools/no-env-hosts.test.ts`. The runbook is docs/release/PRODUCTION.md.
 *
 * Chosen at BUILD time by `EXPO_PUBLIC_APP_ENV` (Metro inlines `EXPO_PUBLIC_*` into the bundle; eas.json's profiles set
 * it). Unset: a known `EXPO_PUBLIC_DATA_BASE` names its environment; otherwise the web (the dev loop and the browser
 * walks) is local and a phone is STAGING — a phone cannot reach localhost, and a build never defaults to production.
 * A development build (`__DEV__`, or `EXPO_PUBLIC_ENV_SWITCH=1` for an installable internal build) may switch at run
 * time from About; the choice is kept on the device and applied on the next start.
 */
import { APP_ENVS, type AppEnv } from "@app/core";

/** Each environment's data origin (no trailing slash). */
export const ORIGINS: Readonly<Record<AppEnv, string>> = Object.freeze({
  local: "http://localhost:39217",
  staging: "https://data-staging.canifishthis.ca",
  production: "https://data.canifishthis.ca",
});

/**
 * (T237) WHERE A PROBLEM REPORT IS SENT, per environment: the feeds worker's `POST /report` (app/workers/feeds) — staging's
 * `bc-fishing-feeds-staging`, production's `bc-fishing-feeds` (T404; its config is app/workers/feeds/wrangler.prod.toml,
 * owner question Q171: workers.dev, the same pattern as staging, until a custom domain is chosen). Local reports to
 * staging (a local web build is the owner's test bench). `EXPO_PUBLIC_REPORT_URL` overrides ("off" disables).
 */
export const REPORT_URLS: Readonly<Record<AppEnv, string | null>> = Object.freeze({
  local: "https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/report",
  staging: "https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/report",
  production: "https://feeds.canifishthis.ca/report",
});

export function reportUrlFor(env: AppEnv, override?: string | undefined): string | null {
  const o = override?.trim();
  if (o === "off") return null;
  return o || REPORT_URLS[env];
}

/**
 * (T242) WHERE AN APP ERROR IS SENT: the same worker as the problem reports (its `POST /crash`), so wherever a build has
 * a report address it has a crash address; none (a build with `EXPO_PUBLIC_REPORT_URL=off`) → nothing is sent.
 * `EXPO_PUBLIC_CRASH_URL` overrides ("off" disables).
 */
export function crashUrlFor(reportUrl: string | null, override?: string | undefined): string | null {
  const o = override?.trim();
  if (o === "off") return null;
  if (o) return o;
  return reportUrl && /\/report$/.test(reportUrl) ? reportUrl.replace(/\/report$/, "/crash") : null;
}

/** (T2171) WHERE A CLARITY ANSWER IS SENT: the same worker again (its `POST /clarity`); none with no report address: the question is not asked. */
export function clarityUrlFor(reportUrl: string | null): string | null {
  return reportUrl && /\/report$/.test(reportUrl) ? reportUrl.replace(/\/report$/, "/clarity") : null;
}

/**
 * (T739) WHERE A PUSH TOKEN IS REGISTERED: the same worker again (its `POST /push/register|unregister`), derived from the
 * report address exactly as the crash address is — so the test bed's report override (`EXPO_PUBLIC_REPORT_URL`, a local
 * stub) points push there too, and a build with no report address registers nowhere.
 */
export function pushUrlFor(reportUrl: string | null): string | null {
  return reportUrl && /\/report$/.test(reportUrl) ? reportUrl.replace(/\/report$/, "/push") : null;
}

/**
 * (T1386) WHERE THE PHONE ASKS THE MAPBOX USAGE SWITCH (`POST /map/start`, app/workers/feeds src/mapguard.ts): the same
 * worker again, derived from the report address as the push address is. None (the web, whose map is MapLibre; a build
 * with no report address) asks nothing and nothing is ever held.
 */
export function mapGuardUrlFor(reportUrl: string | null): string | null {
  return reportUrl && /\/report$/.test(reportUrl) ? reportUrl.replace(/\/report$/, "/map/start") : null;
}

const isAppEnv = (v: unknown): v is AppEnv => typeof v === "string" && (APP_ENVS as readonly string[]).includes(v);

const trimBase = (u: string) => u.trim().replace(/\/+$/, "");

export interface EnvInputs {
  /** `Platform.OS === "web"` */
  web: boolean;
  /** `EXPO_PUBLIC_APP_ENV` */
  appEnv?: string | undefined;
  /** `EXPO_PUBLIC_DATA_BASE`: an explicit origin for the build's own environment (a LAN address, a test server) */
  dataBase?: string | undefined;
  /** may this build switch at run time (`__DEV__ || EXPO_PUBLIC_ENV_SWITCH === "1"`) */
  switchable: boolean;
  /** the persisted run-time choice (`envStore`); ignored unless `switchable` */
  override?: string | null;
}

export interface ResolvedEnv {
  /** the environment this run reads */
  env: AppEnv;
  /** the one the build was made for */
  built: AppEnv;
  /** the data origin, no trailing slash */
  origin: string;
  switchable: boolean;
}

/** Which environment a known origin belongs to, or null. */
export function envOfOrigin(base: string | undefined): AppEnv | null {
  if (!base?.trim()) return null;
  const b = trimBase(base);
  return (Object.keys(ORIGINS) as AppEnv[]).find((k) => ORIGINS[k] === b) ?? null;
}

/**
 * The environment and origin for this run. An invalid `EXPO_PUBLIC_APP_ENV` throws: a build aimed at a typo must fail
 * at start, not quietly read some other environment's data.
 */
export function resolveEnv(i: EnvInputs): ResolvedEnv {
  const named = i.appEnv?.trim();
  if (named && !isAppEnv(named)) {
    throw new Error(`EXPO_PUBLIC_APP_ENV="${named}" is not one of ${APP_ENVS.join(", ")}`);
  }
  const built: AppEnv = (named as AppEnv | undefined) || envOfOrigin(i.dataBase) || (i.web ? "local" : "staging");
  const env: AppEnv = i.switchable && isAppEnv(i.override) ? i.override : built;
  // an explicit base is the BUILD's environment's origin (a phone's LAN address for local); a switch elsewhere uses the table
  const origin = i.dataBase?.trim() && env === built ? trimBase(i.dataBase) : ORIGINS[env];
  return { env, built, origin, switchable: i.switchable };
}

/**
 * (T251) THE UPDATE CHANNEL: `live` reads the origin's real manifest and feeds; `test` reads them under `test/` on the
 * same origin — what `deploy/staging/test-updates.mjs` publishes (a bumped feed, a synthetic release, a corrupt file, a
 * 404, a minAppVersion) without touching the real staging feeds the crons write. Only what the update service CHECKS
 * moves: the manifest and the three feed indexes. The release FILES are still read from `${base}/release/` (a test
 * manifest names the real files, or a missing one on purpose), and each feed's other files from its live folder. Chosen by
 * `EXPO_PUBLIC_UPDATE_CHANNEL`, or in a switchable build on the Updates log page (kept; applied on the next start).
 */
export type UpdateChannel = "live" | "test";
export const UPDATE_CHANNELS: readonly UpdateChannel[] = ["live", "test"];

export function resolveChannel(i: { named?: string | undefined; switchable: boolean; override?: string | null }): UpdateChannel {
  const named = i.named?.trim();
  if (named && !(UPDATE_CHANNELS as readonly string[]).includes(named))
    throw new Error(`EXPO_PUBLIC_UPDATE_CHANNEL="${named}" is not one of ${UPDATE_CHANNELS.join(", ")}`);
  if (i.switchable && (UPDATE_CHANNELS as readonly (string | null | undefined)[]).includes(i.override))
    return i.override as UpdateChannel;
  return (named as UpdateChannel | undefined) || "live";
}

/** Every URL the app reads, from one origin (P10). The shape `ENDPOINTS` has always had; T231's service reads it. */
export function endpointsFor(base: string, channel: UpdateChannel = "live") {
  // (T251) what the update service checks moves under test/ on the test channel; nothing else does
  const up = channel === "test" ? `${base}/test` : base;
  return {
    base,
    channel,
    /** The release manifest (app-manifest/2); every release file's url is relative to `${base}/release/`. */
    manifest: `${up}/release/manifest.json`,
    release: `${base}/release/`,
    tiles: {
      atlas: `${base}/atlas.pmtiles`,
      basemap: `${base}/basemap.pmtiles`,
      outside: `${base}/bc_outside.geojson`,
      /** (T270) our glyphs + sprites, when the release names no assets folder */
      assets: `${base}/map-assets/v1/`,
    },
    /** The live gauge feed: real ECCC data from `scripts/dev-build.sh`, matching the release. */
    feed: `${base}/feeds/live`,
    /** (T274) HYDAT's daily means, one file per station (pipeline.gauges.feed.hydat_daily; R2 `feeds/hydat/`). */
    hydat: `${base}/feeds/hydat`,
    /** (T211) The live DFO salmon feed (`python -m pipeline.regs.dfo_salmon.live`; R2 `feeds/dfo/`). */
    dfoFeed: `${base}/feeds/dfo`,
    /** (T230) The provincial in-season changes (T225 worker's index.json) + their curated links (R2 `feeds/inseason/`). */
    inSeason: `${base}/feeds/inseason`,
    /** (T200) GoFishBC's stockings since 2020, by lake (the feeds worker's once-a-day copy). */
    stocking: `${base}/feeds/stocking`,
    /** (T1910) The Province's depth charts: `index.json` and the files it names (`deploy/staging/charts.sh`), no part of a release. */
    charts: `${base}/charts`,
    /**
     * (T234) Where the background check reads the gauges' newest rows (`<this>/obs.json`): the live feed, or on the test
     * channel `test/feeds/live` (`deploy/staging/test-updates.mjs gauge` sets a reading there to make an alert cross).
     */
    alertFeed: `${up}/feeds/live`,
    /** (T251) The three indexes the update service checks (under `test/` on the test channel). */
    checks: {
      gauges: `${up}/feeds/live/index.json`,
      dfo: `${up}/feeds/dfo/index.json`,
      inseason: `${up}/feeds/inseason/index.json`,
    },
    /** Where sql.js finds its engine on the web: the same origin as the release files it opens. */
    sqlWasm: `${base}/`,
  } as const;
}
