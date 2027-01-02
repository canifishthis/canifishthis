import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { leavesSearch, stepStop, stopDomId, type FieldA11y, type KeyMods, type ListKeys } from "./keys";


/** The results panel's id: what the field's `aria-controls` names. */
const RESULTS_ID = "search-results";

/**
 * (T858, owner 2026-11-18: "keyboard navigation like in search bar using arrows to move highlight") THE KEYBOARD IN
 * SEARCH'S LIST, on the web. The focus never leaves the field: ↓ / ↑ move a highlight from it through the list's stops
 * (`keyStops`) and, from the first, back to it; Enter presses the highlighted stop — its own element's click, the very
 * path a mouse takes (a row selects and frames, a town shows its waters, the selected row or its Open opens the water); Escape stays the
 * field's (it closes search). The field is a combobox and names the highlighted stop (`aria-activedescendant`), so a
 * screen reader says it as the highlight moves. Typing, a new list, or search closing forgets the highlight.
 *
 * (T2105) With nothing highlighted Enter presses `enter`; before the answer is in, it waits for it.
 *
 * A press that keeps search open (a row, a town, "← All results", a recent search) hands the focus back to the field —
 * a pick blurs it (`searchAct`, for a phone's keyboard) — so the next ↓ still works; one that opens a water does not.
 */
export function useListKeys({ open, stops, query, enter, field }: {
  open: boolean; stops: readonly string[]; query: string; enter?: string | null; field: RefObject<{ focus(): void } | null>;
}): ListKeys {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => { setActive(null); }, [query, open]);
  // a highlight whose stop is gone (the list changed under it) is no highlight — and is forgotten, so the stop coming
  // back (a town picked, then "← All results") does not bring the old highlight back with it
  const live = open && active !== null && stops.includes(active) ? active : null;
  useEffect(() => { if (active !== null && live === null) setActive(null); }, [active, live]);
  const now = useRef({ stops, live, enter });
  now.current = { stops, live, enter };
  const press = useCallback((stop: string): boolean => {
    const el = document.getElementById(stopDomId(stop));
    if (!el) return false;
    const leaves = leavesSearch(now.current.stops, stop);
    el.click();
    if (!leaves) field.current?.focus();
    return true;
  }, [field]);
  // Enter before the answer to what was typed: kept for it, and forgotten by any other move
  const waits = useRef(false);
  useEffect(() => { waits.current = false; }, [query, open]);
  useEffect(() => {
    if (!enter || !waits.current) return;
    waits.current = false;
    if (!leavesSearch(now.current.stops, enter)) press(enter);
  }, [enter, press]);
  const onKey = useCallback((key: string, mods?: KeyMods): boolean => {
    // with a modifier the key is the field's own (Shift+↑ selects to the start, Cmd+↓ jumps to the end)
    if (!open || mods?.shiftKey || mods?.metaKey || mods?.ctrlKey || mods?.altKey) return false;
    if (key !== "Enter") waits.current = false;
    if (key === "ArrowDown" || key === "ArrowUp") {
      setActive(stepStop(now.current.stops, now.current.live, key === "ArrowDown" ? "down" : "up"));
      return true;                              // the caret stays where it is
    }
    if (key !== "Enter") return false;
    const stop = now.current.live ?? now.current.enter;
    if (stop) return press(stop);
    waits.current = stop === null;
    return waits.current;
  }, [open, press]);
  const a11y: FieldA11y = open
    ? { role: "combobox", "aria-expanded": true, "aria-controls": RESULTS_ID, "aria-autocomplete": "list",
        ...(live !== null ? { "aria-activedescendant": stopDomId(live) } : null) }
    : { role: "combobox", "aria-expanded": false, "aria-autocomplete": "list" };
  return { active: live, onKey, field: a11y };
}

export function stopProps(stop: string): { nativeID?: string } { return { nativeID: stopDomId(stop) }; }
export function resultsProps(): { nativeID?: string } { return { nativeID: RESULTS_ID }; }
export function revealStop(stop: string): boolean {
  const el = document.getElementById(stopDomId(stop));
  if (!el) return false;
  el.scrollIntoView?.({ block: "nearest" });
  return true;
}
export function stopTop(stop: string): number | null {
  const el = document.getElementById(stopDomId(stop)), list = el?.closest<HTMLElement>('[data-testid="search-list"]');
  return el && list?.clientHeight ? list.scrollTop + el.getBoundingClientRect().top - list.getBoundingClientRect().top : null;
}
export const LIST_KEYS = true;
