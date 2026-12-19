/**
 * SATELLITE IS ONLINE-ONLY (owner 2026-10-21, `docs/app-integration/decisions.md`).
 *
 * (T1411) The provider is the map engine's (`IMAGERY`): Mapbox Satellite on the phone (T1433: every phone build), Esri
 * World Imagery on the web. Neither is packaged or drawn offline today.
 *
 * The Esri ground is Esri World Imagery, fetched live and never packaged or drawn offline (its terms forbid
 * exporting tiles for offline use outside Esri's own software; see "Esri terms" below; what the map engine's own
 * cache keeps on the device is `IMAGERY_KEPT_PRIVACY`, T1148). So a reader who chose
 * Satellite and lost the connection must see the DRAWN map, told why, with the choice kept: when the imagery can be
 * reached again it comes back by itself.
 *
 * "Can be reached" is two facts: the device says it is online (the web's `navigator.onLine` and its online/offline
 * events; a phone's NetInfo — where its module is not linked the phone stays `online`), and the imagery itself has not
 * failed (a tile error on the web map, or the probe both platforms run). Either one down is down.
 *
 * ESRI TERMS (kept here when the 2026-10-21 research folder was cut; owner decision 2026-10-21 late):
 *  - Source: Esri's ArcGIS Online World_Imagery MapServer, 256 px tiles, maxzoom 19 (the z18 camera asks for z19), with
 *    `blankTile=false` so a place with no imagery answers 404 and MapLibre overzooms the parent (without it Esri serves
 *    its grey "Map data not yet available" tile). Below z12 it is 15 m Earthstar TerraColor; rural BC is 0.3-0.5 m to z17-18.
 *  - Licence: the Esri Master License Agreement and Product-Specific Terms (item 10df2279f9684e4a9f6a7f08febac2a9). The item
 *    "is not intended to be used to export tiles for offline", so nothing is packaged and the app adds no cache of its
 *    own (`no-store` probe, external source; the engine's ambient cache is T1148, above `IMAGERY_KEPT_PRIVACY`). Credit: "Powered by Esri" plus the service's copyrightText ("Source: Esri, Vantor, Earthstar
 *    Geographics, and the GIS User Community"); both copies are held equal by tools/imagery.test.ts.
 *  - The token-free `server.arcgisonline.com` URL is not, by Esri's terms, a licensed path for a non-Esri app (the licensed
 *    route is ArcGIS Location Platform). The owner chose it anyway, as the original app ran ("this is a non profit app").
 *    `EXPO_PUBLIC_ARCGIS_API_KEY` stays optional config (2M basemap tiles a month free, then $0.15 per 1,000); the keyed
 *    endpoint was never exercised, and `blankTile=false` on it is assumed, not measured.
 *  - Nothing sharper than EOX's 10 m Sentinel-2 mosaic is free and licensed for bundling; province-wide offline high-res is
 *    impossible whatever the licence (z16 over BC is ~150 GB).
 */
import { ENGINE_IMAGERY } from "./engine-imagery";
import type { CREDITS } from "./sources.generated";

/** A row of the Sources and licences page (the registry's credit key). */
type CreditKey = keyof typeof CREDITS;

export type Basemap = "map" | "satellite";

export interface ImageryReach {
  /** The device's own word. A platform that cannot say keeps `true`. */
  online: boolean;
  /** A tile or the probe failed since the imagery was last reached. */
  failed: boolean;
  /** (T1415) the last failure was the provider REFUSING the app (a key or token refused, or rate-limited), not the network */
  refused: boolean;
}

export type ImageryEvent =
  | { type: "online" }
  | { type: "offline" }
  /** An imagery tile or the probe failed with an outage (the provider's `outage`). */
  | { type: "failed" }
  /** (T1415) the provider refused the request (`probeAnswer`: 401 / 403 / 429): down, and not for want of a connection */
  | { type: "refused" }
  /** The probe answered. */
  | { type: "reached" };

export const IMAGERY_START: ImageryReach = { online: true, failed: false, refused: false };

/**
 * The reducer. Coming back ONLINE clears a failure too: the failure most likely was the connection, and if it was not,
 * the next tile error says so again. A probe that answers does NOT outrank the device saying it is offline.
 */
export function imageryReach(s: ImageryReach, e: ImageryEvent): ImageryReach {
  switch (e.type) {
    case "online": return { online: true, failed: false, refused: false };
    case "offline": return { ...s, online: false };
    case "failed": return { ...s, failed: true, refused: false };
    case "refused": return { ...s, failed: true, refused: true };
    case "reached": return { ...s, failed: false, refused: false };
  }
}

export const imageryUp = (s: ImageryReach): boolean => s.online && !s.failed;
/** (T1415) down because the provider refused the app, while the device is online: the sheet must not say "needs a connection" */
export const imageryRefused = (s: ImageryReach): boolean => s.online && s.failed && s.refused;

/**
 * (T1415) WHAT ONE PROBE ANSWERED, from its HTTP status (`undefined`: no answer at all, the network or a timeout):
 *  - "up": 2xx, the imagery answers;
 *  - "refused": 401 / 403, the app's key or token is refused (revoked, rotated, restricted to other URLs);
 *  - "limited": 429, the provider is rate-limiting the app;
 *  - "down": anything else (no answer, 5xx, another status): the network or the service.
 * Only "up" is up. "refused" and "limited" are not the reader's connection, so the sheet does not say they are.
 */
export type ProbeAnswer = "up" | "refused" | "limited" | "down";
export function probeAnswer(status: number | undefined): ProbeAnswer {
  if (status === undefined) return "down";
  if (status >= 200 && status < 300) return "up";
  if (status === 401 || status === 403) return "refused";
  if (status === 429) return "limited";
  return "down";
}

/** The map engines a provider's imagery may be drawn on: the phone's Mapbox, the web's MapLibre GL JS (T1433). */
type MapEngineId = "maplibre-gl" | "mapbox-native";

/** A piece of a credit as the map's credits card shows it: words, or words linked. */
export type ImageryCreditPart = string | { readonly text: string; readonly href: string };

/**
 * (T1154) A SATELLITE IMAGERY PROVIDER, as data: everything the app says or decides about the satellite ground that
 * depends on whose imagery it is. The readers (the ground drawn, the outage rule, the credits and the badge, the Layers
 * and Sources words, the tile template, the phone style's credit) read the provider in use, `IMAGERY`, never "Esri".
 * The tile template is not here: it stays in the style source the provider names (`layers.source.json`), its one home;
 * `tools/imagery.test.ts` holds the provider's credit equal to that source's.
 */
export interface ImageryProvider {
  readonly id: "esri" | "mapbox";
  /** where its imagery may be drawn */
  readonly engines: readonly MapEngineId[];
  /** the style source that draws it (`layers.source.json`) */
  readonly source: string;
  /** (T1411) a TileJSON url the engine reads instead of the style source's own tiles (Mapbox's `mapbox://`), or null */
  readonly url: string | null;
  /** (T1411) its row on the Sources and licences page (the registry's credit key): the page lists the provider in use's */
  readonly credit: CreditKey;
  /** how its imagery may be kept for offline use: "none" (never: it is drawn only while reached), "file" (regions held as
   *  files on the device: none is built), "pack" (T1411: the map engine's own offline tile regions, Mapbox's, the
   *  phones' satellite corridors, `@app/core/corridors`, saved by `@app/core/corridor-save`) */
  readonly offline: "none" | "file" | "pack";
  /** its required credit, as the map's own attribution and the app's credit line carry it */
  readonly attribution: string;
  /** (T1411) the same credit in the map's credits card, its links kept */
  readonly parts: readonly ImageryCreditPart[];
  /** what must stay visibly on the map while its imagery is drawn, or null */
  readonly badge: string | null;
  /** is this tile failure an OUTAGE (the reader not getting satellite), or the imagery working? */
  readonly outage: (status: number | undefined) => boolean;
  /** (T1411) the one request that proves the imagery can be reached, from the build's tile template */
  readonly probe: (template: string) => string;
  readonly words: {
    /** the Layers sheet's line while Satellite is chosen and cannot be shown */
    readonly offline: string;
    /** the Satellite tile's note in the Layers sheet */
    readonly note: string;
    /** the Sources page's line after its credit (menu/words.ts) */
    readonly sources: string;
  };
}

/**
 * THE PROVIDER IN USE: the one every reader names, the map engine's (`./engine-imagery`, T1411, split by file): Esri on
 * the web, Mapbox Satellite on the phone. The providers are `./imagery-providers.ts`.
 */
export const IMAGERY: ImageryProvider = ENGINE_IMAGERY;

/**
 * The ground actually drawn: the reader's choice, unless that is satellite and its imagery cannot be drawn here (a provider
 * that keeps nothing offline, "none", is drawn only while reached; one kept as files is drawn where held (`heldHere`).
 * (T1541, owner 2026-12-11 "A: normal map outside") The Corridors layer's ground is always the map: its saved satellite is
 * drawn inside the map's own ground (`@app/map` `withCorridors`), never by switching the ground to satellite.
 */
export const basemapInUse = (chosen: Basemap, up: boolean, p: ImageryProvider, heldHere: boolean): Basemap =>
  chosen === "satellite" && (up || (p.offline !== "none" && heldHere)) ? "satellite" : "map";

/** The provider in use's credit and the app's credit line for it. */
export const IMAGERY_ATTRIBUTION = IMAGERY.attribution;
const imageryCredit = (p: ImageryProvider) => `Satellite imagery: ${p.attribution}`;
export const IMAGERY_CREDIT = imageryCredit(IMAGERY);

/**
 * (T1148, owner 2026-11-26) WHAT THE PHONE KEEPS. The phone's engine keeps the tiles it fetched over http in its own
 * ambient cache on the device (the SDK's default size; the app never sets or clears it, held by tools/imagery-cache.test.ts),
 * so satellite pictures a reader has looked at may stay on the phone; a browser's own cache does the same on the web.
 * Read on both kept phones 2026-12-07 (T1148): Mapbox keeps imagery tiles in `.mapbox/map_data/map_data.db` for
 * Mapbox's offline TTL (30 days), not the 12 h max-age a browser obeys; hence "may be kept", true on both.
 * Owner: "Keep cache, reword the page". Nothing is packaged, exported or drawn while offline (the terms below). These
 * are the words for it: the privacy page (tools/seo/html.ts) and the Sources line (menu/words.ts) read them from here.
 */
export const IMAGERY_KEPT_PRIVACY =
  "Satellite pictures you have looked at may be kept on your device so they load faster; they are not sent anywhere else.";
/** (T1411, owner 2026-12-06) The satellite a reader SAVES for offline use (a corridor, `corridor-save`): kept by the phone's
 *  map SDK until the reader removes it. Beside `IMAGERY_KEPT_PRIVACY` on the privacy page. */
export const IMAGERY_SAVED_PRIVACY = "Satellite areas you save for offline use stay on your phone until you remove them.";
export const IMAGERY_KEPT_SOURCES = "Pictures you have viewed may be kept on this device so they load faster.";

/** The app's credit lines for the ground drawn: the provider's added only while satellite is. */
export const withImageryCredit = (lines: readonly string[], drawn: Basemap, p: ImageryProvider): readonly string[] =>
  drawn === "satellite" ? [...lines, imageryCredit(p)] : lines;

export { imageryProbeUrl, ESRI, MAPBOX, IMAGERY_PROVIDERS, MAPBOX_PROBE_TILE } from "./imagery-providers";
