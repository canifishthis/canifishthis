/**
 * (T858) THE KEYBOARD'S STOPS IN SEARCH'S LIST, on the web: what ↓ / ↑ move the highlight through from the field, in
 * the order the eye reads them, and Enter presses (the stop's own click, `listKeys.web.ts`). Pure: the sheet's rows
 * (`sheetRows`) and the pick in, the stops out. Every control the list draws is a stop — "← All results", each result
 * row, the selected water's open action ("Open") after its row, "Show all 6 places", a pointer's waters, a recent search — so a keyboard reaches
 * everything a click does, by the same press. A heading, a note and the recents' Clear are not stops.
 */
import { isSelected, type SearchPick } from "@app/ui";
import { waterTarget, type Row } from "./rows";

/** The stops, in reading order. The open action follows its row, as it sits beside it. */
export function keyStops(rows: readonly Row[], pick: SearchPick): string[] {
  return stopsAt(rows, pick).map((s) => s.stop);
}

/** Which row of the list draws a stop (its index in `rows`), or -1: what the sheet scrolls to when it is not drawn yet. */
export function stopRow(rows: readonly Row[], pick: SearchPick, stop: string): number {
  return stopsAt(rows, pick).find((s) => s.stop === stop)?.row ?? -1;
}

function stopsAt(rows: readonly Row[], pick: SearchPick): { stop: string; row: number }[] {
  const stops: { stop: string; row: number }[] = [], had = new Set<string>();
  rows.forEach((r, row) => {
    // each stop once: a repeat would share its element id and trap ↓ (`stepStop` finds the first). A set, for the lists of thousands (T1981: "lake")
    const add = (stop: string) => { if (!had.has(stop)) { had.add(stop); stops.push({ stop, row }); } };
    if (r.t === "head") { if (r.back) add(r.key); }
    else if (r.t === "place" || r.t === "point" || r.t === "more" || r.t === "lakes" || r.t === "gauge") add(r.key);
    else if (r.t === "water" || r.t === "near") {
      add(r.key);
      if (isSelected(pick, r.t === "water" ? waterTarget(r) : { kind: "water", item: r.near.item, name: r.near.name })) add(goStop(r.key));
    } else if (r.t === "cut") {
      add(r.key);
      if (isSelected(pick, { kind: "cut", cut: r.cut })) add(goStop(r.key));
    } else if (r.t === "see") {
      r.see.forEach((s, i) => { if (s.item !== null) add(seeStop(r.key, i)); });
    } else if (r.t === "recents") {
      for (const q of r.list) add(recentStop(q));
    }
  });
  return stops;
}

/** (T1418) The row holding the picked water's (or place's) open action, or -1: what the sheet scrolls to the list's top. */
export function pickedRow(rows: readonly Row[], pick: SearchPick): number {
  return pick.selected === null ? -1 : stopsAt(rows, pick).find((s) => s.stop.startsWith("go:"))?.row ?? -1;
}

/**
 * (T2105, owner 2026-12-28 "Yes, all") What Enter presses in a wide window with nothing highlighted: the picked water's open action; else the
 * water whose very name was typed (`exact`), or the first result. Null: no result.
 */
export function enterStop(rows: readonly Row[], pick: SearchPick, exact?: ReadonlySet<string>): string | null {
  const go = stopsAt(rows, pick).find((s) => s.stop.startsWith("go:"));
  if (go) return go.stop;
  const named = pick.town ? undefined : rows.find((r) => r.t === "water" && exact?.has(r.hit.item));
  return (named ?? rows.find((r) => r.t === "water" || r.t === "near" || r.t === "place" || r.t === "point" || r.t === "cut" || r.t === "gauge"))?.key ?? null;
}

export const goStop = (rowKey: string): string => `go:${rowKey}`;
/** A pointer's water by its place in the pointer's list: two names in one pointer may lead to the same water. */
export const seeStop = (rowKey: string, at: number): string => `see:${rowKey}:${at}`;
export const recentStop = (q: string): string => `recent:${q}`;
/** A stop that opens a water: the page moves on, so the focus is not handed back to the field after it, nor after a gauge. (T2100) The selected
 *  water's own row is one: it is the row with an open action after it. */
export const leavesSearch = (stops: readonly string[], stop: string): boolean =>
  stop.startsWith("go:") || stop.startsWith("see:") || stop.startsWith("gauge:") || stops.includes(goStop(stop));

/** A stop's element id on the page (no spaces: `aria-activedescendant` is one id). */
export const stopDomId = (stop: string): string => `search-stop-${encodeURIComponent(stop)}`;

/**
 * One arrow: ↓ from the field (nothing highlighted) goes to the first stop, then down the list, and stays on the last;
 * ↑ goes back up, and from the first stop back to the field (null). A highlight no longer in the list (the results
 * changed) starts again from the field.
 */
export function stepStop(stops: readonly string[], active: string | null, dir: "down" | "up"): string | null {
  const at = active === null ? -1 : stops.indexOf(active);
  if (dir === "down") return stops.length === 0 ? null : stops[Math.min(at + 1, stops.length - 1)]!;
  return at <= 0 ? null : stops[at - 1]!;
}

/** (listKeys.web.ts) the field's combobox attributes on the web; none on a phone. */
export interface FieldA11y {
  role?: "combobox";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-activedescendant"?: string;
  "aria-autocomplete"?: "list";
}
/** (listKeys.web.ts) the field's and the list's keyboard, as the Shell is handed it. */
export interface ListKeys {
  /** The highlighted stop (`keyStops`), or null: the field itself. Always null on a phone. */
  active: string | null;
  /** A key pressed in the field while search is open: true when it was the list's (the field then leaves it alone). A
   *  key with a modifier held is always the field's. */
  onKey: (key: string, mods?: KeyMods) => boolean;
  field: FieldA11y;
}
/** The modifier keys held with a key (a DOM keyboard event's own fields). */
export interface KeyMods { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }
