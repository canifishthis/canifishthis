declare const __DEV__: boolean | undefined;
/**
 * THE MAP ITSELF: made once per set of archives, with the one gesture policy, MapLibre's own controls, the one error
 * handler, the generated images and the colouring engine fed by each tile's load event.
 */
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { CAMERA_BOUNDS, CAMERA_MAX_ZOOM, FIT_MAX_ZOOM, IMAGERY, isNoWebGL, MIN_ZOOM, noWebGLError, reportFailure,
         type MapUnavailableReason } from "@app/core";
import { webRenderer } from "./renderer";
import { Colouring, LABEL_SOURCE_LAYERS } from "../colouring";
import { compassShown } from "../gestures";
import { keyboardRotation, maplibreGestures, touchRotation } from "./gestures";
import type { MapProps } from "../map-props";
import { GEOMETRY, SHOW_SCALE } from "../chrome";
import { runtimeStyle } from "../runtime-style";
import { PMTILES } from "../tile-access";
import { followSize } from "./size";
import { sourceTiles, tileIds } from "./tileIds";
import { atlasTarget, copyTarget, publicSections } from "./handles";
import { addImages, isGeneratedImage } from "./images";
import { followFailures } from "./again";
import { followPixelRatio, webPixelRatio } from "./pixelRatio";
import { glWorkerMissingError, glWorkerUrl, isGlWorkerMissing, probeGlWorker } from "./glWorker";
import { pageWorker } from "./workerAgain";
import { devCost, EMPTY_FC, forcePublic, registerPMTiles, styledOnce } from "./ready";
import type { WebMapRefs } from "./refs";
import { markStyledIn } from "./restyle";
import { leaveWheelToPage } from "./pageWheel";

type Made = Pick<MapProps, "at" | "theme" | "modes" | "gauges" | "initial" | "bare" | "zoomControls" | "onError"
                          | "onWhole" | "onImageryError" | "lockTo">;

/**
 * (T1005, T1252) A failure of the BROWSER or the SITE — no WebGL, GL's worker file missing — meets every map on the page
 * alike, so a map with no `onError` of its own (MiniMap: the water page, Conditions, the gauge trace, the donor map)
 * reports it once a page (W46: shown AND reported); a map with one hands it on as any error.
 */
const reportedOnce = new Set<string>();
function reportPageFailure(e: Error, onError: MapProps["onError"]): void {
  if (onError) { onError(e); return; }
  if (reportedOnce.has(e.name)) return;
  reportedOnce.add(e.name);
  reportFailure(e);
}
/**
 * (T1252) GL's worker failing is reported ONCE A PAGE from every map, `onError` or not: GL subscribes every worker of its
 * pool (up to 3 on Safari, worker_pool.ts) and every map of the page meets the same missing file.
 */
function reportWorkerOnce(cause: Error, version: string, onError: MapProps["onError"]): void {
  const name = "MapWorkerMissing";
  if (reportedOnce.has(name)) return;
  reportedOnce.add(name);
  // (T1375) the report waits for the page's own probe of the worker, so its words name the cause
  void probeGlWorker(glWorkerUrl(version)).then((why) => {
    const e = glWorkerMissingError(cause, version, why);
    if (onError) onError(e, true);   // (T1928) asked for again (`pageWorker`): a fault only until a map made anew is whole
    else reportFailure(e);
  });
}

export function useMapInstance(refs: WebMapRefs,
                               { at, theme, modes, gauges, initial, bare, zoomControls, onError, onWhole, onImageryError, lockTo }: Made,
                               /** (T1005) told when this browser cannot draw a map (no WebGL): the map says so */
                               onUnavailable?: (why: MapUnavailableReason | null) => void,
                               /** (T1424) told once the map exists: the hooks that read `refs.map` first see it on the render this asks for */
                               onMade?: () => void) {
  const { host, map, renderer, adapter, copy, colouring, pill, refit } = refs;
  // read by the map's one `error` handler, which is bound once at construction
  const imageryError = useRef(onImageryError);
  imageryError.current = onImageryError;
  const wholeAgain = useRef(onWhole);
  wholeAgain.current = onWhole;
  // (T181) the theme NOW, for the generated images: the map is built once per set of archives, so a closure over
  // `theme` would repaint the pill in the theme the map was built with after every light / dark / cvd switch
  const themeNow = useRef(theme);
  themeNow.current = theme;
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    registerPMTiles();
    const makeMap = () => new maplibregl.Map({
      container: el,
      // `gauges` rides in on the endpoints so the source EXISTS from the first frame;
      // its contents are then replaced imperatively below. Declaring it later would mean
      // rebuilding the whole style every half hour to move a few hundred dots.
      style: runtimeStyle({ ...at, gauges: gauges ?? EMPTY_FC }, theme,
                          modes, PMTILES) as unknown as maplibregl.StyleSpecification,
      center: [initial.lon, initial.lat],
      zoom: initial.zoom,
      // The atlas has nothing below z4 and the basemap is clipped to the province: past
      // either there is no data, only ragged tile edges and bare paper. See CAMERA_BOUNDS.
      // IN, the camera goes past the tiles (z18) and MapLibre overzooms each source from
      // its own deepest zoom, which the source declares (runtime-style) — CAMERA_MAX_ZOOM.
      // (T1332) an Info card's map is made held to its water (`lockTo`; changes: the effect at the end)
      minZoom: lockTo ? lockTo.minZoom : MIN_ZOOM,
      maxZoom: CAMERA_MAX_ZOOM,
      // (T1252) EVERY zoom past a source's own deepest is OVERZOOMED from that tile, as GL 5 and the phone do. GL 6
      // defaults this to 4: with the camera at 18 and the archives at 13 it SLICES each z13 tile into z14 children from
      // z14 up (measured on Cultus Lake at z14: its name drawn 3 times, the park's 5, 14 atlas range requests; GL 5 and
      // this: 2, 4, 8), changing what a tap or a label query finds, on the web only. `undefined` is GL's "never slice".
      zoomLevelsToOverscale: undefined,
      maxBounds: (lockTo ? lockBounds(lockTo.box) : CAMERA_BOUNDS) as unknown as maplibregl.LngLatBoundsLike,
      // (T424) the credits are OURS (`MapCredits`, credits.ts): one chip and card, the phone's component — the renderer's
      // own control is off, so the web and the phone cannot list or look different
      attributionControl: false,
      // (T420) at most 2 device pixels per CSS pixel (`pixelRatio.ts`): a phone's 2.6× canvas was the web pan lag
      pixelRatio: webPixelRatio(window.devicePixelRatio),
      // G1: one gesture policy for both maps — pan, pinch, double-tap and wheel zoom; no rotate, no tilt; a press
      // that moves 8 px or more is a pan, never a tap (`@app/core` MAP_GESTURES)
      ...maplibreGestures(),
    });
    let m: maplibregl.Map;
    try {
      m = makeMap();
    } catch (e) {
      // (T1005) NO WEBGL is the browser, not a defect: said on the map (`onUnavailable`) and reported as one stable
      // message. Anything else the constructor throws is thrown on, as before.
      if (!isNoWebGL(e)) throw e;
      onUnavailable?.("webgl");
      reportPageFailure(noWebGLError(e), onError);
      return;
    }
    onUnavailable?.(null);
    const unwheel = leaveWheelToPage(el);
    markStyledIn(m, theme);   // the theme this style is made in: a later switch restyles from it (`restyle.ts`, T1400)
    if (!touchRotation()) m.touchZoomRotate.disableRotation();
    if (!keyboardRotation()) m.keyboard.disableRotation();

    /**
     * MapLibre's OWN controls, not ours.
     *
     * I had hand-written a zoom stack, a compass and a scale bar. They looked right and
     * none of them worked: the buttons had no handlers wired, and the scale bar was fed a
     * camera that only updated on `moveend` and lived in a ref, so it never re-rendered
     * and never changed. All three are solved problems that ship with the renderer —
     * NavigationControl already does zoom, bearing and pitch with the map's own easing,
     * and ScaleControl recomputes on every frame of a pinch.
     *
     * They are restyled to the design in `controls.css`, which is the part that was
     * actually worth writing.
     */
    // See MapProps.bare — an illustration, not something you drive.
    // A bare map may still ask for the zoom buttons (`zoomControls`) — never the compass.
    if (!bare || zoomControls)
      m.addControl(new maplibregl.NavigationControl({
        // the compass turns the map when dragged; with rotation off north is always up (G1)
        showCompass: compassShown() && !bare, visualizePitch: false,
      }), "top-right");
    /*
     * TOP-LEFT (T1464, owner pick C 2026-12-07): the scale stands at the top UNDER the day chip (`scaleAt`, chrome.ts), no box
     * (controls.css moves MapLibre's top-left corner down past the chip). It was bottom-left in the foot row (T424, T1431), and
     * before that top-left over the date pill, clipped against the screen's edge; it is clear of the chip now.
     */
    if (!bare && SHOW_SCALE)
      m.addControl(new maplibregl.ScaleControl({ maxWidth: GEOMETRY.scaleMax, unit: "metric" }),
                   "top-left");
    // A map that fails silently is the worst outcome this app can produce: an empty map
    // looks exactly like water with no regulations on it. Surface every renderer error.
    //
    // EXCEPT THE SATELLITE IMAGERY'S, when the caller handles it (`onImageryError`): imagery is online-only, so an
    // offline device fails every imagery tile, and the caller answers that by drawing the map's own ground. The status
    // travels (GL JS's AJAXError carries it; a network failure has none).
    // (T1680) …and a source or a tile that did not come is asked for again (`again.ts`), not only said
    const again = followFailures(m);
    let lost = pageWorker.get().round > 0;   // (T1928) a map made anew after the worker was lost: once it is whole, the words go
    m.on("error", (e) => {
      // (T1252) GL 6 types the event's `error` as `{ message }`; the source's id and the AJAXError's status ride on it
      const ev = e as typeof e & { sourceId?: string; error?: { status?: number };
                               tile?: { tileID?: { canonical: { z: number; x: number; y: number } } } };
      if (ev.sourceId === IMAGERY.source && imageryError.current) {
        imageryError.current(typeof ev.error?.status === "number" ? ev.error.status : undefined);
        return;
      }
      const err = e.error instanceof Error ? e.error : new Error(e.error?.message ?? "map error");
      // (T1252) GL 6 raises its no-WebGL error here too, when a lost context cannot be restored: the browser, as above
      if (isNoWebGL(err)) { onUnavailable?.("webgl"); reportPageFailure(noWebGLError(err), onError); return; }
      // (T1252) GL's worker file did not load (`glWorker.ts`): no tile will draw on any map of this page; said on the
      // map in its own words, reported once a page
      if (isGlWorkerMissing(err)) {
        onUnavailable?.("worker");
        reportWorkerOnce(err, maplibregl.getVersion(), onError);
        pageWorker.lost();   // (T1928) …and asked for again: the maps are made anew once it comes
        return;
      }
      const asksAgain = ev.sourceId !== undefined && ev.sourceId !== IMAGERY.source;
      if (asksAgain) { again.failed(ev.sourceId!, ev.tile?.tileID?.canonical); lost = true; }
      onError?.(err, asksAgain);
    });
    // (T1825) what was lost has come: the words a caller put up for it can go
    m.on("idle", () => { if (lost && again.whole()) { lost = false; wholeAgain.current?.(); } });
    /**
     * THE GAUGE LABEL'S PILL, as pixels (and the hatches and the "you are here" pin: `images.ts`).
     *
     * Added imperatively because a style cannot declare a generated image, and the
     * alternative was forking the basemap's sprite sheet to add one rounded rectangle.
     *
     * REGISTERED HERE, INSIDE THE EFFECT THAT CREATES THE MAP. It used to be its own
     * effect declared above this one, which meant it ran first, found `map.current` still
     * null, returned — and never ran again, because its only dependency was the theme.
     * MapLibre's response to a missing `icon-image` is to draw the text and log a warning,
     * so every label rendered as bare text on the basemap and nothing looked broken.
     *
     * The missing-image resolver is the belt to that brace: MapLibre asks it the moment a layer
     * asks for an image it does not have, so the pill arrives however the ordering falls.
     * (T1252) GL 6 made `styleimagemissing` notify-only — an image added in its listener no longer
     * answers the request that fired it — so the answer is the resolver, which GL awaits first.
     */
    const addPill = () => addImages(m, themeNow.current);
    pill.current = addPill;
    m.setMissingStyleImageResolver((id) => {
      if (isGeneratedImage(id))
        pill.current?.();
    });
    m.on("load", addPill);
    void m.once("load", () => styledOnce.add(m));   // MapLibre types once() as `this | Promise`: given a listener it returns the map
    map.current = m;
    onMade?.();
    const toCopy = copyTarget(m);
    const r0 = webRenderer(m as never, FIT_MAX_ZOOM, { copy: () => copy.current, target: () => toCopy });
    renderer.current = r0;
    /*
     * EACH TILE COLOURED IN ITS OWN LOAD EVENT (colour-latency AP).
     *
     * GL JS fires `sourcedata` with the tile right after initialising the tile's feature-state and before it is ever
     * drawn; state set here is applied in the next frame's source update, so the tile's FIRST frame wears its status.
     * The status used to arrive after `idle` (every tile in, the 300 ms symbol fade over) and a React round trip —
     * half a second of grey on every new tile. Synchronous, no React, ids already seen skipped: about 0.1 ms a pan.
     *
     * The ids come from GL's internals (`web/tileIds.ts`, pinned by a test). Where they are not there, the PUBLIC
     * route: one `querySourceFeatures` scan per burst of tile events, in a microtask — still before the next frame —
     * and on `moveend` as well, because the public route cannot see a cached tile coming back into view.
     */
    const c = new Colouring(adapter.current);
    colouring.current = c;
    const target = atlasTarget(m, r0, copy.current, toCopy);
    let scanQueued = false;
    const scan = (kind: string) => {
      scanQueued = false;
      if (!c.active || !m.getSource("atlas")) return;
      const t0 = performance.now();
      const calls = c.label(target, publicSections(m));
      devCost({ t: t0, ms: performance.now() - t0, calls, kind });
    };
    const onTile = (e: maplibregl.MapSourceDataEvent & { tile?: unknown }) => {
      if (e.sourceId !== "atlas" || !e.tile || !c.active) return;
      const ids = forcePublic() ? null : tileIds(e.tile, LABEL_SOURCE_LAYERS);
      if (ids === null) {
        if (!scanQueued) { scanQueued = true; queueMicrotask(() => scan("public-tile")); }
        return;
      }
      const t0 = performance.now();
      const calls = c.label(target, ids);
      devCost({ t: t0, ms: performance.now() - t0, calls, kind: "tile" });
    };
    const onMoveEnd = () => {
      if (c.active && (forcePublic() || sourceTiles(m, "atlas") === null)) scan("public-moveend");
    };
    m.on("sourcedata", onTile);
    m.on("moveend", onMoveEnd);
    // The canvas follows its container, not the window (see size.ts): a box that settles after mount — search's
    // preview map on the way back from the eye — would otherwise keep the first size and every fit would frame it.
    const unfollow = followSize(m, () => refit.current?.());
    const unfollowRatio = followPixelRatio(m);
    // Development only: a map is the one component you cannot inspect from the React tree,
    // and every question about it ("where is the camera", "did that source load") needs the
    // instance. Never present in a production bundle.
    if (typeof __DEV__ !== "undefined" && __DEV__)
      (globalThis as { __map?: unknown }).__map = m;
    return () => {
      m.off("sourcedata", onTile); m.off("moveend", onMoveEnd);
      again.stop(); unwheel(); unfollow(); unfollowRatio(); map.current = null; colouring.current = null; renderer.current = null;
      // REMOVED LAST: this hook is declared first, so its cleanup runs before the other hooks' (markers, spots) clear
      // their sources on the same map; removed now, their `getSource` found a map with no style and threw while a
      // water's page opened (owner 2026-11-03, web). The commit's cleanups all run in one pass, then this.
      queueMicrotask(() => m.remove());
    };
    // Deliberately keyed on the ARCHIVES only. `theme` and `view` are recoloured by the
    // look effect rather than by rebuilding the map, because remounting would drop the
    // camera and refetch every tile — a theme toggle would look like a crash and a reload.
    // `initial` is a starting camera, not a controlled one; re-reading it here would yank
    // the map back to it on every render.
  },[at.atlas, at.basemap, at.glyphs, at.sprite, at.assets]);
  // (T1332, owner 2026-11-30) A MAP HELD TO ITS WATER (`lockTo`, an Info card's), after the map above is made: a new water
  // moves the hold, and a lock taken away gives back the province's bounds and the app's least zoom. A map never held is
  // not touched (its bounds are the constructor's)
  const lockKey = lockTo ? `${lockTo.box.join(",")}|${lockTo.minZoom}` : "";
  const locked = useRef(!!lockTo);
  useEffect(() => {
    const m = map.current;
    if (!m || (!lockTo && !locked.current)) return;
    locked.current = !!lockTo;
    m.setMinZoom(lockTo ? lockTo.minZoom : MIN_ZOOM);
    m.setMaxBounds((lockTo ? lockBounds(lockTo.box) : CAMERA_BOUNDS) as unknown as maplibregl.LngLatBoundsLike);
  }, [lockKey, map.current]);  // eslint-disable-line react-hooks/exhaustive-deps
}

/** A [w, s, e, n] box as GL's bounds, [[w, s], [e, n]]. */
const lockBounds = (b: readonly [number, number, number, number]) => [[b[0], b[1]], [b[2], b[3]]];
