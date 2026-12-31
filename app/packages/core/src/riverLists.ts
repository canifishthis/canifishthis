/**
 * (T2165, owner 2026-12-31 "We could make 1.1.0 capable of handling new data so we could update conditions quality with only feed changes")
 * THE RIVER LISTS: which gauges, and which places of a computer model, answer the FLOW of a stretch of river, given by the gauge feed.
 *
 * NOTHING WRITES THEM YET, and with none the app reads the release's own lists (`flow-near`, T2143) exactly as before. When the feed's index
 * names a file (`rivers`), its stretches take their list from it and every other stretch keeps the release's.
 *
 * What a list can say beyond the release's: that all of its gauges count together (`pool`), how many days ahead it is good for (`days`) and
 * whether for Change (`change`), how much of it must be reporting before anything is shown (`least`), how far off it usually is (`pm`), a
 * line that says what it rests on (`note`) and the credits its model asks for (`credits`). A list with no gauge shows nothing. A model's
 * place never stands alone: a list that has one has a gauge too.
 *
 * BOUND TO ONE CUT OF THE SECTIONS (`section_handles`), as the run timing is: sections are not durable (AGENTS 5), so a file made for
 * another cut is not used. The index names a LIST of files, so one index can serve apps and releases of several ages; an app takes the first
 * it can use. A key this app does not know REFUSES the file: a later limit ("not in winter") would else be dropped without a word. So an
 * addition is a new format, named beside the old one. Anything out of shape throws, and the caller reports it and keeps the release's lists.
 */
import { FEED_FORMATS } from "./feedFormats.generated";
import { FORECAST_DAYS, NEAR_SPEAK, NEAR_STEPS } from "./gauge-policy.generated";
import type { FlowNear } from "./paint";

/** What a list from the feed says of itself, beside its gauges. */
export interface RiverEstimate {
  readonly pool: boolean;
  /** the last day ahead it answers for; 0: today only */
  readonly days: number;
  readonly change: boolean;
  /** 0–1: the part of the list's shares that must be reporting */
  readonly least: number;
  /** by day, 0 today to `days`: how far off the whole list's answer usually is, in points. Null, today without a model's place only: the usual table's */
  readonly plusMinus: readonly (number | null)[];
  readonly note: string | null;
  readonly credits: readonly string[];
}
export interface RiverPoint { readonly id: string; readonly areaKm2: number; readonly share: number }
/** `FlowNear` with what the feed's lists add, by list; a list of the release has neither. */
export interface RiverLists extends FlowNear {
  estimates: readonly (RiverEstimate | undefined)[];
  points: readonly (readonly RiverPoint[])[];
}

/** A file the index names: beside it under the feed's own address, held to its size and hash. */
export interface FeedFile { readonly url: string; readonly bytes: number; readonly sha256: string }
export interface RiversRef { readonly section_handles: string; readonly lists: FeedFile; readonly points: FeedFile | null }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const fail = (what: string): never => { throw new Error(`river lists: ${what}`); };
const num = (v: unknown, what: string, lo: number, hi: number): number =>
  (typeof v === "number" && v >= lo && v <= hi ? v : fail(`${what} is ${JSON.stringify(v)}`));
const int = (v: unknown, what: string, lo: number, hi: number): number => (Number.isInteger(v) ? num(v, what, lo, hi) : fail(`${what} is ${JSON.stringify(v)}`));
const str = (v: unknown, what: string): string => (typeof v === "string" && v ? v : fail(`${what} is ${JSON.stringify(v)}`));
const arr = (v: unknown, what: string): readonly unknown[] => (Array.isArray(v) ? v : fail(`${what} is no list`));

function fileOf(v: unknown, what: string): FeedFile {
  if (!isObj(v)) return fail(`${what} is no file`);
  const url = str(v.url, `${what} url`);
  // one name in one folder at most, never another host or a way up
  if (!/^[\w-]+(\/[\w-]+)?\.json$/.test(url)) fail(`${what} url is ${JSON.stringify(url)}`);
  const sha256 = str(v.sha256, `${what} sha256`);
  if (!/^[0-9a-f]{64}$/.test(sha256)) fail(`${what} sha256 is ${JSON.stringify(sha256)}`);
  return { url, bytes: int(v.bytes, `${what} bytes`, 1, 4_000_000), sha256 };
}

/** The index's `rivers`. Null: it names none for these sections in a format this app reads. Throws on one out of shape. */
export function riversRef(index: unknown, handles: string): RiversRef | null {
  const all = isObj(index) ? index.rivers : undefined;
  if (all === undefined || all === null) return null;
  const r = arr(all, "the index's rivers").find((x) => isObj(x) && x.format === FEED_FORMATS.riverLists && x.section_handles === handles);
  if (!isObj(r)) return null;
  return { section_handles: str(r.section_handles, "section_handles"), lists: fileOf(r.lists, "lists"), points: r.points == null ? null : fileOf(r.points, "points") };
}

const known = (o: Obj, keys: readonly string[], what: string): void => {
  const more = Object.keys(o).filter((k) => !keys.includes(k));
  if (more.length) fail(`${what} has ${more.join(", ")}, which this app does not know`);
};
/** Bits of a mask: a list holds no more gauges than one keeps (`FlowNear.small`, and the release's reader keys on 20). */
const MOST_GAUGES = 20;

/** `river-lists/1`, whole and checked. `handles`: the section handles of the release it is laid over. Throws on anything out of shape. */
export function decodeRiverLists(doc: unknown, handles: string): RiverLists {
  if (!isObj(doc) || doc.format !== FEED_FORMATS.riverLists) return fail(`not a ${FEED_FORMATS.riverLists} file`);
  if (doc.section_handles !== handles) return fail(`cut for section handles ${String(doc.section_handles)}, not ${handles}`);
  known(doc, ["format", "section_handles", "small_ratio", "texts", "gauges", "points", "lists", "sid", "list", "km2", "alone"], "the file");
  const ratio = num(doc.small_ratio, "small_ratio", 1, 1e9);
  const texts = arr(doc.texts, "texts").map((t, i) => str(t, `text ${i}`));
  const text = (v: unknown, what: string): string => texts[int(v, what, 0, texts.length - 1)]!;
  const gauges = arr(doc.gauges, "gauges").map((g, i) => {
    const [station, areaKm2, years, regulated] = arr(g, `gauge ${i}`);
    return { station: str(station, `gauge ${i}`), areaKm2: num(areaKm2, `gauge ${i} km²`, 1e-6, 1e8), years: int(years, `gauge ${i} years`, 1, 300),
             regulated: int(regulated, `gauge ${i} regulated`, 0, 1) === 1 };
  });
  const places = arr(doc.points, "points").map((p, i) => {
    const [id, areaKm2] = arr(p, `point ${i}`);
    return { id: str(id, `point ${i}`), areaKm2: num(areaKm2, `point ${i} km²`, 1e-6, 1e8) };
  });
  const share = (v: unknown, what: string): number => (v === 0 ? fail(`${what} is 0`) : num(v, what, 0, NEAR_STEPS));
  const lists: FlowNear["lists"][number][] = [], points: (readonly RiverPoint[])[] = [], estimates: RiverEstimate[] = [];
  arr(doc.lists, "lists").forEach((l, i) => {
    if (!isObj(l)) return fail(`list ${i} is no object`);
    known(l, ["g", "p", "pool", "days", "change", "least", "pm", "note", "credits"], `list ${i}`);
    const g = arr(l.g, `list ${i} gauges`).map((m) => {
      const [k, s, same] = arr(m, `list ${i} gauge`);
      return { ...gauges[int(k, `list ${i} gauge`, 0, gauges.length - 1)]!, share: share(s, `list ${i} share`), sameRiver: int(same, `list ${i} same river`, 0, 1) === 1 };
    });
    const p = arr(l.p ?? [], `list ${i} points`).map((m) => {
      const [k, s] = arr(m, `list ${i} point`);
      return { ...places[int(k, `list ${i} point`, 0, places.length - 1)]!, share: share(s, `list ${i} point share`) };
    });
    if (g.length > MOST_GAUGES) fail(`list ${i} has ${g.length} gauges`);
    if (new Set(g.map((m) => m.station)).size !== g.length || new Set(p.map((m) => m.id)).size !== p.length) fail(`list ${i} names one twice`);
    // one list is counted by its best `NEAR_SPEAK`: with a model in it, none may be crowded out, or the gauges could be
    if (p.length && g.length + p.length > NEAR_SPEAK) fail(`list ${i} has ${g.length} gauges and ${p.length} model's places, more than are counted`);
    if (p.length && !g.length) fail(`list ${i} has a model's place and no gauge`);
    const last = FORECAST_DAYS[FORECAST_DAYS.length - 1]!;
    lists.push(g);
    points.push(p);
    estimates.push({
      pool: int(l.pool ?? 0, `list ${i} pool`, 0, 1) === 1, days: int(l.days ?? 0, `list ${i} days`, 0, last), change: int(l.change ?? 0, `list ${i} change`, 0, 1) === 1,
      least: num(l.least ?? 0, `list ${i} least`, 0, 1),
      plusMinus: arr(l.pm ?? [], `list ${i} pm`).map((x) => (x === null ? null : num(x, `list ${i} pm`, 0, 100))),
      note: l.note === undefined ? null : text(l.note, `list ${i} note`), credits: arr(l.credits ?? [], `list ${i} credits`).map((c) => text(c, `list ${i} credit`)),
    });
    const { days, plusMinus: pm } = estimates[i]!;
    if (g.length && (pm.length !== days + 1 || pm.some((x, day) => x === null && (day > 0 || p.length > 0)))) fail(`list ${i} does not say how far off it is on each day`);
    // a model's words are part of its licence: never a point with no credit
    if (p.length && !estimates[i]!.credits.length) fail(`list ${i} has a model's place and no credit`);
  });
  const step = arr(doc.sid, "sid"), n = step.length;
  const of = arr(doc.list, "list"), km2 = arr(doc.km2, "km2"), lone = arr(doc.alone, "alone");
  if (of.length !== n || km2.length !== n || lone.length !== n) fail(`${n} sections, ${of.length} lists, ${km2.length} areas, ${lone.length} marks`);
  const sids = new Uint32Array(n), list = new Uint32Array(n), areaKm2 = new Float64Array(n), alone = new Uint8Array(n), small = new Uint32Array(n);
  for (let i = 0, s = 0; i < n; i++) {
    s += int(step[i], "sid step", i ? 1 : 0, 2 ** 31);
    if (s > 0xffffffff) fail("a section past the last");
    sids[i] = s;
    list[i] = int(of[i], "list", 0, lists.length - 1);
    areaKm2[i] = num(km2[i], "km2", 1e-6, 1e8);
    alone[i] = int(lone[i], "alone", 0, 1);
    lists[list[i]!]!.forEach((m, k) => { if (areaKm2[i]! <= m.areaKm2 / ratio) small[i]! |= 1 << k; });
  }
  return { lists, points, estimates, sids, list, areaKm2, alone, small };
}

/** The feed's lists laid over the release's: a stretch the feed names is answered by its list, every other as the release says. */
export function layRiverLists(own: FlowNear | null, feed: RiverLists): RiverLists {
  if (!own) return feed;
  const from = own.lists.length;
  const rows: { sid: number; f: FlowNear; i: number; at: number }[] = [];
  let i = 0, j = 0;
  while (i < own.sids.length || j < feed.sids.length) {
    const a = i < own.sids.length ? own.sids[i]! : Infinity, b = j < feed.sids.length ? feed.sids[j]! : Infinity;
    if (b <= a) { rows.push({ sid: b, f: feed, i: j++, at: from }); if (a === b) i++; }
    else rows.push({ sid: a, f: own, i: i++, at: 0 });
  }
  return {
    lists: [...own.lists, ...feed.lists],
    points: [...own.lists.map(() => []), ...feed.points],
    estimates: [...own.lists.map(() => undefined), ...feed.estimates],
    sids: Uint32Array.from(rows, (r) => r.sid), list: Uint32Array.from(rows, (r) => r.f.list[r.i]! + r.at),
    areaKm2: Float64Array.from(rows, (r) => r.f.areaKm2[r.i]!), alone: Uint8Array.from(rows, (r) => r.f.alone[r.i]!), small: Uint32Array.from(rows, (r) => r.f.small[r.i]!),
  };
}

/** One row of `river-points/1`: a gauge's row of the index, flow only. */
export interface RiverPoints { readonly fetchedAt: string; readonly stations: Record<string, { percentile: null; observedAt: string } & Obj> }

/** `river-points/1`, checked: the ranks are ranks and each row says when it is for. Throws on anything out of shape. */
export function decodeRiverPoints(doc: unknown): RiverPoints {
  if (!isObj(doc) || doc.format !== FEED_FORMATS.riverPoints) return fail(`not a ${FEED_FORMATS.riverPoints} file`);
  const time = (v: unknown, what: string): string => (Number.isFinite(Date.parse(str(v, what))) ? (v as string) : fail(`${what} is ${JSON.stringify(v)}`));
  const fetchedAt = time(doc.fetchedAt, "fetchedAt");
  if (!isObj(doc.points)) return fail("points is no object");
  const stations: RiverPoints["stations"] = {};
  for (const [id, r] of Object.entries(doc.points)) {
    if (!isObj(r)) return fail(`point ${id} is no object`);
    const ahead: Record<string, { discharge: number }> = {};
    for (const [day, v] of Object.entries(isObj(r.ahead) ? r.ahead : {})) ahead[day] = { discharge: num(v, `point ${id} day ${day}`, 0, 1) };
    stations[id] = { percentile: null, observedAt: time(r.at, `point ${id} at`), ...(r.now == null ? {} : { discharge: num(r.now, `point ${id} now`, 0, 1) }), ahead };
  }
  return { fetchedAt, stations };
}
