// T225 port of the read side of pipeline/regs/dfo_salmon/entries.py: the curated entry file as the live run reads it
// (`load`, `by_fingerprint`, `reconcile`). Nothing here writes a curated file — the Python `queue` / `seed` stay human.
import { ratio } from "./difflib";
import { PAGES } from "./fetch";
import type { Location, Structure } from "./locations";
import { normalize } from "./locations";
import { key } from "./names";
import { PyFloat } from "./pyjson";
import { formatPercent, pyRound, reprList } from "./py";

export interface WaterBinding {
  water_id: string;
  name: string;
  aliases: string[];
  item_ids: string[];
}
export interface EntryLocation {
  location_id: string;
  /** the region key (as the file stores it; T757: a closed-area piece's entry B carries it) */
  region?: string;
  kind: string;
  precedence: number;
  water: string;
  water_id?: string | null;
  section?: string | null;
  fingerprints: string[];
  source_text: { specific_area?: string; landmarks?: string[] } & Record<string, unknown>;
  status: string;
  /** the curated binding (its `within` areas are read by quota.poolOf; T759: whether it has extents, live.drawn) */
  binding?: { extents?: { op?: string | null; area_id?: string | null }[] } & Record<string, unknown>;
  /** (T759, live.confirmed / live.drawn) a reworded wording of `duplicate_of`; the owner's word on it (null: proposed) */
  duplicate_of?: string | null;
  duplicate_confirmed?: boolean | null;
  /** tidal water: the place binds nothing and is not missing (live.drawn) */
  tidal_water?: boolean;
}
export interface EntryFile {
  region: string;
  region_number: number;
  region_name: string;
  structure: Partial<Structure> & Record<string, unknown>;
  waters: WaterBinding[];
  locations: EntryLocation[];
}

/** entries.load from the file's JSON text (null: no file — an empty entry file, as the Python makes). */
export function loadEntryFile(slug: string, text: string | null): EntryFile {
  const pg = PAGES[slug]!;
  if (text === null) return { region: slug, region_number: pg.region, region_name: pg.name, structure: {}, waters: [], locations: [] };
  const d = JSON.parse(text);
  return {
    region: d.region,
    region_number: d.region_number,
    region_name: d.region_name,
    structure: d.structure || {},
    waters: (d.waters || []).map((w: WaterBinding) => ({ ...w, aliases: w.aliases || [], item_ids: w.item_ids || [] })),
    locations: (d.locations || []).map((l: EntryLocation) => ({
      ...l,
      fingerprints: l.fingerprints || [],
      source_text: l.source_text || {},
      status: l.status ?? "active",
      section: l.section ?? null,
    })),
  };
}

/** EntryFile.water: the water binding of `waterId`, or undefined */
export const waterById = (ef: EntryFile, waterId: string | null | undefined): WaterBinding | undefined =>
  ef.waters.find((w) => w.water_id === waterId);

export function byFingerprint(ef: EntryFile): Map<string, EntryLocation> {
  const m = new Map<string, EntryLocation>();
  for (const loc of ef.locations) for (const fp of loc.fingerprints) m.set(fp, loc);
  return m;
}

export interface Candidate {
  location_id: string;
  score: PyFloat;
  text_similarity: PyFloat;
  landmark_overlap: PyFloat;
  specific_area: string;
}
export interface Outcome {
  status: string;
  fingerprint: string;
  location_id: string | null;
  water: string;
  specific_area: string;
  detail: string;
  candidates: Candidate[];
}
export interface Report {
  region: string;
  outcomes: Outcome[];
  structural: string[];
}

const STRUCTURAL_UNBOUND = 0.25;
/** entries.PAGE_DEFAULT: a curated location that is the page's own sentence (`cascade.statement_locators`) */
const PAGE_DEFAULT = "page_default";
const STRUCTURAL_COUNT = 0.2;
/** (T2083, entries._STRUCTURAL_FEW) up to this many ADDED or REWORDED places hold no region, whatever share they are: Regions 4, 5A, 7
 *  and 8 list one to three, so one such row was over both limits. Only while every place we have is still on the page (itself, or
 *  plainly reworded, `samePlace`): a place that is gone may be a page cut short, and its closure would go with it. */
const STRUCTURAL_FEW = 2;

/** (T1677, entries.SURE_TEXT) how alike two wordings must read before a guess may OPEN a fish */
const SURE_TEXT = 0.87;
const RE_SIDE = /^(?:mainstem )?(?:waters )?(?:only )?(upstream|above|downstream|below)\b(?!.*\bto\b)/;
/** (T1677, entries.side_of) "up" / "down" for a scope that is everything on one side of a landmark, "" for any other */
export function sideOf(text: string): "up" | "down" | "" {
  const m = RE_SIDE.exec(normalize(text));
  return m === null ? "" : m[1] === "upstream" || m[1] === "above" ? "up" : "down";
}

const RE_DISTANCE = /\b\d[\d,.]*\s*(?:k?m|(?:kilo)?met(?:re|er)s?)\b/gi;
const NUMBERS = "zero one two three four five six seven eight nine ten".split(" ");
const OPPOSITES = [["upstream", "downstream"], ["above", "below"], ["upper", "lower"], ["north", "south"], ["east", "west"],
  ["northern", "southern"], ["eastern", "western"], ["including", "excluding"], ["inside", "outside"]] as const;
/** (T1677, entries.another_place) two wordings differ in a number swapped for another, or a word for its opposite; a new
 *  distance is the same place moved (T759) */
export function anotherPlace(a: string, b: string): boolean {
  const [x, y] = [a, b].map((t) => new Set(normalize(t.replace(RE_DISTANCE, " ")).split(" ").map((w) => (NUMBERS.includes(w) ? String(NUMBERS.indexOf(w)) : w)))) as [Set<string>, Set<string>];
  const gone = [...x].filter((w) => !y.has(w)), fresh = [...y].filter((w) => !x.has(w));
  const digits = (ws: string[]) => ws.some((w) => /[0-9]/.test(w));
  return (digits(gone) && digits(fresh)) || OPPOSITES.some(([p, q]) => (gone.includes(p) && fresh.includes(q)) || (gone.includes(q) && fresh.includes(p)));
}
/** (T1677, entries.sure) a row's words are almost the same as a candidate place's: `SURE_TEXT`, and not `anotherPlace` */
export const sure = (area: string, c: Pick<Candidate, "text_similarity" | "specific_area">): boolean =>
  Number(c.text_similarity) >= SURE_TEXT && !anotherPlace(area, c.specific_area);

/** (T2083, entries._PLAIN) words that name no place: all that may differ between two wordings of one place */
const PLAIN = new Set("a the of at on in to from and as waters water located that portion part known british columbia bc upstream downstream".split(" "));
/** (T2083, entries.same_place) two wordings are plainly ONE place: every other word the same, on the same side, nothing swapped. A name
 *  gone or added may be another stretch ("Cottonwood Island Bridge" for "Foothills Boulevard Bridge" reads 0.9 alike): any doubt is a no */
export function samePlace(water: string, a: string, b: string): boolean {
  const words = (t: string) => new Set(normalize(t).split(" ").filter((w) => w));
  const [x, y, own] = [words(a), words(b), words(water)];
  const differ = [...[...x].filter((w) => !y.has(w)), ...[...y].filter((w) => !x.has(w))];
  return differ.every((w) => PLAIN.has(w) || own.has(w)) && sideOf(a) === sideOf(b) && !anotherPlace(a, b);
}

function candidates(loc: Location, ef: EntryFile, limit = 3): Candidate[] {
  const out: { c: Candidate; s: number; t: number; idle: number }[] = [];
  const want = new Set(loc.landmarks);
  const locKey = key(loc.water);
  const locNorm = normalize(loc.specific_area);
  for (const cand of ef.locations) {
    if (key(cand.water) !== locKey) continue;
    const text = ratio(normalize(cand.source_text.specific_area ?? ""), locNorm);
    const have = new Set(cand.source_text.landmarks || []);
    const union = new Set([...want, ...have]);
    const inter = [...want].filter((w) => have.has(w)).length;
    const overlap = union.size ? inter / union.size : 0.0;
    const score = Math.max(text, overlap);
    if (score >= 0.5)
      out.push({
        s: pyRound(score, 3),
        t: pyRound(text, 3),
        idle: cand.status === "active" ? 0 : 1,
        c: {
          location_id: cand.location_id,
          score: new PyFloat(pyRound(score, 3)),
          text_similarity: new PyFloat(pyRound(text, 3)),
          landmark_overlap: new PyFloat(pyRound(overlap, 3)),
          specific_area: cand.source_text.specific_area ?? "",
        },
      });
  }
  // stable; (T1677) two sides of one bridge score the same: the closer words come first, then a place that is in use
  return out
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => b.s - a.s || b.t - a.t || a.idle - b.idle || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.c);
}

/** (T759, entries.close_matches; owner 2026-11-15: "close match needs confirming") fingerprint -> the curated place a
 *  `drift` row is read as: its TOP candidate (`reconcile`, same water, score >= 0.5), when no row of today's page
 *  joins that place exactly and no earlier drift row (page order) took it. Its rule APPLIES there (`live.guessed`: an opening
 *  only where the words are almost the same) — and the row stays an issue (`drift`) until the owner confirms the wording
 *  in DFO review. (T1677) Where the top one is taken, a later one is read only when its words are almost the same
 *  (`sure`); a place on the OTHER SIDE of its landmark (`sideOf`) is never one. Else the row stays unplaced (its
 *  rules held) and is an `unmatched` issue (`near_place_taken`). */
export function closeMatches(ef: EntryFile, report: Report): Map<string, EntryLocation> {
  const byId = new Map(ef.locations.map((l) => [l.location_id, l] as const));
  const taken = new Set(report.outcomes.filter((o) => ["ok", "revived", "section_moved"].includes(o.status) && o.location_id).map((o) => o.location_id!));
  const out = new Map<string, EntryLocation>();
  for (const o of report.outcomes) {
    if (o.status !== "drift" || !o.candidates.length) continue;
    const side = sideOf(o.specific_area);
    const near = o.candidates.filter((c) => !side || !sideOf(c.specific_area) || side === sideOf(c.specific_area));
    const c = near.find((c, i) => !taken.has(c.location_id) && byId.has(c.location_id) && (i === 0 || sure(o.specific_area, c)));
    if (!c) continue;
    taken.add(c.location_id);
    out.set(o.fingerprint, byId.get(c.location_id)!);
  }
  return out;
}

/** entries.reconcile: diff a fresh scrape against the curated file. Never mutates `ef`. */
export function reconcile(ef: EntryFile, locations: Location[], structure: Structure): Report {
  const rep: Report = { region: ef.region, outcomes: [], structural: [] };
  const index = byFingerprint(ef);
  const matched = new Set<string>();
  if (Object.keys(ef.structure).length) {
    const oldSecs = (ef.structure.sections as string[] | undefined) || [];
    const newSecs = structure.sections || [];
    if (oldSecs.length !== newSecs.length || oldSecs.some((s, i) => s !== newSecs[i]))
      rep.structural.push(`section set changed: ${reprList(oldSecs)} -> ${reprList(newSecs)}`);
  }
  for (const loc of locations) {
    const hit = index.get(loc.fingerprint);
    if (hit) {
      matched.add(hit.location_id);
      if ((hit.section || "") !== (loc.section || ""))
        rep.outcomes.push({
          status: "section_moved",
          fingerprint: loc.fingerprint,
          location_id: hit.location_id,
          water: loc.water,
          specific_area: loc.specific_area,
          detail: `section ${pyReprOpt(hit.section)} -> ${pyReprOpt(loc.section)}; re-scopes everything bound under it`,
          candidates: [],
        });
      else if (hit.status === "dormant")
        rep.outcomes.push({ status: "revived", fingerprint: loc.fingerprint, location_id: hit.location_id, water: loc.water, specific_area: loc.specific_area, detail: "dormant location is published again", candidates: [] });
      else
        rep.outcomes.push({ status: "ok", fingerprint: loc.fingerprint, location_id: hit.location_id, water: loc.water, specific_area: loc.specific_area, detail: "", candidates: [] });
      continue;
    }
    const cands = candidates(loc, ef);
    rep.outcomes.push({
      status: cands.length ? "drift" : "new",
      fingerprint: loc.fingerprint,
      location_id: null,
      water: loc.water,
      specific_area: loc.specific_area,
      detail: cands.length ? "wording changed; confirm the rebind" : "no known location on this water",
      candidates: cands,
    });
  }
  // T349 (entries.reconcile): a page default is the page's sentence, not a table row — never "absent from the page".
  // T676: the worker had dropped this guard; the shared vectors' page-default case caught it.
  for (const cand of ef.locations)
    if (!matched.has(cand.location_id) && cand.status === "active" && cand.kind !== PAGE_DEFAULT)
      rep.outcomes.push({
        status: "dormant",
        fingerprint: cand.fingerprints.length ? cand.fingerprints[cand.fingerprints.length - 1]! : "",
        location_id: cand.location_id,
        water: cand.water,
        specific_area: cand.source_text.specific_area ?? "",
        detail: "absent from the page; binding kept",
        candidates: [],
      });
  const unbound = rep.outcomes.filter((o) => o.status === "drift" || o.status === "new").length;
  const near = closeMatches(ef, rep);
  const close = new Set(rep.outcomes.flatMap((o) => {
    const l = o.status === "drift" ? near.get(o.fingerprint) : undefined;
    return l && samePlace(o.water, l.source_text.specific_area ?? "", o.specific_area) ? [l.location_id] : [];
  }));
  // (T2083) every place we have is on the page, and the page has one we know: a few more rows are no rebuilt table
  const whole = locations.length - unbound + close.size > 0 && rep.outcomes.every((o) => o.status !== "dormant" || close.has(o.location_id!));
  const oldN = (ef.structure.n_locations as number | undefined) || 0;
  const newN = structure.n_locations || 0;
  if (oldN && Math.abs(newN - oldN) / oldN > STRUCTURAL_COUNT && !(whole && newN > oldN && newN - oldN <= STRUCTURAL_FEW))
    rep.structural.push(
      `location count moved ${oldN} -> ${newN} (${formatPercent((newN - oldN) / oldN, true)}, threshold ±${formatPercent(STRUCTURAL_COUNT)})`,
    );
  if (locations.length && unbound / locations.length > STRUCTURAL_UNBOUND && !(whole && unbound <= STRUCTURAL_FEW))
    rep.structural.push(
      `${unbound}/${locations.length} locations unbound (${formatPercent(unbound / locations.length)} > ${formatPercent(STRUCTURAL_UNBOUND)}) — the table was probably rebuilt; hold the region`,
    );
  return rep;
}

const pyReprOpt = (s: string | null | undefined): string => reprList([s ?? null]).slice(1, -1);
