/**
 * THE ENDPOINTS (P10): every URL the app reads, from ONE base, and the only files a `localhost` may appear in (this and
 * `env.ts`; `tools/no-localhost.test.ts`).
 *
 * (T232) THE BASE IS THE ENVIRONMENT'S: local / staging / production (`env.ts`), chosen at build time by
 * `EXPO_PUBLIC_APP_ENV` (eas.json's profiles set it), a development build's switch on About aside. Unset, the web is
 * local (the dev server on this machine, `pnpm tiles`) and a phone is staging. `EXPO_PUBLIC_DATA_BASE` still sets the
 * base outright for the build's environment — a LAN address such as http://192.168.1.20:39217 for a device build aimed
 * at this machine, where "localhost" is the phone itself.
 *
 * ONE SET, ONE BASE. The release (`release/manifest.json`, P08/P11) is the app's data; the tiles below are drawn while
 * the manifest names no tile set of its own, and the feed is the live gauges. They must be one vintage: tiles, release
 * and feed join on section and station ids, and a mixed set colours nothing.
 */
import { Platform } from "react-native";
import { APP_ENVS, IMAGERY, resolveAppVersion, UPDATE_WORDS, versionLine, type AppEnv } from "@app/core";
import { imageryTiles } from "@app/map/colours";
import { clarityUrlFor, crashUrlFor, endpointsFor, mapGuardUrlFor, pushUrlFor, reportUrlFor, resolveChannel, resolveEnv, UPDATE_CHANNELS, type UpdateChannel } from "./env";
import { channelStore, envStore, restart } from "./envStore";
import { sayStuck } from "./restartStuck";
import { onEmulator } from "./emulator";

const SWITCHABLE = __DEV__ || process.env.EXPO_PUBLIC_ENV_SWITCH === "1";

/** (T232) This run's environment and data origin. Read once, at start: a switch applies on the next start. */
export const APP_ENV = resolveEnv({
  web: Platform.OS === "web",
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  dataBase: process.env.EXPO_PUBLIC_DATA_BASE,
  switchable: SWITCHABLE,
  override: SWITCHABLE ? envStore.read() : null,
});

function storedEnv(): AppEnv | null {
  const v = envStore.read();
  return v && (APP_ENVS as readonly string[]).includes(v) && v !== APP_ENV.env ? (v as AppEnv) : null;
}

/** (T423) The kept update channel (what the next start will read), or null. */
export function storedChannel(): UpdateChannel | null {
  const v = channelStore.read();
  return v && (UPDATE_CHANNELS as readonly string[]).includes(v) ? (v as UpdateChannel) : null;
}

/**
 * (T251) THE APP'S VERSION: app.json's semver and build number, the commit and the build day, stamped into the bundle
 * when Metro starts (`../version-stamp.js`). Said on About, sent with data requests, written into the Updates log's export.
 */
export const APP_VERSION = resolveAppVersion({
  version: process.env.EXPO_PUBLIC_APP_VERSION,
  // (T1101) each platform's own build number (CFBundleVersion on an iPhone, versionCode on Android and the web)
  build: Platform.select({ ios: process.env.EXPO_PUBLIC_APP_BUILD_NUMBER_IOS, default: process.env.EXPO_PUBLIC_APP_BUILD_NUMBER_ANDROID }),
  sha: process.env.EXPO_PUBLIC_GIT_SHA,
  date: process.env.EXPO_PUBLIC_BUILD_DATE,
  // (T1493 step 8) the rc and the data release it shipped with: data for Settings once the owner picks how (AGENTS 34d)
  rc: process.env.EXPO_PUBLIC_APP_RC,
  dataRid: process.env.EXPO_PUBLIC_DATA_RID,
});

/** (T251) Live, or the staging test channel (`test/`) a tester opts into. Read once at start, like the environment. */
export const UPDATE_CHANNEL = resolveChannel({
  named: process.env.EXPO_PUBLIC_UPDATE_CHANNEL,
  switchable: SWITCHABLE,
  override: SWITCHABLE ? channelStore.read() : null,
});


/**
 * (T251) THE UPDATES LOG is a development and staging tool: kept and shown in a switchable build, or any build reading
 * anything but production (an internal staging APK). A production build reading production data keeps none.
 */
export const UPDATES_LOG = SWITCHABLE || APP_ENV.env !== "production";

/** (T319) A STORE-SHOTS WEB BUILD (`EXPO_PUBLIC_STORE_SHOTS=1`, never deployed): the web draws the phone's Spots and Help
 *  lines for `app/tools/store-shots.mjs` to photograph (`@app/ui-native` storeShots.ts). */
export const STORE_SHOTS = process.env.EXPO_PUBLIC_STORE_SHOTS === "1";

/**
 * THE MENU'S BUILD FACTS (owner 2026-10-21). `CONTACT` is THE ONE contact value the menu's Contact and Report a problem
 * pages read: an email address (`name@domain`) or a web link (`https://…`). Unset, the menu says contact details are
 * coming and a report goes out through the share sheet only — no address is ever written into the code; the owner sets
 * `EXPO_PUBLIC_CONTACT` for a build. `APP_BUILD` names the build in About and in a report ("1.2.0 (34)"), set by the
 * build (`EXPO_PUBLIC_APP_BUILD`); unset, the menu says it is not stated. (T251) It now leads with the version
 * (`versionLine`): "0.1.0 (build 1, a1b2c3d, 2026-10-28)", the profile's label after it ("· dev (staging)").
 */
export const MENU_INFO = {
  appBuild: [versionLine(APP_VERSION), process.env.EXPO_PUBLIC_APP_BUILD?.trim() || null].filter(Boolean).join(" · "),
  contact: process.env.EXPO_PUBLIC_CONTACT?.trim() || null,
  // (T234 v1.1) the installed version, marked on About → What's new
  appVersion: APP_VERSION.version,
  // (T1493 lane M) About lists the build's facts one per row on a development or staging build
  build: APP_VERSION,
  // (T232) About's data-source badge and, in a development build, its switch (kept; applied on the next start)
  env: {
    about: { env: APP_ENV.env, built: APP_ENV.built, origin: APP_ENV.origin, switchable: APP_ENV.switchable },
    // (T423) a choice kept earlier but not yet in force (an installed build reads it on the next start)
    pending: SWITCHABLE ? storedEnv() : null,
    pick: (env: AppEnv) => { envStore.write(env); if (env !== APP_ENV.env) restart({ stuck: sayStuck(UPDATE_WORDS.restartStuckChoice) }); },
  },
} as const;

/**
 * THE SATELLITE IMAGERY'S TILES, of the provider in use (`IMAGERY`; owner 2026-10-21: Esri World Imagery, online-only). KEYLESS BY DEFAULT — the owner's
 * decision (2026-10-21 late: "we used esri free without a key in original app lets do that again. this is a non profit
 * app"): unset, the template is Esri's own ArcGIS Online World_Imagery MapServer, as the original app used, and that is
 * what ships. `EXPO_PUBLIC_ARCGIS_API_KEY` is OPTIONAL config: an ArcGIS Location Platform key (restricted by referrer /
 * app in the ArcGIS dashboard) switches the tiles to Esri's keyed endpoint, counted against that account's free tier.
 * Esri's terms on the keyless path: app/packages/core/src/imagery.ts. Never a key in the code.
 * (T1411) The ArcGIS key is Esri's alone: a Mapbox phone build (`IMAGERY` Mapbox Satellite) is never handed it, and its
 * template is Mapbox's TileJSON url, read by the Maps SDK with the build's own token (never in the JavaScript).
 */
export const IMAGERY_TILES = imageryTiles(IMAGERY, IMAGERY.id === "esri" ? process.env.EXPO_PUBLIC_ARCGIS_API_KEY?.trim() || null : null);

/** Every URL the app reads (the release, tiles, feeds, sql.js), from `APP_ENV.origin`. T231's update service reads it. */
export const ENDPOINTS = endpointsFor(APP_ENV.origin, UPDATE_CHANNEL);

/** (T237) Where "Send report" posts (null: email / share only). */
export const REPORT_URL = reportUrlFor(APP_ENV.env, process.env.EXPO_PUBLIC_REPORT_URL);
/** (T291) a TOOL's build (the test bed: EXPO_PUBLIC_TEST_REPORTS=1) or a local dev build (env "local"): its reports and crash reports are tagged `test`. Never a store or production build.
 *  (T603 item 5) A build that is not production and runs on an Android EMULATOR is a tool's run too: an owner's staging APK
 *  installed on an emulator files its reports as `test`, not as real error kinds. */
export const TEST_REPORTS = process.env.EXPO_PUBLIC_TEST_REPORTS === "1" || APP_ENV.env === "local"
  || (APP_ENV.env !== "production" && onEmulator());
/** (T242) where an app error is sent (the same worker); null: none */
export const CRASH_URL = crashUrlFor(REPORT_URL, process.env.EXPO_PUBLIC_CRASH_URL);
/** (T2171) where a clarity answer is sent (the same worker); null: none, the question is not asked */
export const CLARITY_URL = clarityUrlFor(REPORT_URL);
/** (T739) where this phone's push token is registered (the same worker); null: none */
export const PUSH_URL = pushUrlFor(REPORT_URL);
/** (T1386) where the phone asks the Mapbox usage switch (the same worker); null: none (the web never asks) */
export const MAP_GUARD_URL = mapGuardUrlFor(REPORT_URL);

/** (T251) Pick the update channel (a switchable build): kept, applied on the next start. Throws when it cannot be kept (T423). */
export function pickChannel(c: string): void {
  channelStore.write(c);
  if (c !== UPDATE_CHANNEL) restart({ stuck: sayStuck(UPDATE_WORDS.restartStuckChoice) });
}
