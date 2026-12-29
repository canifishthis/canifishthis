/**
 * (T1458, owner 2026-12-08 "B: its own step") ONE UNITS CHOICE FOR THE WHOLE APP: Metric (m, cm, km, °C) or Imperial (ft,
 * in, mi, °F). Chosen once at first open (its own step after "I understand"), changed later in More > Settings > Display
 * ("Units", which replaced T1397's "Depth units"). A reader who skips keeps Metric. Kept on the device in the store the
 * Depth units choice used, so an older "feet" reads as Imperial and "metres" as Metric (the migration is `parseUnits`).
 *
 * TWO KINDS OF NUMBER (owner 2026-12-08, size limits "cm, inches in brackets"):
 *   - a LEGAL number (a size limit, a hook gap, a weight, a speed limit, a "within 100 m" in the regulations) stays as
 *     the regulations print it, never rounded, and under Imperial gets the imperial figure in brackets after it:
 *     "50 cm (19.7 in)" (`withImperial`, `imperialLine`, `imperialDeep`);
 *   - any OTHER number (depth, weather, a water's length or temperature) is written in the chosen unit alone.
 * Conversions and words are here and nowhere else (rules 24-25).
 */
import type { DepthUnit } from "./depthUnits";
import type { Line, Run } from "./regs/line";

export type Units = "metric" | "imperial";
/** km² in a square mile */
export const SQ_MILE_KM2 = 2.589988;
export const DEFAULT_UNITS: Units = "metric";

/** The saved text: "metric" | "imperial"; the older Depth units "feet" is Imperial, "metres" Metric; absent or unknown: Metric. */
export function parseUnits(saved: string | null | undefined): Units {
  const s = (saved ?? "").trim();
  return s === "imperial" || s === "feet" ? "imperial" : DEFAULT_UNITS;
}

/** The depth unit the choice writes every depth in (T1397's one-unit depths). */
export const depthUnitOf = (u: Units): DepthUnit => (u === "imperial" ? "feet" : "metres");

/** The Settings row and the first-open step: plain words for a reader with English as a second language. */
export const UNITS_WORDS = {
  label: "Units",
  hint: "Show depth, fish size and weather in metric or in imperial units.",
  choices: { metric: "Metric: m, cm, km, °C", imperial: "Imperial: ft, in, mi, °F" },
  step: {
    title: "Choose your units",
    lead: "Step 2 of 2. Metric is already chosen.",
    later: "You can change this later in More > Settings.",
    done: "Continue",
  },
} as const satisfies {
  readonly label: string; readonly hint: string; readonly choices: Readonly<Record<Units, string>>;
  readonly step: { readonly title: string; readonly lead: string; readonly later: string; readonly done: string };
};

// ---- the conversions (exact factors) ---------------------------------------------------------------------------------

const CM_PER_IN = 2.54;
const M_PER_FT = 0.3048;
const KM_PER_MI = 1.609344;
const KG_PER_LB = 0.45359237;

const round = (v: number, places: number): string => String(Math.round(v * 10 ** places) / 10 ** places);

const tenth = (v: number): string => { const s = v.toFixed(1); return s === "-0.0" ? "0.0" : s; };

/** °C as °F, whole. */
export const fahrenheitOf = (c: number): number => Math.round(c * 9 / 5 + 32);

/** An air temperature: "14°C" / "57°F". */
export const airText = (c: number, u: Units): string => (u === "imperial" ? `${fahrenheitOf(c)}°F` : `${Math.round(c)}°C`);
/** A water temperature, as the Facts tiles say it: "15 °C" / "59 °F". */
export const waterTempText = (c: number, u: Units): string => (u === "imperial" ? `${fahrenheitOf(c)} °F` : `${Math.round(c)} °C`);
/** A gauge's own water temperature, to a tenth: "4.1 °C" / "39.4 °F" (T1855); (T2126) never "-0.0". */
export const gaugeTempText = (c: number, u: Units): string => (u === "imperial" ? `${tenth(c * 9 / 5 + 32)} °F` : `${tenth(c)} °C`);
/** A wind speed: "8 km/h" / "5 mph". */
export const windText = (kmh: number, u: Units): string => (u === "imperial" ? `${Math.round(kmh / KM_PER_MI)} mph` : `${Math.round(kmh)} km/h`);
/** A fish's weight: "250 g", "4 g", "0.8 g" as "under 1 g" / "1.8 lb", "8 oz", "0.5 oz", "under 0.1 oz" (T200). */
export function fishWeightText(g: number, u: Units): string {
  if (u === "metric") return g >= 20 ? `${Math.round(g / 10) * 10} g` : g >= 1 ? `${Math.round(g)} g` : "under 1 g";
  const lb = g / 1000 / KG_PER_LB, oz = lb * 16;
  return Math.round(oz) >= 16 ? `${round(lb, 1)} lb` : oz >= 4 ? `${Math.round(oz)} oz` : oz >= 0.1 ? `${round(oz, 1)} oz` : "under 0.1 oz";
}
/** Rain: "2.5 mm" (one decimal) / "0.1 in" (two decimals). */
export const rainText = (mm: number, u: Units): string => (u === "imperial" ? `${round(mm / 10 / CM_PER_IN, 2)} in` : `${round(mm, 1)} mm`);
/** A length in km, the figure only: one decimal under 10, whole above, in km or miles ("7.9" / "4.9"). */
export const kmFigure = (km: number, u: Units): string => {
  const v = u === "imperial" ? km / KM_PER_MI : km;
  return v < 10 ? round(v, 1) : String(Math.round(v));
};
/** A weather table's three converted rows (a visit's week and hours). */
export type WeatherMeasure = "air" | "rain" | "wind";
/** A table cell's figure, without its mark (the row says it): air and wind whole, rain one decimal (mm) or two (in); "" = none. */
export function weatherCell(m: WeatherMeasure, v: number | null | undefined, u: Units): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  const imp = u === "imperial";
  switch (m) {
    case "air": return String(imp ? fahrenheitOf(v) : Math.round(v));
    case "wind": return String(Math.round(imp ? v / KM_PER_MI : v));
    case "rain": return imp ? round(v / 10 / CM_PER_IN, 2) : round(v, 1);
  }
}
/** The mark a weather row or tile is written in: "°C" / "°F", "mm" / "in", "km/h" / "mph". */
export const weatherMark = (m: WeatherMeasure, u: Units): string =>
  u === "imperial" ? { air: "°F", rain: "in", wind: "mph" }[m] : { air: "°C", rain: "mm", wind: "km/h" }[m];

/** The short mark of a long distance: "km" / "mi". */
export const kmMark = (u: Units): string => (u === "imperial" ? "mi" : "km");

// ---- legal numbers: the printed number first, the imperial figure in brackets ----------------------------------------

/** Each metric unit a legal number is printed in, longest first, and its imperial figure. */
const BRACKET: readonly (readonly [string, (v: number) => string])[] = [
  ["km/h", (v) => `${round(v / KM_PER_MI, 0)} mph`],
  ["km", (v) => `${round(v / KM_PER_MI, 1)} mi`],
  ["cm", (v) => `${round(v / CM_PER_IN, 1)} in`],
  ["mm", (v) => `${round(v / 10 / CM_PER_IN, 2)} in`],
  ["kg", (v) => `${round(v / KG_PER_LB, 1)} lb`],
  ["m", (v) => `${round(v / M_PER_FT, 0)} ft`],
];
const NUM = String.raw`\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?`;
// a number, or a range of two ("30–50", "36 to 44"), a space (or the no-break space `nbsp()` puts there) or none, the unit; not a longer word
// ("min", "metres"), not m² / m³ / m/s, and not where the brackets are already written
const LEGAL = new RegExp(String.raw`(${NUM})(?:(?:\s?[–-]\s?| to )(${NUM}))?([  ]?)(${BRACKET.map(([u]) => u.replace("/", "\\/")).join("|")})(?![\p{L}\p{N}²³/])(?! ?\(\d)`, "gu");
/** (T2016) DFO also prints a unit with no space ("15mm", "200m"): a size only where the number starts a word, never inside an id or a link. */
const IN_A_WORD = /[\p{L}\p{N}_./:#=?&%|@+-]$/u;
const IN_AN_ID = /^[-_][\p{L}\p{N}]/u;
const numOf = (s: string): number => Number(s.replace(/,/g, ""));

/** Every legal number in a sentence with its imperial figure after it: "over 50 cm" → "over 50 cm (19.7 in)". Metric: as is. */
export function withImperial(text: string, u: Units): string {
  if (u !== "imperial") return text;
  return text.replace(LEGAL, (all: string, a: string, b: string | undefined, space: string, unit: string, at: number) => {
    if (!space && (IN_A_WORD.test(text.charAt(at - 1)) || IN_AN_ID.test(text.slice(at + all.length)))) return all;
    const to = BRACKET.find(([k]) => k === unit)![1];
    const said = b === undefined ? to(numOf(a)) : `${to(numOf(a)).split(" ")[0]}–${to(numOf(b))}`;
    return `${all} (${said})`;
  });
}

const RUN_KINDS = new Set(["text", "num", "term", "book", "link", "web"]);
const isRun = (v: unknown): v is Run => !!v && typeof v === "object" && RUN_KINDS.has((v as { t?: unknown }).t as string);

/** A regulations `Line` with its legal numbers bracketed; a number set big ("50") in its own run is read with the unit after it. */
export function imperialLine(line: Line, u: Units): Line {
  if (u !== "imperial") return line;
  return line.map((r, i) => {
    if (r.t === "text" || r.t === "link") {
      const prev = line[i - 1];
      if (r.t === "text" && prev?.t === "num") {
        const both = withImperial(prev.s + r.s, u);
        return both.startsWith(prev.s) ? { ...r, s: both.slice(prev.s.length) } : r;
      }
      return { ...r, s: withImperial(r.s, u) };
    }
    return r;
  });
}

/**
 * A view model (a Regulations page, a salmon card, a sheet) with every legal number in it bracketed: strings, Lines,
 * arrays and plain objects are walked; anything else (a function, a Map, a Date) is kept as it is. Metric: the same object.
 */
export function imperialDeep<T>(v: T, u: Units): T {
  if (u !== "imperial") return v;
  const walk = (x: unknown): unknown => {
    if (typeof x === "string") return withImperial(x, u);
    if (Array.isArray(x)) return x.length && x.every(isRun) ? imperialLine(x as Line, u) : x.map(walk);
    if (x && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype) {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(x)) out[k] = walk(val);
      return out;
    }
    return x;
  };
  return walk(v) as T;
}
