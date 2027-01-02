/** The rows search's sheet draws (`sheetRows`), from what the reader picked and what search answered. Pure (a .tsx so the
 * T60 copy scan reads its words with the sheet's). */
import { lakeGroupWords, nameKey, POINT_WORDS, RECENT_MAX, SEARCH_BAR, SEARCH_FIND, nearCount, watersNear, type PointResult } from "@app/core";
import type { ItemId, NameHit, NearHit, PlaceHit } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { FromTown } from "@app/ui/searchPart";
import { GAUGES_FOUND, isSelected, resultGroups, type CutHit, type GaugeHit, type SearchPick, type SearchSession, type SearchTarget } from "@app/ui";

export type Row =
  | { t: "head"; key: string; label: string; right?: string; back?: boolean; place?: boolean;
      /** Drawn on the places band — the heading of the places group. */
      band?: boolean }
  | { t: "place"; key: string; place: PlaceHit }
  /** (T1482) the point the search text reads as */
  | { t: "point"; key: string; point: PointResult }
  /** (T1425) `same`: the water's shared-name line, where another water has its name (null: none, or not read yet) */
  | { t: "water"; key: string; hit: NameHit; dup: boolean; same: string | null;
      /** (T2200) a group of lakes as one row: all of them, the biggest (`hit`) first, and the group's words */
      lakes?: readonly NameHit[]; words?: { sub: string; spoken: string };
      /** (T2200) one lake listed under its group */
      under?: boolean }
  /** (T2200) the line under a picked group that lists its lakes */
  | { t: "lakes"; key: string; item: ItemId; name: string; n: number }
  /** (T927) a boundary place on a water: where its rules change */
  | { t: "cut"; key: string; cut: CutHit }
  | { t: "near"; key: string; near: NearHit }
  /** (T2196) a river gauge: one tap opens its page */
  | { t: "gauge"; key: string; gauge: GaugeHit }
  /** A group name that only points: its line (`seeLine`) and a way to open each water it names. */
  | { t: "see"; key: string; line: string; see: readonly { name: string; item: ItemId | null }[] }
  | { t: "note"; key: string; text: string }
  /** (T2100) the line that lists every place found, or (T2211) every gauge */
  | { t: "more"; key: string; text: string; of: "places" | "gauges" }
  /** (T368) a read that failed: the one failure face (`ErrorState`), never a plain note */
  | { t: "failed"; key: string; text: string }
  /** (T247) the recent searches, (T730) as ONE compact block: its heading with Clear, then a small tag per search that
   *  searches it again (owner 2026-11-14: "recent searchs take up a huge amount") */
  | { t: "recents"; key: string; list: readonly string[] };

/** What a tap on a water's row picks: the water, or (T2200) its whole group. */
export const waterTarget = (r: Extract<Row, { t: "water" }>): SearchTarget =>
  ({ kind: "water", item: r.hit.item, name: r.hit.name, ...(r.lakes ? { lakes: r.lakes.map((l) => l.item) } : null) });
/** more waters than this push the gauges above them */
const FEW_WATERS = 6;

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
    // (T2196) the gauges follow a short list of waters; a long one would bury them, so there they come first
    let told = !s.gauges.length;
    const gauges = () => {
      if (told) return;
      told = true;
      rows.push({ t: "head", key: "gh", label: SEARCH_FIND.gaugesHead(s.gauges.length) });
      const all = pick.allGauges || s.gauges.length <= GAUGES_FOUND;
      for (const g of all ? s.gauges : s.gauges.slice(0, GAUGES_FOUND)) rows.push({ t: "gauge", key: `gauge:${g.station}`, gauge: g });
      if (!all) rows.push({ t: "more", key: "more-gauges", text: SEARCH_BAR.allGauges(s.gauges.length), of: "gauges" });
    };
    for (const g of resultGroups(s.results, pick.allPlaces, s.lakeGroups)) {
      if (g.kind === "places") {
        if (g.places.length) rows.push({ t: "head", key: "ph", label: g.title, right: g.note, place: true, band: true });
        for (const p of g.places) rows.push({ t: "place", key: `p:${p.place}`, place: p });
        if (g.more !== null) rows.push({ t: "more", key: "more", text: g.more, of: "places" });
      } else if (g.kind === "cuts") {
        rows.push({ t: "head", key: "ch", label: g.title });
        for (const c of g.cuts) rows.push({ t: "cut", key: `c:${c.item}:${c.at.blk}:${c.at.m}`, cut: c });
      } else if (g.kind === "see") {
        rows.push({ t: "head", key: "sh", label: g.title });
        for (const p of g.pointers) rows.push({ t: "see", key: `s:${p.hit.entry}`, line: p.line, see: p.hit.see });
      } else {
        const many = g.waters.length > FEW_WATERS;
        // (T2211) a water of the very name typed stands above its gauges
        const named = many && !told ? g.waters.filter((w) => s.results.exact?.has(w.hit.item)) : [];
        if (many && !named.length) gauges();
        rows.push({ t: "head", key: `wh:${g.title}`, label: g.title });
        const same = (h: NameHit) => s.sameNames?.get(h.item) ?? null;
        const rest = named.length ? g.waters.filter((w) => !named.includes(w)) : g.waters;
        for (const w of [...named, ...rest]) {
          if (named.length && w === rest[0]) {
            gauges();
            rows.push({ t: "head", key: `wh:${SEARCH_BAR.otherWaters}`, label: SEARCH_BAR.otherWaters });
          }
          const row = { t: "water", key: `w:${w.hit.item}`, hit: w.hit, dup: w.dup, same: same(w.hit) } as const;
          if (!w.lakes) { rows.push(row); continue; }
          const others = g.waters.filter((o) => o !== w && nameKey(o.hit.name) === nameKey(w.hit.name)).map((o) => same(o.hit));
          const group: Row = { ...row, key: `g:${w.hit.item}`, lakes: w.lakes, words: lakeGroupWords(w.lakes, row.same, others) };
          rows.push(group);
          // its lakes are listed once asked for, and while one of them is the pick: it may have been picked before the group was known
          const one = pick.selected?.kind === "water" && !pick.selected.lakes ? pick.selected.item : null;
          if (pick.openLakes === w.hit.item || w.lakes.some((h) => h.item === one))
            for (const h of w.lakes) rows.push({ t: "water", key: `w:${h.item}`, hit: h, dup: true, same: same(h), under: true });
          else if (isSelected(pick, waterTarget(group)))
            rows.push({ t: "lakes", key: `lakes:${w.hit.item}`, item: w.hit.item, name: w.hit.name, n: w.lakes.length });
        }
        if (!many || named.length) gauges();
      }
    }
    gauges();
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
  /** (T2196) a gauge's page */
  onOpenGauge?: (station: GaugeHit["station"]) => void;
}
/** What opening a water's row does: its second tap, its button (T2100). A row that opens nothing: nothing. */
export function openRow(r: Row, pick: SearchPick, to: OpensWater): void {
  if (r.t === "water") to.onOpenWater(r.hit.item);
  else if (r.t === "gauge") to.onOpenGauge?.(r.gauge.station);
  else if (r.t === "near") to.onOpenWater(r.near.item, pick.town ? { at: { lat: pick.town.lat, lon: pick.town.lon }, km: r.near.km } : undefined);
  else if (r.t === "cut") { if (to.onOpenPlace) to.onOpenPlace(r.cut.item, r.cut.at); else to.onOpenWater(r.cut.item); }
}
