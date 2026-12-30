// T225 port of pipeline/regs/dfo_salmon/typed.py (+ dates.py, and the slice of pipeline.regs.parsing.catalogue a
// DFO row can reach): one scraped row → its typed rules, as `CatalogueRule.model_dump(mode="json", exclude_defaults=
// True, by_alias=True)` would write them.
//
// THE VALIDATORS ARE PORTED TOO, as far as a DFO row can reach them: a rule the catalogue refuses raises, and a raise
// HOLDS THE WHOLE REGION ("the page did not parse (ValidationError: ...)") — that sentence lands in index.json, so the
// pydantic message is reproduced (its first 120 characters are what the feed keeps).
import { readDates, type DateCell } from "./dates";
import { reason as wordingReason, type Registry } from "./wording";
import { PyFloat } from "./pyjson";
import { findall, finditer, floatRepr, fullmatch, PyError, pyInt, pyRe, repr, rstrip, search, split, splitWs, strip, sub, translate } from "./py";

// ── the calendar (pipeline.common.calendar_spec) ─────────────────────────────────────────────────────────────────────
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const LAST_DAY = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DAYS_BEFORE = LAST_DAY.map((_, i) => LAST_DAY.slice(0, i).reduce((a, b) => a + b, 0));
export const dayIndex = (month: number, day: number): number => {
  if (month < 1 || month > 12) throw new PyError("ValueError", `calendar: month ${month} is not 1..12`);
  return DAYS_BEFORE[month - 1]! + day;
};
export const YEAR = 366;
export function monthDay(day: number): [number, number] {
  let m = 1;
  while (day > LAST_DAY[m - 1]!) {
    day -= LAST_DAY[m - 1]!;
    m += 1;
  }
  return [m, day];
}

// ── pydantic's error text (what `str(ValidationError)` prints) ──────────────────────────────────────────────────────
const PYD = "https://errors.pydantic.dev/2.13/v/";
const truncRepr = (s: string): string => (s.length > 50 ? `${s.slice(0, 25)}...${s.slice(-24)}` : s);
interface LineErr {
  loc: string | null;
  msg: string;
  type: string;
  input: string;
  inputType: string;
}
function validationError(model: string, errs: LineErr[]): PyError {
  const head = `${errs.length} validation error${errs.length > 1 ? "s" : ""} for ${model}`;
  const body = errs
    .map(
      (e) =>
        `${e.loc !== null ? e.loc + "\n" : ""}  ${e.msg} [type=${e.type}, input_value=${truncRepr(e.input)}, input_type=${e.inputType}]\n    For further information visit ${PYD}${e.type}`,
    )
    .join("\n");
  return new PyError("ValidationError", `${head}\n${body}`);
}
const valueError = (model: string, msg: string, input: string, loc: string | null = null): PyError =>
  validationError(model, [{ loc, msg: `Value error, ${msg}`, type: "value_error", input, inputType: "dict" }]);

// ── DateRange / Clock ────────────────────────────────────────────────────────────────────────────────────────────────
export interface DateRange {
  from_month: number;
  from_day: number;
  to_month: number;
  to_day: number;
}

function dateRange(fm: number, fd: number, tm: number, td: number): DateRange {
  const errs: LineErr[] = [];
  const field = (name: string, v: number, lo: number, hi: number) => {
    if (v < lo) errs.push({ loc: name, msg: `Input should be greater than or equal to ${lo}`, type: "greater_than_equal", input: String(v), inputType: "int" });
    else if (v > hi) errs.push({ loc: name, msg: `Input should be less than or equal to ${hi}`, type: "less_than_equal", input: String(v), inputType: "int" });
  };
  field("from_month", fm, 1, 12);
  field("from_day", fd, 1, 31);
  field("to_month", tm, 1, 12);
  field("to_day", td, 1, 31);
  if (errs.length) throw validationError("DateRange", errs);
  for (const [m, d, side] of [
    [fm, fd, "from"],
    [tm, td, "to"],
  ] as const)
    if (d > LAST_DAY[m - 1]!)
      throw valueError(
        "DateRange",
        `${side}: day ${d} does not exist in month ${m}`,
        `{'from_month': ${fm}, 'from_day': ${fd}, 'to_month': ${tm}, 'to_day': ${td}}`,
      );
  return { from_month: fm, from_day: fd, to_month: tm, to_day: td };
}

const CLOCK_AT = /^([01]\p{Nd}|2[0-3]):[0-5]\p{Nd}$/u;
interface Clock {
  at: string;
}
function clock(at: string): Clock {
  if (!CLOCK_AT.test(at))
    throw validationError("Clock", [
      { loc: "at", msg: "String should match pattern '^([01]\\d|2[0-3]):[0-5]\\d$'", type: "string_pattern_mismatch", input: repr(at), inputType: "str" },
    ]);
  return { at };
}

const RE_CLOCK = pyRe("(\\d{1,2}):(\\d{2})");
const RE_SOLAR = pyRe("(?:(one|an|\\d+)\\s*(hour|hours|minute|minutes|min)\\s*)?(before|after)?\\s*(sunrise|sunset)");

/** catalogue.parse_clock — a DFO time is always "HH:MM"; a solar time is not a `Clock` the feed can carry here */
function parseClock(text: string): Clock | { solar: string; offset_min?: number } | null {
  const t = splitWs(text || "").join(" ").toLowerCase().replace(/ hours/g, "");
  if (!t) return null;
  let m = fullmatch(RE_CLOCK, t);
  if (m) return clock(`${String(pyInt(m[1]!)).padStart(2, "0")}:${m[2]}`);
  m = fullmatch(RE_SOLAR, t);
  if (!m) return null;
  const [, n, unit, side, ev] = m;
  let mins = 0;
  if (n) {
    const v = n === "one" || n === "an" ? 1 : pyInt(n);
    mins = v * (unit!.startsWith("hour") ? 60 : 1);
    if (side === "before") mins = -mins;
  }
  return mins ? { solar: ev!, offset_min: mins } : { solar: ev! };
}

const MONTH_NO: Record<string, number> = Object.fromEntries(MONTHS.map((m, i) => [m.toLowerCase(), i + 1]));
function month(name: string): number | null {
  const n = strip(name).toLowerCase();
  return MONTH_NO[n.startsWith("sept") ? "sep" : n.slice(0, 3)] ?? null;
}
const RE_POINT_DAY = pyRe("([A-Za-z]+)\\.?\\s*(\\d{1,2})");
const RE_POINT_MONTH = pyRe("([A-Za-z]+)\\.?");
function point(text: string): [number, number | null] | null {
  const t = rstrip(strip(text), ","); // .strip().rstrip(",")
  let m = fullmatch(RE_POINT_DAY, t);
  if (m) {
    const mo = month(m[1]!);
    return mo ? [mo, pyInt(m[2]!)] : null;
  }
  m = fullmatch(RE_POINT_MONTH, t);
  if (m) {
    const mo = month(m[1]!);
    return mo ? [mo, null] : null;
  }
  return null;
}
const RE_RANGE_SEP = pyRe("\\s*(?:-|\\u2013|\\u2014|\\bto\\b)\\s*");
const RE_BARE_DAY2 = pyRe("(\\d{1,2})");

/** catalogue.parse_date_range */
export function parseDateRange(text: string): DateRange | null {
  const t = splitWs(text || "").join(" ");
  if (!t) return null;
  const parts = split(RE_RANGE_SEP, t, 1);
  const lo = point(parts[0]!);
  if (!lo) return null;
  if (parts.length === 1) {
    if (lo[1] !== null) return null;
    return dateRange(lo[0], 1, lo[0], LAST_DAY[lo[0] - 1]!);
  }
  let hi = point(parts[1]!);
  if (!hi) {
    const m = fullmatch(RE_BARE_DAY2, strip(parts[1]!));
    if (!m || lo[1] === null) return null;
    hi = [lo[0], pyInt(m[1]!)];
  }
  if (lo[1] === null || hi[1] === null) return null;
  return dateRange(lo[0], lo[1], hi[0], hi[1]);
}

// ── typed.py ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const SPECIES: Record<string, string[]> = {
  all: ["SA"],
  chinook: ["CH"],
  coho: ["CO"],
  sockeye: ["SK"],
  pink: ["PK"],
  chum: ["CM"],
  "sockeye, pink and chum": ["SK", "PK", "CM"],
  "sockeye, pink, chum": ["SK", "PK", "CM"],
  eulachon: ["EU"],
};
/** T229: the salmon codes; a row about any other fish ("All | No fishing for eulachon", Region 6 B(ii)) is never a
 * salmon rule — typed as an advisory whose review_reason starts OTHER_FISH: one that closes it ("No fishing for eulachon") is
 * the chain's closure line `o` (salmon.ts `closuresOn`, T770), never a gear line. */
const SALMON_CODES = new Set(["SA", "CH", "CO", "SK", "PK", "CM"]);
export const OTHER_FISH = "another fish, not salmon: ";
/** (T671 D2, typed.py) the advisory `review_reason` prefixes salmon.ts reads: a row DFO has not set, a gear permission */
export const TBD = "DFO has not set this row yet";
export const GEAR_PERMISSION = "a gear permission";
const RE_NO_FISHING_FOR = pyRe("\\bno\\s+fishing\\s+for\\s+([a-z]+)\\b", "i");
// (T320) a count in digits or words ("only two over 50 cm", archived pages)
const NUM = "(\\d+|one|two|three|four|five|six)";
const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const num = (s: string): number => NUM_WORDS[s.toLowerCase()] ?? pyInt(s);
const RE_ONLY_OVER = pyRe("only\\s+" + NUM + "\\s+(?:of\\s+which\\s+may\\s+be\\s+)?(?:over|greater\\s+than|more\\s+than)\\s+(\\d+)\\s*cm", "i");
/** (T320) "Daily limit of 4 of which 1 may be over 65 cm" — the count after "of which" */
const RE_OF_WHICH_N = pyRe("of\\s+which\\s+(\\d+)\\s+may\\s+be\\s+(?:over|more\\s+than|greater\\s+than)\\s+(\\d+)\\s*cm", "i");
/** (T320) "2 per day, 1 of which can be unmarked — FN1013": a wild allowance inside the count (`origin: wild`) */
const RE_UNMARKED = pyRe("(\\d+)\\s+of\\s+which\\s+(?:can|may)\\s+be\\s+unmarked", "i");
/** (T320) "Monthly Quota = 1 over 65 cm." — a monthly sub-limit (`period: monthly`) */
const RE_MONTHLY = pyRe("monthly\\s+(?:quota|limit)\\s*(?:=|of|is)?\\s*(\\d+)\\s+over\\s+(\\d+)\\s*cm", "i");
/** (T320) "Daily limit of 4 …" */
const RE_DAILY_OF = pyRe("\\bdaily\\s+limit\\s+of\\s+(\\d+)\\b", "i");
const RE_WHICH_MAY = pyRe("(\\d+)\\s+of\\s+which\\s+may\\s+be\\s+(?:more\\s+than|greater\\s+than|over)\\s+(\\d+)\\s*cm", "i");
const RE_NONE_OVER = pyRe("none\\s+over\\s+(\\d+)\\s*cm", "i");
const RE_MAX_SIZE = pyRe("(?:maximum\\s+size\\s+(\\d+)\\s*cm|(\\d+)\\s*cm\\s+or\\s+less)", "i");
/** the size clauses of a limits cell, in the order `sizeClauses` reads them: the first three carry a count */
const COUNTED_SIZES = [RE_ONLY_OVER, RE_WHICH_MAY, RE_OF_WHICH_N];
const RE_TIMES = pyRe("from\\s+(\\d{1,2}:\\d{2})\\s*h?\\s+(?:until|to)\\s+(\\d{1,2}:\\d{2})\\s*h?", "i");
/** (T321) "one hour before sunrise to one hour after sunset": the hours off the sun (parseClock reads each end) */
const SOLAR = "(?:(?:one|an|\\d+)\\s*(?:hours?|minutes?|min)\\s+(?:before|after)\\s+)?(?:sunrise|sunset)";
const RE_SOLAR_TIMES = pyRe(`(?:from\\s+)?(${SOLAR})\\s+(?:until|to)\\s+(${SOLAR})`, "i");
const RE_GAP = pyRe("less\\s+than\\s+(\\d+)\\s*mm(?:\\s+from\\s+point\\s+to\\s+shank)?", "i");
const RE_FLY = pyRe("fly[- ]fishing\\s+only", "i");
const RE_FN = pyRe("\\bFN\\s*(\\d{3,4})\\b", "i");
const RE_TBD = pyRe("to\\s+be\\s+determined", "i");
const QUALIFIER = "(?:(?:hatchery[- ]marked|only|chinook|coho|sockeye|pink|chum|salmon)\\s+)*";
const RE_DAILY = pyRe(`\\b(\\d+)\\s+${QUALIFIER}per\\s+day\\b`, "i");
const RE_NO_FISHING = pyRe("\\bno\\s+fish(?:ing|inf)\\b|\\bfinfish\\s+closure\\b|\\bclosed\\s+to\\s+fishing\\b|\\bno\\s+angling\\b", "i");
/** (T338) a closure of a STRETCH inside a limits cell ("No fishing for chinook from a point 100 m above Fort Babine
 *  bridge to Nichyeskwa Creek."): never the cell's closure; the row keeps its limit, flagged (typed.py `_RE_PART_CLOSURE`) */
const RE_PART_CLOSURE = pyRe("\\bno\\s+fishing\\s+for\\s+[a-z ,]+?\\s+from\\s+[^.]+?\\s+to\\s+[^.]+\\.?", "i");
/** (T1677) A CLOSURE OF NAMED SALMON ("No fishing for chinook"), to the end of its sentence: `mixedBan` */
const RE_BAN = pyRe("\\bno\\s+fish(?:ing|inf)\\s+for\\s+(?=(?:chinook|coho|sockeye|pink|chum)\\b)([^.;]*)", "i");
const RE_NON_RETENTION = pyRe("\\bnon[- ]retention\\b|\\bno\\s+retention\\s+of\\b|\\bcatch\\s+and\\s+release\\b", "i");
const RE_HATCHERY = pyRe("hatchery[- ]marked", "i");
const RE_BAIT_BAN = pyRe("\\bbait\\s+ban\\b|\\bno\\s+natural\\s+bait\\b|\\bnatural\\s+bait\\s+not\\s+allowed\\b", "i");
/** (T320) "Natural bait allowed — FN1038": a permission no rule type states */
const RE_BAIT_ALLOWED = pyRe("\\bnatural\\s+bait\\s+allowed\\b", "i");
const RE_BARBLESS = pyRe("\\bsingle,?\\s+barbless\\s+hook\\b", "i");
// (T623 F13) the quote runs on to a trailing "hatchery marked (fish) only" (Squamish coho "1 per day, hatchery marked only")
const RE_QUOTA_SPAN = pyRe("\\b\\d+\\s+(?:hatchery[- ]marked\\s+)?per\\s+day(?:,?\\s+hatchery[- ]marked(?:\\s+fish)?\\s+only)?", "i");
const RE_BAIT_SPAN = pyRe("no\\s+natural\\s+bait[\\w\\s]*|bait\\s+ban|natural\\s+bait\\s+not\\s+allowed", "i");
/** (T789 D6) the hook rule's quoted span runs through a hyphenated word ("non-tidal"), never cut at the hyphen (Region 6's
 *  line read "Single, barbless hook in tidal and non" on 25,787 sections); a free-standing dash still ends it
 *  (typed.py `_RE_HOOK_SPAN`) */
const RE_HOOK_SPAN = pyRe("single,?\\s+barbless\\s+hook(?:[\\w\\s,.]|-(?=\\w))*", "i");

interface Says {
  no_fishing: boolean;
  part_closure: string | null;
  non_retention: boolean;
  hatchery_marked_only: boolean;
  bait_ban: boolean;
  single_barbless_hook: boolean;
  daily_limit: number | null;
}
/** (T1677, typed.size_clauses) EVERY size clause of a limits cell -> [count, cm, its words]: "only 2 over 50 cm" is
 *  [2, 50, …], "none over 80 cm" and "maximum size 80 cm" are [0, 80, …]. The counted ones first; one said twice is one. */
function sizeClauses(text: string): [number, number, string][] {
  const out: [number, number, string][] = [];
  const spans: [number, number][] = [];
  for (const rx of [...COUNTED_SIZES, RE_NONE_OVER, RE_MAX_SIZE])
    for (const m of finditer(rx, text)) {
      const end = m.index + m[0].length;
      if (spans.some(([a, b]) => m.index < b && a < end)) continue; // the same words, read by an earlier pattern
      spans.push([m.index, end]);
      const [n, cm] = COUNTED_SIZES.includes(rx) ? [num(m[1]!), pyInt(m[2]!)] : [0, pyInt((m[1] || m[2])!)];
      if (!out.some((x) => x[0] === n && x[1] === cm)) out.push([n, cm, m[0]]);
    }
  return out;
}

/** (T1677, typed._two_counts) "", or why two size clauses are not one reading: two counts over the same length */
function twoCounts(sizes: [number, number, string][]): string {
  const cms = sizes.map((x) => x[1]);
  const twice = cms.find((c) => cms.indexOf(c) !== cms.lastIndexOf(c));
  return twice === undefined ? "" : `two size limits over ${twice} cm`;
}

/** (T1677, typed.mixed_ban) a limits cell that gives a daily limit AND closes only some of its row's salmon ("All | 4 per
 *  day. No fishing for chinook"): the row reads "check DFO" (`MIXED_BAN`); it closed all five. False where the ban names
 *  every fish of the row, or the water is closed beside it: the row is closed, as before. */
function mixedBan(gear: string, codes: string[]): boolean {
  const text = sub(RE_PART_CLOSURE, " ", gear);
  const limit = search(RE_DAILY, text) ?? search(RE_DAILY_OF, text);
  const bans = (findall(RE_BAN, text) as string[]).join(" ").toLowerCase();
  if (!limit || !pyInt(limit[1]!) || !bans || search(RE_NO_FISHING, sub(RE_BAN, " ", text))) return false;
  const named = Object.entries(SPECIES).filter(([k, v]) => v.length === 1 && new RegExp(`\\b${k}\\b`).test(bans)).map(([, v]) => v[0]!);
  return !codes.flatMap((x) => (x === "SA" ? ["CH", "CO", "SK", "PK", "CM"] : [x])).every((c) => named.includes(c));
}

export function decode(limits: string): Says {
  const text = limits || "";
  const part = search(RE_PART_CLOSURE, text);
  const whole = part ? sub(RE_PART_CLOSURE, " ", text) : text;     // what the cell says of the WHOLE water
  let daily: number | null = null;
  const m = search(RE_DAILY, text) ?? search(RE_DAILY_OF, text);
  if (m) daily = pyInt(m[1]!);
  else if (search(RE_NON_RETENTION, text) || search(RE_NO_FISHING, whole)) daily = 0;
  return {
    no_fishing: !!search(RE_NO_FISHING, whole),
    part_closure: part ? strip(part[0]) : null,
    non_retention: !!search(RE_NON_RETENTION, text),
    hatchery_marked_only: !!search(RE_HATCHERY, text),
    bait_ban: !!search(RE_BAIT_BAN, text),
    single_barbless_hook: !!search(RE_BARBLESS, text),
    daily_limit: daily,
  };
}

const RE_SPECIES_SEP = pyRe("\\s*(?:,|&|\\band\\b)\\s*");
/** typed.species_for — (T320) a list the table does not spell ("Chinook, Sockeye, Pink, Chum") when every part names one */
function speciesFor(text: string): string[] {
  const key = strip(text || "").toLowerCase();
  if (SPECIES[key]) return [...SPECIES[key]!];
  const parts = split(RE_SPECIES_SEP, key).filter((x) => x);
  if (parts.length > 1 && parts.every((x) => SPECIES[x] && x !== "all")) return parts.flatMap((x) => SPECIES[x]!);
  return [];
}

// ── (T320) what a limits cell's numbers are: the residue no reading accounts for, and its named reason ──────────────
const SPANS = [RE_DAILY, RE_DAILY_OF, RE_ONLY_OVER, RE_WHICH_MAY, RE_OF_WHICH_N, RE_UNMARKED, RE_MONTHLY, RE_NONE_OVER,
               RE_MAX_SIZE, RE_TIMES, RE_SOLAR_TIMES, RE_GAP, RE_FN, pyRe("\\b(?:Region|Area)s?\\s+\\d+[A-Za-z]?\\b", "i")];
const RE_DIGITS = pyRe("\\d+(?:\\.\\d+)?");
/** quota.residue */
export function residue(text: string): string[] {
  let t = text || "";
  for (const rx of SPANS) t = sub(rx, " ", t);
  return findall(RE_DIGITS, t) as string[];
}
const REASONS: [ReturnType<typeof pyRe>, string][] = [
  [pyRe("\\b(?:shall|must)\\s+be\\s+recorded\\b", "i"), "a recording rule (fish here count toward another water's quota)"],
  [pyRe("\\bno\\s+fishing\\s+for\\s+\\w+\\s+(?:from|between|within)\\b", "i"), "a closure of part of the water inside the limits cell"],
  [pyRe("\\d+\\s*cm\\s+or\\s+less\\s+and\\b", "i"), "a size band the reading does not model"],
];
/** quota.unread_reason: "" when every number in the cell is read, else the named reason */
export function unreadReason(text: string): string {
  const left = residue(text);
  if (!left.length) return "";
  for (const [rx, why] of REASONS) if (search(rx, text || "")) return `${why}: numbers not read: ${left.join(", ")}`;
  return `limits text has numbers the scrape did not read: ${left.join(", ")}`;
}
const span = (hay: string, re: ReturnType<typeof pyRe>): string | null => {
  const m = search(re, hay || "");
  return m ? m[0] : null;
};

// ── the CatalogueRule checks a DFO rule can reach (catalogue_parts/rule.py, checks.py) ─────────────────────────────
const EU_WHY =
  "not on the book's species list (p.80) — the fish are RB, ST, CT, GB, DV, LT, EB, LW, MW, LMB, SMB, KO, GR, BB, WSG, BCB, NP, YP, WP, GE, IN, CRA; the groups ALL_FIN_FISH, ALL_GAME_FISH, BASS, CHAR, PROTECTED_SPECIES, SALMON, TROUT_CHAR, WHITEFISH";
const FEDERAL_SALMON = new Set(["CH", "CO", "SK", "PK", "CM", "SA"]);
const speciesProblems = (codes: string[], where = "species"): string[] =>
  [...new Set(codes.filter((c) => !FEDERAL_SALMON.has(c)))].sort().map((c) => `${where}: unknown species code ${repr(c)} — ${EU_WHY}`);

const DASHES = /[‐‑‒–—―−]/g;
const SQ_QUOTE = new RegExp(translate("^\\s*[>|]\\s?", false), "gmu");
const SQ_BULLET = new RegExp(translate("^\\s*[-•]\\s+", false), "gmu");
const SQ_WS = new RegExp(translate("\\s+", false), "gu");
function squash(text: string): string {
  let t = (text || "").replace(/\[Includes Tributaries\]/g, "").replace(DASHES, "-").replace(/\*/g, "");
  t = t.replace(SQ_QUOTE, " ");
  t = t.replace(SQ_BULLET, " ");
  return strip(t.replace(SQ_WS, " ")).toLowerCase();
}
const RE_SNAGGED = pyRe("\\bsnag|\\bfoul[- ]?hook", "i");
const RE_HALF = pyRe("\\b(north|south|east|west)\\s+half\\s+of\\s+(?:the\\s+)?(?:river|stream|creek|channel)\\b", "i");
const RE_ADULT_CHINOOK = pyRe("\\badult\\s+chinook\\b", "i");
const RE_RANGE = pyRe("([a-z]+\\.?\\s*\\d{1,2})\\s*-\\s*([a-z]+\\.?\\s*\\d{1,2}|\\d{1,2})\\b");
const RE_ALL_YEAR = pyRe("\\ball year\\b|\\byear[- ]round\\b");
const RE_CUT_DATE = pyRe("\\b(jan|feb|mar|apr|jun|june|jul|july|aug|sep|sept|oct|nov|dec)\\.?\\s*$");
const RE_ALL_SPECIES = pyRe("\\ball (?:other )?(?:species|fish)\\b(?! combined)");

const rangeWords = (d: DateRange) => `${MONTHS[d.from_month - 1]} ${d.from_day}-${MONTHS[d.to_month - 1]} ${d.to_day}`;
function rangeDays(r: DateRange): number[] {
  const a = dayIndex(r.from_month, r.from_day);
  let b = dayIndex(r.to_month, r.to_day);
  if (r.to_month === 2 && r.to_day === 28) b += 1;
  const out: number[] = [];
  if (a <= b) for (let d = a; d <= b; d++) out.push(d);
  else {
    for (let d = a; d <= YEAR; d++) out.push(d);
    for (let d = 1; d <= b; d++) out.push(d);
  }
  return out;
}
const daysOf = (rs: DateRange[]) => new Set(rs.flatMap(rangeDays));
const sameRange = (a: DateRange, b: DateRange) =>
  a.from_month === b.from_month && a.from_day === b.from_day && a.to_month === b.to_month && a.to_day === b.to_day;

function printedRanges(text: string): DateRange[] {
  const out: DateRange[] = [];
  const s = squash(text);
  RE_RANGE.g.lastIndex = 0;
  for (let m = RE_RANGE.g.exec(s); m; m = RE_RANGE.g.exec(s)) {
    const got = parseDateRange(`${m[1]}-${m[2]}`);
    if (got) out.push(got);
    if (m[0].length === 0) RE_RANGE.g.lastIndex++;
  }
  return out;
}

function ownDatesCarried(rule: TypedRule): string | null {
  const sq = squash(rule.verbatim);
  if (search(RE_CUT_DATE, sq))
    return `its sentence ends in a month with no day (${repr([...sq].slice(-12).join(""))}) — a date cut off; restore it from the page`;
  const printed = printedRanges(rule.verbatim);
  if (!printed.length) return null;
  const mine = rule.when?.dates ?? [];
  const said = printed.map(rangeWords).join(", ");
  if (!mine.length) {
    if (search(RE_ALL_YEAR, sq)) return null;
    return `its sentence prints ${said} but it has no \`when\` — an absent \`when\` is ALL YEAR; give it the printed dates`;
  }
  if (mine.every((d) => printed.some((p) => sameRange(d, p)))) return null;
  const a = daysOf(mine);
  const printedDays = daysOf(printed);
  const comp = new Set<number>();
  for (let d = 1; d <= YEAR; d++) if (!printedDays.has(d)) comp.add(d);
  if (a.size === comp.size && [...a].every((d) => comp.has(d))) return null;
  return `its \`when\` (${mine.map(rangeWords).join(", ")}) is neither the dates its sentence prints (${said}), some of them, nor their complement`;
}

const pyList = (xs: string[]) => "[" + xs.map((x) => repr(x)).join(", ") + "]";

/** The model validators, in pydantic's order; raises the ValidationError the Python would. */
function validate(r: TypedRule): void {
  const t = r.type;
  const take = r.take ?? null;
  // field validation first: GearClause._shape (the one bound a DFO row can get wrong)
  (r.gear ?? []).forEach((g, i) => {
    const v = (g.max as PyFloat | undefined)?.v;
    if (g.slot === "hook_gap_mm" && v !== undefined && v < 10)
      throw valueError(
        "CatalogueRule",
        `hook_gap_mm ${floatRepr(v)} is smaller than any gap the book prints — the synopsis states this in cm as well as mm, so confirm the unit ('3 cm' is 30)`,
        `{'slot': 'hook_gap_mm', 'max': ${v}}`,
        `gear.${i}`,
      );
  });
  // _caught_is_a_fish_condition
  if (t === "retention_limit" && take === 0 && search(RE_SNAGGED, r.verbatim || ""))
    throw valueError(
      "CatalogueRule",
      "a release of a snagged (foul-hooked) fish binds the FISH, however it was hooked: `caught: [foul_hooked]`, not `while: [snagging]` (user ruling Q38)",
      "{...}",
    );
  // _check
  const e: string[] = [];
  const species = r.species ?? [];
  if (t === "retention_limit" && !species.length) e.push("retention_limit needs species (use ALL_GAME_FISH for everything)");
  e.push(...speciesProblems(species));
  if (t === "retention_limit") {
    if (take === 0 && r.may_target === undefined)
      e.push("take=0 needs an explicit may_target: false = may not fish for it, true = fish for it and release it");
    if (take !== null && take < 0) e.push("take cannot be negative");
    if (take !== null && r.lengths && r.lengths.length && r.lengths.every((b) => b.take !== undefined))
      e.push(
        `take=${take} fills no band — every range in \`lengths\` carries its own take. Leave \`take\` out: 'no trout over 50 cm' is [{min_cm: 50, take: 0}], a size rule that says nothing about smaller fish`,
      );
  } else {
    if (take !== null) e.push(`take belongs to retention_limit, not ${t}`);
    if (r.within) e.push(`within belongs to retention_limit, not ${t}`);
    if (r.lengths && r.lengths.length)
      e.push(`lengths belongs to retention_limit, not ${t} — a size a licence depends on is the licensing record's \`doing.lengths\``);
  }
  if (t === "bait_restriction" || t === "tackle_restriction") {
    if (species.length)
      e.push(
        `${t} must not carry \`species\` — a bait or hook rule binds all species you may catch. If the rule applies only when fishing FOR something, use \`when_targeting\`.`,
      );
    e.push(...speciesProblems(r.when_targeting ?? [], "when_targeting"));
  } else if (r.when_targeting && r.when_targeting.length) e.push("when_targeting belongs to bait_restriction and tackle_restriction");
  if ((t === "tackle_restriction" || t === "bait_restriction") && !(r.gear && r.gear.length))
    e.push(`${t} needs \`gear\`, \`conduct\` or \`exempts\` — it states nothing else`);
  if (take !== null && take < 0) e.push("take cannot be negative");
  const half = search(RE_HALF, r.verbatim || "");
  if (half) {
    const p = half[1]!.toLowerCase();
    e.push(`the sentence says the ${p} half of the channel — set side: ${p} (the rule holds on that half only)`);
  }
  if (search(RE_ADULT_CHINOOK, r.verbatim || ""))
    e.push("the sentence says 'adult chinook' — set life_stage: adult (the rule holds for adult chinook only, p.77)");
  const own = ownDatesCarried(r);
  if (own) e.push(own);
  if (t === "retention_limit" && search(RE_ALL_SPECIES, squash(r.verbatim)))
    e.push(
      `its sentence says 'all (other) species / all fish', which is GAME FISH and never crayfish — species ['ALL_GAME_FISH'] with 'CRA' in species_except (it has species ${pyList(species)}, except [])`,
    );
  if (e.length) throw valueError("CatalogueRule", `${r.rule_id}: ` + e.join("; "), "{...}");
}

// ── the rule, as dumped ──────────────────────────────────────────────────────────────────────────────────────────────
export interface When {
  dates?: DateRange[];
  /** (T676) the cell said "until further notice" — the last range's start runs on with no end (salmon.ts) */
  open_ended?: boolean;
  hours?: { start: unknown; end: unknown };
  unparsed?: string[];
}
export interface LengthBand {
  min_cm?: number;
  max_cm?: number;
  take?: number;
}
export interface TypedRule {
  rule_id: string;
  type: string;
  verbatim: string;
  notice?: string;
  when?: When;
  species?: string[];
  take?: number;
  may_target?: boolean;
  origin?: string;
  period?: string;
  review_reason?: string;
  lengths?: LengthBand[];
  within?: string;
  gear?: Record<string, unknown>[];
  when_targeting?: string[];
  /** (T676) why this rule cannot be read on a day — "dates unparsed — check DFO" (salmon.ts: a `check` verdict) */
  check?: string;
  /** (T787) the row sits in a table DFO commented out: provenance only, it answers nothing (`salmon.ts` `inForce`) */
  hidden?: true;
  /** (T796 A6) the closure of a "Finfish closure" row: ALL fishing is closed, trout included (its verdict carries `f`) */
  finfish?: true;
}

/** The DFO date cell's unparsed state, as the rule and the verdict carry it. */
export const DATES_UNPARSED = "dates unparsed — check DFO";
/** (T1677, typed.MIXED_BAN) the `check` of a row that gives a limit and closes only some of its fish (`mixedBan`) */
const MIXED_BAN = "DFO's row for this place could not be read — check DFO";

export interface ScrapedRule {
  species: string;
  dates: string;
  limits_gear: string;
}

/** typed.to_rules: one scraped row → the rules it states (dumped).
 *
 * (T676, owner 2026-11-12) The date cell is read by dates.readDates — "until further notice", "To", "until", day-month
 * order, ordinals, years, typos — the ONE reading the Python's `typed.to_rules` uses too (`dates.read_dates`, pinned by
 * the vectors). "<day> until further notice" runs from that day with no end (`when.open_ended`). A cell it still cannot
 * read KEEPS the row's typed rules (never the advisory that dropped the limit), each carrying `when.unparsed` and
 * `check: DATES_UNPARSED`, which the calendar shows as a `check` verdict on every day. */
export function toRules(rec: ScrapedRule, ruleBase: string, order: number, reg: Registry): TypedRule[] {
  const gear = strip(rec.limits_gear || "");
  const says = decode(gear);
  const codes = speciesFor(rec.species || "");
  const mixed = mixedBan(gear, codes);
  const rawDates = strip(rec.dates || "") || (mixed ? "(no dates printed)" : ""); // a `check` carries its row's dates as printed
  const read = readDates(rawDates);
  // (T1677) "Effective Aug 5 | 4 per day": a closure runs on with no end; an OPENING whose end is not printed is not given
  // one (an open-ended row speaks before its start, and a later closure would lose to it): "check DFO"
  const cell: DateCell = mixed || (read.kind === "ok" && read.startOnly && (says.daily_limit || says.non_retention) && !says.no_fishing) ? { kind: "unparsed", raw: rawDates } : read;
  const openEnded = cell.kind === "ok" && cell.openEnded;
  const baseWhen: When | null =
    cell.kind === "empty"
      ? null
      : cell.kind === "ok"
        ? { dates: cell.ranges, ...(cell.openEnded ? { open_ended: true } : {}) }
        : { unparsed: [rawDates] };
  const unparsedDates = cell.kind === "unparsed";
  const fn = search(RE_FN, gear);
  const notice = fn ? `FN${String(pyInt(fn[1]!)).padStart(4, "0")}` : null;
  const rid = `${ruleBase}.r${order}`;
  const out: TypedRule[] = [];
  // T321: a clause the wording registry does not hold — the row is unparsed (wording.ts)
  const newWording = wordingReason(gear, reg);

  const make = (fields: Omit<TypedRule, "verbatim"> & { verbatim?: string }, times: RegExpExecArray | null = null): TypedRule => {
    // base(): verbatim / notice / when, then the kwargs (kwargs win)
    const base: Partial<TypedRule> = { verbatim: gear || rec.species || "row" };
    if (notice) base.notice = notice;
    const w = whenOf(baseWhen, times);
    if (w) base.when = w;
    const merged: TypedRule = { ...(base as TypedRule), ...stripDefaults(fields) };
    if (unparsedDates) merged.check = mixed ? MIXED_BAN : DATES_UNPARSED;
    validate(merged);
    return merged;
  };

  // (T671 D2, typed.to_rules `own_sp`) THE ROW'S SPECIES STAYS ON IT: "Chum | To be determined" is unread for chum only.
  // A cell naming no salmon the table knows keeps no species (salmon.ts then reads the row for every salmon, never none).
  const ownSp: { species?: string[] } = codes.length && codes.every((c) => SALMON_CODES.has(c)) ? { species: codes } : {};
  if (search(RE_TBD, gear) || cell.kind === "tbd")
    return [make({ rule_id: rid, type: "advisory", ...ownSp, review_reason: `${TBD} ('to be determined')` })];
  const nf = search(RE_NO_FISHING_FOR, gear);
  const named = nf ? SPECIES[nf[1]!.toLowerCase()] : undefined;
  if (nf && named && !named.some((c) => SALMON_CODES.has(c)))
    return [make({ rule_id: rid, type: "advisory", review_reason: `${OTHER_FISH}${nf[1]!.toLowerCase()}` })];
  if (!codes.length && gear)
    return [make({ rule_id: rid, type: "advisory", review_reason: `unmapped species cell ${repr(rec.species)}` })];

  let take: number | null = null;
  let mayTarget: boolean | null = null;
  let zeroQuota = false;
  if (says.no_fishing) [take, mayTarget] = [0, false];
  else if (says.non_retention && openEnded) [take, mayTarget] = [0, false]; // T358 owner: closed, not release-only
  else if (says.non_retention) [take, mayTarget] = [0, true];
  else if (says.daily_limit !== null) {
    take = says.daily_limit;
    if (take === 0) [take, mayTarget, zeroQuota] = [0, false, true];
  }

  if (take !== null) {
    const times = search(RE_TIMES, gear) ?? search(RE_SOLAR_TIMES, gear);
    const quoted = span(gear, RE_QUOTA_SPAN);
    const sizes = sizeClauses(gear);
    out.push(
      make(
        {
          rule_id: rid,
          type: "retention_limit",
          species: codes,
          take,
          may_target: mayTarget ?? undefined,
          origin: says.hatchery_marked_only ? "hatchery" : undefined,
          review_reason: zeroQuota
            ? "a bare '0 per day' says the quota is zero but not whether you may fish at all; published closed, confirm against the page"
            : (says.part_closure ? `a closure of part of the water inside the limits cell: ${repr(says.part_closure)}` : "")
              || unreadReason(gear) || twoCounts(sizes) || newWording,
          verbatim: quoted || gear || rec.species || "row",
        },
        times,
      ),
    );
    // each size sub-limit, as its own rule pointing at the parent
    sizes.forEach(([n, cm, words], i) =>
      out.push(
        make({
          rule_id: `${rid}b${i ? i + 1 : ""}`,
          type: "retention_limit",
          species: codes,
          ...(n ? { take: n, lengths: [{ min_cm: cm }] } : { may_target: true, lengths: [{ min_cm: cm, take: 0 }] }),
          within: rid,
          verbatim: words,
        }),
      ),
    );
  }

  // (T320) a wild allowance and a monthly sub-limit, each its own rule under the day's count
  if (take) {
    const wild = search(RE_UNMARKED, gear);
    if (wild) out.push(make({ rule_id: `${rid}w`, type: "retention_limit", species: codes, take: pyInt(wild[1]!), origin: "wild", within: rid, verbatim: wild[0] }));
    const mo = search(RE_MONTHLY, gear);
    if (mo)
      out.push(make({ rule_id: `${rid}m`, type: "retention_limit", species: codes, take: pyInt(mo[1]!), period: "monthly", lengths: [{ min_cm: pyInt(mo[2]!) }], within: rid, verbatim: mo[0] }));
  }
  // T321: a row with new wording and no limit rule — its gear rules carry the flag
  const gearReason = take === null ? newWording : "";
  if (says.bait_ban) {
    const quoted = span(gear, RE_BAIT_SPAN);
    out.push(make({ rule_id: `${rid}_bait`, type: "bait_restriction", gear: [{ slot: "bait", ban: ["any_bait"] }], when_targeting: codes, review_reason: gearReason, verbatim: quoted || gear }));
  }
  if (says.single_barbless_hook) {
    const gap = search(RE_GAP, gear);
    const quoted = span(gear, RE_HOOK_SPAN);
    const g: Record<string, unknown>[] = [
      { slot: "barb", only: ["barbless"] },
      { slot: "points_per_hook", max: new PyFloat(1) },
    ];
    if (gap) g.push({ slot: "hook_gap_mm", max: new PyFloat(pyInt(gap[1]!)) });
    out.push(make({ rule_id: `${rid}_hook`, type: "tackle_restriction", gear: g, when_targeting: codes, review_reason: gearReason, verbatim: quoted || gear }));
  }
  if (search(RE_FLY, gear))
    out.push(
      make({ rule_id: `${rid}_fly`, type: "tackle_restriction", gear: [{ slot: "method", only: ["fly_fishing"] }], when_targeting: codes, review_reason: gearReason, verbatim: span(gear, RE_FLY) || gear }),
    );
  if (!out.length)
    out.push(
      make({
        rule_id: rid,
        type: "advisory",
        ...ownSp,
        review_reason: unparsedDates
          ? `dates do not parse to a calendar window: ${repr(rawDates)}`
          : unreadReason(gear) ||
            newWording ||
            (search(RE_BAIT_ALLOWED, gear)
              ? `${GEAR_PERMISSION} (natural bait allowed): no rule type states it`
              : "row states no limit, closure or gear rule the scrape could type"),
      }),
    );
  return out;
}

/** the row's `when`: the read date cell plus the row's hours (typed.py `_when`) */
function whenOf(base: When | null, times: RegExpExecArray | null): When | null {
  let hours: When["hours"] | null = null;
  if (times) {
    const a = parseClock(times[1]!);
    const b = parseClock(times[2]!);
    if (!a || !b) throw new PyError("ValueError", `times ${repr(times[0])} do not parse`);
    hours = { start: a, end: b };
  }
  if (!base && !hours) return null;
  const w: When = {};
  if (base?.dates) w.dates = base.dates;
  if (base?.open_ended) w.open_ended = true;
  if (hours) w.hours = hours;
  if (base?.unparsed) w.unparsed = base.unparsed;
  return w;
}

/** exclude_defaults: drop what equals the field default ([] / "" / null / undefined). */
function stripDefaults<T extends object>(o: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}

// ── the marks a typed DFO rule carries beside the catalogue's fields ────────────────────────────────────────────────

/** (T796 A6, owner 2026-11-16: "Closes the whole page (Recommended)") "Finfish closure" closes ALL FISHING on its stretch
 *  on its dates, not only salmon. Its salmon reading is the closure it always was; the closing rule carries
 *  `finfish: true` and the verdict it gives carries `f: 1` (`salmon.ts` `verdictOn`). A finfish closure printed for
 *  PART of the water inside a limits cell is that part's (`RE_PART_CLOSURE`). typed.py `_RE_FINFISH`. */
const RE_FINFISH = pyRe("\\bfinfish\\s+closure\\b", "i");

/** typed.typed_rules: ONE scraped row -> its typed rules as the feed stores them: `toRules` with the DFO marks —
 *  `finfish` on the closure a "Finfish closure" row states (T796 A6) and `hidden` on every rule of a row from a table
 *  DFO commented out (T787). The one way a row is typed (`feed.ts` `build`, the vectors' hand rows). */
export function typedRules(rec: ScrapedRule & { hidden?: boolean }, ruleBase: string, order: number, reg: Registry): TypedRule[] {
  let rules = toRules(rec, ruleBase, order, reg);
  if (search(RE_FINFISH, sub(RE_PART_CLOSURE, " ", rec.limits_gear || "")))
    rules = rules.map((r) => (r.type === "retention_limit" && r.may_target === false && !r.within ? { ...r, finfish: true as const } : r));
  return rec.hidden ? rules.map((r) => ({ ...r, hidden: true as const })) : rules;
}

/** (T2114, typed.py `says_closed`) words that say something is closed, or that nothing may be kept */
const RE_CLOSES = pyRe("\\bno\\s+(?:\\w+\\s+)?(?:fishing|angling|retention)\\b|\\bnon[-\\s]?retention\\b|\\bclos(?:ed|ure|es|ing)\\b|\\bsuspend|\\b(?:fishing|angling|retention)\\s+(?:is\\s+)?prohibited|\\b(?:0|zero|nil)\\s+(?:per\\s+day|daily|retention)\\b", "i");
export const saysClosed = (text: string | null | undefined): boolean => !!search(RE_CLOSES, text || "");
/** (T2154, typed.py `_PLAIN`) all the words a plain closing sentence is made of: any other may open something, or leave something open */
const PLAIN = new Set(("a all any angling are chum chinook closed coho daily day fin finfish fish fisheries fishery fishing for "
  + "further is no nil non notice of per pink prohibited recreational retention salmon sockeye species sport suspended the there this to until zero 0").split(" "));
const RE_CLAUSE = pyRe("[^\\w\\s-]|\\s-|-\\s|\\n|\\band\\b", "g");
/** typed.only_closes: a plain closing sentence, of known words alone and closing in every clause: over a wider closure it changes nothing */
export const onlyCloses = (text: string | null | undefined): boolean => {
  const clauses = (text || "").toLowerCase().split(RE_CLAUSE).filter((c) => c.trim());
  return !!clauses.length && clauses.every((c) => saysClosed(c) && (c.match(/[\p{L}\p{N}_]+/gu) ?? []).every((w) => PLAIN.has(w)));
};
/**
 * (T2114, owner 2026-12-29: "Yes, fix it" to "On such a row's days, show “Check DFO” for its fish in place of “Open”") A ROW THAT DID NOT TYPE
 * AND WHOSE WORDS CLOSE SOMETHING: the days and the salmon it may close, as far as its other two cells read. A date cell that does not read is
 * every day (`when` absent); a species cell that names no salmon the table knows is every salmon.
 */
export function unreadClosure(rec: ScrapedRule): Pick<TypedRule, "species" | "when"> | null {
  if (!saysClosed(rec.limits_gear)) return null;
  const codes = speciesFor(rec.species || ""), cell = readDates(strip(rec.dates || ""));
  return { ...(codes.length && codes.every((c) => SALMON_CODES.has(c)) ? { species: codes } : {}),
           ...(cell.kind === "ok" ? { when: { dates: cell.ranges, ...(cell.openEnded ? { open_ended: true } : {}) } } : {}) };
}

/** typed.row_text */
export const rowText = (rec: ScrapedRule): string =>
  [strip(rec.species || ""), strip(rec.dates || ""), strip(rec.limits_gear || "")].filter((p) => p).join(" | ");
