/**
 * THE LOOK (view, theme, modes, groups, hidden and shown layers, the ground) and THE PUSHED DATA, applied to the web map
 * through the one adapter — each once the style has loaded once (`afterLoad`).
 */
import { useEffect, useRef } from "react";
import { withoutEngineKeys } from "../colouring";
import { applyLook } from "../look";
import { webLookWatch } from "../look-drawn";
import type { MapProps } from "../map-props";
import { tracePaint } from "../trace-overlay";
import { layerHandle } from "./handles";
import { afterLoad } from "./ready";
import { restyleForTheme } from "./restyle";
import type { WebMapRefs } from "./refs";

type Look = Pick<MapProps, "at" | "view" | "theme" | "modes" | "groups" | "hide" | "show" | "basemap" | "focus" | "veil">;

export function useLook(refs: WebMapRefs, { at, view, theme, modes, groups, hide, show, basemap, focus, veil }: Look,
                        drawn: Pick<MapProps, "lookKey" | "onLookDrawn"> = {}) {
  /*
   * (T566) THE CALLER'S LOOK, SAID WHEN DRAWN (`MapProps.lookKey`, `look-drawn.ts`): armed after the look's paint is set,
   * said at the first frame with every atlas tile laid out for it. Keyed with the look, so a new key arms a new watch.
   */
  const said = useRef(drawn.onLookDrawn);
  said.current = drawn.onLookDrawn;
  const callerKey = drawn.lookKey;
  const { map, renderer, adapter, pill, lookError } = refs;
  /**
   * THE LOOK, KEYED ON THE LOOK ALONE: its CONTENT, not its props' identities. A caller hands fresh-but-equal objects on
   * every render (the Map tab's `hide={[]}`, a horizon change's new view model), and each one re-ran the whole pass —
   * 139 `setPaintProperty` per horizon click, every one a no-op (engine polish, 2026-10-21; one-engine.render.test
   * "A HORIZON CHANGE").
   */
  const lookKey = JSON.stringify([view, theme, modes ?? null, groups ?? null, hide ?? null, show ?? null,
                                  basemap ?? "map", !!focus, !!veil]);
  const lookNow = useRef({ at, view, theme, modes, groups, hide, show, basemap, focus, veil });
  lookNow.current = { at, view, theme, modes, groups, hide, show, basemap, focus, veil };
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r) return;
    const apply = () => {
      const { at, view, theme, modes, groups, hide, show, basemap, focus, veil } = lookNow.current;
      // (T1400) the rest of the style (ground, basemap, label ink, sprite) first, as a fresh load in this theme would draw it
      restyleForTheme(m, at, theme, modes);
      const handle = layerHandle(m, r);
      // The pill is painted in the theme's paper, so a light one under dark text on a dark
      // map is the exact failure it replaced a halo to avoid. Repainted with everything else.
      pill.current?.();
      // THE LOOK — view, wash, gauge scale, per-layer modes, hidden layers, groups, the ground — is one sequence
      // shared with the native map (`applyLook`); a bad mode or group name is reported, never thrown (a blank screen
      // is not recoverable, a map in its previous colouring is). The ground is here, not in an effect of its own
      // behind `whenStyled`, which dropped a toggle made mid tile burst (one-engine.render.test).
      applyLook(adapter.current, handle, (id) => m.getLayer(id) !== undefined,
                { view, theme, modes, hide, show, groups, basemap: basemap ?? "map", focus: !!focus, veil: !!veil },
                (e) => lookError.current?.(e));
      // The route overlay's paper and ink: runtime layers outside the catalogue, web only (the overlay lives here).
      for (const [id, paint] of Object.entries(tracePaint(theme)))
        if (m.getLayer(id))
          for (const [prop, value] of Object.entries(paint))
            m.setPaintProperty(id, prop as never, value as never);
    };
    let unwatch = () => {};
    const applied = () => {
      apply();
      if (callerKey !== undefined) unwatch = webLookWatch(m, () => said.current?.(callerKey));
    };
    // `afterLoad`, not `isStyleLoaded() ? apply() : once("load", apply)`: mid tile burst (a zoom out to the basin
    // field) `isStyleLoaded()` is false on a map that loaded long ago and `load` never fires again (N2 review web walk)
    const unload = afterLoad(m, applied);
    return () => { unload(); unwatch(); };
    // NOT keyed on `onError`: callers pass an inline arrow (see `lookError`, refs.ts).
  }, [lookKey, callerKey]);
}

/*
 * PUSHED DATA, apart from the look: feature-state a mode reads that no engine channel sets. A section's status,
 * standing, stocked or survey is NEVER pushed on the web — those are the engine's channels (one pathway,
 * tools/one-colouring-engine); a push of any is refused and reported (`withoutEngineKeys`), so a second pathway cannot creep back in.
 */
export function usePushedData(refs: WebMapRefs, data: MapProps["data"]) {
  const { map, renderer, adapter, lookError } = refs;
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r || !data) return;
    return afterLoad(m, () => {
      const handle = layerHandle(m, r);
      for (const [layerId, values] of Object.entries(withoutEngineKeys(data, (e) => lookError.current?.(e))))
        adapter.current.setData(handle, layerId, values);
    });
  }, [data]);
}
