/**
 * (T1572, owner 2026-12-14: "it should mint a url that is able to show the spot info in web or if other user has app it will
 * download the spot to the app"; "On rc3 we need a good way to send data. Maybe as a param in url? Compressed?") THE SPOT'S SHARE LINK,
 * format v1: `the site's /spot/ page, then #v1.<payload>`, payload = base64url(deflate-raw(JSON)).
 *
 * THE SPOT RIDES IN THE FRAGMENT, never a `?` query: a query parameter is sent to the server with the request and lands in its logs;
 * a fragment never leaves the browser, so nothing is stored and nothing is logged. What it holds: the place, name, note, the day it was made, the
 * parking, the water (its id and name) and gauge station so the receiver's spot reads conditions, and, only when the sharer chose
 * "Include my visits", each visit's day, stars, clarity and notes. Never photos, never a visit's frozen record (reading, weather,
 * panel, route): the receiver's app reads those again.
 *
 * This file is the ONE reading of the link: the app's "Add this spot?" sheet and the site's `/spot/` page (bundled from here,
 * `tools/seo/spotPageEntry.ts`) both call `parseSpotLink`, so the two cannot read a link two ways. The codec is fflate (Hermes has
 * no CompressionStream), the same small library the release files use.
 *
 * THE FRAGMENT IS UNTRUSTED INPUT (anyone can type one). It is read, never believed: the whole fragment under `MAX_FRAGMENT`
 * BEFORE decoding, the decoded JSON under `MAX_JSON` (a zip bomb is refused, the cap on the compressed side bounds the work), every
 * field checked for type, range and length, text free of control and direction-changing characters. A link that fails says why as a code and the
 * reader sees one plain line (`SPOT_LINK_WORDS.bad`). The page draws text as text. An older plain form (`#lat,lng,...`) never shipped and is not read.
 */
import { isIsoDay, localDate } from "./day";
import { monthAbbr } from "./flow";
import { clarityText } from "./spotVisits";
import { inflateSync, deflateSync, strFromU8, strToU8 } from "fflate";

/** The longest name, note and visit note a link carries, in characters. The sender's text is cut to these (`mintSpotLink`); a longer one is refused. */
export const SPOT_LINK_LIMITS = { name: 80, note: 500, visitNote: 400, visits: 100 } as const;
/** The longest fragment read, as written. A cap before any decoding (it also bounds what a bomb can expand to). */
export const MAX_FRAGMENT = 8000;
/** The longest decoded JSON read, in bytes. */
export const MAX_JSON = 64 * 1024;
/** A link longer than this is said to be long to the sharer (some apps cut a long link); the sharer may send it without the visits. */
export const LINK_WARN = 2000;

export interface SharedVisit {
  /** when they were there, ms since 1970 (whole seconds) */
  readonly at: number;
  readonly rating: number | null;
  readonly clarity: number | null;
  readonly notes: string;
}
/** What a spot link holds. `name`, `note` and `date` may be empty. */
export interface SharedSpot {
  readonly lat: number; readonly lon: number; readonly name: string; readonly note: string; readonly date: string;
  readonly parking?: { readonly lat: number; readonly lon: number };
  /** the water's durable id and name, and the gauge that speaks for it */
  readonly item?: string; readonly waterName?: string; readonly station?: string;
  /** (T2118) `true` only: the water is much smaller than the river that gauge measures (the release's warning, `SpotGauge.smallWater`) */
  readonly smallWater?: true;
  /** empty unless the sharer included them */
  readonly visits: readonly SharedVisit[];
}

export type SpotLinkReading =
  | { readonly ok: true; readonly spot: SharedSpot }
  | { readonly ok: false; readonly why: SpotLinkProblem };

/** Why a link was refused (a code, for the tests; the reader sees `SPOT_LINK_WORDS.bad`). */
export type SpotLinkProblem = "empty" | "too long" | "version" | "encoding" | "size" | "json" | "place" | "name" | "note" | "date" | "text" | "visits" | "water";

/** A water id's shape: `<kind>:<key>`, at most 100 characters in all (the data layer's `MAX_ITEM_ID`; the longest real `wsc:` id is 56).
 *  The kind list is the data layer's: core keeps the shape, and the app takes the id as the water's only when `isItemId` says so. */
const ITEM = /^[a-z]{2,12}:[A-Za-z0-9_.-]{1,95}$/;
const itemOk = (i: string): boolean => i.length <= 100 && ITEM.test(i);
const STATION = /^[0-9A-Za-z]{3,12}$/;
/** What a reader refuses. (T1838) Not U+200C and U+200D, which people type: the half-space of Persian and the joiner that makes a family or a
 *  man rowing one emoji. They change no direction and hide no words. */
// eslint-disable-next-line no-control-regex -- the point of the check
const BAD_TEXT = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/;
const BAD_CHARS = new RegExp(BAD_TEXT.source, "gu");
const JOINERS = /[\u200C\u200D]/gu;

const chars = (s: string): number => Array.from(s).length;
/** Cut to `n` characters. (T1838) A joiner is not left hanging before the "…": it has nothing to join there. */
const cut = (s: string, n: number): string =>
  (chars(s) <= n ? s : `${Array.from(s).slice(0, n - 1).join("").replace(/[\u200C\u200D]+$/u, "")}…`);
const rnd = (x: number): number => Math.round(x * 1e5) / 1e5;
const A64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** base64url without padding, by hand (no `btoa`/`Buffer` assumed). */
function b64(bytes: Uint8Array): string {
  let o = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    o += A64[(n >> 18) & 63]! + A64[(n >> 12) & 63]! + (i + 1 < bytes.length ? A64[(n >> 6) & 63]! : "") + (i + 2 < bytes.length ? A64[n & 63]! : "");
  }
  return o;
}
function unb64(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let k = 0;
  for (let i = 0; i < s.length; i += 4) {
    const a = [0, 1, 2, 3].map((j) => (i + j < s.length ? A64.indexOf(s[i + j]!) : 0));
    const n = (a[0]! << 18) | (a[1]! << 12) | (a[2]! << 6) | a[3]!;
    out[k++] = (n >> 16) & 255;
    if (i + 2 < s.length) out[k++] = (n >> 8) & 255;
    if (i + 3 < s.length) out[k++] = n & 255;
  }
  return out;
}

/** A calendar day that exists ("2026-02-30" does not; `isIsoDay` is the one test), in years 2000 to 2100. */
function isDay(s: string): boolean {
  if (!isIsoDay(s)) return false;
  const y = Number(s.slice(0, 4));
  return y >= 2000 && y <= 2100;
}

/** The text of a name or note as sent: a name is one line, both trimmed; control and direction characters are dropped. */
const clean = (s: string, oneLine: boolean): string =>
  s.replace(BAD_CHARS, "").replace(oneLine ? /\s+/g : /[^\S\n]+/g, " ").trim();

/** A spot's name as its link carries it. */
const sharedName = (name: string): string => cut(clean(name, true), SPOT_LINK_LIMITS.name);
/** (T1838) Whether two names are one spot's: alike as a link carries them, so your own link knows your spot. A link of 1.0.0 or 1.1.0 left the
 *  joiners out, so the names are also compared as those apps sent them. */
export function sameSharedName(a: string, b: string): boolean {
  const old = (s: string): string => sharedName(s.replace(JOINERS, ""));
  return [sharedName, old].some((as) => as(a).toLowerCase() === as(b).toLowerCase());
}

const rating = (v: number | null): number | null => (v !== null && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);

/**
 * MINT THE LINK for a spot. Coordinates to 5 decimals (about a metre), text cut to `SPOT_LINK_LIMITS`, at most `visits` visits (the
 * newest). `date`: "YYYY-MM-DD" or "" (a bad day is left out). The caller checks `.length` against `LINK_WARN`.
 */
export function mintSpotLink(origin: string, s: SharedSpot): string {
  const o: Record<string, unknown> = { n: sharedName(s.name), la: rnd(s.lat), lo: rnd(s.lon),
                                       a: cut(clean(s.note, false), SPOT_LINK_LIMITS.note), d: isDay(s.date) ? s.date : "" };
  if (s.parking) o.p = [rnd(s.parking.lat), rnd(s.parking.lon)];
  const item = s.item && itemOk(s.item) ? s.item : "";   // an id the reader would refuse is left out, never sent
  if (item || s.waterName || s.station) o.w = [item, cut(clean(s.waterName ?? "", true), SPOT_LINK_LIMITS.name), s.station ?? ""];
  if (s.station && s.smallWater) o.s = 1;   // (T2118) an app from before it reads past the key
  if (s.visits.length) {
    const newest = [...s.visits].sort((a, b) => b.at - a.at).slice(0, SPOT_LINK_LIMITS.visits).reverse();
    o.v = newest.map((v) => [Math.floor(v.at / 1000), rating(v.rating) ?? 0, rating(v.clarity) ?? 0, cut(clean(v.notes, false), SPOT_LINK_LIMITS.visitNote)]);
  }
  return `${origin}/spot/#v1.${b64(deflateSync(strToU8(JSON.stringify(o)), { level: 9 }))}`;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string | null => (typeof v === "string" && chars(v) <= max && !BAD_TEXT.test(v.replace(/\n/g, "")) ? v : null);
const num = (v: unknown, lim: number): number | null => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim ? v : null);

/** READ A SPOT LINK'S FRAGMENT (with or without its "#"; a whole address is also accepted, read from its "#"). Never throws. */
export function parseSpotLink(input: string): SpotLinkReading {
  const hash = input.indexOf("#");
  const raw = hash >= 0 ? input.slice(hash + 1) : input;
  if (raw === "") return { ok: false, why: "empty" };
  if (raw.length > MAX_FRAGMENT) return { ok: false, why: "too long" };
  if (!raw.startsWith("v1.")) return { ok: false, why: "version" };
  const bytes = unb64(raw.slice(3));
  if (!bytes || bytes.length === 0) return { ok: false, why: "encoding" };
  let json: string;
  try {
    // inflate into a buffer one byte over the cap: a bomb stops there, not after it has filled memory
    const out = inflateSync(bytes, { out: new Uint8Array(MAX_JSON + 1) });
    if (out.length > MAX_JSON) return { ok: false, why: "size" };
    json = strFromU8(out);
  } catch { return { ok: false, why: "encoding" }; }
  let o: unknown;
  try { o = JSON.parse(json); } catch { return { ok: false, why: "json" }; }
  if (!isObj(o)) return { ok: false, why: "json" };
  const lat = num(o.la, 90), lon = num(o.lo, 180);
  if (lat === null || lon === null) return { ok: false, why: "place" };
  const name = text(o.n, SPOT_LINK_LIMITS.name);
  if (name === null || /[\n\t]/.test(name)) return { ok: false, why: name === null && typeof o.n === "string" && chars(o.n) > SPOT_LINK_LIMITS.name ? "name" : "text" };
  const note = text(o.a, SPOT_LINK_LIMITS.note);
  if (note === null) return { ok: false, why: typeof o.a === "string" && chars(o.a) > SPOT_LINK_LIMITS.note ? "note" : "text" };
  const date = o.d === undefined ? "" : o.d;
  if (typeof date !== "string" || (date !== "" && !isDay(date))) return { ok: false, why: "date" };
  let spot: { -readonly [K in keyof SharedSpot]: SharedSpot[K] } = { lat, lon, name: name.trim(), note: note.trim(), date, visits: [] };
  if (o.p !== undefined) {
    const p = o.p;
    const pla = Array.isArray(p) && p.length === 2 ? num(p[0], 90) : null, plo = Array.isArray(p) && p.length === 2 ? num(p[1], 180) : null;
    if (pla === null || plo === null) return { ok: false, why: "place" };
    spot = { ...spot, parking: { lat: pla, lon: plo } };
  }
  if (o.w !== undefined) {
    const w = o.w;
    if (!Array.isArray(w) || w.length !== 3) return { ok: false, why: "water" };
    const [i, wn, st] = w as unknown[];
    const wname = text(wn, SPOT_LINK_LIMITS.name);
    if (typeof i !== "string" || (i !== "" && !itemOk(i)) || wname === null || /[\n\t]/.test(wname) || typeof st !== "string" || (st !== "" && !STATION.test(st))) return { ok: false, why: "water" };
    spot = { ...spot, ...(i ? { item: i } : {}), ...(wname.trim() ? { waterName: wname.trim() } : {}), ...(st ? { station: st } : {}) };
  }
  if (spot.station && o.s === 1) spot = { ...spot, smallWater: true };
  if (o.v !== undefined) {
    if (!Array.isArray(o.v) || o.v.length > SPOT_LINK_LIMITS.visits) return { ok: false, why: "visits" };
    const visits: SharedVisit[] = [];
    for (const v of o.v as unknown[]) {
      if (!Array.isArray(v) || v.length !== 4) return { ok: false, why: "visits" };
      const t = num(v[0], 4.1e9), r = num(v[1], 5), c = num(v[2], 5), n = text(v[3], SPOT_LINK_LIMITS.visitNote);
      // a time between 2000 and 2100; a rating or clarity 0 (none) or 1-5, whole
      if (t === null || !Number.isInteger(t) || t < 946684800 || r === null || !Number.isInteger(r) || r < 0 || c === null || !Number.isInteger(c) || c < 0 || n === null) return { ok: false, why: "visits" };
      visits.push({ at: t * 1000, rating: r || null, clarity: c || null, notes: n.trim() });
    }
    spot = { ...spot, visits };
  }
  return { ok: true, spot };
}

/** "2026-12-14" as "14 Dec 2026" (plain, no weekday); "" for no day. */
export function spotLinkDay(date: string): string {
  if (!isIsoDay(date)) return "";
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${d} ${monthAbbr(m - 1)} ${y}`;
}

/** A visit's day as a reader sees it, on the app's one B.C. clock (`localDate`: UTC-8 in the winters before March 2026): "14 Dec 2026". */
export const spotLinkVisitDay = (at: number): string => spotLinkDay(localDate(at));

/** (T2118) A visit's stars, clarity and note as both readers list them, after its day; `stars`: how the reader draws them. */
export const spotLinkVisit = (v: SharedVisit, stars: (n: number) => string): string =>
  [spotLinkVisitDay(v.at), v.rating ? stars(v.rating) : "", v.clarity ? clarityText(v.clarity) : "", v.notes].filter(Boolean).join(" · ");

/** A place as a reader sees it: "49.38120, -121.94450" (the same five decimals the link holds). */
export const spotLinkPlace = (s: Pick<SharedSpot, "lat" | "lon">): string => `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`;

/**
 * THE WORDS of the link's two readers: the site's `/spot/` page and the app's "Add this spot?" sheet (plain, short, for a reader
 * with English as a second language). Whole strings, pinned by `spotLink.test.ts`.
 */
export const SPOT_LINK_WORDS = {
  /** the sheet's question (owner 2026-12-14) and its two buttons */
  ask: "Add this spot to your spots?",
  add: "Add spot",
  later: "Not now",
  /** closes the error line */
  ok: "OK",
  /** the spot has no name */
  noName: "Spot with no name",
  /** labels over the place, the note and the day */
  placeLabel: "Place",
  noteLabel: "Note",
  waterLabel: "Water",
  dayLabel: "Made on",
  parkingLabel: "Parking",
  /** under the facts: what the link does not carry */
  notCarried: "Photos are not in the link.",
  /** the page's heading and its lines */
  pageTitle: "A spot shared with you",
  pageTab: "A shared spot",
  openMap: "See this place on the map",
  hasApp: "Have the app? Open this link on your phone. The app will ask if you want to add the spot.",
  getApp: "Get the app",
  getAppLead: "The app keeps your spots on your phone and shows the water's rules and flow.",
  privacy: "The spot is in the link. We do not keep it. If you open it on our map, our server sees the area so it can draw the map.",
  noScript: "This page needs JavaScript to show the spot.",
  /** a link that cannot be read */
  bad: "This link does not show a spot. It may be cut short or changed. Ask the sender to share the spot again.",
  /** the app: the spot is saved */
  added: "Spot added",
  /** the app: a spot with this name at this place is already saved */
  already: "You already have a spot with this name at this place.",
  addAnyway: "Add anyway",
  /** the app: the spot could not be saved (nothing was added) */
  addFailed: "The spot could not be saved. Please try again.",
  /** the sharer's choice (N visits) and what it sends */
  includeVisits: (n: number): string => `Include my visits (${n})`,
  includeVisitsDetail: "Sends the day, stars, water clarity and notes of each visit. Photos are never sent.",
  shareTitle: "Share this spot",
  shareSend: "Share",
  shareCancel: "Cancel",
  /** the link with the visits is long: said plainly, the sharer may send the spot without them */
  tooLong: "This link is too long to send with the visits. You can share the spot without them.",
  shareWithout: "Share without visits",
  /** the page and the sheet: the visits in a link */
  visitsHeading: (n: number): string => `Visits (${n})`,
  visitsMore: (n: number): string => `and ${n} more`,
  visitsApp: "The app fills in the flow and weather for these days again.",
} as const;
