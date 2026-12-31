/**
 * (T424) ONE LIST OF CREDITS, ONE COMPONENT: this file is the only place the map's credits are written, as DATA
 * (`CreditLine`: a label and parts, a part being plain text or a link). `creditLines(look)` returns the lines for what the
 * look draws, in one order; `MapCredits.tsx` draws them in our own card on the web AND the phone (neither renderer's own
 * attribution control is on any more), so the wording, order and look cannot differ between them. The HTML the style's
 * sources carry (`BASEMAP_CREDIT`, `ATLAS_CREDIT`, each `MapCredit.html`) is derived from the same parts.
 *
 * (T235, owner 2026-10-28: "credits must live in the proper location, like attribution on the map") THE MAP'S OWN
 * CREDITS FOR WHAT IT DRAWS, in the renderer's attribution control (the ⓘ on both maps) — until T424 moved them to ours.
 *
 * The always-drawn sources carry their credit on the source itself (`runtime-style.ts`: the basemap — OpenStreetMap
 * and Protomaps; the atlas — the Province's Freshwater Atlas and synopsis, and the OpenStreetMap names and streams it
 * now holds; the gauges — ECCC; the imagery — Esri, from `layers.source.json`). What a MODE or an OVERLAY adds draws on
 * the atlas, so it has no source of its own to carry a credit: each gets one here — an empty GeoJSON source holding
 * only the credit, and one layer that draws nothing, visible exactly while the look draws that data (`creditDrawn`).
 *
 *   web     MapLibre's control lists the credit of every source a VISIBLE layer reads (`tileManager.used`), and re-reads
 *           it when a layer's visibility changes — so the credit comes and goes with the data, by the renderer's own rule.
 *   phone   (MapLibre Native, before T1433) listed every source's credit in the style, used or not: `nativeStyle` drops the credit of
 *           a source whose layer the look hid (as it does Esri's while the drawn map is chosen).
 *
 * One sequence for both maps: `applyLook` sets these layers' visibility with everything else.
 */
import { IMAGERY, type ImageryProvider, LICENCE_ROWS, LICENCES, MAPBOX, mapCreditLine, PUBLISHERS, WEB_CREDIT_LINE_WORDS } from "@app/core";
import type { Look } from "./look";

/** (T1333) A credit row of the one source registry (@app/core `LICENCE_ROWS`): its dataset's name, its publisher's page. */
const rowOf = (k: string) => {
  const row = LICENCE_ROWS.find((r) => r.k === k);
  if (!row?.url) throw new Error(`map credits: no credit row "${k}" with a publisher page (pipeline/common/sources.py CREDITS)`);
  return { name: row.name, page: row.url };
};

/** A credit's part: plain text, or text linked to its licence or publisher. */
export type CreditPart = string | { readonly text: string; readonly href: string };
/** One credit as it is shown: what it covers (`label`, e.g. "Basemap") and who is credited, in what words. */
export interface CreditLine { readonly id: string; readonly label: string; readonly parts: readonly CreditPart[] }

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const a = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
/** The parts as HTML (the style's source `attribution` strings, which no renderer control draws any more). */
export const partsHtml = (parts: readonly CreditPart[]) =>
  parts.map((p) => (typeof p === "string" ? esc(p) : a(linkAt(p.href, null), esc(p.text)))).join("");
/** Where the map is looking, for a link that names it. */
export interface MapAt { readonly lon: number; readonly lat: number; readonly zoom: number }
/**
 * (T1411) A LINK THAT NAMES THE MAP'S PLACE, filled when it is opened: Mapbox's "Improve this map" on a phone goes to
 * `https://apps.mapbox.com/feedback/#/{lng}/{lat}/{zoom}` "where lng, lat and zoom are the map's current longitude,
 * latitude and zoom level" (Mapbox's attribution guide, read 2026-12-04). No place known: the page without one.
 */
export function linkAt(href: string, at: MapAt | null): string {
  if (!href.includes("{lng}")) return href;
  if (!at) return href.replace(/#\/\{lng\}\/\{lat\}\/\{zoom\}$/, "");
  return href.replace("{lng}", at.lon.toFixed(5)).replace("{lat}", at.lat.toFixed(5)).replace("{zoom}", at.zoom.toFixed(2));
}
/** The parts as plain text (what a reader sees; tests and a screen reader). */
export const partsText = (parts: readonly CreditPart[]) => parts.map((p) => (typeof p === "string" ? p : p.text)).join("");
/** A line as one string: "Label: credit". */
export const lineText = (l: CreditLine) => `${l.label}: ${partsText(l.parts)}`;

/** ODbL asks for exactly this wording, linked, visible where the data is used (the licence's words and their link). */
export const OSM_PART: CreditPart = { text: LICENCES.odbl.attribution, href: LICENCES.odbl.link };

/** A licence's short name, linked to its text, in brackets: " (OGL-BC)". */
const shortLicence = (k: "oglBc" | "oglCanada"): CreditPart[] =>
  [" (", { text: LICENCES[k].short, href: LICENCES[k].url }, ")"];

/** The basemap's credit (while the drawn ground is): ODbL asks for "© OpenStreetMap contributors", linked. */
export const BASEMAP_LINE: CreditLine = { id: "basemap", label: "Basemap", parts: [OSM_PART, ` · ${PUBLISHERS.protomaps}`] };
export const BASEMAP_CREDIT = partsHtml(BASEMAP_LINE.parts);

/**
 * The atlas's credit (always on): the Province's Freshwater Atlas (OGL-BC) and synopsis, and — since T222/T224 — names
 * and side channels taken from OpenStreetMap, which ODbL says must be credited wherever they are shown, satellite or not
 * — and (owner 2026-10-28 audit) the always-drawn no-access land and reserve outlines, five lake outlines and the town
 * search, which are OpenStreetMap too.
 */
export const ATLAS_LINE: CreditLine = { id: "atlas", label: "Streams, lakes and rules", parts: [
  { text: PUBLISHERS.province, href: LICENCES.oglBc.url }, ` (${LICENCES.oglBc.short}) · ${rowOf("fwa").name} & ${rowOf("synopsis").name} · `
  + "some names, waters, places and access land ", OSM_PART] };
export const ATLAS_CREDIT = partsHtml(ATLAS_LINE.parts);

/** The gauge dots' source (`gaugeDots.ts`): always on every view. */
export const GAUGES_LINE: CreditLine = { id: "gauges", label: "Gauges", parts: [PUBLISHERS.eccc] };
/** Is the imagery provider's badge ("Powered by Esri") drawn on this ground? (`MapCredits` draws it; the row's width is planned for it) */
export const badgeShown = (basemap: string | undefined): boolean => basemap === "satellite" && IMAGERY.badge !== null;
/** (T1435) THE PRINTED LINE on a Mapbox phone map (core's words for the ground drawn); a tap on it opens the credits card. */
export const printedCredit = (basemap: string | undefined): string => mapCreditLine(basemap === "satellite");
/** (T1464) THE PRINTED WORDS on the web map (core's; the web has no Mapbox), the same for every ground: Esri's badge stands beside them on satellite. */
export const printedCreditWeb = (): string => WEB_CREDIT_LINE_WORDS;
/** The imagery provider's required wording while its imagery is the ground (`IMAGERY`; Esri's: "Powered by Esri" and the
 *  service's copyright text; T1411 Mapbox's: © Mapbox © OpenStreetMap © Maxar and "Improve this map", linked). */
export const IMAGERY_LINE: CreditLine = { id: "imagery", label: "Imagery", parts: IMAGERY.parts };

export interface MapCredit extends CreditLine {
  /** the credit, as a source would carry it (HTML: a link where the licence asks for one) */
  readonly html: string;
  /** does this look draw the data? */
  readonly drawn: (look: Look) => boolean;
}

/** Any layer of the look in this colour mode. */
const inMode = (look: Look, mode: string) => Object.values(look.modes ?? {}).includes(mode);

const credit = (id: string, label: string, parts: readonly CreditPart[], drawn: (l: Look) => boolean): MapCredit =>
  ({ id, label, parts, drawn, html: `${esc(label)}: ${partsHtml(parts)}` });

export const MAP_CREDITS_DRAWN: readonly MapCredit[] = [
  credit("salmon", "Salmon", [{ text: PUBLISHERS.dfo, href: rowOf("dfo").page }, " (not an official version)"],
         (l) => inMode(l, "salmon")),
  credit("runs", "Run timing", [{ text: PUBLISHERS.psf, href: rowOf("runs").page }, ` (with permission) · ${PUBLISHERS.dfo}`,
         ...shortLicence("oglCanada")], (l) => inMode(l, "runs")),
  credit("stocking", "Stocking", [{ text: PUBLISHERS.ffsbc, href: rowOf("stocking").page }, " (GoFishBC, with permission)"],
         (l) => inMode(l, "stocked") || l.view === "stocked"),
  // (T1270) drawn whenever depth lines (the switch) or the Depth colouring are on screen; (owner 2026-11-30, T1333) the
  // vector charts are credited OGL-BC, as the Province's other depth data
  credit("depth", "Lake depth", [PUBLISHERS.province, ...shortLicence("oglBc")], (l) => l.groups?.depth === true || inMode(l, "surveyed")),
  credit("obstacles", "Fish obstacles", [`${PUBLISHERS.province} — FISS, WRIS, PSCIS`, ...shortLicence("oglBc")],
         (l) => l.groups?.obstacles === true),
  // (T1796) the named river places, three publishers in one layer
  credit("places", "River place names", [{ text: PUBLISHERS.bcfj, href: rowOf("river_places").page }, ` · ${PUBLISHERS.province}`,
         ...shortLicence("oglBc"), " · ", OSM_PART], (l) => l.groups?.river_places === true),
];

/**
 * THE CREDITS FOR WHAT THE LOOK DRAWS, in one order: the ground (the drawn basemap, or Esri's imagery), the Province's
 * atlas, the gauges, then each mode or overlay that is on. Only what is on screen: a source the look hides is not named.
 * (T1270) Lake depth is credited while its lines or the Depth colouring are drawn.
 */
/**
 * (T1435) MAPBOX'S TEXT ATTRIBUTION on a Mapbox phone map's streets ground, where the SDK's (i) is off and our card replaces it:
 * Mapbox's guide (https://docs.mapbox.com/help/getting-started/attribution/, read 2026-12-06) says "The text attribution
 * contains at least three links: © Mapbox, © OpenStreetMap and Improve this map." and "If you decide not to use it, you must
 * include attribution on the map in a text format." Satellite's imagery line carries these (and © Maxar) already.
 */
const mbPart = (text: string): CreditPart => MAPBOX.parts.find((p) => typeof p !== "string" && p.text === text)!;
export const MAPBOX_LINE: CreditLine = { id: "mapbox", label: "Map engine",
  parts: [mbPart("© Mapbox"), " ", mbPart("© OpenStreetMap"), " · ", mbPart("Improve this map")] };

/** The credits for a look, with the imagery provider's wording (a test hands either provider; the app's is `IMAGERY`). */
export function creditLinesFor(look: Pick<Look, "view" | "modes" | "groups" | "basemap">, imagery: ImageryProvider): CreditLine[] {
  const l = { theme: "", ...look } as Look;
  const sat = look.basemap === "satellite";
  const ground: CreditLine[] = sat ? [{ id: "imagery", label: "Imagery", parts: imagery.parts }] : imagery.id === "mapbox" ? [MAPBOX_LINE, BASEMAP_LINE] : [BASEMAP_LINE];
  return [...ground, ATLAS_LINE, GAUGES_LINE, ...MAP_CREDITS_DRAWN.filter((c) => c.drawn(l))];
}
export function creditLines(look: Pick<Look, "view" | "modes" | "groups" | "basemap">): CreditLine[] {
  return creditLinesFor(look, IMAGERY);
}

export const CREDIT_PREFIX = "credit-";
export const creditId = (c: Pick<MapCredit, "id">) => `${CREDIT_PREFIX}${c.id}`;

/** Is this credit's data in the look? (the layer's visibility, on both maps) */
export const creditDrawn = (c: MapCredit, look: Look): boolean => c.drawn(look);

/** The credits' sources: empty, holding only the credit. */
export function creditSources(): Record<string, { type: "geojson"; data: unknown; attribution: string }> {
  return Object.fromEntries(MAP_CREDITS_DRAWN.map((c) => [creditId(c), {
    type: "geojson" as const, data: { type: "FeatureCollection", features: [] }, attribution: c.html,
  }]));
}

/** One layer per credit that draws nothing; hidden until the look draws its data. */
export function creditLayers() {
  return MAP_CREDITS_DRAWN.map((c) => ({
    id: creditId(c), type: "circle" as const, source: creditId(c),
    layout: { visibility: "none" as const },
    paint: { "circle-radius": 0, "circle-opacity": 0 },
  }));
}

/**
 * (T1431 review) THE GROUND'S AND THE ATLAS'S CREDITS AS SOURCES THE PHONE'S (i) READS. The Mapbox SDK's (i) lists a source's
 * `attribution` only for a source it has no TileJSON for (a GeoJSON or raster-tiles one: the gauges, `credit-*`); a vector source
 * read from the local tile server's TileJSON (`url`, the basemap and the atlas) gets the TileJSON's attribution, which the
 * archives do not carry, and the style's own is ignored (seen on the Mapbox AVD, 2026-12-05: no OpenStreetMap wording, no
 * Province). So the phone's style also holds an empty GeoJSON source per always-drawn credit, with one layer that draws
 * nothing: the basemap's while the drawn ground is the ground (not satellite), the atlas's always.
 */
export function groundCreditParts(basemap: string | undefined): { sources: Record<string, { type: "geojson"; data: unknown; attribution: string }>;
                                                                  layers: ReturnType<typeof creditLayers> } {
  const lines = [...(basemap === "satellite" ? [] : [{ id: "basemap", html: BASEMAP_CREDIT }]), { id: "atlas", html: ATLAS_CREDIT }];
  return {
    sources: Object.fromEntries(lines.map((l) => [`${CREDIT_PREFIX}ground-${l.id}`,
      { type: "geojson" as const, data: { type: "FeatureCollection", features: [] }, attribution: l.html }])),
    layers: lines.map((l) => ({ id: `${CREDIT_PREFIX}ground-${l.id}`, type: "circle" as const, source: `${CREDIT_PREFIX}ground-${l.id}`,
      layout: { visibility: "visible" as const } as never, paint: { "circle-radius": 0, "circle-opacity": 0 } })),
  };
}
