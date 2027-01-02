/**
 * (T2149) THE STYLE ON THE MAP: loaded whole (`styleJSON`) or brought to the next look by layer writes (`../stylePatch.ts`).
 *
 * The binding loads a style when its `styleJSON` TEXT changes, so while looks are written the text stays the one last loaded.
 * Only a map whose style has finished loading is written to: before that the layers are not there, and the next look is
 * loaded whole. A write the SDK refuses is reported and the look is loaded whole at once: never a half-changed map.
 *
 * A load may finish after a newer one was handed over, and its event does not say whose it is. So what was written since the last
 * whole load is written again at every load event: whichever style came in last, it ends at the look the map should wear.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MapView } from "@rnmapbox/maps";
import { stylePatch, type LayerWrite } from "../stylePatch";
import { tabProbe } from "../tabProbe";
import type { LookWait } from "./lookWait";

/** (T2151) Temp's colours are among the writes: the one look whose lines were seen to keep the last colours when labels follow it at once */
export const opensTemp = (writes: readonly LayerWrite[]): boolean => writes.some((w) => readsTemp(w.value));
const readsTemp = (x: unknown): boolean => !!JSON.stringify(x)?.includes('["feature-state","temp"]');

/** (T2214) The look greys every river but a few (`focusTheOthers`, paint.ts), the other look whose lines were seen to keep the last one's colours. */
const readsFocus = (x: unknown): boolean => !!JSON.stringify(x)?.includes('["feature-state","near"]');

/** ...and whose days are labels: the Conditions map. A water's Facts map greys the others too, but no day changes there, and its writes are many and long. */
const needsAgain = (style: object): boolean => readsTemp(style) || (readsFocus(style) && JSON.stringify(style).includes('["feature-state","standing"]'));

/** The same expression with its last colour (`#RRGGBB`) one or two steps of 255 off. */
function nudged(value: unknown, by: 1 | 2): unknown {
  return JSON.parse(JSON.stringify(value).replace(/([0-9a-f])"(?!.*"#[0-9a-f]{6}")/i, (_m, d: string) => `${(parseInt(d, 16) ^ by).toString(16)}"`));
}
/** The same opacity with its last number, the greyed rivers' own, one or two thousandths more. */
const nudgedOpacity = (value: unknown, by: 1 | 2): unknown =>
  Array.isArray(value) ? [...value.slice(0, -1), nudgedOpacity(value.at(-1), by)] : Number(value) + by / 1000;

/** The writes that paint once more what reads a temperature or the rivers kept in colour. A value equal to the last is no write to Mapbox, so the
 *  grey of the other rivers (the last colour, and the last opacity, in each) is a step off, one and two by turns, never the look's own (a load can
 *  bring that back between two writings): no eye sees it. */
export function paintAgain(style: object, by: 1 | 2): LayerWrite[] {
  const out: LayerWrite[] = [];
  for (const l of (style as { layers: { id: string; layout?: Record<string, unknown>; paint?: Record<string, unknown> }[] }).layers) {
    if (l.layout?.["visibility"] === "none") continue;
    for (const [property, value] of Object.entries(l.paint ?? {})) {
      if ((property === "line-color" || property === "fill-color") && (readsTemp(value) || readsFocus(value))) out.push({ layer: l.id, property, value: nudged(value, by) });
      else if (property.endsWith("-opacity") && readsFocus(value)) out.push({ layer: l.id, property, value: nudgedOpacity(value, by) });
    }
  }
  return out;
}

interface Plan { json: string; style: object; writes: LayerWrite[] | null }

export function useStyleJson(o: {
  view: RefObject<MapView | null>;
  style: object;
  /** the label layers whose visibility their own elements write */
  held: readonly string[];
  /** another number: sections are labelled anew (another feed or index), and the last labels under the new values would be wrong colours.
   *  Such a look is loaded whole, which drops the labels with it */
  labelling: number;
  /** the look is on the map and nothing was dropped: every source, tile and feature-state stands */
  onPatched: () => void;
  /** told when Temp's colours are written, and of every whole load, so section labels wait for them (`lookWait.ts`) */
  wait: LookWait;
  report: (e: unknown) => void;
}): { json: string; loaded: () => void } {
  const { style, view, wait } = o;
  const now = useRef(o);
  now.current = o;
  /** what was last handed to the map: its `styleJSON` text, and the look it wears after any writes */
  const worn = useRef<Plan | null>(null);
  const isLoaded = useRef(false);
  /** the style behind `styleJSON`: what the map wears when a load ends, before any write */
  const base = useRef<object | null>(null);
  /** bumped when a write failed: the look is planned again, whole */
  const [again, setAgain] = useState(0);
  const seen = useRef({ again: 0, labelling: o.labelling });
  /** (T2151) the last writing once more (`paintAgain`): kept over looks, for a new one that changes no colour writes none */
  const nudge = useRef<1 | 2>(2);
  const plan = useMemo((): Plan => {
    const was = worn.current;
    const forced = again !== seen.current.again || now.current.labelling !== seen.current.labelling;
    if (was && isLoaded.current && !forced) {
      const writes = tabProbe.work("phone style patch", () => stylePatch(was.style, style, new Set(now.current.held)));
      if (writes) return { json: was.json, style, writes };
    }
    // the same text again loads nothing. Where a load is what is wanted, a space makes it another text, and the same style
    const json = JSON.stringify(style);
    return { json: forced && json === was?.json ? `${json} ` : json, style, writes: null };
  }, [style, again]);
  const write = useCallback((p: Plan, writes: readonly LayerWrite[], done: () => void) => {
    const v = view.current;
    if (!v) return;               // the map is gone: nothing to write to
    if (opensTemp(writes)) wait.writing();
    else if (wait.waits && !readsTemp(p.style)) wait.left();
    void Promise.all(writes.map(async (w) => v.setStyleLayerProperty(w.layer, w.property, w.value as never))).then(
      () => { if (worn.current === p) wait.written(); done(); },
      (e: unknown) => {
        if (view.current !== v) return;      // refused because the map went away
        now.current.report(e);
        if (worn.current?.json === p.json) setAgain((n) => n + 1);
      });
  }, [view, wait]);
  useLayoutEffect(() => {
    if (worn.current === plan) return;
    const reload = plan.json !== worn.current?.json;
    seen.current = { again, labelling: now.current.labelling };
    worn.current = plan;
    wait.again = !needsAgain(plan.style) ? null : () => {
      const v = view.current;
      if (!v || !isLoaded.current || worn.current !== plan) return;
      nudge.current = nudge.current === 1 ? 2 : 1;
      const writes = paintAgain(plan.style, nudge.current);
      tabProbe.ev("colours again", { n: writes.length });
      void Promise.all(writes.map(async (w) => v.setStyleLayerProperty(w.layer, w.property, w.value as never)))
        .catch((e: unknown) => { if (view.current === v) now.current.report(e); });
    };
    if (!plan.writes) { base.current = plan.style; if (reload) isLoaded.current = false; return; }
    tabProbe.ev("style writes", { n: plan.writes.length });
    write(plan, plan.writes, () => { if (worn.current === plan) now.current.onPatched(); });
  }, [plan, again, write, view, wait]);
  const loaded = useCallback(() => {
    isLoaded.current = true;
    wait.drop();                  // before any write below begins a wait of its own
    const p = worn.current;
    if (!p || !base.current || p.style === base.current) return;
    const writes = stylePatch(base.current, p.style, new Set(now.current.held));
    if (writes) write(p, writes, () => {});
    else setAgain((n) => n + 1);
  }, [write, wait]);
  return { json: plan.json, loaded };
}
