/** The rows search's sheet draws (`sheetRows`), from what the reader picked and what search answered. Pure (a .tsx so the
 * T60 copy scan reads its words with the sheet's). */
import { areaPhrase, wherePhrase, POINT_WORDS, RECENT_MAX, SEARCH_BAR, SEARCH_FIND, nearCount, watersNear, type PointResult } from "@app/core";
import PROTO from "@app/ui/protoGroups.json";
import type { ItemId, NameHit, NearHit, PlaceHit } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { FromTown } from "@app/ui/searchPart";
import { resultGroups, type CutHit, type SearchPick, type SearchSession } from "@app/ui";

export type Row =
  | { t: "head"; key: string; label: string; right?: string; back?: boolean; place?: boolean;
      /** Drawn on the places band — the heading of the places group. */
      band?: boolean }
  | { t: "place"; key: string; place: PlaceHit }
  /** (T1482) the point the search text reads as */
  | { t: "point"; key: string; point: PointResult }
  /** (T1425) `same`: the water's shared-name line, where another water has its name (null: none, or not read yet) */
  | { t: "water"; key: string; hit: NameHit; dup: boolean; same: string | null; group?: readonly NameHit[]; sub?: string; child?: boolean; open?: boolean; opens?: boolean }
  | { t: "allof"; key: string; text: string }
  /** (T927) a boundary place on a water: where its rules change */
  | { t: "cut"; key: string; cut: CutHit }
  | { t: "near"; key: string; near: NearHit }
  /** A group name that only points: its line (`seeLine`) and a way to open each water it names. */
  | { t: "see"; key: string; line: string; see: readonly { name: string; item: ItemId | null }[] }
  | { t: "note"; key: string; text: string }
  /** (T2100) the line that lists every place found */
  | { t: "more"; key: string; text: string }
  /** (T368) a read that failed: the one failure face (`ErrorState`), never a plain note */
  | { t: "failed"; key: string; text: string }
  /** (T247) the recent searches, (T730) as ONE compact block: its heading with Clear, then a small tag per search that
   *  searches it again (owner 2026-11-14: "recent searchs take up a huge amount") */
  | { t: "recents"; key: string; list: readonly string[] };

/** PROTOTYPE: waters of one name, close together and with the same rules, as one row (A) or a row that opens (B). */
export const LOOK = (globalThis as { __lakes?: string }).__lakes ?? "";
const FIRST = 5;
function grouped(waters: readonly { hit: NameHit; dup: boolean }[], s: SearchSession, pick: SearchPick): Row[] {
  const of = new Map<string, NameHit[]>();
  const g = PROTO as Record<string, string>;
  for (const { hit } of waters) { const k = g[hit.item]; if (k) (of.get(k) ?? of.set(k, []).get(k)!).push(hit); }
  const out: Row[] = [], done = new Set<string>();
  for (const w of waters) {
    const k = g[w.hit.item], all = k ? of.get(k)! : [];
    if (all.length < 2) { out.push({ t: "water", key: `w:${w.hit.item}`, hit: w.hit, dup: w.dup, same: s.sameNames?.get(w.hit.item) ?? null }); continue; }
    if (done.has(k!)) continue;
    done.add(k!);
    const by = [...all].sort((a, b) => (b.areaHa ?? 0) - (a.areaHa ?? 0)), big = by[0]!;
    const line = s.sameNames?.get(big.item)?.replace(/(\d+)\.\d+ km/, "$1 km") ?? [areaPhrase(big.regions ?? [], []), wherePhrase(big.near)].filter(Boolean).join(" · ");
    const mus = areaPhrase([], [...new Set(all.flatMap((h) => h.mus ?? []))]);
    const sel = pick.selected?.kind === "water" ? pick.selected.item : null;
    const open = (LOOK === "B" || LOOK === "C") && sel !== null && all.some((h) => h.item === sel);
    out.push({ t: "water", key: `g:${k}`, hit: big, dup: true, same: null, group: by, sub: [`${all.length} lakes`, line, mus].filter(Boolean).join(" · "), open, opens: LOOK === "B" });
    if (!open) continue;
    const list = pick.allPlaces ? by : by.slice(0, LOOK === "C" ? 0 : FIRST);
    for (const h of list) out.push({ t: "water", key: `w:${h.item}`, hit: h, dup: true, same: s.sameNames?.get(h.item) ?? null, child: true });
    if (list.length < by.length) out.push({ t: "allof", key: "allof", text: `Show all ${by.length} lakes` });
  }
  return out;
}

/** The rows the sheet draws, from what the reader picked and what search answered. Pure: the render test reads it. */
export function sheetRows(pick: SearchPick, s: SearchSession, recents: readonly string[] = []): Row[] {
  const rows: Row[] = [];
  const place = pick.town;
  if (place) {
    const near = s.town.state === "ready" && s.town.value ? s.town.value.near : [];
    rows.push({ t: "head", key: "back", label: SEARCH_BAR.allResults, back: true,
                right: s.town.state === "ready" ? nearCount(near.length) : "" });
    rows.push({ t: "head", key: "near-h", label: SEARCH_BAR.near(place.name), place: true });
    if (s.town.state === "failed")
      rows.push({ t: "failed", key: "fail", text: SEARCH_BAR.nearFailed });
    else if (s.town.state === "ready" && !near.length)
      rows.push({ t: "note", key: "none", text: watersNear(0, place.name) });
    for (const n of near) rows.push({ t: "near", key: `n:${n.item}`, near: n });
  } else if (s.typed) {
    // (T1482) a point first: what the reader typed is a place on the map, and any water found stays below it
    if (s.point) {
      rows.push({ t: "head", key: "pth", label: POINT_WORDS.head });
      rows.push({ t: "point", key: "pt", point: s.point });
    }
    for (const g of resultGroups(s.results, pick.allPlaces)) {
      if (g.kind === "places") {
        if (g.places.length) rows.push({ t: "head", key: "ph", label: g.title, right: g.note, place: true, band: true });
        for (const p of g.places) rows.push({ t: "place", key: `p:${p.place}`, place: p });
        if (g.more !== null) rows.push({ t: "more", key: "more", text: g.more });
      } else if (g.kind === "cuts") {
        rows.push({ t: "head", key: "ch", label: g.title });
        for (const c of g.cuts) rows.push({ t: "cut", key: `c:${c.item}:${c.at.blk}:${c.at.m}`, cut: c });
      } else if (g.kind === "see") {
        rows.push({ t: "head", key: "sh", label: g.title });
        for (const p of g.pointers) rows.push({ t: "see", key: `s:${p.hit.entry}`, line: p.line, see: p.hit.see });
      } else {
        rows.push({ t: "head", key: `wh:${g.title}`, label: g.title });
        if (LOOK) { const got = grouped(g.waters, s, pick), n = got.filter((x) => x.t === "water" && !x.child).length; const head = rows[rows.length - 1]!; if (head.t === "head") head.label = head.label.replace(/^\d+ named waters?/, `${n} named ${n === 1 ? "water" : "waters"}`); rows.push(...got); }
        else for (const w of g.waters) rows.push({ t: "water", key: `w:${w.hit.item}`, hit: w.hit, dup: w.dup,
                                                same: s.sameNames?.get(w.hit.item) ?? null });
      }
    }
    if (s.none) {
      rows.push({ t: "note", key: "none", text: SEARCH_BAR.none });
      SEARCH_BAR.noneTry.forEach((text, i) => rows.push({ t: "note", key: `try${i}`, text }));
      rows.push({ t: "note", key: "start", text: SEARCH_BAR.start }, { t: "note", key: "start2", text: SEARCH_FIND.hint });
    }
    if (s.failed) rows.push({ t: "failed", key: "fail", text: SEARCH_BAR.failed });
  } else {
    // (T730) the recents right under the start line, before the longer hint: the quick way back is the first thing seen
    rows.push({ t: "note", key: "start", text: SEARCH_BAR.start });
    if (recents.length) rows.push({ t: "recents", key: "recents", list: recents.slice(0, RECENT_MAX) });
    rows.push({ t: "note", key: "start2", text: SEARCH_FIND.hint });
  }
  return rows;
}

/** The ways out of search into a water (`SearchSheet`'s props). `from` (T1810): the town whose list it is in. */
export interface OpensWater {
  onOpenWater: (item: ItemId, from?: FromTown) => void;
  /** (T927) a boundary place's: its water, at the part holding the place (absent: the water as a name opens it) */
  onOpenPlace?: (item: ItemId, at: StreamPlace) => void;
}
/** What opening a water's row does: its second tap, its button (T2100). A row that opens nothing: nothing. */
export function openRow(r: Row, pick: SearchPick, to: OpensWater): void {
  if (r.t === "water") to.onOpenWater(r.hit.item);
  else if (r.t === "near") to.onOpenWater(r.near.item, pick.town ? { at: { lat: pick.town.lat, lon: pick.town.lon }, km: r.near.km } : undefined);
  else if (r.t === "cut") { if (to.onOpenPlace) to.onOpenPlace(r.cut.item, r.cut.at); else to.onOpenWater(r.cut.item); }
}
