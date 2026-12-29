/**
 * (T2149) THE STYLE ON THE MAP: loaded whole (`styleJSON`) or brought to the next look by layer writes (`../stylePatch.ts`).
 *
 * The binding loads a style when its `styleJSON` TEXT changes, so while looks are written the text stays the one last loaded.
 * Only a map whose style has finished loading is written to: before that the layers are not there, and the next look is
 * loaded whole. A write the SDK refuses is reported and the look is loaded whole at once: never a half-changed map.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MapView } from "@rnmapbox/maps";
import { stylePatch, type LayerWrite } from "../stylePatch";
import { tabProbe } from "../tabProbe";

interface Plan { json: string; style: object; writes: LayerWrite[] | null }

export function useStyleJson(o: {
  view: RefObject<MapView | null>;
  style: object;
  /** the label layers whose visibility their own elements write */
  held: readonly string[];
  /** the look is on the map and nothing was dropped: every source, tile and feature-state stands */
  onPatched: () => void;
  report: (e: unknown) => void;
}): { json: string; loaded: () => void } {
  const { style, view } = o;
  const now = useRef(o);
  now.current = o;
  /** what was last handed to the map: its `styleJSON` text, and the look it wears after any writes */
  const worn = useRef<Plan | null>(null);
  const isLoaded = useRef(false);
  /** bumped when a write failed: the look is planned again, whole */
  const [again, setAgain] = useState(0);
  const seenAgain = useRef(0);
  const plan = useMemo((): Plan => {
    const was = worn.current;
    if (was && isLoaded.current && again === seenAgain.current) {
      const writes = tabProbe.work("phone style patch", () => stylePatch(was.style, style, new Set(now.current.held)));
      if (writes) return { json: was.json, style, writes };
    }
    // the same text again would load nothing: a space makes it another text, and the same style
    const json = JSON.stringify(style);
    return { json: json === was?.json ? `${json} ` : json, style, writes: null };
  }, [style, again]);
  useLayoutEffect(() => {
    if (worn.current === plan) return;
    seenAgain.current = again;
    worn.current = plan;
    if (!plan.writes) { isLoaded.current = false; return; }
    const v = view.current;
    if (!v) return;               // the map is gone: nothing to write to
    const { writes } = plan;
    tabProbe.ev("style writes", { n: writes.length });
    void Promise.all(writes.map(async (w) => v.setStyleLayerProperty(w.layer, w.property, w.value as never))).then(
      () => { if (worn.current === plan) now.current.onPatched(); },
      (e: unknown) => {
        if (view.current !== v) return;      // refused because the map went away
        now.current.report(e);
        if (worn.current?.json === plan.json) setAgain((n) => n + 1);
      });
  }, [plan, again, view]);
  const loaded = useCallback(() => { isLoaded.current = true; }, []);
  return { json: plan.json, loaded };
}
