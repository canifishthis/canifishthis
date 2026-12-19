/**
 * (T1154, T1411) THE SATELLITE IMAGERY PROVIDERS, as data (`ImageryProvider`, `./imagery.ts`). Which one a build draws is
 * its platform's (`./engine-imagery/`, split by file): the web draws Esri's, the phone (Mapbox, T1433) Mapbox's.
 */
import type { ImageryProvider } from "./imagery";
import { CREDITS, LICENCES } from "./sources.generated";

/** The one z0 tile of an `{z}/{y}/{x}` template: the cheapest request that proves the imagery answers. */
export const imageryProbeUrl = (template: string): string =>
  template.replace("{z}", "0").replace("{y}", "0").replace("{x}", "0");

/**
 * (T1415) The Mapbox Satellite z0 world tile, WITHOUT the token (the native probe adds it): Raster Tiles API
 * `v4/{tileset}/{z}/{x}/{y}.{format}`, `jpg70` the smallest of its JPEG formats (satellite is a photo; PNG suits it badly).
 */
export const MAPBOX_PROBE_TILE = "https://api.mapbox.com/v4/mapbox.satellite/0/0/0.jpg70";

/** Both providers' words: each is online-only today (step 2 of T1411 keeps Mapbox corridors offline). */
const ONLINE_ONLY_WORDS = {
  offline: "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself.",
  note: "Photo map · needs internet",
  sources: "Satellite imagery needs the internet, except areas you save for offline use.",
} as const;

/**
 * ESRI WORLD IMAGERY (the terms are in `./imagery.ts`).
 *  - outage: the source asks Esri with `blankTile=false`, so a place with no imagery at that zoom answers 404 — a hole
 *    the renderer fills from the parent tile, which is the imagery working. Everything else (no status: the network;
 *    401/403: a key; 5xx: the service) means the reader is not getting satellite. (T1460) Esri's 404 carries no CORS
 *    header, so a browser shows it as no status: the web hook (`useImageryReach`) asks the probe before it counts one.
 *  - attribution: ESRI'S REQUIRED CREDIT while its imagery is on screen: "Powered by Esri" and the World Imagery
 *    service's `copyrightText` (read 2026-10-21 from services.arcgisonline.com/.../World_Imagery/MapServer?f=json; Esri
 *    says to take it from the service, and it changed from "Maxar" to "Vantor" in 2025): the imagery credit row's words,
 *    typed once in `pipeline/common/sources.py` (T1333, `sources.generated.ts`). The map's own attribution
 *    carries the same words from the style (`layers.source.json`, source `imagery`); `tools/imagery.test.ts` holds the
 *    two equal.
 *  - badge: (T275) Esri's required credit kept visibly on the map while its imagery is drawn (the full text is in the
 *    map's credits card).
 *  - probe: the style's own template's z0 tile.
 */
export const ESRI: ImageryProvider = {
  id: "esri",
  engines: ["maplibre-gl"],
  source: "imagery",
  url: null,
  credit: "imagery",
  offline: "none",
  attribution: CREDITS.imagery.wording,
  parts: [CREDITS.imagery.wording],
  badge: "Powered by Esri",
  outage: (status) => status !== 404,
  probe: imageryProbeUrl,
  words: ONLINE_ONLY_WORDS,
};

/**
 * (T1411) MAPBOX SATELLITE, on the phone (owner on build 51: "why does the satellite on mapbox build still say
 * powered by esri?"). The Maps SDK reads `mapbox://mapbox.satellite` (a TileJSON url, with the build's token, which never
 * reaches the JavaScript: `apps/mobile/mapbox-token.js`), drawn by the same style source and layer as Esri's.
 *  - attribution: the tileset's own (© Mapbox © OpenStreetMap © Maxar, "Improve this map") as Mapbox's attribution guide
 *    asks of a mobile map without its "i" button: in text, on the map (the credits chip's card, linked). The Mapbox
 *    wordmark is the engine's own (bottom left, `packages/map/src/chrome.ts` `wordmarkAt`), so there is no badge.
 *  - probe: (T1415) one real Mapbox Satellite tile, the z0 world tile (`MAPBOX_PROBE_TILE`), asked by the phone's native
 *    `ImageryProbe` module (`apps/mobile/modules/imagery-probe`), which adds the build's token itself: the URL here has
 *    none, and the token never reaches the JavaScript. So a revoked, rotated, URL-restricted (401 / 403) or rate-limited
 *    (429) token reads as "no satellite", never a blank satellite under an available switch. Until T1415 the probe asked
 *    only `https://api.mapbox.com/`, which answers without a token. A tile asked outside the Maps SDK is a Raster Tiles
 *    API request on the account (not a monthly user); `useImageryReach` asks one per probe window, not per screen.
 *  - outage: as Esri's, a 404 is a place without imagery at that zoom (the renderer overzooms the parent).
 */
export const MAPBOX: ImageryProvider = {
  id: "mapbox",
  engines: ["mapbox-native"],
  source: "imagery",
  url: "mapbox://mapbox.satellite",
  credit: "imagery_mapbox",
  // (T1411 step 2) the satellite corridors: Mapbox offline tile regions (TileStore), kept on the phone
  offline: "pack",
  attribution: CREDITS.imagery_mapbox.wording,
  parts: [{ text: "© Mapbox", href: CREDITS.imagery_mapbox.url }, " ",
          { text: "© OpenStreetMap", href: LICENCES.odbl.link }, " ",
          { text: "© Maxar", href: "https://www.maxar.com/" }, " · ",
          // Mapbox's guide for iOS and Android: "Improve this map" links to this, the map's place filled in when opened
          // (`@app/map` credits.ts `linkAt`)
          { text: "Improve this map", href: "https://apps.mapbox.com/feedback/#/{lng}/{lat}/{zoom}" }],
  badge: null,
  outage: (status) => status !== 404,
  probe: () => MAPBOX_PROBE_TILE,
  words: ONLINE_ONLY_WORDS,
};

/** Every provider, by the credit row it is listed under: the Sources page lists only the one in use. */
export const IMAGERY_PROVIDERS: readonly ImageryProvider[] = [ESRI, MAPBOX];
