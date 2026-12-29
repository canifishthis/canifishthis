/**
 * WHICH SECTIONS ARE ON SCREEN on the web map, reported to `onVisible` after movement settles — and (T186) which region
 * is under its centre, reported to `onRegion`.
 */
import { useEffect, useRef } from "react";
import type { MapProps } from "../map-props";
import type { WebMapRefs } from "./refs";
import { DEPTH_FINE_LAYERS } from "../sections";

/** A query that failed: to the caller's `onError` (the app shows and reports it), never swallowed. */
function fail(onError: WebMapRefs["lookError"], e: unknown) {
  onError.current?.(e instanceof Error ? e : new Error(String(e)));
}

// Which reaches are on screen. Reported after movement settles rather than per frame:
// a pan fires `idle` once, where `move` fires sixty times a second and would issue a
// query per frame.
export function useVisible({ map, renderer, lookError }: WebMapRefs, onVisible: MapProps["onVisible"]) {
  // Held in a ref so a caller passing an inline arrow cannot make this effect thrash: the
  // listener registers once and reads the latest callback when it fires.
  const visibleCb = useRef(onVisible);
  visibleCb.current = onVisible;
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r) return;
    const report = () => {
      const cb = visibleCb.current;
      if (!cb) return;
      /*
       * LAKES COUNT AS WATER HERE, and they did not.
       *
       * This reported stream sections only, so the Conditions view asked the bundle about
       * rivers and never about lakes — and every lake stayed grey, including the ones with
       * a gauge sitting in them. A lake section IS a section: `lake_gauge` reaches it by
       * item rather than by reach, but the id the map holds is the same kind of id.
       *
       * `wetland` is deliberately not here. It is context, nothing is gauged in a marsh,
       * and adding 333,526 features to a query bounded by the viewport would be work for
       * an answer that is always "no station".
       */
      /*
       * THE ID IS NOT STRINGIFIED, and it used to be.
       *
       * `String(f.id)` was harmless while a section id WAS a string. It is an integer
       * handle now, and the bundle answers with a Map keyed by that integer — so a
       * stringified id looked up nothing, `standings` came back empty, and the Conditions
       * map painted every river as unmeasured. No error anywhere: a Map miss is a
       * `undefined`, and "no reading" is a legitimate answer this app draws on purpose.
       *
       * A Set of numbers de-duplicates exactly as well as a Set of strings, so passing the
       * id through unchanged costs nothing and removes the conversion that could be wrong.
       */
      // `VISIBLE_LAYERS` (shared with the native map): streams, lakes, and the lake/wetland polygons a stream flows
      // through — a slough drawn as a wetland polygon is a stream (`wetland_flowing`), and coloured
      // (T1296 review, W46) a failed query is reported (the caller's `onError`), never dropped
      r.visible().then((seen) => { if (seen.length) visibleCb.current?.(seen); }).catch((e: unknown) => fail(lookError, e));
    };
    m.on("idle", report);
    // `idle` may already have passed by the time this registers — on a tab switch the map
    // is mounted and settled before the effect runs. Ask once immediately.
    if (m.isStyleLoaded()) report();
    return () => { m.off("idle", report); };
    // ASKING AGAIN WHEN SOMEONE STARTS LISTENING is the whole reason this depends on
    // anything. `onVisible` is undefined on the Map tab and defined on Conditions, and the
    // map is NOT remounted between them — so switching tabs left a settled map that would
    // not fire `idle` again until you panned. Nobody had reported what was on screen, the
    // standings map stayed empty, and every river painted as unmeasured until you nudged
    // it. Keyed on whether a listener exists rather than on its identity, so a caller
    // passing an inline arrow still cannot make this thrash.
  }, [onVisible !== undefined]);
}

/**
 * (T1984) THE SECTIONS NEAREST A POINT (`MapProps.nearest`), asked at every `idle` and at once when the point moves on a
 * settled map. The native half is `../native/useDrawn.ts` `reportVisible`.
 */
export function useNearest({ map, renderer, lookError }: WebMapRefs, nearest: MapProps["nearest"]) {
  const now = useRef(nearest);
  now.current = nearest;
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r || !nearest) return;
    const report = () => {
      const at = now.current?.at;
      if (at) r.nearest(at).then((hits) => now.current?.seen(at, hits)).catch((e: unknown) => fail(lookError, e));
    };
    m.on("idle", report);
    if (m.isStyleLoaded()) report();
    return () => { m.off("idle", report); };
  }, [nearest?.at.lat, nearest?.at.lon]);  // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * (T1296) WHETHER A VERY SHALLOW LAKE'S BANDS ARE DRAWN ON SCREEN (`MapProps.onDepthFine`), asked at every `idle` as the
 * visible set is: `false` for a screen with none (an empty screen too: a pan away clears the key's line), said only when it
 * changes, and a failed query reported, never a stale answer. The native half is `../native/useDrawn.ts` `reportVisible`.
 */
export function useDepthFine({ map, renderer, lookError }: WebMapRefs, onDepthFine: MapProps["onDepthFine"]) {
  const cbRef = useRef(onDepthFine);
  cbRef.current = onDepthFine;
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r || !onDepthFine) return;
    let last: boolean | null = null;
    const report = () => {
      r.drawn(DEPTH_FINE_LAYERS).then((drawn) => {
        if (drawn !== last) { last = drawn; cbRef.current?.(drawn); }
      }).catch((e: unknown) => fail(lookError, e));
    };
    m.on("idle", report);
    if (m.isStyleLoaded()) report();
    return () => { m.off("idle", report); };
  }, [onDepthFine !== undefined]);
}

/** The style layer whose features carry `region_id` (layers.source.json `region`: a near-invisible fill). */
const REGION_LAYER = "region";

/**
 * (T186) THE REGION UNDER THE CENTRE, on every `idle` (the first is the first painted map): the `region` fill's
 * `region_id` at the centre pixel, or null. Keyed on whether a listener exists, like `useVisible`.
 */
export function useRegion({ map }: WebMapRefs, onRegion: MapProps["onRegion"]) {
  const regionCb = useRef(onRegion);
  regionCb.current = onRegion;
  useEffect(() => {
    const m = map.current;
    if (!m || !onRegion) return;
    let told = false;
    const regionAt = (pt: { x: number; y: number }): string | null => {
      if (!m.getLayer(REGION_LAYER)) return null;
      const f = m.queryRenderedFeatures([pt.x, pt.y], { layers: [REGION_LAYER] })[0];
      const v = f?.properties?.region_id as unknown;
      return typeof v === "string" || typeof v === "number" ? String(v) : null;
    };
    const report = () => {
      const cb = regionCb.current;
      if (!cb) return;
      told = true;
      cb(regionAt(m.project(m.getCenter())));
    };
    /*
     * (T1266) A TAP BEFORE THE FIRST `idle` names the region too. `idle` waits for every tile and the label fade: on a slow
     * line it came ~13 s in, and a tap before it opened its water with no region known, so the release loader read the whole
     * 1.5 MB `core` (11 s at 1.6 Mbps) where the region's 0.2 MB slice would do (4.6 s). The tapped point's region is the
     * slice that answers the tap. Only until the first report: after it the centre's region stands, as before.
     * (Registered before the press handler, so the focus is set before the tap's open asks for a file.)
     */
    const firstTap = (e: { point: { x: number; y: number } }) => {
      if (told) return;
      const cb = regionCb.current;
      const id = cb ? regionAt(e.point) : null;
      if (cb && id !== null) { told = true; cb(id, "tap"); }
    };
    m.on("idle", report);
    m.on("click", firstTap);
    if (m.isStyleLoaded() && m.loaded()) report();
    return () => { m.off("idle", report); m.off("click", firstTap); };
  }, [onRegion !== undefined]);
}

/**
 * (T508) `onDrawn` on the web: each `idle` (every tile in, no camera move running), and at once when the map is already
 * settled as someone starts listening — see `MapProps.onDrawn`.
 */
export function useDrawn({ map }: WebMapRefs, onDrawn: MapProps["onDrawn"]) {
  const cb = useRef(onDrawn);
  cb.current = onDrawn;
  useEffect(() => {
    const m = map.current;
    if (!m || !onDrawn) return;
    const say = () => cb.current?.();
    m.on("idle", say);
    if (m.loaded()) say();
    return () => { m.off("idle", say); };
  }, [onDrawn !== undefined]);  // eslint-disable-line react-hooks/exhaustive-deps
}
