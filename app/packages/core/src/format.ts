/**
 * How the app writes a quantity. One home, because two screens had already disagreed.
 *
 * The Layers sheet rendered "60,648 reaches" through a local helper while the search header
 * rendered "19699 named waters" with a bare interpolation — the same kind of figure, on two
 * screens, formatted two ways. That is rule 23 one layer below where it usually gets
 * applied: not a second vocabulary for an outcome, a second convention for a number.
 *
 * `count` takes `undefined` and returns `undefined` on purpose. A count the app does not have
 * yet must render as NOTHING, never as "0" — "we have not asked" and "we asked and there
 * are none" are different claims, and only one of them is safe to show.
 */
import { grouped } from "./grouped";

/** `count(60648, "reaches")` -> "60,648 reaches". Undefined in, undefined out. */
export function count(n: number | null | undefined, word: string): string | undefined {
  return n === null || n === undefined ? undefined : `${grouped(n)} ${word}`;
}

/** `plural(1, "stretch", "stretches")` -> "1 stretch". */
export function plural(n: number, one: string, many: string): string {
  return `${grouped(n)} ${n === 1 ? one : many}`;
}

/** A km as the cards say it: "16.1", "1,375", "0.4" (the data's 0.1 km steps). */
export const kmText = (km: number): string => grouped(Math.round(km * 10) / 10);

/** A byte (0-255) as two lowercase hex digits: `hex2(10)` -> "0a". */
export function hex2(n: number): string {
  return n.toString(16).padStart(2, "0");
}

/** The first letter in capitals: `capFirst("lake")` -> "Lake". Empty stays empty. */
export const capFirst = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Parts joined with " · ", the empty ones left out; "" when none is left. `dotted(["43 m", null, "2019"])` -> "43 m · 2019". */
export const dotted = (parts: readonly (string | null | undefined | false)[]): string =>
  parts.filter((x): x is string => typeof x === "string" && x.length > 0).join(" · ");
