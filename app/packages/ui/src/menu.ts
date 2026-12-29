/**
 * THE MENU'S STATE (owner 2026-10-21): the page open over the More tab (T48: the bottom bar's More holds what the
 * hamburger's drawer held — moved, not copied), the glossary term open on it, and where a problem report was asked from.
 * Headless: `@app/ui-native` `MenuHost` draws the pages, `MoreScreen` the list.
 *
 * NOT ROUTE FRAMES. A menu page is not a place on the map (it belongs in no deep link, no saved route) — like a sheet,
 * each open level registers as a BACK LAYER (`useBackLayer`, gestures.ts), so Android's back, the browser's back and a
 * phone browser's swipe-back close the top one first: the term, then the page. Back from a page is the More tab (or the
 * regulations page a report was asked from), or (T2120, ui-g-map 5) the page that opened it (About, Help), at the place it was left.
 */
import { useCallback, useMemo, useReducer } from "react";
import { type GlossaryTerm, type MenuPageKey, type ReportWhere, type Statics } from "@app/core";
import type { RegsLoader } from "@app/data/regs";
import { useAsync, type Async } from "./async";
import { useRegsStore } from "./regs";
import { waterFrame, type Route } from "./route";

export interface MenuState {
  /** the page on screen, or none */
  readonly page: MenuPageKey | null;
  /** the glossary term open on the Glossary page */
  readonly term: string | null;
  /** a report asked from a regulations tab: where the reader was (prefilled into the report's diagnostics) */
  readonly report: ReportWhere | null;
  /** (T897) the tab the page was opened from when that is the More tab (its Back returns there and says "More"); null: anywhere else, plain "Back" */
  readonly from: "more" | null;
  /** (T2120) the page that opened this one and stands behind it: Back returns there */
  readonly under: MenuPageKey | null;
  /** (T2123) how many times a page asked for Settings: More opens it at each one (Settings is More's own, not a page here) */
  readonly settingsAsked: number;
}

export type MenuAction =
  | { type: "page"; page: MenuPageKey; report?: ReportWhere | null; from?: "more" | null; under?: MenuPageKey | null }
  | { type: "closePage"; all?: boolean } | { type: "settings" }
  | { type: "term"; id: string } | { type: "closeTerm" };

export const MENU_CLOSED: MenuState = { page: null, term: null, report: null, from: null, under: null, settingsAsked: 0 };

export function menuReduce(s: MenuState, a: MenuAction): MenuState {
  switch (a.type) {
    // a report keeps where it was asked from, any other page forgets it
    case "page": return { ...s, page: a.page, term: null, report: a.page === "report" ? a.report ?? null : null, from: a.from ?? null, under: a.under ?? null };
    case "closePage": return s.page === null ? s : { ...MENU_CLOSED, settingsAsked: s.settingsAsked, ...(!a.all && s.under ? { page: s.under, from: s.from } : {}) };
    case "settings": return { ...MENU_CLOSED, settingsAsked: s.settingsAsked + 1 };
    case "term": return s.page === "glossary" ? { ...s, term: a.id } : s;
    case "closeTerm": return s.term === null ? s : { ...s, term: null };
  }
}

export interface MenuControls {
  readonly state: MenuState;
  /** `from: "more"`: opened from the More tab or a page opened from it (the ‹ then reads "More") */
  show(page: MenuPageKey, from?: "more" | null, under?: MenuPageKey): void;
  /** Report a problem, from wherever the reader is (a regulations tab passes the page's own words). */
  report(where?: ReportWhere | null, from?: "more" | null, under?: MenuPageKey): void;
  /** one step back: the page, or (T2120) from a page opened off another, that one */
  closePage(): void;
  /** every page at once (the desktop card's ✕ and scrim, the tour) */
  closeAll(): void;
  /** (T2123) close the page and open Settings on the More tab under it */
  settings(): void;
  openTerm(id: string): void;
  closeTerm(): void;
}

export function useMenu(): MenuControls {
  const [state, go] = useReducer(menuReduce, MENU_CLOSED);
  const show = useCallback((page: MenuPageKey, from?: "more" | null, under?: MenuPageKey) => go({ type: "page", page, from: from ?? null, under: under ?? null }), []);
  const report = useCallback((where?: ReportWhere | null, from?: "more" | null, under?: MenuPageKey) =>
    go({ type: "page", page: "report", report: where ?? null, from: from ?? null, under: under ?? null }), []);
  const closePage = useCallback(() => go({ type: "closePage" }), []);
  const closeAll = useCallback(() => go({ type: "closePage", all: true }), []);
  const settings = useCallback(() => go({ type: "settings" }), []);
  const openTerm = useCallback((id: string) => go({ type: "term", id }), []);
  const closeTerm = useCallback(() => go({ type: "closeTerm" }), []);
  return useMemo(() => ({ state, show, report, closePage, closeAll, settings, openTerm, closeTerm }),
    [state, show, report, closePage, closeAll, settings, openTerm, closeTerm]);
}

/**
 * Where the reader was when they opened Report a problem from the menu (the route's own facts; `day` is the map's day
 * as the legend writes it, null = today and unsaid). Only what is known is set, so the report shows no empty lines.
 */
export function routeWhere(r: Route, day: string | null): ReportWhere {
  const f = waterFrame(r);
  const out: ReportWhere = { screen: f ? `water · ${f.view}` : r.mode === "browse" ? r.tab : r.mode === "gauge" ? "gauge" : null };
  if (f?.item) out.water = f.item;
  if (f && f.part !== null) out.part = f.part;
  if (f && f.tapSid !== null) out.section = f.tapSid;
  if (f && f.item === null && f.tapSid !== null) out.tapped = f.tapSid;
  if (day) out.day = day;
  return out;
}

/** The glossary as the release carries it: its terms (`answers.glossary`) and the printed → PDF page map. */
export interface Glossary { readonly terms: readonly GlossaryTerm[]; readonly pdfPages: Statics["pdfPages"] }

/**
 * The release's glossary — the SAME terms the regs page's `gl:` sheets open (never a second copy of the words). Read only
 * while `on` (the page is open): the first read opens the regs store's water file. ready(null): no loader (the dev
 * bundle holds no regulations). A term's pages link through the store's own printed → PDF map (`statics.pdfPages`).
 */
export function useGlossary(loader: RegsLoader | null, on: boolean): Async<Glossary | null> {
  const store = useRegsStore(on ? loader : null);
  const st = store.value ?? null;
  const asked = useAsync<Glossary | null>(async () => {
    if (!st) return null;
    const statics = await st.statics();
    return { terms: statics.glossary.terms, pdfPages: statics.pdfPages };
  }, `glossary:${loader?.release ?? ""}:${st ? "store" : "none"}`, on && store.state === "ready");
  if (store.state === "failed") return store;
  if (!on || store.state === "loading") return LOADING;
  return asked;
}

const LOADING = { state: "loading", value: null, error: null } as const;
