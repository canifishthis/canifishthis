/**
 * (T1189) THE SENTENCE IS TRUE BY CONSTRUCTION, checked mechanically: every Now band x every band sequence x every
 * sure-run length 1..7 (488,275 weeks) is said, parsed back, and held to the six properties below. Zero violations.
 */
import { describe, expect, it } from "vitest";
import { FORECAST_ROW_DAYS, forecastSentence, type ForecastTile } from "./basinDays";
import { BAND_SHORT_ORDER } from "./standing";

const CHIPS = ["Now", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WORDS = BAND_SHORT_ORDER.map((_, i) => ["very low", "low", "normal", "high", "very high"][i]!);
const B = "(very low|low|normal|high|very high)", D = `(${CHIPS.slice(1).join("|")})`;
const tile = (day: number, band: number, state: ForecastTile["state"]): ForecastTile =>
  ({ day, chip: CHIPS[day]!, state, standing: BAND_SHORT_ORDER[band]!, percentile: 0.5 } as unknown as ForecastTile);
const dayOf = (chip: string) => CHIPS.indexOf(chip);
const bandOf = (w: string) => WORDS.indexOf(w);

function check(now: number, seq: readonly number[], n: number): string | null {
  const tiles = [tile(0, now, "now"), ...Array.from({ length: FORECAST_ROW_DAYS }, (_, i) =>
    i < n ? tile(i + 1, seq[i]!, "sure") : tile(i + 1, 2, "unsure"))];
  const raw = forecastSentence("N", tiles, true).replace(/^N: /, "");
  const pale = n < FORECAST_ROW_DAYS;                                 // (T2103) the days after the run are pale: always said, last
  if (raw.endsWith(", forecast unsure") !== pale) return `pale days not said: ${raw}`;
  const s = raw.replace(/, forecast unsure$/, "");
  const bounded = n < FORECAST_ROW_DAYS;
  const bad = (why: string) => `${why}: now=${now} seq=${seq.join("")} n=${n} -> ${s}`;
  let m = new RegExp(`^${B} (all week|until the end of ${D})$`).exec(s);
  if (m) {                                                           // HOLDS
    if (bandOf(m[1]!) !== now || seq.some((b) => b !== now)) return bad("HOLDS over a different band");
    if ((m[2] === "all week") === bounded) return bad("all week / through mismatch");
    if (m[3] && dayOf(m[3]) !== n) return bad("through names the wrong day");
    return null;
  }
  m = new RegExp(`^${B} now, (.*)$`).exec(s);
  if (!m || bandOf(m[1]!) !== now) return bad("unparsed");
  const rest = m[2]!;
  const range = new RegExp(`^then goes up and down between ${B} and ${B}( until the end of ${D})?$`).exec(rest);
  if (range) {                                                       // UP_AND_DOWN
    const lo = Math.min(...seq.slice(0, n)), hi = Math.max(...seq.slice(0, n));
    if (bandOf(range[1]!) !== lo || bandOf(range[2]!) !== hi || lo === hi) return bad("range is not min and max");
    if (bounded !== !!range[3] || (range[4] && dayOf(range[4]) !== n)) return bad("bound");
    return null;
  }
  const clauses = rest.split(", ");
  if (clauses.length > 3) return bad("more than three clauses");
  const covered = new Array<number>(n + 1).fill(0);
  let prevBand = now, firstDay = -1;
  const parsed = clauses.map((c) => new RegExp(`^${B} (from ${D}|on ${D})( until the end of ${D})?$`).exec(c));
  if (parsed.some((x) => !x)) return bad("unparsed clause");
  parsed.forEach((x, i) => {
    const band = bandOf(x![1]!), start = dayOf((x![3] ?? x![4])!);
    const last = i === parsed.length - 1;
    const nextStart = last ? n + 1 : dayOf((parsed[i + 1]![3] ?? parsed[i + 1]![4])!);
    const on = !!x![4];
    const end = on ? start + 1 : x![5] ? dayOf(x![5]!.replace(" until the end of ", "")) + 1 : nextStart;
    if (on && !last && nextStart !== start + 1) firstDay = -2;
    if (band === prevBand) firstDay = -3;
    prevBand = band;
    for (let d = start; d < end; d++) { covered[d] = (covered[d] ?? 0) + 1; if (seq[d - 1] !== band) firstDay = -4; }
    if (last && bounded && !(on || x![5])) firstDay = -5;
    if (last && !bounded && (on || x![5]) && start !== n) firstDay = -6;
  });
  if (firstDay < -1) return bad(`clause property ${firstDay}`);
  // Now's own run covers every day before the first clause, in Now's band
  const first = dayOf((parsed[0]![3] ?? parsed[0]![4])!);
  for (let d = 1; d < first; d++) { if (seq[d - 1] !== now) return bad("now run claims another band"); covered[d] = 1; }
  for (let d = 1; d <= n; d++) if (covered[d] !== 1) return bad(`day ${d} covered ${covered[d]} times`);
  return null;
}

/** (T1863) with a Now that may not start the week, the days say what they say after any Now, and Now's band is never named */
function checkNoStart(now: number, seq: readonly number[], n: number): string | null {
  const tiles = [tile(0, now, "now"), ...Array.from({ length: FORECAST_ROW_DAYS }, (_, i) =>
    i < n ? tile(i + 1, seq[i]!, "sure") : tile(i + 1, 2, "unsure"))];
  const raw = forecastSentence("N", tiles, false).replace(/^N: /, "");
  if (raw.endsWith(", forecast unsure") !== n < FORECAST_ROW_DAYS) return `pale days not said: ${raw}`;
  const s = raw.replace(/, forecast unsure$/, "");
  const bad = (why: string) => `${why}: now=${now} seq=${seq.join("")} n=${n} -> ${s}`;
  if (/now|then/.test(s)) return bad("names Now");
  const range = new RegExp(`^goes up and down between ${B} and ${B}( until the end of ${D})?$`).exec(s);
  const said = new Array<number>(n + 1).fill(-1);
  if (range) {
    if (bandOf(range[1]!) !== Math.min(...seq) || bandOf(range[2]!) !== Math.max(...seq)) return bad("range is not min and max");
    return (n < FORECAST_ROW_DAYS) === !!range[4] && (!range[4] || dayOf(range[4]) === n) ? null : bad("bound");
  }
  for (const c of s.split(", ")) {
    const x = new RegExp(`^${B} (?:from ${D}|on ${D})(?: until the end of ${D})?$`).exec(c);
    if (!x) return bad("unparsed clause");
    const start = dayOf((x[2] ?? x[3])!), end = x[3] ? start : x[4] ? dayOf(x[4]) : n;
    for (let d = start; d <= end; d++) said[d] = bandOf(x[1]!);
  }
  return said.slice(1).every((b, i) => b === seq[i]) ? null : bad("a day in another band");
}

describe("forecastSentence over every week", () => {
  it("is true by construction: 488,275 weeks, zero violations", () => {
    let total = 0;
    const violations: string[] = [];
    for (let n = 1; n <= FORECAST_ROW_DAYS; n++) {
      const seq = new Array<number>(n).fill(0);
      for (;;) {
        for (let now = 0; now < 5; now++) { total++; const v = check(now, seq, n) ?? checkNoStart(now, seq, n); if (v && violations.length < 10) violations.push(v); else if (v) violations.push(""); }
        let i = n - 1;
        while (i >= 0 && seq[i] === 4) seq[i--] = 0;
        if (i < 0) break;
        seq[i]!++;
      }
    }
    expect(total).toBe(488_275);
    expect(violations.filter(Boolean)).toEqual([]);
    expect(violations).toHaveLength(0);
  });
});
