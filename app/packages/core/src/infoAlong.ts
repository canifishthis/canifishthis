/**
 * (T1332 stage C, owner 2026-11-30: "along the river should fold into the stream image instead") "ALONG THE RIVER": the
 * falls, dams, fishways and lakes on a stream's main stem, ordered by km from the mouth and numbered 1..n — the same
 * numbers stand on the stream's map card. Each row: its km, its words, a sub line (a height), and where on the map its
 * number stands (`at`, a place on the main stem: `infoReach.ts` `stemPoint`; null: not placed, the number is in the list
 * only).
 *
 * Fishways are NOT A COMPLETE LIST (owner): one listed is a fishway, none listed is no claim of none — said in the caption.
 * A falls from `falls_osm` leans on OpenStreetMap (ODbL): marked †, and the caption then credits it.
 */
import { infoNoun } from "./infoCard";
import { kmText } from "./format";
import { heightWords } from "./obstacles";
import type { Units } from "./units";
import { INFO_CARD_WORDS } from "./infoWords";
import { kmFromMouth, stemPoint, type Stem, type StemPoint } from "./infoReach";
import type { WaterFactsOf } from "./waterFacts";

const A = INFO_CARD_WORDS.along;

export type AlongKind = "falls" | "dam" | "fishway" | "lake";
/** At one km, the order the rows stand in: a lake's outlet dam below the lake (the looks' Cowichan Lake Weir). */
const KIND_ORDER: readonly AlongKind[] = ["falls", "dam", "fishway", "lake"];

/** a length and a place are rounded apart */
const PAST_KM = 0.5;
/** the capitals that are no word of a dam's name: power plants, waterworks and creeks by their letters */
const LETTERS = new Set(["IPP", "HEF", "HE", "BMID", "LLO", "KLO", "IR", "BC", "BX"]), JOINS = new Set(["AND", "OF", "THE"]);
/** (T2212) "KENNEY DAM" as "Kenney Dam": the dam list writes most names in capitals. A name with no whole word in capitals is left as it is. */
export function plainCase(name: string): string {
  if (!/\p{Lu}{4}/u.test(name)) return name;
  const word = (w: string) => w.charAt(0) + w.slice(1).toLowerCase();
  return name.replace(/\p{Lu}[\p{Lu}']*(?![\p{Ll}])/gu, (w, at: number) => (w.length === 1 || LETTERS.has(w) ? w : at > 0 && JOINS.has(w) ? w.toLowerCase()
    : /^[DO]'/.test(w) ? w.slice(0, 2) + word(w.slice(2)) : /^MC\p{Lu}{2}/u.test(w) ? `Mc${word(w.slice(2))}` : word(w)));
}

export interface AlongRow {
  /** 1..n, mouth first: the number on the map */
  readonly n: number;
  readonly key: string;
  readonly kind: AlongKind;
  readonly km: number;
  /** the km column's figure ("15.7"; the column's heading says what it is, `kmHead`) */
  readonly kmText: string;
  /** the thing's name, or what it is when it has none ("Skutz Falls", "Dam"); an OSM one marked † */
  readonly words: string;
  /** what it is and how high, in small words ("falls, 10 m high"; with Imperial chosen "falls, 10 m · 33 ft high"); a name that already says it is not told again */
  readonly sub: string | null;
  readonly osm: boolean;
  /** a lake row's water (core `item.ord`), to open it */
  readonly lake: number | null;
  readonly at: StemPoint | null;
  readonly label: string;
}

export interface AlongRiver {
  readonly title: string;
  /** "2 falls · 1 dam · 1 fishway · 1 lake" */
  readonly summary: string;
  readonly rows: readonly AlongRow[];
  readonly caption: string;
  /** the km column's heading ("km from the mouth") */
  readonly kmHead: string;
}

/**
 * The rows of a stream's main stem. `lakeName` names a lake it runs through (core's name for that ord; null: none known,
 * "Runs through a lake"); `stem` (null: not measured) places each number. Null: nothing listed.
 */
export function alongTheRiver(f: WaterFactsOf | null, o: { lakeName: (ord: number) => string | null; stem: Stem | null; units: Units; outsideKm?: number }):
    AlongRiver | null {
  if (!f) return null;
  type Raw = Omit<AlongRow, "n" | "at" | "label" | "kmText">;
  const raw: Raw[] = [];
  // (T2212) the lakes and dams above a river's own end are other water's (the Nechako's reservoir). Its length leaves out what runs outside B.C., its line does
  // not: the Kettle's lakes, past its loop through Washington, are its own
  const end = o.stem ? Math.max(0, ...o.stem.spans.map((x) => x.hi)) / 1000 : 0, km = f.stream?.length ? Math.max(f.stream.length, end) : null, on = (r: { readonly km: number }) => km === null || r.km <= km + PAST_KM;
  const noun = infoNoun("stream", f.stream);
  // (owner 2026-11-30 "B", plain English) the name, then what it is ("falls", unless the name says it) and how high
  const sub = (kind: "falls" | "dam" | "fishway", name: string | null, h: number | null): string | null => {
    const parts = [name && !name.toLowerCase().includes(A.kind[kind]) ? A.kind[kind] : null, h !== null ? A.high(heightWords(h, o.units)) : null]
      .filter((x): x is string => x !== null);
    return parts.length ? parts.join(", ") : null;
  };
  for (const [rows, osm] of [[f.falls, false], [f.falls_osm, true]] as const) {
    for (const r of rows.filter(on)) {
      raw.push({ key: `falls:${r.km}:${r.name ?? ""}:${osm ? "osm" : ""}`, kind: "falls", km: r.km, osm, lake: null,
                 words: `${r.name ?? A.falls}${osm ? ` ${INFO_CARD_WORDS.osmMark}` : ""}`, sub: sub("falls", r.name, r.height_m) });
    }
  }
  for (const r of f.dams.filter(on)) {
    raw.push({ key: `dam:${r.km}:${r.name ?? ""}`, kind: "dam", km: r.km, osm: false, lake: null,
               words: r.name ? plainCase(r.name) : A.dam, sub: sub("dam", r.name, r.height_m) });
  }
  for (const r of f.fishways.filter(on)) {
    raw.push({ key: `fishway:${r.km}:${r.name ?? ""}`, kind: "fishway", km: r.km, osm: false, lake: null,
               words: r.name ?? A.fishway, sub: sub("fishway", r.name, null) });
  }
  for (const r of f.stream_lakes.filter(on)) {
    const name = o.lakeName(r.lake);
    raw.push({ key: `lake:${r.km}:${r.lake}`, km: r.km, kind: "lake" as const, osm: false, lake: r.lake,
               words: name ?? A.aLake, sub: A.throughLake(noun) });
  }
  if (!raw.length) return null;
  raw.sort((a, b) => a.km - b.km || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.words.localeCompare(b.words));
  const rows = raw.map((r, i): AlongRow => {
    const km = kmText(kmFromMouth(r.km, o.outsideKm));   // (T1869)
    return { ...r, n: i + 1, kmText: km, at: o.stem ? stemPoint(o.stem, r.km) : null,
             label: A.label(i + 1, km, r.words.replace(` ${INFO_CARD_WORDS.osmMark}`, ""), r.sub) };
  });
  const count = (k: AlongKind) => rows.filter((r) => r.kind === k).length;
  const S = A.summary;
  const summary = [count("falls") && S.falls(count("falls")), count("dam") && S.dams(count("dam")),
                   count("fishway") && S.fishways(count("fishway")), count("lake") && S.lakes(count("lake"))]
    .filter((x): x is string => typeof x === "string").join(" · ");
  const caption = rows.some((r) => r.osm) ? `${A.caption} ${INFO_CARD_WORDS.osmCredit}` : A.caption;
  return { title: A.title(noun), summary, rows, caption, kmHead: A.kmHead };
}
