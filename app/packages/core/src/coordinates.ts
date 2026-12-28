/**
 * (T1482) THE OTHER WAYS A POINT IS WRITTEN: a map link, UTM and a plus code. Pure: each reader answers a latitude and a
 * longitude as the text gives them, or a plain reason, or null when the text is not that format at all. The range and B.C.
 * checks stay with `parseCoordinates` (`./addSpot.ts`): one path for every format (W46).
 */

export type Candidate = { readonly lat: number; readonly lon: number } | { readonly why: string };

export const FORMAT_WORDS = {
  /** a map link with no point in it (a short link: the app cannot open it) */
  linkNoPoint: "This link has no coordinates in it. Open it in the map app, then copy the coordinates.",
  /** a plus code with only its last part ("6345+Q2"): it needs a town to say where it is */
  plusShort: "This plus code needs its town to say where it is. Copy the whole code, like 84VW6345+Q2.",
  /** UTM with a zone, easting or northing that cannot be on the earth */
  utmBad: "The app cannot read these UTM numbers. Write the zone, then the easting and the northing, like 10U 563000 5438000.",
} as const;

const num = "-?\\d+(?:\\.\\d+)?";
/** Longest text read: a point never needs more, and a short text keeps every pattern below cheap. */
const MAX_TEXT = 300;
/** Every run of white space is one space, once, before any pattern runs: no pattern below repeats a white-space class beside another. */
const squash = (text: string) => text.slice(0, MAX_TEXT).replace(/\s+/g, " ").trim();
const pair = (a: string, b: string) => new RegExp(`${a} ?(${num})(?: ?, ?| )(${num})${b}`, "i");

/** The `!3d<lat>!4d<lon>` pin of a Google place link, anywhere in the text. Linear: indexOf, then a number read of bounded length. */
function bangPoint(text: string): { lat: number; lon: number } | null {
  const numAt = /^-?\d{1,3}(?:\.\d{1,15})?/;
  for (let i = text.indexOf("!3d"); i >= 0; i = text.indexOf("!3d", i + 3)) {
    const a = numAt.exec(text.slice(i + 3, i + 3 + 25))?.[0];
    if (a === undefined) continue;
    const j = i + 3 + a.length;
    if (!text.startsWith("!4d", j)) continue;
    const b = numAt.exec(text.slice(j + 3, j + 3 + 25))?.[0];
    if (b !== undefined) return { lat: Number(a), lon: Number(b) };
  }
  return null;
}

/** The longest trip link read for its end: many stops, and still cheap. */
const MAX_TRIP = 2000;

/**
 * (T1702) WHERE A DIRECTIONS LINK ENDS: `daddr=` / `destination=`, the last stop of `/maps/dir/a/b/`, or of `route=a;b`. Refused in words when the
 * link is a trip whose end is a name; null when it is no trip.
 */
function tripEnd(full: string): Candidate | null {
  const t = full.slice(0, MAX_TRIP).replace(/%3B/gi, ";");
  const stops = /\/dir\/([^?#@]*)/i.exec(t)?.[1]?.split("/").filter((s) => s.trim() !== "" && !/^(?:data=|am=)/.test(s));
  const last = /[?&](?:daddr|destination)=([^&#]*)/i.exec(t)?.[1] ?? /[?&]route=([^&#]*)/i.exec(t)?.[1]?.split(";").at(-1) ?? stops?.at(-1);
  if (last === undefined) return /[?&](?:saddr|origin)=/i.test(t) ? { why: FORMAT_WORDS.linkNoPoint } : null;
  const m = new RegExp(`^(${num})(?: ?, ?| )(${num})(?![\\d.])`).exec(squash(last));
  return m ? { lat: Number(m[1]), lon: Number(m[2]) } : { why: FORMAT_WORDS.linkNoPoint };
}

/** Google Maps, Apple Maps, OpenStreetMap and geo: links, found anywhere in the text. null: no link here. */
export function linkCandidate(text: string): Candidate | null {
  const isLink = /:\/\//.test(text) || /(^|\s)geo:/i.test(text);
  if (!isLink) return null;
  // the escapes a point's link holds: the comma, and the space as %20 or (T1702) as a plus
  const full = text.replace(/%2C/gi, ",").replace(/%20|\+/g, " ");
  // (T1702) a trip is asked for its end, never for its start nor the middle of the map it was seen on
  const end = tripEnd(full);
  if (end !== null) return end;
  // Google's own place data: !3d(lat)!4d(lon). It sits near the END of a long link, so it is found in the whole text, before
  // the cap, by a linear scan (indexOf) with one bounded number read: no backtracking.
  const bang = bangPoint(full);
  if (bang) return bang;
  const t = squash(full);
  const found =
    pair("/(?:place|search)/", "").exec(t)                                         // /place/49.09,-121.96  /search/49.09,+-121.96
    ?? pair("@", "").exec(t)                                                       // google.com/maps/@49.09,-121.96,15z
    ?? pair("(?:[?&](?:ll|q|query|coordinate)=)", "").exec(t)                      // ?q=  ?ll=  &q=
    ?? pair("(?:[?&](?:sll|center)=)", "").exec(t)                                 // what the map was centred on
    ?? pair("(?:^| )geo:", "").exec(t);                                          // geo:49.09,-121.96
  if (found) return { lat: Number(found[1]), lon: Number(found[2]) };
  const osm = /mlat=(-?\d+(?:\.\d+)?)&(?:amp;)?mlon=(-?\d+(?:\.\d+)?)/.exec(t) ?? /#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(t);
  if (osm) return { lat: Number(osm[1]), lon: Number(osm[2]) };
  return { why: FORMAT_WORDS.linkNoPoint };
}

// ------------------------------------------------------------------------------------------------------------- UTM

/** UTM zone, optional latitude band, easting, northing: "10U 563000 5438000", "UTM 10 563000mE 5438000mN". */
const UTM = /^(?:UTM ?)?(?:ZONE ?)?(\d{1,2})(?: ?([C-HJ-NP-X]))? (\d{5,7})(?:\.\d+)? ?(?:M?E)? (\d{6,8})(?:\.\d+)? ?(?:M?N)?$/i;

/** UTM (WGS 84) to degrees: the inverse transverse Mercator series (Krüger, to the 4th order: millimetres). */
export function utmToLatLon(zone: number, east: number, north: number, south: boolean): { lat: number; lon: number } {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996;
  const n = f / (2 - f);
  const A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const b = [n / 2 - (2 / 3) * n ** 2 + (37 / 96) * n ** 3 - n ** 4 / 360, n ** 2 / 48 + n ** 3 / 15 - (437 / 1440) * n ** 4,
             (17 / 480) * n ** 3 - (37 / 840) * n ** 4, (4397 / 161280) * n ** 4];
  const d = [2 * n - (2 / 3) * n ** 2 - 2 * n ** 3 + (116 / 45) * n ** 4, (7 / 3) * n ** 2 - (8 / 5) * n ** 3 - (227 / 45) * n ** 4,
             (56 / 15) * n ** 3 - (136 / 35) * n ** 4, (4279 / 630) * n ** 4];
  const xi = (north - (south ? 10_000_000 : 0)) / (k0 * A), eta = (east - 500_000) / (k0 * A);
  let xp = xi, ep = eta;
  b.forEach((bj, i) => {
    const j = i + 1;
    xp -= bj * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
    ep -= bj * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
  });
  const chi = Math.asin(Math.sin(xp) / Math.cosh(ep));
  let phi = chi;
  d.forEach((dj, i) => { phi += dj * Math.sin(2 * (i + 1) * chi); });
  const lam = Math.atan2(Math.sinh(ep), Math.cos(xp));
  return { lat: (phi * 180) / Math.PI, lon: (zone * 6 - 183) + (lam * 180) / Math.PI };
}

/** A UTM point. null: not UTM. */
export function utmCandidate(text: string): Candidate | null {
  const m = UTM.exec(squash(text).replace(/ ?, ?/g, " "));
  if (!m) return null;
  const zone = Number(m[1]), band = m[2]?.toUpperCase() ?? null;
  const east = Number(m[3]), north = Number(m[4]);
  if (zone < 1 || zone > 60 || east < 100_000 || east > 900_000 || north > 10_000_000) return { why: FORMAT_WORDS.utmBad };
  return utmToLatLon(zone, east, north, band !== null && band < "N");
}

// ------------------------------------------------------------------------------------------------------- plus codes

const PLUS_DIGITS = "23456789CFGHJMPQRVWX";
const FULL = /^([2-9CFGHJMPQRVWX]{8})\+([2-9CFGHJMPQRVWX]{2,})$/i;
const SHORT = /^[2-9CFGHJMPQRVWX]{4,6}\+[2-9CFGHJMPQRVWX]{0,}$/i;

/** A full plus code's centre ("84VW6345+Q2"): its pairs to 10 digits, then its 4 x 5 grid digits. */
export function decodePlusCode(code: string): { lat: number; lon: number } | null {
  const m = FULL.exec(code.trim());
  if (!m) return null;
  const digits = (m[1]! + m[2]!).toUpperCase();
  let lat = -90, lon = -180, size = 20;
  const pairs = Math.min(digits.length, 10);
  for (let i = 0; i < pairs; i += 2) {
    lat += PLUS_DIGITS.indexOf(digits[i]!) * size;
    lon += PLUS_DIGITS.indexOf(digits[i + 1] ?? "2") * size;
    if (i + 2 < pairs) size /= 20;
  }
  // the last pair is a cell of `size` degrees; the grid digits cut it into 5 rows and 4 columns each
  let h = size, w = size;
  for (let i = 10; i < digits.length; i++) {
    h /= 5; w /= 4;
    const g = PLUS_DIGITS.indexOf(digits[i]!);
    lat += Math.floor(g / 4) * h;
    lon += (g % 4) * w;
  }
  return { lat: lat + h / 2, lon: lon + w / 2 };
}

/** A plus code, with or without its town after it ("84VW6345+Q2 Harrison Mills"). null: not a plus code. */
export function plusCandidate(text: string): Candidate | null {
  const t = text.trim();
  const code = t.split(/\s+/)[0]!;
  if (!code.includes("+")) return null;
  const at = decodePlusCode(code);
  if (at) return at;
  return SHORT.test(code) ? { why: FORMAT_WORDS.plusShort } : null;
}
