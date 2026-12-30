// T225 port of the pieces of pipeline/deliver/salmon.py the live feed uses: reading a rule on a day (verdict_on,
// gear_on), the map status, runs, and the interner — plus live.location_calendar / compose on top.
import { dumps } from "./pyjson";
import { speciesTree, type QuotaTier } from "./quota";
import type { TypedRule } from "./typed";
import { DATES_UNPARSED, GEAR_PERMISSION, MONTHS, monthDay, OTHER_FISH, onlyCloses as onlyClosesWords, saysClosed, YEAR } from "./typed";
import { NEW_WORDING } from "./wording";

export const SPECIES = ["CH", "CO", "SK", "PK", "CM"] as const;
const ALL_SALMON = "SA";
export const MAP_CODES = ["none", "open", "release", "closed", "check"] as const;
export const NOT_LISTED = { s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 };
const GEAR_TYPES = new Set(["tackle_restriction", "bait_restriction", "gear_restriction", "method_restriction"]);

/** every calendar day as MMDD, Jan 1 → Dec 31 of a leap year */
export const DAYS: number[] = Array.from({ length: YEAR }, (_, i) => {
  const [m, d] = monthDay(i + 1);
  return m * 100 + d;
});

type R = TypedRule & Record<string, unknown>;

export function holdsOn(rule: R, md: number): boolean | null {
  const w = (rule.when ?? {}) as { dates?: { from_month: number; from_day: number; to_month: number; to_day: number }[]; unparsed?: string[] };
  if (w.unparsed && w.unparsed.length && !(w.dates && w.dates.length)) return null;
  const dates = w.dates ?? [];
  if (!dates.length) return true;
  for (const d of dates) {
    const a = d.from_month * 100 + d.from_day;
    const b = d.to_month * 100 + d.to_day;
    if (a <= b ? a <= md && md <= b : md >= a || md <= b) return true;
  }
  return false;
}

/** (T676, salmon.py `holds_kind`) how a rule holds on a day — "dated" (a printed range, or no dates: all year), "open" (an
 * "until further notice" rule on a day before its start: it runs on, but any dated rule outranks it), false, or null
 * (unreadable). */
export function holdsKind(rule: R, md: number): "dated" | "open" | false | null {
  const w = (rule.when ?? {}) as { dates?: { from_month: number; from_day: number; to_month: number; to_day: number }[]; unparsed?: string[]; open_ended?: boolean };
  const h = holdsOn(rule, md);
  if (h === null) return null;
  if (h) return "dated";
  return w.open_ended && w.dates && w.dates.length ? "open" : false;
}

const speciesOf = (r: R): string[] => (r.species && r.species.length ? r.species : r.when_targeting && r.when_targeting.length ? r.when_targeting : []);
const covers = (r: R, sp: string): boolean => {
  const s = speciesOf(r);
  return s.includes(sp) || s.includes(ALL_SALMON);
};
/** (T676, salmon.py `_held`) the rules that hold on a day: those dated that day; only where none is, the open-ended ones */
function heldOn(rules: R[], md: number): R[] {
  const kinds = rules.map((r) => [r, holdsKind(r, md)] as const);
  const dated = kinds.filter(([, h]) => h === "dated").map(([r]) => r);
  return dated.length ? dated : kinds.filter(([, h]) => h === "open").map(([r]) => r);
}
const isGear = (r: R): boolean => !!(r.gear && r.gear.length) || GEAR_TYPES.has(r.type);
/** T229: a row about another fish (eulachon) — never a salmon verdict (salmon.py `_other_fish`) */
const otherFish = (r: R): boolean => r.type === "advisory" && String(r.review_reason ?? "").startsWith(OTHER_FISH);
/** (T770, owner 2026-11-16 19:09: "As a closure line (Recommended)"; salmon.py `_RE_FISH_CLOSED`, `_fish_closure`) a row
 * about another fish that CLOSES it ("All | No fishing for eulachon", Region 6 B(ii)) is the place's closure line, chain
 * `o` — never a gear line */
const RE_FISH_CLOSED = /^\s*no fishing for\b/i;
const fishClosure = (r: R): boolean => otherFish(r) && RE_FISH_CLOSED.test(r.verbatim || "");

/** (T671 D2, salmon.py `unread_row`) a row nobody could type: an advisory that is not about another fish and not a gear
 * permission. Never dropped: on the days it holds it reads "check DFO" for the species its cell names. */
const unreadRow = (r: R): boolean =>
  r.type === "advisory" && !r.within && !otherFish(r) && !String(r.review_reason ?? "").startsWith(GEAR_PERMISSION);

/** (T2114, salmon.py `_may_close`) A row that may close its fish though nobody could read that in it: in words the registry does not hold
 * (`wording.ts`), or one that says so beside a number not read ("Closed to salmon fishing, 0 retention"), or gear read from a row whose new
 * words say it ("Closed to salmon fishing. Bait ban"). Other new words on a gear row close nothing. */
const newWordsOf = (r: R): string => { const why = String(r.review_reason ?? ""); return why.startsWith(NEW_WORDING) ? why.slice(NEW_WORDING.length) : ""; };
const mayClose = (r: R): boolean => !r.within && (unreadRow(r) ? !!newWordsOf(r) || saysClosed(r.verbatim) : isGear(r) && saysClosed(newWordsOf(r)));
/** (T2154, salmon.py `_only_closes`) a row nobody could read that opens nothing and says in DFO's words that something is closed */
const onlyCloses = (r: R): boolean => !(((r.take as number | undefined) || 0) > 0) && onlyClosesWords(r.verbatim);
/** such a row in its own words: a gear rule quotes only its gear */
const saidWhole = (r: R): R => (isGear(r) ? { ...r, verbatim: newWordsOf(r).replace(/^'([^']*)'$/, "$1") } : r);

const fmtMd = (md: number) => `${MONTHS[Math.floor(md / 100) - 1]} ${md % 100}`;
function rangeTxt(a: number, b: number): string {
  if (a === b) return fmtMd(a);
  if (Math.floor(a / 100) === Math.floor(b / 100)) return `${fmtMd(a)}–${b % 100}`;
  return `${fmtMd(a)}–${fmtMd(b)}`;
}
export type ClockW = { at?: string; solar?: string; offset_min?: number };
export function clockWords(c: ClockW): string {
  if (c.at) return c.at;
  const off = c.offset_min || 0;
  const n = Math.abs(off);
  if (!n) return c.solar!;
  const unit = n % 60 ? `${n} minutes` : n === 60 ? "one hour" : `${Math.floor(n / 60)} hours`;
  return `${unit} ${off < 0 ? "before" : "after"} ${c.solar}`;
}

/** answers.common.when_words(when, "plain") — a DFO `when` carries dates, hours and unparsed, never weekdays */
function whenWords(when: R["when"]): string {
  const w = (when ?? {}) as { dates?: { from_month: number; from_day: number; to_month: number; to_day: number }[]; hours?: { start: ClockW; end: ClockW }; unparsed?: string[]; weekdays?: string[] };
  if (w.weekdays && w.weekdays.length) throw new Error("salmon: a DFO rule with weekdays is not ported");
  const bits: string[] = [];
  const ow = w as { open_ended?: boolean };
  if (w.dates && w.dates.length)
    bits.push(
      w.dates
        .map((d, i) => {
          const a = d.from_month * 100 + d.from_day;
          if (ow.open_ended && i === w.dates!.length - 1) return a === 101 ? "until further notice" : `from ${fmtMd(a)} until further notice`;
          return rangeTxt(a, d.to_month * 100 + d.to_day);
        })
        .join(", "),
    );
  if (w.hours) bits.push(`${clockWords(w.hours.start)} to ${clockWords(w.hours.end)}`);
  if (w.unparsed && w.unparsed.length) bits.push("as printed: " + w.unparsed.join("; "));
  return bits.join(", ");
}

function text(rules: R[], subs: Map<string, R[]>): string {
  const bits: string[] = [];
  for (const r of rules) {
    let t = r.verbatim || "";
    const kids = (subs.get(r.rule_id || "") ?? []).map((k) => k.verbatim || "");
    if (kids.length) t = `${t}, ${kids.filter((k) => k).join(", ")}`;
    const w = whenWords(r.when);
    bits.push(w ? `${t} (${w})` : t);
  }
  return [...new Set(bits.filter((b) => b))].join("; ");
}

function notice(rules: R[]): string | null {
  const ns = [...new Set(rules.filter((r) => r.notice).map((r) => r.notice!))].sort();
  return ns.join(", ") || null;
}

/** T349 (salmon.py `says_catch_and_release`): SALMON NON-RETENTION IS CLOSED TO SALMON. A row answers `release` only
 * where DFO's own words say catch and release; plain non-retention or a limit of 0 is `closed`. */
const RE_CATCH_AND_RELEASE = /\bcatch[- ]and[- ]release\b/i;
const releases = (r: R): boolean => r.may_target === true && RE_CATCH_AND_RELEASE.test(r.verbatim || "");

/** the days of the year a rule's dates hold (MMDD) — (T671 D1) "dated inside" compares these */
const daysOf = (r: R): Set<number> => new Set(DAYS.filter((md) => holdsOn(r, md)));
const within = (a: Set<number>, b: Set<number>): boolean => [...a].every((d) => b.has(d));

const isOpening = (r: R): boolean => ((r.take as number | undefined) || 0) > 0 || releases(r);

/** (T671 D1, salmon.py `_all_closure_wins`, owner 2026-11-12) AN "ALL" CLOSURE AGAINST A SPECIES' OWN ROW, ON ONE PLACE:
 * the All closure wins UNLESS the species row is dated inside the All row's dates. The rows that speak: the species rows
 * dated inside every All closure held today, else those closures. (T2107) An All closure never takes the fish's OWN
 * closure away from beside its opening: where an opening is dated inside, the species' own closures stay with it, whatever
 * their dates, for `innerRows` to weigh (L30). */
function allClosureWins(own: R[], alls: R[]): R[] {
  const closures = alls.filter((a) => !isOpening(a));
  if (!own.length || !closures.length) return own;
  const inside = own.filter((r) => closures.every((a) => within(daysOf(r), daysOf(a))));
  if (inside.some(isOpening)) return own.filter((r) => !isOpening(r) || inside.includes(r));
  return inside.length ? inside : closures;
}

/** (T2084, salmon.py `_inner_rows`, owner 2026-12-28, RULINGS L30) A FISH'S OPENING AND CLOSURE ON ONE PLACE, both in force
 * today: the row dated inside the other speaks, whichever it is. A row with an opposite row dated inside it falls out;
 * where both kinds are left, neither is inside the other and the verdict is "check". On the SAME dates non-retention,
 * which lets you fish, leaves the limit standing (T349); a closure of fishing does not. */
function innerRows(own: R[]): R[] {
  if (!own.some(isOpening) || own.every(isOpening)) return own;
  const days = new Map(own.map((r) => [r, daysOf(r)] as const));
  const same = (a: R, b: R) => within(days.get(a)!, days.get(b)!) && days.get(a)!.size === days.get(b)!.size;
  const inside = (a: R, b: R) => within(days.get(a)!, days.get(b)!) && !same(a, b);
  return own.filter((r) => !own.some((x) => isOpening(x) !== isOpening(r)
    && (inside(x, r) || (!isOpening(r) && r.may_target === true && same(x, r)))));
}

export interface Verdict {
  s: string;
  t: string;
  n?: string;
  d?: number;
  /** (T332) the open day's quota, a node of the game-fish quota tree; `u` not one reading */
  tree?: QuotaTier;
  u?: 1;
  /** (T356) the region header note whose closure this is */
  c?: string;
  /** (T796 A6) a closure answered by DFO's "Finfish closure": ALL fishing is closed that day, trout included */
  f?: 1;
  /** (T2154, salmon.verdict_on) a `check` from a row nobody could read that can only close: a wider place's closure stands before it */
  w?: 1;
}

/** One location's rules, read once: what verdict_on / gear_on look at for every day. */
class Loc {
  subs = new Map<string, R[]>();
  limits: R[][]; // per species
  unreadable: R[];
  strange: R[][]; // (T2114) per species, the rows that may close it (`mayClose`)
  gear: R[];
  /** (T770) the rows about another fish that are no closure of it: lines of their own, read apart from the gear rows */
  other: R[];
  /** (T770, salmon.py `place_closures`) the rows closing another fish ("No fishing for eulachon"): the closure line `o` */
  closures: R[];
  checks: R[][]; // (T676) per species, the rules whose dates did not read (`check`)
  gearChecks: R[];
  memo = new Map<string, string>();
  verdicts = new Map<string, Verdict>();
  gears = new Map<string, string[]>();
  constructor(public rules: R[]) {
    for (const r of rules) if (r.within) {
      const l = this.subs.get(r.within);
      if (l) l.push(r);
      else this.subs.set(r.within, [r]);
    }
    this.limits = SPECIES.map((sp) => rules.filter((r) => !r.within && !isGear(r) && covers(r, sp) && ("take" in r || "may_target" in r)));
    this.unreadable = rules.filter((r) => !r.within);
    const strange = rules.filter(mayClose);
    this.strange = SPECIES.map((sp) => strange.filter((r) => !speciesOf(r).length || covers(r, sp)));
    this.gear = rules.filter((r) => isGear(r) && (!speciesOf(r).length || SPECIES.some((sp) => covers(r, sp))));
    this.other = rules.filter((r) => otherFish(r) && !isGear(r) && !fishClosure(r));
    this.closures = rules.filter((r) => fishClosure(r) && !isGear(r));
    this.checks = SPECIES.map((sp) => rules.filter((r) => r.check && !r.within && !isGear(r) && (!speciesOf(r).length || covers(r, sp))));
    this.gearChecks = [...this.gear, ...this.other].filter((r) => r.check);
  }
  text(rs: R[]): string {
    const k = rs.map((r) => this.rules.indexOf(r)).join(",");
    let v = this.memo.get(k);
    if (v === undefined) {
      v = text(rs, this.subs);
      this.memo.set(k, v);
    }
    return v;
  }
}

/** salmon.verdict_on over a chain of read locations. (T676) A rule whose dates did not read makes the species' verdict
 * `check` on EVERY day (it may close or open any of them — never a silently missing limit), and an "until further
 * notice" rule fills only the days no dated rule speaks for. */
function verdictOn(chain: Loc[], k: number, md: number): Verdict | null {
  const sp = SPECIES[k]!;
  for (const loc of chain) {
    if (loc.checks[k]!.length) {
      const why = loc.checks[k]!;
      // (T2154) rows that can only close, where the place says nothing else of the fish that day (a known row, or one nobody could read that may
      // open it): a wider closure stands before them
      const gives = why.every((r) => r.check === DATES_UNPARSED && onlyCloses(r))
        && !loc.limits[k]!.some((r) => !r.check && holdsKind(r, md) !== false)
        && !loc.unreadable.some((r) => !r.check && unreadRow(r) && (!speciesOf(r).length || covers(r, sp)) && holdsKind(r, md) !== false && !onlyCloses(r));
      const key = `unparsed${gives ? ":w" : ""}:` + why.map((r) => loc.rules.indexOf(r)).join(",");
      let out = loc.verdicts.get(key);
      if (!out) {
        // each rule's own `check` leads its words (salmon.verdict_on): T676 `DATES_UNPARSED`, or (T679 D6) a row that did not type
        const said = [...new Set(why.map((r) => r.check as string))].join("; ");
        out = { s: "check", t: `${said[0]!.toUpperCase()}${said.slice(1)}: ${loc.text(why)}` };
        const n = notice(why);
        if (n) out.n = n;
        if (gives) out.w = 1;
        loc.verdicts.set(key, out);
      }
      return out;
    }
    const held = heldOn(loc.limits[k]!, md);
    // (T671 D2) a season that does not parse (any row), or a row nobody could type on a day it holds
    const unread = loc.unreadable.filter((r) => (!speciesOf(r).length || covers(r, sp)) && (holdsOn(r, md) === null || (unreadRow(r) && !!holdsKind(r, md))));
    if (held.length) {
      // the species' own row beats an all-salmon row — (T671 D1) unless an All closure that day is not one it is dated
      // inside
      const ownSp = held.filter((r) => speciesOf(r).includes(sp));
      const own = innerRows(ownSp.length ? allClosureWins(ownSp, held.filter((r) => !speciesOf(r).includes(sp))) : held);
      const opens = own.filter((r) => ((r.take as number | undefined) || 0) > 0);
      let s: string;
      let why: R[];
      if (own.some(isOpening) && !own.every(isOpening)) [s, why] = ["check", own]; // (T2084) neither dated inside the other
      else if (opens.length) [s, why] = ["open", opens];
      else if (own.some(releases)) [s, why] = ["release", own.filter(releases)];
      else [s, why] = ["closed", own];
      // (T2114, salmon.verdict_on) words DFO never used before may close it: "check DFO" on that row's days, never the known opening
      // (one "until further notice" speaks before its start only where the opening is such a row too, as `heldOn`)
      const kind = holdsKind(held[0]!, md);
      const strange = s === "open" || s === "release" ? loc.strange[k]!.filter((r) => { const h = holdsKind(r, md); return h === "dated" || (h === "open" && kind === "open"); }) : [];
      if (strange.length) [s, why] = ["check", strange];
      const key = s + ":" + why.map((r) => loc.rules.indexOf(r)).join(",");
      let out = loc.verdicts.get(key);
      if (!out) {
        out = { s, t: strange.length ? text(why.map(saidWhole), loc.subs) : loc.text(why) };
        if (s === "open") {
          // T320 / T332: the species' numbers under the region's bucket (quota.speciesTree)
          Object.assign(out, speciesTree(why, loc.subs) ?? {});
        }
        const n = notice(why);
        if (n) out.n = n;
        // (T796 A6, owner 2026-11-16: "Closes the whole page", salmon.verdict_on) DFO's "Finfish closure" closes ALL
        // fishing on this stretch today, not only salmon: `f: 1`, read by the app from this verdict to close the page
        if (s === "closed" && why.some((r) => r.finfish)) out.f = 1;
        // T356 (salmon.verdict_on): the region header's closure carries its note id
        const hc = [...new Set(why.map((r) => r.header_note).filter((x): x is string => typeof x === "string"))].sort();
        if (hc.length) out.c = hc[0];
        loc.verdicts.set(key, out);
      }
      return out;
    }
    if (unread.length) {
      // (T2154) the same rows over a known opening (`strange`, above) do not give way: a key of its own
      const gives = unread.every(onlyCloses);
      const key = `check${gives ? ":w" : ""}:` + unread.map((r) => loc.rules.indexOf(r)).join(",");
      let out = loc.verdicts.get(key);
      if (!out) loc.verdicts.set(key, (out = { s: "check", t: loc.text(unread), ...(gives ? { w: 1 as const } : {}) }));
      return out;
    }
  }
  return null;
}

/** salmon.place_gear: ONE place's gear lines on a day, in its rows' order. A row closing another fish ("No fishing for
 * eulachon") is NOT one of them (`placeClosures`); another fish's row that is no closure stays a line here, read APART
 * from the gear rows (T770: a bait row never decides whether it holds). Per kind, dated lines first, open-ended ones only
 * where none is; a line whose dates did not read shows on every day, flagged by its text. */
function placeGear(loc: Loc, md: number): string[] {
  const held = new Set([...heldOn(loc.gear, md), ...heldOn(loc.other, md)]);
  const lines = [...loc.rules.filter((r) => held.has(r)), ...loc.gearChecks];
  if (!lines.length) return [];
  const key = lines.map((r) => loc.rules.indexOf(r)).join(",");
  let out = loc.gears.get(key);
  if (!out) loc.gears.set(key, (out = [...new Set(lines.map((r) => (r.check ? `${r.check}: ` : "") + gearText(loc, r)))]));
  return out;
}

/** salmon.gear_text (T870 item 3): a gear line's words — dates holding EVERY day of the year ("Apr 1 to Mar 31") read
 *  "all year" ("Bait ban (all year)"); a row with no dates, an unread season, hours or "until further notice" as before */
function gearText(loc: Loc, r: R): string {
  const w = (r.when ?? {}) as { dates?: unknown[]; unparsed?: unknown[]; open_ended?: boolean; hours?: unknown };
  if (w.dates && w.dates.length && !(w.unparsed && w.unparsed.length) && !w.open_ended && !w.hours && DAYS.every((md) => holdsOn(r, md)))
    return `${r.verbatim || ""} (all year)`;
  return loc.text([r]);
}

/** salmon.gear_on (T770, owner 2026-11-16: "Show both"): every place's lines that hold that day, narrowest place first,
 * the same words once (at the narrowest place) — a wider place's line is never hidden by a narrower one's. */
function gearOn(chain: Loc[], md: number): string[] {
  if (chain.length === 1) return placeGear(chain[0]!, md);
  return [...new Set(chain.flatMap((loc) => placeGear(loc, md)))];
}

/** salmon.closure_line: a fish closure in words, the fish and its days first, then DFO's row: "Eulachon closed all year:
 * No fishing for eulachon" ("all year" when the row holds every day, else its dates). */
function closureLine(r: R): string {
  const fish = String(r.review_reason ?? "").slice(OTHER_FISH.length).trim() || "this fish";
  const when = DAYS.every((md) => holdsOn(r, md)) ? "all year" : whenWords(r.when) || "all year";
  return `${fish.slice(0, 1).toUpperCase()}${fish.slice(1)} closed ${when}: ${r.verbatim || ""}`.replace(/[: ]+$/, "");
}

/** salmon.place_closures: ONE place's closure lines of other fish on a day, read apart from every other row (its own
 * kind: a dated bait row never hides it); a row whose dates did not read shows every day with its `check`. */
function placeClosures(loc: Loc, md: number): string[] {
  if (!loc.closures.length) return [];
  const held = new Set(heldOn(loc.closures, md));
  const lines = [...loc.closures.filter((r) => held.has(r)), ...loc.closures.filter((r) => r.check)];
  return [...new Set(lines.map((r) => (r.check ? `${r.check}: ` : "") + closureLine(r)))];
}

/** salmon.closures_on (T770): every place's closure lines of other fish that day, narrowest first, the same words once —
 * never displaced by another place's line, a gear line or another closure. */
function closuresOn(chain: Loc[], md: number): string[] {
  return [...new Set(chain.flatMap((loc) => placeClosures(loc, md)))];
}

/** (T787, salmon.in_force; owner 2026-11-16: "keep reading them for provenance but mark them hidden somehow so they are
 * ignored") THE ROWS THAT ANSWER: every typed rule but one from a table DFO commented out (`hidden`). Off-season DFO
 * keeps its table of dated openings inside an HTML comment and shows only the header's "no fishing for salmon until
 * further notice" (Regions 4, 5A, 7). `live.ts` `join` and `locationCalendar` read places through this. */
export const inForce = <T extends { hidden?: unknown }>(rules: readonly T[]): T[] => rules.filter((r) => !r.hidden);

export function mapStatus(verdicts: (Verdict | null)[]): string {
  const s = verdicts.map((v) => (v ? v.s : "closed"));
  if (!s.length) return "none";
  for (const st of ["open", "release", "check"]) if (s.includes(st)) return st;
  return "closed";
}

export function runsOf(values: number[]): number[] {
  const out: number[] = [];
  let prev: number | undefined;
  values.forEach((v, i) => {
    if (i === 0 || v !== prev) {
      out.push(i, v);
      prev = v;
    }
  });
  return out;
}

/** salmon._Interner: index by json.dumps(v, sort_keys=True). A value object seen before (the port reuses its verdict
 * and gear objects) is found by identity first — the text key costs a dump per species per day otherwise. */
export class Interner<T> {
  items: T[] = [];
  private ix = new Map<string, number>();
  private seen = new WeakMap<object, number>();
  add(v: T): number {
    if (typeof v === "object" && v !== null) {
      const hit = this.seen.get(v as object);
      if (hit !== undefined) return hit;
      const i = this.addByKey(v);
      this.seen.set(v as object, i);
      return i;
    }
    return this.addByKey(v);
  }
  private addByKey(v: T): number {
    const k = dumps(v, { sortKeys: true });
    let i = this.ix.get(k);
    if (i === undefined) {
      i = this.items.length;
      this.ix.set(k, i);
      this.items.push(v);
    }
    return i;
  }
}

/**
 * (T2114) A PLACE HELD AT ITS LAST ANSWERS (`live.carry`) WHILE A NEW ROW ON IT, WHICH DID NOT TYPE, SAYS THAT SOMETHING IS CLOSED: on that row's
 * days its salmon read `v` ("check DFO") and not the old opening, nor a wider place's. A fish that the last answers close stays closed.
 * (T2154) Where the place's last answers said nothing of the fish and the rows can only close (`w`), a wider place's closure stands.
 * One "until further notice" is every day but those from `today` (MMDD) to a start
 * still ahead: by three months at most, since a later one is last year's.
 */
export function maybeClosed(sp: readonly (readonly number[])[], may: readonly Pick<R, "species" | "when" | "verbatim">[], v: number, verdicts: Interner<unknown>, today: number): number[][] {
  const now = DAYS.indexOf(today);
  const ahead = (r: R, md: number) => r.when!.dates!.every((x) => { const start = DAYS.indexOf(x.from_month * 100 + x.from_day); return start - now <= 92 && today <= md && DAYS.indexOf(md) < start; });
  return sp.map((runs, k) => {
    const mine = may.map((r) => r as R).filter((r) => !speciesOf(r).length || covers(r, SPECIES[k]!));
    if (!mine.length) return [...runs];
    let at = 0;
    return runsOf(DAYS.map((md, d) => {
      while (at + 2 < runs.length && runs[at + 2]! <= d) at += 2;
      const was = runs[at + 1] ?? -1;
      const shut = mine.filter((r) => { const h = holdsKind(r, md); return h === "dated" || (h === "open" && !ahead(r, md)); });
      const old = was < 0 ? null : (verdicts.items[was] as Verdict);
      if (!shut.length || old?.s === "closed") return was;
      return (!old || old.w) && shut.every(onlyCloses) ? verdicts.add({ ...(verdicts.items[v] as Verdict), w: 1 }) : v;
    }));
  });
}

/** live.location_calendar: one location's year. (T787) Only the rows in force: a row from a table DFO commented out
 * says nothing (`inForce`). (T770) `o`: another fish's closure lines per day (`closuresOn`), runs of an index into the
 * gear table (-1 none), absent where none. */
export function locationCalendar(rules: R[], verdicts: Interner<unknown>, gears: Interner<unknown>): { sp: number[][]; g: number[]; o?: number[] } {
  const chain = [new Loc(inForce(rules))];
  const perSp: number[][] = SPECIES.map(() => []);
  const gear: number[] = [];
  const shut: number[] = [];
  for (const md of DAYS) {
    for (let k = 0; k < SPECIES.length; k++) {
      const v = verdictOn(chain, k, md);
      perSp[k]!.push(v ? verdicts.add(v) : -1);
    }
    const g = gearOn(chain, md);
    gear.push(g.length ? gears.add(g) : -1);
    const o = closuresOn(chain, md);
    shut.push(o.length ? gears.add(o) : -1);
  }
  return { sp: perSp.map(runsOf), g: runsOf(gear), ...(shut.some((x) => x >= 0) ? { o: runsOf(shut) } : {}) };
}
