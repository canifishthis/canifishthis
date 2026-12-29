/**
 * (T1332) THE WATER FACTS: the release's `water-facts` file (ONE file of every table, owner 2026-11-30; the credits are
 * per source on the Credits page) decoded into each water's facts — fish seen, salmon / steelhead reach, falls, dams,
 * rapids, the stream's size and temperature, the lakes it runs through, a lake's depths and survey, public access,
 * fishways.
 *
 * The contract is Python's (`pipeline/atlas/water_facts/schema.py`); everything this reads from it — the tables, their
 * columns, units, enums, the layout's constants — is GENERATED into `waterFacts.generated.ts` (AGENTS 40). The encoder
 * is `pipeline/deliver/water_facts.py`; both are pinned by one shared fixture (`app/fixtures/water-facts/`).
 *
 * Layout (little-endian, varints LEB128): b"BCWF", u8 1, 8 bytes section_handles, 8 bytes core's items digest, n_items,
 * the string table (count, lengths, bytes), then the tables (count; per table its id, body length, body). A body: n
 * waters, n rows, the ord column (u8 coding: 0 gaps, 1 bitmap; length; bytes), for a many-row table the rows per water
 * (count - 1, a value column), then each column (u8 coding, length, bytes) in contract order.
 *
 * REFUSED (a `WaterFactsError`, never an empty answer): a wrong magic or version, another atlas's handles, another core's
 * items digest (ords are per release), an unknown table id or coding, a body that does not end where it says.
 *
 * ABSENCE (AGENTS 32): a value the file does not hold is null; a table with nothing for the water is null (one row) or
 * [] (many). A release with no file has no `WaterFacts` at all (the source answers null: "not asked").
 */
import {
  WATER_FACTS_CODINGS, WATER_FACTS_ENUMS, WATER_FACTS_FILES, WATER_FACTS_LAYOUT_VERSION, WATER_FACTS_MAGIC,
  WATER_FACTS_ORD_CODINGS, WATER_FACTS_TABLES,
  type AccessPointsRow, type WaterFactsColumn, type WaterFactsFile, type WaterFactsTable, type WaterFactsTables,
} from "./waterFacts.generated";
import { hex2 } from "./format";

export type { AccessPointsRow, WaterFactsTables } from "./waterFacts.generated";

/** The release file, and the small one beside it with the names of the parks a water is near (T1939; `schema.RELEASE_FILES` says why). */
export const WATER_FACTS_FILE = "water-facts" satisfies WaterFactsFile;
export const WATER_PARKS_FILE = "water-parks" satisfies WaterFactsFile;

export class WaterFactsError extends Error {}

/** What the files must have been cut against: the release's handles and its core's `meta.items_digest`. */
export interface WaterFactsExpect {
  readonly handles: string;
  readonly items: string;
  /** core's item count, when known: the file's `n_items` must equal it */
  readonly nItems?: number;
}

/** One water's facts: a one-row table's row (null: none), a many-row table's rows ([]: none listed). */
export type WaterFactsOf = {
  readonly [K in keyof WaterFactsTables]: WaterFactsTables[K] extends readonly (infer R)[] ? readonly R[] : WaterFactsTables[K] | null;
};

export interface WaterFacts {
  readonly handles: string;
  readonly items: string;
  /** the facts of the water with core `item.ord` = `ord` */
  of(ord: number): WaterFactsOf;
  /** (T1119) every water's access points, as the file has them: a point two waters share is there twice (`launchMarks` keeps one) */
  accessPoints(): readonly AccessPointsRow[];
}

type Value = number | string | boolean | null;

class Reader {
  constructor(readonly b: Uint8Array, public i: number, readonly end: number, readonly what: string) {}
  uv(): number {
    let n = 0, mul = 1;
    for (;;) {
      if (this.i >= this.end) throw new WaterFactsError(`${this.what}: truncated`);
      const x = this.b[this.i++]!;
      n += (x & 0x7f) * mul;
      if (!(x & 0x80)) return n;
      mul *= 128;
      if (mul > 2 ** 56) throw new WaterFactsError(`${this.what}: a varint past what a number holds`);
    }
  }
  u8(): number {
    if (this.i >= this.end) throw new WaterFactsError(`${this.what}: truncated`);
    return this.b[this.i++]!;
  }
  take(n: number): Uint8Array {
    if (this.i + n > this.end) throw new WaterFactsError(`${this.what}: truncated`);
    this.i += n;
    return this.b.subarray(this.i - n, this.i);
  }
}

const unzigzag = (z: number): number => (z % 2 === 0 ? z / 2 : -(z + 1) / 2);

function bits(r: Reader, n: number): boolean[] {
  const b = r.take(Math.ceil(n / 8));
  const out: boolean[] = new Array(n);
  for (let i = 0; i < n; i++) out[i] = ((b[i >> 3]! >> (i & 7)) & 1) === 1;
  return out;
}

function planes(r: Reader, n: number): number[] {
  const w = r.u8();
  if (w < 1 || w > 6) throw new WaterFactsError(`${r.what}: plane width ${w}`);
  const b = r.take(w * n);
  const out: number[] = new Array(n).fill(0);
  for (let p = 0, mul = 1; p < w; p++, mul *= 256) for (let i = 0; i < n; i++) out[i] = out[i]! + b[p * n + i]! * mul;
  return out;
}

/** One value column of `n` rows (the stored integers, null = absent). Exported for the coding vectors' test. */
export function decodeWaterFactsValues(coding: number, data: Uint8Array, n: number, what = "water facts"): (number | null)[] {
  const r = new Reader(data, 0, data.length, what);
  let out: (number | null)[];
  if (coding === 0) {
    out = [];
    for (let k = 0; k < n; k++) { const x = r.uv(); out.push(x === 0 ? null : x - 1); }
  } else if (coding === 1) {
    out = bits(r, n).map((p) => (p ? r.uv() : null));
  } else if (coding === 2) {
    out = planes(r, n).map((x) => (x === 0 ? null : x - 1));
  } else if (coding === 3) {
    const pres = bits(r, n);
    const xs = planes(r, pres.filter(Boolean).length);
    let j = 0;
    out = pres.map((p) => (p ? xs[j++]! : null));
  } else if (coding === 4) {
    out = bits(r, n).map((x) => (x ? 1 : 0));
  } else if (coding === 5) {
    out = [];
    let prev = 0;
    for (let k = 0; k < n; k++) {
      const x = r.uv();
      if (x === 0) out.push(null);
      else { prev += unzigzag(x - 1); out.push(prev); }
    }
  } else {
    throw new WaterFactsError(`${what}: unknown coding ${coding}`);
  }
  if (r.i !== data.length)
    throw new WaterFactsError(`${what}: ${data.length - r.i} trailing bytes in a ${WATER_FACTS_CODINGS[coding]} column`);
  return out;
}

function decodeOrds(coding: number, data: Uint8Array, n: number, nItems: number, what: string): number[] {
  const r = new Reader(data, 0, data.length, what);
  const out: number[] = [];
  if (coding === 0) {
    let prev = -1;
    for (let k = 0; k < n; k++) { prev += r.uv() + 1; out.push(prev); }
  } else if (coding === 1) {
    bits(r, nItems).forEach((f, i) => { if (f) out.push(i); });
    if (out.length !== n) throw new WaterFactsError(`${what}: the ord bitmap holds ${out.length} waters, the body says ${n}`);
  } else {
    throw new WaterFactsError(`${what}: unknown ord coding ${coding}`);
  }
  if (r.i !== data.length) throw new WaterFactsError(`${what}: trailing bytes in the ${WATER_FACTS_ORD_CODINGS[coding]} ord column`);
  if (out.length && out[out.length - 1]! >= nItems) throw new WaterFactsError(`${what}: an ord past n_items ${nItems}`);
  return out;
}

/** A stored integer as the value the app shows: the column's unit applied, an enum by its member, a bool as one. */
function apply(c: WaterFactsColumn, v: number | null, strings: readonly string[], what: string): Value {
  if (v === null) return null;
  if (c.kind === "int") v = unzigzag(v);
  switch (c.kind) {
    case "bool": return v === 1;
    case "enum": {
      const e = WATER_FACTS_ENUMS[c.enum!][v];
      if (e === undefined) throw new WaterFactsError(`${what}.${c.name}: ${v} is outside ${c.enum}`);
      return e;
    }
    case "str": {
      const s = strings[v];
      if (s === undefined) throw new WaterFactsError(`${what}.${c.name}: a string index past the table`);
      return s;
    }
    case "item": return v;
  }
  const a = c.apply;
  if (a.div !== undefined) return v / a.div;
  if (a.add !== undefined) return v + a.add;
  if (a.sig2) {
    const m = (v % 90) + 10, e = Math.floor(v / 90) - 2;
    return e >= 1 ? m * 10 ** (e - 1) : m / 10 ** (1 - e);
  }
  return v;
}

/** One decoded table: per water its first row and row count, and the rows' column values. */
interface Decoded {
  readonly table: WaterFactsTable;
  readonly at: ReadonlyMap<number, readonly [number, number]>;
  readonly cols: readonly Value[][];
}

function hex(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += hex2(x);
  return s;
}

/** One release file, whole: refused unless it is `file`'s layout cut against `expect`. */
function decodeWaterFactsFile(file: WaterFactsFile, b: Uint8Array, expect: WaterFactsExpect): Map<string, Decoded> {
  const what = `water facts ${file}`;
  if (b.length < 22 || WATER_FACTS_MAGIC.some((m, i) => b[i] !== m) || b[4] !== WATER_FACTS_LAYOUT_VERSION)
    throw new WaterFactsError(`${what}: not a ${WATER_FACTS_FILES[file]} file (magic / version)`);
  const handles = hex(b.subarray(5, 13)), items = hex(b.subarray(13, 21));
  if (handles !== expect.handles) throw new WaterFactsError(`${what}: built for handles ${handles}, not ${expect.handles}`);
  if (items !== expect.items) throw new WaterFactsError(`${what}: cut against another core (items ${items}, not ${expect.items})`);
  const r = new Reader(b, 21, b.length, what);
  const nItems = r.uv();
  if (expect.nItems !== undefined && nItems !== expect.nItems)
    throw new WaterFactsError(`${what}: ${nItems} items, core has ${expect.nItems}`);
  const td = new TextDecoder("utf-8", { fatal: true });
  const lens = Array.from({ length: r.uv() }, () => r.uv());
  const strings = lens.map((n) => td.decode(r.take(n)));
  const ts = WATER_FACTS_TABLES.filter((t) => t.file === file);
  const out = new Map<string, Decoded>();
  let last = -1;
  for (let k = r.uv(); k > 0; k--) {
    const id = r.uv();
    const t = ts[id];
    if (!t) throw new WaterFactsError(`${what}: unknown table id ${id}`);
    if (id <= last) throw new WaterFactsError(`${what}: table ids out of order`);
    last = id;
    const size = r.uv();
    const end = r.i + size;
    if (end > b.length) throw new WaterFactsError(`${what}: ${t.name} truncated`);
    const br = new Reader(b, r.i, end, `${what} ${t.name}`);
    const nW = br.uv(), nR = br.uv();
    const block = (): [number, Uint8Array] => { const c = br.u8(); return [c, br.take(br.uv())]; };
    const [oc, od] = block();
    const ords = decodeOrds(oc, od, nW, nItems, br.what);
    const at = new Map<number, readonly [number, number]>();
    if (t.many) {
      const [cc, cd] = block();
      const cnt = decodeWaterFactsValues(cc, cd, nW, `${br.what} rows`);
      let start = 0;
      ords.forEach((o, j) => {
        const c = cnt[j];
        if (c === null || c === undefined) throw new WaterFactsError(`${br.what}: a water with no row count`);
        at.set(o, [start, c + 1]);
        start += c + 1;
      });
      if (start !== nR) throw new WaterFactsError(`${br.what}: the row counts do not sum to ${nR}`);
    } else {
      if (nW !== nR) throw new WaterFactsError(`${br.what}: a one-row table with ${nR} rows over ${nW} waters`);
      ords.forEach((o, j) => at.set(o, [j, 1]));
    }
    const cols = t.columns.map((c) => {
      const [vc, vd] = block();
      return decodeWaterFactsValues(vc, vd, nR, `${br.what}.${c.name}`).map((v) => apply(c, v, strings, br.what));
    });
    if (br.i !== end) throw new WaterFactsError(`${br.what}: ${end - br.i} trailing bytes in the body`);
    r.i = end;
    out.set(t.name, { table: t, at, cols });
  }
  if (r.i !== b.length) throw new WaterFactsError(`${what}: ${b.length - r.i} trailing bytes`);
  return out;
}

/**
 * The release's water facts (`water-facts`), decoded whole here, so a bad file fails the read, never a later water. `parks`: the release's
 * `water-parks`, null when it names none (one cut before 1.1.0).
 */
export function decodeWaterFacts(b: Uint8Array, expect: WaterFactsExpect, parks: Uint8Array | null = null): WaterFacts {
  const tables = new Map([...decodeWaterFactsFile(WATER_FACTS_FILE, b, expect), ...(parks ? decodeWaterFactsFile(WATER_PARKS_FILE, parks, expect) : [])]);
  const row = (d: Decoded, j: number): Record<string, Value> => Object.fromEntries(d.table.columns.map((c, ci) => [c.name, d.cols[ci]![j] ?? null]));
  return {
    handles: expect.handles,
    items: expect.items,
    accessPoints() {
      const d = tables.get("access_points");
      return Array.from({ length: d?.cols[0]?.length ?? 0 }, (_, j) => row(d!, j)) as unknown as AccessPointsRow[];
    },
    of(ord) {
      const out: Record<string, unknown> = {};
      for (const t of WATER_FACTS_TABLES) {
        const d = tables.get(t.name);
        const span = d?.at.get(ord);
        const rows: Record<string, Value>[] = [];
        if (d && span) {
          for (let j = span[0]; j < span[0] + span[1]; j++)
            rows.push(row(d, j));
        }
        out[t.name] = t.many ? rows : (rows[0] ?? null);
      }
      return out as unknown as WaterFactsOf;
    },
  };
}
