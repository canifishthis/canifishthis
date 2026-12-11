/**
 * (T1315) THE ADD FLOW, PURE: the typed coordinates, the three steps, and the distance a saved spot is from the phone.
 * No React, no words but core's (`ADD_COORD_WORDS`): the page asks these and draws what they answer.
 */
import { linkCandidate, plusCandidate, utmCandidate } from "./coordinates";
import { nearBC } from "./nearBc";
import { distanceKm, type LatLon } from "./searchGeometry";

// -------------------------------------------------------------------------------------------------------- coordinates

export const ADD_COORD_WORDS = {
  empty: "Type the coordinates, like 49.0975, -121.9671 or 49°5.85'N 121°58.03'W.",
  unreadable: "The app cannot read those coordinates. Try 49.0975, -121.9671 or 49°5.85'N 121°58.03'W.",
  needTwo: "A point needs a latitude and a longitude. Give two numbers, or two sets of degrees and minutes.",
  badMinutes: "Minutes must be 0 or more, and less than 60.",
  wholeDegrees: "With minutes, the degrees are a whole number (49°5.85').",
  wholeMinutes: "With seconds, the minutes are a whole number (49°5'51\").",
  badSeconds: "Seconds must be 0 or more, and less than 60.",
  /** a letter or mark that is none of digits, N S E W, a minus, a point, ° ' " */
  badCharacter: (c: string) => `The app cannot read "${c}" in the coordinates. Use digits, N, S, E or W, a minus sign, a point, and the ° ' " marks.`,
  /** a comma between digits and no point anywhere: a decimal comma or a separator, and neither reading gave a point */
  commaAmbiguous: "The app cannot tell if this comma is a decimal or a gap between two numbers. Use a point for decimals (49.0975, -121.9671).",
  badLat: "Latitude must be from -90 to 90.",
  badLon: "Longitude must be from -180 to 180.",
  letters: "Give one latitude (N or S) and one longitude (E or W).",
  signClash: "Use a minus sign or a letter, not both.",
  /** B.C. is west of Greenwich: a longitude written without W or a minus is not guessed at */
  westless: "Longitude in British Columbia is west. Write it with a minus (-121.9671) or with W (121.9671 W).",
  outside: "That point is outside British Columbia. This app only covers B.C. waters.",
} as const;

export type CoordsResult = { ok: true; point: LatLon } | { ok: false; why: string };

const refuse = (why: string): CoordsResult => ({ ok: false, why });
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** One part of the typed text (a latitude or a longitude): its numbers, and its hemisphere letter if it has one. */
interface Part { nums: string[]; letter: "N" | "S" | "E" | "W" | null }

function partOf(tokens: readonly string[]): Part | null {
  const letters = tokens.filter((t) => /^[NSEW]$/.test(t));
  const nums = tokens.filter((t) => !/^[NSEW]$/.test(t));
  if (letters.length > 1 || nums.length < 1 || nums.length > 3) return null;
  return { nums, letter: (letters[0] as Part["letter"]) ?? null };
}

/** A part as a signed number of degrees; null with a reason when its minutes or sign are wrong. */
function degrees(p: Part): number | string {
  const first = p.nums[0]!;
  const neg = first.startsWith("-");
  const lead = Math.abs(Number(first));
  let deg = lead;
  if (p.nums.length >= 2) {
    if (!/^[-+]?\d+$/.test(first)) return ADD_COORD_WORDS.wholeDegrees;
    const min = Number(p.nums[1]);
    if (p.nums[1]!.startsWith("-") || p.nums[1]!.startsWith("+") || !(min >= 0 && min < 60)) return ADD_COORD_WORDS.badMinutes;
    deg = lead + min / 60;
    if (p.nums.length === 3) {
      // degrees, minutes and seconds: the minutes are whole
      if (!/^\d+$/.test(p.nums[1]!)) return ADD_COORD_WORDS.wholeMinutes;
      const sec = Number(p.nums[2]);
      if (p.nums[2]!.startsWith("-") || p.nums[2]!.startsWith("+") || !(sec >= 0 && sec < 60)) return ADD_COORD_WORDS.badSeconds;
      deg += sec / 3600;
    }
  }
  const southWest = p.letter === "S" || p.letter === "W";
  if (neg && (p.letter === "N" || p.letter === "E")) return ADD_COORD_WORDS.signClash;
  return neg || southWest ? -deg : deg;
}

/**
 * THE POINT A READER TYPED. Decimal degrees ("49.0975, -121.9671", "49.0975 N 121.9671 W"), degrees and decimal
 * minutes ("49°5.85'N 121°58.03'W", "49 5.85 N, 121 58.03 W") or degrees, minutes and seconds ("49°5'51"N 121°58'2"W");
 * decimal commas where they are unambiguous ("49,0975 -121,9671": no point anywhere, a comma between digits, a space
 * between the two numbers); the Unicode minus. A minus sign or S / W makes a hemisphere negative; N / E
 * may stand before or after its numbers. Without letters the first part is the latitude. Refused, with words: nothing
 * typed, something unreadable, a part that is not a latitude and a longitude, minutes of 60 or more, out of range, a
 * longitude that is east or without a hemisphere in B.C. (never guessed), and any point outside B.C. and its margin.
 * A comma between digits with no point anywhere is read as a decimal comma first; if that reads nothing, as a separator;
 * if neither does, it is named as ambiguous. Also (T1482): a map link (Google Maps, Apple Maps, OpenStreetMap, `geo:`), UTM
 * ("10U 563000 5438000") and a full plus code ("84XW32WM+X5"), by `./coordinates.ts`; and a pair written longitude first
 * when only that order lands in B.C.
 */
export function parseCoordinates(text: string): CoordsResult {
  const raw = text.trim().replace(/[\u2212\u2012\u2013\u2014]/g, "-");
  if (raw === "") return refuse(ADD_COORD_WORDS.empty);
  // (T1482) a map link, UTM or a plus code: its own reader finds the point; the same checks follow
  const other = linkCandidate(raw) ?? utmCandidate(raw) ?? plusCandidate(raw);
  if (other) {
    if ("why" in other) return refuse(other.why);
    const as = place(other.lat, other.lon, true);
    if (as.ok) return as;
    const swapped = place(other.lon, other.lat, true);
    return swapped.ok ? swapped : as;
  }
  if (!raw.includes(".") && /\d,\d/.test(raw)) {
    const decimal = parseText(raw.replace(/(\d),(\d)/g, "$1.$2"));
    if (decimal.ok) return decimal;
    const separator = parseText(raw);
    if (separator.ok) return separator;
    // the decimal reading got as far as a latitude and a longitude and was refused for what they are (west, out of range,
    // outside B.C.): say that; only a reading that makes no point either way is "ambiguous"
    const structural: readonly string[] = [ADD_COORD_WORDS.unreadable, ADD_COORD_WORDS.needTwo, ADD_COORD_WORDS.letters];
    return structural.includes(decimal.why) ? refuse(ADD_COORD_WORDS.commaAmbiguous) : decimal;
  }
  return parseText(raw);
}

function parseText(raw: string): CoordsResult {
  // degree, minute and second marks are only separators; whatever is left once every number and letter is taken out must
  // be spaces and commas, else it is not coordinates ("49.", "--5", "49.1x")
  const clean = raw.replace(/[°º˚'’‘′"”“″]/g, " ").replace(/;/g, ",").toUpperCase();
  const TOKEN = /[NSEW]|[-+]?\d+(?:\.\d+)?/g;
  const left = clean.replace(TOKEN, " ").match(/[^\s,]/);
  if (left) return refuse(/[-+.]/.test(left[0]) ? ADD_COORD_WORDS.unreadable : ADD_COORD_WORDS.badCharacter(left[0]));
  const tokens = clean.match(TOKEN) ?? [];
  if (tokens.length === 0) return refuse(ADD_COORD_WORDS.unreadable);

  let groups: string[][];
  const comma = clean.split(",").map((c) => c.trim()).filter((c) => c !== "");
  if (comma.length === 2) {
    groups = comma.map((c) => c.match(TOKEN) ?? []);
  } else if (comma.length > 2) {
    return refuse(ADD_COORD_WORDS.needTwo);
  } else {
    const letters = tokens.filter((t) => /^[NSEW]$/.test(t));
    if (letters.length === 2) {
      // a letter first ("N49.1 W121.9") opens a part; a letter last ("49.1 N 121.9 W") closes it
      const i = tokens.findIndex((t) => /^[NSEW]$/.test(t));
      const prefix = i === 0;
      const cut = prefix ? tokens.findIndex((t, k) => k > 0 && /^[NSEW]$/.test(t)) : i + 1;
      groups = [tokens.slice(0, cut), tokens.slice(cut)];
    } else if (letters.length === 0) {
      const nums = tokens.length;
      if (nums !== 2 && nums !== 4 && nums !== 6) return refuse(ADD_COORD_WORDS.needTwo);
      groups = [tokens.slice(0, nums / 2), tokens.slice(nums / 2)];
    } else {
      return refuse(ADD_COORD_WORDS.letters);
    }
  }
  const parts = groups.map(partOf);
  if (parts.length !== 2 || parts.some((p) => p === null)) return refuse(ADD_COORD_WORDS.needTwo);
  let [a, b] = parts as [Part, Part];
  const lettered = a.letter !== null || b.letter !== null;
  if (lettered) {
    const isLat = (p: Part) => p.letter === "N" || p.letter === "S";
    const isLon = (p: Part) => p.letter === "E" || p.letter === "W";
    if (a.letter === null || b.letter === null) return refuse(ADD_COORD_WORDS.letters);
    if (isLon(a) && isLat(b)) [a, b] = [b, a];
    else if (!(isLat(a) && isLon(b))) return refuse(ADD_COORD_WORDS.letters);
  }
  const lat = degrees(a), lon = degrees(b);
  if (typeof lat === "string") return refuse(lat);
  if (typeof lon === "string") return refuse(lon);
  const asWritten = place(lat, lon, lettered || b.nums[0]!.startsWith("-"));
  if (asWritten.ok || lettered) return asWritten;
  // (T1482) no letters: the pair may be written longitude first ("-121.9, 49.0"); it is read so only when that order lands in
  // B.C. and the one written does not
  const swapped = place(lon, lat, a.nums[0]!.startsWith("-"));
  return swapped.ok ? swapped : asWritten;
}

/** A latitude and a longitude, checked: in range, west when no sign or letter said so, and in B.C. */
function place(lat: number, lon: number, signed: boolean): CoordsResult {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90) return refuse(ADD_COORD_WORDS.badLat);
  if (!Number.isFinite(lon) || Math.abs(lon) > 180) return refuse(ADD_COORD_WORDS.badLon);
  // a longitude with neither a minus nor a letter, and east of Greenwich: B.C. is west, so it is asked about, not guessed
  if (!signed && lon > 0) return refuse(ADD_COORD_WORDS.westless);
  const point = { lat: round6(lat), lon: round6(lon) };
  return nearBC(point) ? { ok: true, point } : refuse(ADD_COORD_WORDS.outside);
}

// --------------------------------------------------------------------------------------------------------------- steps

/** 1 Where · 2 The spot · 3 This visit. */
export type AddStep = 1 | 2 | 3;

/**
 * Where the page is: its step, the saved spot it adds a visit to (null: a new spot), and whether that spot was picked on
 * step 1 (`picked`: back goes to step 1) or came with the route (a spot's page: back leaves to it).
 */
export interface AddNav { step: AddStep; visitOf: string | null; picked: boolean }

/**
 * WHERE THE PAGE OPENS: a visit to a saved spot at step 3; else step 1. A point already given (a long press) is still step 1:
 * the water near it is picked before step 2 (`useAddSpot` opens the map on the point), as adding a spot always asked.
 */
export function addStart(o: { visitOf: string | null }): AddNav {
  return o.visitOf !== null ? { step: 3, visitOf: o.visitOf, picked: false }
    : { step: 1, visitOf: null, picked: false };
}

/** One step on; the last stays. */
export const addNext = (n: AddNav): AddNav => ({ ...n, step: n.step === 1 ? 2 : 3 });

/**
 * ONE BACK: the step before; a visit picked on step 1 goes back to step 1; null when there is none to go to and back
 * LEAVES (step 1, and a visit that came with the route, which returns to where it came from: the spot's page).
 */
export function addBack(n: AddNav): AddNav | null {
  if (n.visitOf !== null) return n.picked ? { step: 1, visitOf: null, picked: false } : null;
  if (n.step === 1) return null;
  return { ...n, step: n.step === 3 ? 2 : 1 };
}

/** The top-left word: Cancel on step 1 (the picture), Back on 2 and 3 (a visit from a spot's page too: it returns there). */
export const addBackIsCancel = (n: AddNav): boolean => n.step === 1 && n.visitOf === null;

// ---------------------------------------------------------------------------------------------------------- distances

/** "40 m" under a kilometre (to 10 m), "1.2 km" under ten, "14 km" above. */
export function distanceText(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km < 10 ? (Math.round(km * 10) / 10).toString() : Math.round(km).toString()} km`;
}

/**
 * THE SAVED SPOTS, NEAREST FIRST, when the phone has said where it is; else in the order given, with no distance (never
 * a guess).
 */
export function nearestFirst<T extends LatLon>(spots: readonly T[], here: LatLon | null): { spot: T; km: number | null }[] {
  const rows = spots.map((spot) => ({ spot, km: here === null ? null : distanceKm(here, spot) }));
  return here === null ? rows : [...rows].sort((a, b) => a.km! - b.km!);
}
