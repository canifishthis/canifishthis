/**
 * The native map: Mapbox through `@rnmapbox/maps` (before T1433 MapLibre Native, N1 → N2), behind the SAME `<Map>`
 * contract as `Map.web.tsx` (`./Map.d.ts`, `MapProps`).
 *
 * (T1154) THIS FILE IS THE SHELL: everything that decides. The engine draws, in `native/mapbox/` (the component tree
 * `View.tsx`, the element refs `handle.ts`, the per-tile event `tiles.ts`, the log, the held label layers, the style
 * dialect), reached only through `native/engine.ts`; this file names no SDK (`app/tools/check-boundaries.mjs`).
 *
 * WHAT IS SHARED WITH THE WEB MAP, and therefore cannot drift:
 *   the style        `runtimeStyle()` (via `nativeStyle`): the same layers, paint, tokens and view logic, through the
 *                    same adapter and the same `applyLook` sequence. Only the URLs differ: `pmtiles://file:///…`
 *                    and `file://` glyphs/sprites from the installed release (P11), where the web has the release URL.
 *   the renderer     `adapters/native.ts` (`MapRenderer`), the contract's platform half, held by `parity.test.ts` to
 *                    the web renderer's command log: feature-state (status, standing, `selected`) on the layer's own
 *                    source-layer by the section's NUMBER id — the tiles' MVT feature id, the phone's style drops
 *                    `promoteId` (`native/engineStyle.ts`) — taps through the same 24 px box and `TAP_GROUPS` order, the id
 *                    made a number by `sectionIdOf` (Android hands it back as a STRING, "311274", N1 §3), the
 *                    visible set, the fit.
 *   area values      a layer keyed by a property (the Conditions basin field, `basin_id`) has no id on a phone: its
 *                    values from `data` go into the style (`nativeStyle`'s `areaData`), a style swap per change.
 *   gestures         `mapboxMapGestures()` — G1's one policy: pan, pinch, double-tap zoom; no rotate, no tilt, no
 *                    compass. The 8 px TAP SLOP is the Maps SDK's own here: the binding exposes no setting, its
 *                    gesture detector (the system touch slop on Android) decides what is a tap and what is a pan.
 *
 * WHAT IS DIFFERENT, because of the binding:
 *   - The style is handed over whole (`mapStyle`), so a theme, view or layer-mode change is a STYLE SWAP (≈ 225 ms,
 *     N1) and a swap drops every feature-state: status and selection are re-applied each time a style finishes
 *     loading (`gen`). Gauge ticks do NOT swap the style: they go to the style's own `gauges` source.
 *   - The binding mounts its children (the atlas `VectorSource`, which attaches to the style's existing `atlas`
 *     source by id) only once the map is ready: refs, not copies, and nothing is pushed before both are there.
 *   - Every SDK call is async across the bridge. A press event's `nativeEvent` is GONE after the first `await`
 *     (measured, N1), so it is read first, always.
 *   - The generated images (the hatches, the gauge pill, the route's pin: `images.ts`, `addImage` on the web) go to
 *     the binding's `Images` as PNGs, under a name per theme (`nativeImages`, T74).
 *   - THE COLOURING ENGINE is the web's (`colouring.ts`), fed by the patched binding's per-tile event and sending its
 *     labels in batches (`native/useColouring.ts`, T74): status, standings, the lake modes and salmon colour each tile
 *     as it is requested, as GL JS's `sourcedata` does on the web. No colour is pushed through `data`.
 *   - The scale bar is drawn here (`metricScale`): the binding's is top-left only on Android and in the device's
 *     units, so it sat under the status bar in miles. Updated when the camera settles, not per frame of a pinch.
 *   - (T317) The marker, pins and boundary marks are GeoJSON layers (`point-marks.ts`); (T316) the spots too
 *     (`spot-marks.ts`): no view annotation is left.
 *   - (T831) THE ROUTE MAP (`trace`): its pins (the gauges' dots, "you are here") go to the style's own `trace-pins`
 *     source and its lines to `trace`, as the web's `setTrace` writes them: baked into each style (`nativeStyle`'s
 *     `tracePins` / `traceLines`: the binding never pushes a mounted source's data into a source the style declares) and
 *     changed in place after. The lines are copied out of the atlas as on the web (`traceOverlay`), read through the
 *     app's file reader (`at.readRange`): `fetch` cannot read a range of an installed `file://` archive.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { fitCamera, fitZoomLimit, fitZoomOf, padBbox, refineFit, spotMarkers,
         spotsInView, spotUnder, profileLabel, unionBbox, type Bbox, type SpotMarker, type SectionKey, now as clockNow } from "@app/core";
import { pressSpot, spotsKey } from "./spots";
import { spotBoxImage, spotBoxName, spotImages, spotsData, spotsLayers } from "./spot-marks";
import { salmonCircleLayers, salmonCirclesData } from "./salmon-circles";
import { baseAdapter } from "./adapters/contract";
import { nativeRenderer } from "./adapters/native";
import { mapChrome } from "./chrome";
import { pendingZoom, ZOOM_EASE_MS } from "./zoom-step";
import { useMapLayer } from "./map-layer";
import { onMapZoomRequest } from "./zoom-request";
import { nativeStyle } from "./native-style";
import { LOOK_WAIT_MAX_MS, NativeLookTracker } from "./look-drawn";
import { liftFor, type Lift, type LiftAnswer } from "./tapLift";
import { withCorridors } from "./native/corridorStyle";
import { DEPTH_FINE_LAYERS, isTapTarget, litKey, spreadSections, TAP_GROUPS, tapBox, tapRing, unsetValue, VISIBLE_LAYERS, visibleSections } from "./sections";
import { withoutEngineKeys } from "./colouring";
import { nativeImageName, nativeImages } from "./images";
import { useNativeColouring, type AtlasSource } from "./native/useColouring";
import { EngineView, engineCredits, engineDialect, engineLog, engineTiles, useEngineRefs, type EngineAtlas, type EnginePress,
         type EngineRegion, type ClusterSource } from "./native/engine";
import { colourProbe } from "./native/probe";
import { panProbe } from "./native/panProbe";
import { GoneViews } from "./native/goneView";
import { nativeLabelAnchors } from "./native/labelAnchor";
import { queryGauge, type GaugeFeature } from "./gauge-hit";
import { MARK_BOX_IMAGE, MARK_LABEL, MARK_RING, markBox, markBoxImage, markHit, marksData,
         marksLayers, pinDotLayer, pinsData, titledPin, PIN_DOT } from "./point-marks";
import type { MarkLabelAnchor } from "./marks";
import { pngDataUri } from "./png";
import { metricScale } from "./scale";
import { footRow, GEOMETRY, SHOW_SCALE } from "./chrome";
import { badgeShown } from "./credits";
import { MapCredits } from "./MapCredits";
import { LAB_ON, labStyle, useLab } from "./lab";
import { heldLayers } from "./label-hold";
import { holdStore, useAdoptedIds } from "./native/labelHold";
import type { MapProps } from "./map-props";
import { COPY_LINE, COPY_UNTIL, WaterCopy, copyIds, pieceGridZoom, probeZoom, zoomAround, type CopyTarget } from "./water-copy";
import { cameraMs, setReducedMotion } from "./motion";
import { meData, mePaint } from "./me";
import { camProbe } from "./native/camProbe";
import { watchStyleAssets } from "./native/styleAssets";
import { MAX_PIXEL_RATIO } from "./pixel-ratio";
import { EMPTY_TRACE, pinCollection } from "./trace-overlay";
import { collectionBbox, traceOverlay, type TraceCollection } from "./trace-geometry";
import { ACCESS_CLUSTER, CLUSTER_TAP, EMPTY_INFO, INFO_CLUSTER_LAYERS, NUMBER_CLUSTER, accessData, clusterTap, infoLayers, infoOverlay,
         type InfoCollection } from "./info-marks";

/** (T831) The route map's pins before a style has loaded (`trace-pins`): none pushed, the style holds them. */
const NO_PINS = pinCollection([]);

/** (T401) MapLibre's prefetch zoom delta: how many zooms below the shown one it also loads, drawn as the placeholder
 *  while a tile loads. -1 = MapLibre's own (4). Measured 2026-11-06 on the stressed emulator: 2 and 3 moved neither the
 *  frames missing tiles nor frame time beyond run-to-run noise (T401 ticket), so MapLibre's default stays */
const PREFETCH_ZOOM_DELTA = -1;

/** (T876) After the labels come back with no frame drawn for it, how long until the last full frame counts as whole. */
const RELEASE_WHOLE_MS = 400;

/** An empty source, so the gauge layers exist before the first feed tick arrives (as on the web). */
const EMPTY_FC = '{"type":"FeatureCollection","features":[]}';
const EMPTY_FC_OBJ = { type: "FeatureCollection" as const, features: [] as unknown[] };
/** The web's `ScaleControl({ maxWidth: 92 })`. */
const SCALE_MAX_WIDTH = GEOMETRY.scaleMax;

type PressEvent = EnginePress;
type RegionEvent = EngineRegion;
type Data = NonNullable<MapProps["data"]>;

/** What a tap's hit test answers (`MapRenderer.press`). */
type PressHit = { layer: string; id: number };

/** (T348) How long a settled camera waits for a full render before it asks what is on screen itself. */
const SETTLE_ASK_MS = 700;

export function Map({ at, theme, view, modes, groups, hide, show, initial, data, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge, chrome, onError,
                      onMoved, onMapPoint, onLongPress, onOpenLab, highlight, inSeason, water, waterLine, selection = "outline", marker, style, gauges,
                      onVisible, onDepthFine, pins, bare, creditsChip, fit, status, standing, lakes, salmon, method, issue, halves, runs, focus, veil, near,
                      basemap, marks, onPressMark, spots, me, onImageryError: _noTileErrors,
                      onRegion: _noPrefetch, insetBottom = 0, insetTop = 0, zoomControls, trace, info, lockTo, onOpenLink, useBackLayer, modalBack, onDrawn, lookKey, onLookDrawn, corridors }: MapProps) {
  // `onRegion` is accepted and never called: it feeds the WEB's prefetch, and a phone holds the release installed.
  // `onImageryError` is accepted and never called: the binding has no per-tile error event. A phone learns the imagery
  // is unreachable from `useImageryReach`'s probe instead (satellite is online-only, owner 2026-10-21).
  // (T243) the camera's own glides jump while the OS asks for reduced motion (`motion.ts`)
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (live) setReducedMotion(v); }, () => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v: boolean) => setReducedMotion(v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  const adapter = useRef(baseAdapter("native"));
  /** (T1431) the row over the foot: the engine's logo and (i) or our ©, the scale, Esri's badge */
  const { width: windowWidth } = useWindowDimensions();
  const row = footRow(insetBottom, engineCredits.logo, !bare && SHOW_SCALE, { width: windowWidth, badge: badgeShown(basemap) });
  /** (T1154) the engine's element handles (`native/engine.ts`); (T175) `copyRef`: the water copy's GeoJSON source. */
  const engineRefs = useEngineRefs();
  const { map: mapRef, camera: camRef, copy: copyRef } = engineRefs;
  const atlasRef = useRef<EngineAtlas | null>(null);
  /** (T175) The lines the water copy holds — see `water-copy.ts`. */
  const copy = useRef(new WaterCopy());
  /** The map's size, for the fit padding (the web reads its container). */
  const size = useRef({ width: 0, height: 0 });
  /** (T1214) the map's view, kept from its layout: the rail's + / − ask which map is under them (`zoom-request.ts`) */
  const box = useRef<unknown>(null);
  /** A style has finished loading at least once. */
  const [styled, setStyled] = useState(false);
  /**
   * The map has DRAWN once (`onDidFinishRenderingMapFully`). Nothing touches feature-state or queries before it: the
   * renderer does not exist yet, and MapLibre Native (before T1433) dereferenced it — `setFeatureState` crashed the app with SIGSEGV
   * in `MapRenderer::actor()` when a remounted map was handed its status colours straight after its style loaded
   * (emulator, N2 review), exactly as `queryRenderedFeatures` did (N2).
   */
  const [drawn, setDrawn] = useState(false);
  /** Bumped when a style finishes loading (a swap dropped every feature-state) or the atlas source attaches. */
  const [gen, setGen] = useState(0);
  const furniture = useMemo(() => chrome ?? mapChrome(theme), [chrome, theme]);

  // Callbacks through refs: the SDK handlers are registered once, and an inline arrow from a caller must not
  // re-register them (or, for the style, swap it).
  const cb = useRef({ onError, onMoved, onMapPoint, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge, onVisible, onDepthFine, onLongPress });
  cb.current = { onError, onMoved, onMapPoint, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge, onVisible, onDepthFine, onLongPress };
  // (T445) a call that outlived its view (the map left, or a style load made the atlas source anew) is not a failure:
  // `goneView.ts`. Any other — a live view's included — is reported.
  const gone = useRef(new GoneViews());
  useEffect(() => { gone.current.mount(); return () => gone.current.unmount(); }, []);
  const report = useCallback((e: unknown) => {
    if (gone.current.stale(e)) return;
    cb.current.onError?.(e instanceof Error ? e : new Error(String(e)));
  }, []);
  // (T418) a sprite, glyph range or source that would not load is reported once, not only logged (MapLibre's log)
  useEffect(() => { watchStyleAssets(engineLog); }, []);
  /** (T317) the boundary marks and their press, read by the tap (`onPress`) and the label measure (`anchorMarks`) */
  const marksNow = useRef(marks);
  marksNow.current = marks;
  const pressMarkNow = useRef(onPressMark);
  pressMarkNow.current = onPressMark;

  /** The contract's renderer (`adapters/native.ts`) over the binding's refs, read when called: they come and go. */
  const renderer = useMemo(() => {
    // (T175) every state for one of the copy's sections is the copy's too: the one pathway, written twice
    const toCopy: CopyTarget = {
      set: (id, s) => { void copyRef.current?.setFeatureState({ id }, s as never).catch(report); },
      // (T345) a key is unset by a null write, as on the atlas (`adapters/native.ts` `raw.remove`): MapLibre Native (before T1433) dropped
      // all but a frame's first per-feature removal in a source and applies removals after sets; (T826) a highlight key
      // is written `false` (`unsetValue`: iOS's bridge drops a null-valued key)
      remove: (id, key) => {
        const src = copyRef.current;
        if (src) void (key === undefined ? src.removeFeatureState({ id }) : src.setFeatureState({ id }, { [key]: unsetValue(key) } as never)).catch(report);
      },
    };
    return nativeRenderer({
      map: () => mapRef.current as never,
      atlas: () => atlasRef.current as never,
      camera: () => camRef.current as never,
    }, report, { copy: () => copy.current, target: () => toCopy });
  }, [report]);

  /*
   * THE DATA, SPLIT BY WHO CAN TAKE IT. The sections (stream, lake, wetland: MVT ids) go to feature-state; a layer keyed
   * by a property (`basin`: `basin_id`) has no id on a phone, so its values go into the style (`areaData`). The
   * `SECTION_DATA` key is fanned out to every per-section layer first (`spreadSections`, T124).
   */
  const [sectionData, areaData] = useMemo(() => {
    const sec: Data = {}, area: Data = {};
    for (const [layerId, values] of Object.entries(spreadSections(data ?? {}))) (engineDialect.areaLayer(layerId) ? area : sec)[layerId] = values;
    return [sec, area];
  }, [data]);
  const areaKey = JSON.stringify(areaData);

  /** (T74) THE COLOURING ENGINE: each tile's sections labelled as the binding requests it (`native/useColouring.ts`). */
  const colouring = useNativeColouring({
    atlas: () => atlasRef.current as unknown as AtlasSource | null,
    tiles: engineTiles,
    copy: () => copy.current,
    toCopy: { set: (id, s) => { void copyRef.current?.setFeatureState({ id }, s as never).catch(report); },
              remove: (id, key) => { void (key === undefined ? copyRef.current?.removeFeatureState({ id })
                : copyRef.current?.setFeatureState({ id }, { [key]: unsetValue(key) } as never))?.catch(report); } },
    // what a clear took that was not the engine's (the highlight, pushed data) is sent again by the effects below
    restore: () => { renderer.forget(); setGen((g) => g + 1); },
    ready: styled && drawn, theme, atlasUrl: at.atlas, report, status, standing, lakes, salmon, method, issue, halves, runs,
  });
  const cv = colouring.values;
  /*
   * (T287) THE STYLE-BORNE VALUES BY CONTENT, not by object: an applied update (or a channel re-set) hands equal values
   * in new objects, and a style swap drops every feature-state and relabels the map (~150 ms on the JS thread, then the
   * map's own rebuild) for nothing. A few kB of label lists.
   */
  const valuesKey = useMemo(() => JSON.stringify([cv.status, cv.salmon, cv.method, cv.stocked, cv.survey,
                                                   cv.standing?.basins ?? null, cv.runs?.key ?? null]),
    [cv.status, cv.salmon, cv.method, cv.stocked, cv.survey, cv.standing?.basins, cv.runs?.key]);

  /*
   * THE STYLE. Keyed on what changes how the map LOOKS — never on `gauges` (read through a ref: a feed tick goes to
   * the `gauges` source below, not into a 225 ms style swap) and never on a caller's new-but-equal objects.
   */
  const gaugesNow = useRef(gauges);
  gaugesNow.current = gauges;
  // (T831) the route map's pins and lines likewise: in each style it is handed, then to the `trace-pins` / `trace` sources
  const tracePinsNow = useRef(trace?.pins);
  tracePinsNow.current = trace?.pins;
  /** (T831) the route lines copied out of the atlas for the current routes (`trace.key`), empty until they are in */
  const [traceLines, setTraceLines] = useState<TraceCollection>(EMPTY_TRACE);
  const traceLinesNow = useRef(traceLines);
  traceLinesNow.current = traceLines;
  const look = useMemo(
    () => nativeStyle({ at, theme, view, modes, hide, show, groups, basemap: basemap ?? "map", focus: !!focus, veil: !!veil,
                        gauges: gaugesNow.current ?? EMPTY_FC, tracePins: tracePinsNow.current,
                        traceLines: traceLinesNow.current, areaData: JSON.parse(areaKey) as Data, values: cv }, engineDialect),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [at.atlas, at.basemap, at.glyphs, at.sprite, at.assets, at.outside, theme, view, JSON.stringify(modes ?? {}),
     JSON.stringify(hide ?? []), JSON.stringify(show ?? []), JSON.stringify(groups ?? {}), basemap, areaKey, valuesKey, !!focus, !!veil]);
  // (T317) and the boundary mark label's box, named by its colours (the binding adds a name once and never replaces it)
  const markBoxName = `${MARK_BOX_IMAGE}.${furniture.card}.${furniture.ink}`.replace(/#/g, "");
  // (T316) and the spot faces and their name strip, named by the spot colours
  const spotColours = spots?.colours;
  const spotColourKey = spotColours ? `${spotColours.mark}|${spotColours.ground}` : "";
  // (T1401) the access marks' icons go to the binding only on a map that has marks of that kind (`access-icons.ts`)
  const hasAccess = !!info?.access?.length;
  const images = useMemo(() => {
    const g = markBoxImage(furniture.card, furniture.ink);
    const spotImgs: Record<string, unknown> = {};
    if (spotColours) {
      for (const f of spotImages(spotColours))
        spotImgs[f.name] = { source: { uri: pngDataUri(f.width, f.height, f.data), scale: f.pixelRatio } };
      const b = spotBoxImage(spotColours);
      spotImgs[spotBoxName(spotColours)] = { source: { uri: pngDataUri(b.width, b.height, b.data), scale: b.pixelRatio } };
    }
    return { ...nativeImages(theme, hasAccess), ...spotImgs,
             [markBoxName]: { source: { uri: pngDataUri(g.width, g.height, g.data), scale: g.pixelRatio },
                              stretchX: g.stretchX, stretchY: g.stretchY, content: g.content } };
  }, [theme, markBoxName, spotColourKey, hasAccess]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { for (const e of look.errors) report(e); }, [look, report]);
  // (T420) a lab build's switches (`lab.ts`): today's style, the same object, unless one is flipped
  const lab = useLab();
  // (T903) keyed on the LOOK, never on `cv`'s object: equal values handed in new objects must not rebuild the style
  // (the same rule as `valuesKey`, T287); `look` is rebuilt whenever the values' content changes, so `cv` here is its own
  // (T1411) the satellite corridors over it (`native/corridorStyle.ts`): a new list or the plain ground on / off is a style swap
  const shown = useMemo(() => withCorridors(labStyle(look.style, lab, cv), corridors, theme),
    [look, lab, corridors, theme]);  // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * (T876) LABELS WAIT WHILE THE ZOOM MOVES (`label-hold.ts`): the camera's reports drive the hold; the style's label
   * layers are adopted under their sources below (`HeldLabels`) and only they re-render when it changes.
   */
  const hold = useMemo(() => holdStore(), []);
  const holdOn = useRef(lab.holdLabels);
  holdOn.current = lab.holdLabels;
  useEffect(() => { if (!lab.holdLabels) hold.machine.reset(); }, [lab.holdLabels, hold]);
  useEffect(() => () => hold.machine.reset(), [hold]);
  const heldNow = useMemo(() => heldLayers(shown as unknown as Parameters<typeof heldLayers>[0]), [shown]);
  const adopted = useAdoptedIds(heldNow);
  const onRegionIsChanging = useCallback((e: RegionEvent) => {
    if (holdOn.current) hold.machine.moving(e.nativeEvent?.zoom);
  }, [hold]);
  /*
   * (T566) THE CALLER'S LOOK, SAID WHEN DRAWN (`MapProps.lookKey`, `look-drawn.ts`): a key handed with a new style waits
   * for that style to load and then for a full frame — the frame the binding's held picture lifts at (T451) — so the
   * caller's key changes with the picture, never half a second before it. `lookWaiting` listens to full frames only while
   * a key waits.
   */
  const looks = useRef(new NativeLookTracker());
  const lookSaid = useRef(onLookDrawn);
  lookSaid.current = onLookDrawn;
  const [lookWaiting, setLookWaiting] = useState(false);
  // (T1404) a key waits at most `LOOK_WAIT_MAX_MS`: a load or a frame that never comes must not hold the caller's key for ever
  const lookTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** `handed`: a key was just handed (its wait starts afresh); a frame or a load only keeps the wait it has */
  const sayLook = useCallback((key: string | null, handed = false) => {
    if (key !== null) lookSaid.current?.(key);
    const waiting = looks.current.waiting();
    setLookWaiting(waiting);
    if (lookTimer.current && (handed || !waiting)) { clearTimeout(lookTimer.current); lookTimer.current = null; }
    if (waiting && !lookTimer.current) lookTimer.current = setTimeout(() => { lookTimer.current = null; sayLook(looks.current.expire()); }, LOOK_WAIT_MAX_MS);
  }, []);
  useEffect(() => () => { if (lookTimer.current) clearTimeout(lookTimer.current); }, []);
  // (T1404) "a new style" by content: the binding loads an equal style once (`look-drawn.ts`)
  const shownSig = useMemo(() => JSON.stringify(shown), [shown]);
  useEffect(() => {
    if (lookKey === undefined) return;
    sayLook(looks.current.handedStyle(lookKey, shownSig), true);
  }, [shownSig, lookKey, sayLook]);
  // (T451, the pan probe's build) each style handed to the binding, and what changed since the last one
  const lookWas = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!panProbe.on()) return;
    const now: Record<string, string> = { view: String(view), theme, modes: JSON.stringify(modes ?? {}), hide: JSON.stringify(hide ?? []),
      show: JSON.stringify(show ?? []), groups: JSON.stringify(groups ?? {}), basemap: String(basemap), area: areaKey, values: valuesKey };
    const was = lookWas.current;
    lookWas.current = now;
    panProbe.styleHanded(was ? Object.keys(now).filter((k) => now[k] !== was[k]).join("+") || "same" : "first");
  }, [look]);  // eslint-disable-line react-hooks/exhaustive-deps

  const gaugeData = useMemo(() => JSON.parse(gauges ?? EMPTY_FC) as GeoJSON.FeatureCollection, [gauges]);
  // (T831) keyed on the pins' content: a caller hands a new `trace` object on every render (`DonorMap`)
  const tracePinKey = JSON.stringify(trace?.pins ?? []);
  const tracePinJson = useMemo(() => pinCollection(trace?.pins ?? []), [tracePinKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * (T831) THE ROUTE LINES, as the web's `useTrace`: copied out of the atlas when the routes change (`trace.key`) and at no
   * other time; the previous route goes the moment the subject changes. Read through the app's reader (`at.readRange`):
   * without one a phone draws none and says so — never a `fetch` of the installed file, which would read it whole.
   */
  const traceBox = useRef<Bbox | null>(null);
  const traceRead = at.readRange;
  useEffect(() => {
    let alive = true;
    traceBox.current = null;
    setTraceLines(EMPTY_TRACE);
    const routes = (trace?.routes ?? []).filter((r) => r.path.length > 0);
    if (!routes.length) return;
    if (!traceRead) {
      report(new Error("route map: no atlas reader on this phone (TileEndpoints.readRange), so no route lines are drawn"));
      return;
    }
    traceOverlay(at.atlas, routes, traceRead).then(({ fc }) => {
      if (!alive) return;
      traceBox.current = collectionBbox(fc);
      setTraceLines(fc);
    }).catch(report);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the routes are keyed by `trace.key`, as on the web
  }, [trace?.key, at.atlas, traceRead, report]);
  /*
   * (T1332) THE INFO CARD'S MARKS, as the web's `useInfo`: the reach line and the numbers read out of the atlas through the
   * app's reader when the marks change (`info.key`) and at no other time (the previous water's go at once); the access
   * marks a clustered source of their own. Without a reader a phone draws no line and says so (as the route map).
   */
  const [infoLines, setInfoLines] = useState<{ reach: InfoCollection; numbers: InfoCollection }>({ reach: EMPTY_INFO, numbers: EMPTY_INFO });
  useEffect(() => {
    let alive = true;
    setInfoLines({ reach: EMPTY_INFO, numbers: EMPTY_INFO });
    if (!info || (!info.reach && !info.marks.length)) return;
    if (!traceRead) {
      report(new Error("info map: no atlas reader on this phone (TileEndpoints.readRange), so no reach line is drawn"));
      return;
    }
    infoOverlay(at.atlas, info, traceRead).then((got) => { if (alive) setInfoLines({ reach: got.reach, numbers: got.numbers }); })
      .catch(report);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the marks are keyed by `info.key`, as on the web
  }, [info?.key, at.atlas, traceRead, report]);
  const infoAccessKey = JSON.stringify(info?.access ?? null);
  const infoAccess = useMemo(() => accessData(info?.access), [infoAccessKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  // the phone's images carry a per-theme name (`nativeImageName`): the access icons' layers ask for it by that name
  const infoLook = useMemo(() => infoLayers(theme, nativeImageName("", theme)), [theme]);
  // (owner 2026-11-30, C) the clustered sources' handles, and whether either holds a mark: a tap on a cluster zooms in
  const numberSource = useRef<ClusterSource | null>(null), accessSource = useRef<ClusterSource | null>(null);
  const infoMarked = useRef(false);
  infoMarked.current = infoAccess.features.length > 0 || infoLines.numbers.features.length > 0;
  const camera0 = useRef({ center: [initial.lon, initial.lat] as [number, number], zoom: initial.zoom });
  /** Where the camera is, for the scale bar: the latitude and zoom it last settled at. */
  const [scaleAt, setScaleAt] = useState({ lat: initial.lat, zoom: initial.zoom });
  /** (T674) What the map shows, for the spot marks' buttons: where the camera settled and the map's own size. */
  const [seenAt, setSeenAt] = useState({ lon: initial.lon, lat: initial.lat, zoom: initial.zoom, width: 0, height: 0 });
  /** (T145) The spot marks drawn, and the zoom they were placed at: what a tap is checked against (`spotUnder`). */
  const spotsAt = useRef<{ marks: readonly SpotMarker[]; zoom: number }>({ marks: [], zoom: initial.zoom });
  const spotsNow = useRef(spots);
  spotsNow.current = spots;

  // The FIRST attach is news (the binding mounts the source only once the map is ready, maybe after the style
  // loaded); later ones are the binding re-creating its handle (`useImperativeHandle` with no deps), which must not
  // re-render this map, or each render would re-attach and render again. A style swap is `onStyle`'s business.
  const attachedOnce = useRef(false);
  const atlasAttached = useCallback((r: EngineAtlas | null) => {
    atlasRef.current = r;
    let tag: number | null = null;
    try { tag = r?.nativeTag() ?? null; } catch { /* not mounted yet: its tag is learnt on the next attach */ }
    gone.current.held(tag);
    if (r && !attachedOnce.current) { attachedOnce.current = true; setGen((g) => g + 1); }
  }, []);
  // (T74) the atlas asked for its tiles' ids — again after every style load (the binding may re-create the source)
  // only once the map has drawn: before that the source's native view may not be resolvable by its tag yet
  // (T420) keyed on the STABLE `attached`, never the hook's result object (new each render): keyed on that, every render
  // — one per camera settle — asked the binding to watch again, and each watch re-sent every tile it had requested with
  // all its ids (~28 a second while circling one place on the stressed emulator, every label of them redundant)
  const { attached: colouringAttached, swapped: colouringSwapped } = colouring;
  useEffect(() => { if (atlasRef.current && styled && drawn) colouringAttached(); }, [gen, styled, drawn, colouringAttached]);

  // PUSHED PER-FEATURE DATA that is not a colouring (the engine's keys are refused, as on the web: one pathway); a
  // value a feature already holds is not sent again (`onceSink`)
  useEffect(() => {
    if (!styled || !drawn || !atlasRef.current) return;
    const h = renderer.states(() => []);
    panProbe.src("data");
    for (const [layerId, values] of Object.entries(withoutEngineKeys(sectionData, report))) {
      try { adapter.current.setData(h, layerId, values); } catch (e) { report(e); }
    }
  }, [sectionData, gen, styled, drawn, report, renderer]);

  // THE SELECTION: only the highlight's keys (`selected`, and the rest of the water's `water`) are cleared, per
  // feature, from the ids lit last time
  const wasLit = useRef<SectionKey[]>([]);
  /** (T508) what the lit effect last wrote (`litText` at the style generation it wrote into), for `onDrawn` */
  const litWritten = useRef<string | null>(null);
  // (T499) keyed on WHAT is lit (`litKey`), never on the arrays: the same ids in new arrays (a caller's re-render) clear
  // nothing and light nothing — on a phone that clear and relight drew a frame with the water unlit
  const litText = litKey(highlight, water, selection, near, inSeason);
  const litNow = useRef({ highlight, water, near, inSeason });
  litNow.current = { highlight, water, near, inSeason };
  useEffect(() => {
    const { highlight, water, near, inSeason } = litNow.current;
    if (!styled || !drawn || !atlasRef.current || !highlight) return;
    panProbe.src("lit");
    adapter.current.highlight(renderer.states(() => wasLit.current), [...highlight], [...(water ?? [])], selection,
                              [...(near ?? [])], [...(inSeason ?? [])]);
    wasLit.current = [...highlight, ...(water ?? []), ...(near ?? []), ...(inSeason ?? [])];
    litWritten.current = `${litText}|${gen}`;
    // (T716, test bed only) when a lit set reached the map, and the frame after: the tap cue's arrival (`[cue]`, epoch ms)
    if ((globalThis as { __openProbe?: boolean }).__openProbe) {
      const raf = (globalThis as { requestAnimationFrame?: (f: () => void) => unknown }).requestAnimationFrame;
      const n = highlight.length;
      raf?.(() => console.log(`[cue] ${JSON.stringify({ wall: clockNow(), n })}`));
    }
  }, [litText, selection, gen, styled, drawn, report, renderer]);

  /*
   * NO QUERY BEFORE THE FIRST FULL RENDER. MapLibre Native's (before T1433) `queryRenderedFeatures` dereferenced the renderer, which
   * does not exist until the map has drawn: asked straight after the style loaded, the app died with SIGSEGV in
   * `MapRenderer::actor()` (measured on the emulator, N2). `rendered` opens the gate on `onDidFinishRenderingMapFully`,
   * which is also this map's `idle`: the moment the tiles on screen are in, so the visible set is the whole one.
   */
  const rendered = useRef(false);
  /**
   * ONE VISIBLE-SET QUERY PER CAMERA MOVE (N2 review). The viewport query sends every rendered feature, geometry and
   * all, across the bridge; the map also renders "fully" again after our own feature-state lands, with nothing new on
   * screen. So the camera settling (or a new style, or a new listener) marks the set stale, and the next full render
   * asks once.
   */
  const stale = useRef(true);
  /** The visible set last reported. */
  const lastSeen = useRef("");
  /** (T1296) whether a very shallow lake's bands were drawn, last said (`onDepthFine`); null: not said to this listener */
  const lastFine = useRef<boolean | null>(null);
  const reportVisible = useCallback(async () => {
    const { onVisible: seenTo, onDepthFine: fineTo } = cb.current;
    if ((!seenTo && !fineTo) || !rendered.current || !stale.current) return;
    stale.current = false;
    if (seenTo) {
      try {
        const seen = await renderer.visible();
        const key = seen.join(",");
        if (seen.length && key !== lastSeen.current) { lastSeen.current = key; seenTo(seen); }
      } catch (e) { report(e); }
    }
    // (T1296) the Info map's Depth key asks what the map DRAWS: `false` for a screen with none (an empty one too, so a pan
    // away clears it), said when it changes; its own ask, so a failed visible set never holds it back. The web half is
    // `web/useVisible.ts` `useDepthFine`
    if (fineTo) {
      try {
        const drawn = await renderer.drawn(DEPTH_FINE_LAYERS);
        // the listener as it is NOW: one removed (or swapped) during the asks is never handed this answer
        const fineNow = cb.current.onDepthFine;
        if (fineNow === fineTo && drawn !== lastFine.current) { lastFine.current = drawn; fineNow(drawn); }
      } catch (e) { report(e); }
    }
  }, [report, renderer]);
  // asked again as soon as someone (new) listens: a settled map does not draw again by itself (a tab switch). (T826) BY
  // WHO LISTENS, not only whether anyone does: the Map tab zoomed in listens too (its read-ahead), so a switch to the
  // Conditions tab handed the legend's listener a map whose set it had "already said" — the bar under the Conditions map
  // had no marks and no count until a pan (iPhone, owner 2026-11-16). Both listeners are stable callbacks.
  useEffect(() => { lastSeen.current = ""; lastFine.current = null; stale.current = true; void reportVisible(); },
            [onVisible, onDepthFine, reportVisible]);
  /**
   * (T348, problem report 98935871: "the number of reaches coloured doesn't change when zoom or scroll changes") A
   * settle over tiles the map already holds need not render "fully" again, so nothing asked and the legend's count and
   * marks kept the old view's. The settle asks itself when no full render has by `SETTLE_ASK_MS`; one that comes first
   * asks (and clears `stale`), so it stays one query per camera move.
   */
  const settleAsk = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (settleAsk.current) clearTimeout(settleAsk.current); }, []);
  /**
   * (T411, test bed only) which of the water's sections the copy AND the atlas both draw now (`camProbe.copy`).
   * (T848 follow-up) Behind the `rendered` gate like every other query: the settle's timer schedules it, and a route map
   * whose camera rests before its first full render (a slow pane, 0.8.1 bench) was asked here with no renderer — SIGSEGV
   * in `MapRenderer::actor()`, the app gone under the test bed's Conditions-map tap.
   */
  const copyDraw = useRef(async () => {
    const m = mapRef.current;
    if (!camProbe.on() || !m || !rendered.current || !copy.current.ids.size) return;
    const ids = new Set(copy.current.ids);
    const drawn = async (layers: string[]) => new Set(visibleSections(
      await m.queryRenderedFeatures({ layers }).catch((e: unknown) => { report(e); return []; })).filter((id) => ids.has(id)));
    const byCopy = await drawn([COPY_LINE]), byAtlas = await drawn(["stream"]);
    camProbe.copy("copydraw", { zoom: camNow.current.zoom, both: [...byCopy].filter((id) => byAtlas.has(id)).sort(),
                                copyOnly: [...byCopy].filter((id) => !byAtlas.has(id)).sort() });
  });
  /*
   * (T508) DRAWN WHOLE (`MapProps.onDrawn`): a full render that came after the style loaded, after the sections handed
   * to light were written into it, and with the camera at rest where the fit sent it. Re-read at every full render (a
   * ref, refreshed each render of this map); said once per lit + fit pair, and at once to a listener that arrives after.
   */
  const whole = useRef(() => {});
  const wholeSaid = useRef<string | null>(null);
  const drawnNow = useRef(onDrawn);
  drawnNow.current = onDrawn;
  const wholeKey = `${litText}|${fit?.key ?? ""}`;
  whole.current = () => {
    // (test bed only, the open probe's build) why a full render was or was not the whole one
    const why = !styledNow.current || !rendered.current ? "unstyled"
      : highlight && litWritten.current !== `${litText}|${gen}` ? "unlit"
      : fit && (fitted.current !== fit.key || fitMoving.current) ? "moving"
      // (T876) the labels wait while the zoom moves: not whole until they are back (the next full frame after it says so)
      : hold.machine.isHeld() ? "labels" : null;
    if (drawnNow.current && (globalThis as { __openProbe?: boolean }).__openProbe)
      console.log(`[whole] ${JSON.stringify({ t: clockNow(), why: why ?? "whole", h: size.current.height })}`);
    // (T1433) said ONCE per lit + fit pair: Mapbox's one idle is both a full frame and the full render, and each asks
    if (why || wholeSaid.current === wholeKey) return;
    wholeSaid.current = wholeKey;
    drawnNow.current?.();
  };
  const styledNow = useRef(styled);
  styledNow.current = styled;
  useEffect(() => { if (onDrawn && wholeSaid.current === wholeKey) onDrawn(); }, [onDrawn, wholeKey]);
  /*
   * (T508, emulator, MapLibre Native before T1433) its "map fully rendered" (`onRendered`) came ONCE, at the map's first draw: the fit's
   * glide and the lit sections after it drew frames with every tile in, but no second "map fully rendered" — a held
   * Fraser waited out its whole hold. So while someone waits (`onDrawn`, not yet said for these props) the map also hears
   * each frame (`lastFull`: whether the last one had every tile in), and a camera coming to rest after a full frame is
   * whole at once.
   */
  const wantWhole = !!onDrawn && wholeSaid.current !== wholeKey;
  const lastFull = useRef(false);
  /*
   * (T876) the labels back after a hold: their full frame says the map is whole (`onDidFinishRenderingFrameFully`); a
   * release that changes nothing on screen draws no frame, so a short while later the last full frame stands for it
   */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const off = hold.subscribe(() => {
      if (t) clearTimeout(t);
      t = hold.held() ? null : setTimeout(() => { t = null; if (lastFull.current) whole.current(); }, RELEASE_WHOLE_MS);
    });
    return () => { off(); if (t) clearTimeout(t); };
  }, [hold]);
  const onRendered = useCallback(() => {
    if (looks.current.waiting()) sayLook(looks.current.fullFrame());
    panProbe.src("idle");               // (T499) a full render (MapLibre's "map idle")
    rendered.current = true;
    setDrawn(true);
    whole.current();
    void reportVisible();
    void refine.current?.().catch(report);
    void keepCopy.current?.().catch(report);
    void copyDraw.current().catch(report);
  }, [reportVisible, report, sayLook]);

  /*
   * (T175) THE WATER'S OWN LINE, KEPT — as on the web (`Map.web.tsx`, `water-copy.ts`). Keyed on the water's ids and
   * the archive. After each settle's full render the map's own pick (`litFeatures`, the binding's
   * `querySourceFeatures`) is asked for the water's sections; what a zoom has the first time is kept, given the state
   * its atlas features hold (`getFeatureState`), and drawn from the copy source below the ceiling. With `waterLine`, while
   * no zoom has shown the water, the camera steps in about a point on it, never against the reader's own gesture.
   */
  const keep = useMemo(() => copyIds(highlight, water, waterLine?.sections),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids' text
    [(highlight ?? []).join(","), (water ?? []).join(","), (waterLine?.sections ?? []).join(",")]);
  const keepKey = keep.join(",");
  const [copyData, setCopyData] = useState(() => copy.current.collection());
  const copyStale = useRef(true);
  const copyTouched = useRef(false);
  const camNow = useRef({ lon: initial.lon, lat: initial.lat, zoom: initial.zoom });
  // (T1411) the credits card's place-naming link (Mapbox's "Improve this map") reads the camera when it is opened
  const mapAt = useCallback(() => camNow.current, []);
  /** (T1214 review) the level last asked for: a second press inside the ease steps from it, not from the settled camera */
  const asked = useRef(pendingZoom());
  const layer = useMapLayer();
  // (T1214) the rail's + / − (the "Zoom buttons" switch): one level, like the sheet map's own `zoomControls`; a bare map is a sheet's
  useEffect(() => bare ? undefined : onMapZoomRequest({
    rect: () => new Promise((res) => { const v = box.current as { measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void } | null;
                                      if (!v?.measureInWindow) res(null); else v.measureInWindow((x, y, w, h) => res({ x, y, w, h })); }),
    layer,
    zoom: (dir) => renderer.easeTo({ ...camNow.current, zoom: asked.current.next(camNow.current.zoom, dir, clockNow()) }, { duration: ZOOM_EASE_MS }),
  }), [bare, renderer, layer]);
  const lineAt = useRef(waterLine?.at ?? null);
  lineAt.current = waterLine?.at ?? null;
  const lineIds = useRef<ReadonlySet<number>>(new Set());
  lineIds.current = useMemo(() => new Set(copyIds(waterLine?.sections)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids' text
    [(waterLine?.sections ?? []).join(",")]);
  const clamps = useRef(false);
  clamps.current = waterLine != null;
  const lookNow = useRef(look);
  lookNow.current = look;
  const keepCopy = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    const c = copy.current;
    const had = c.ids.size > 0;
    if (c.reset(keep, at.atlas) && had) {
      setCopyData(c.collection());
      void copyRef.current?.removeFeatureState().catch(report);
      copyTouched.current = false;
    }
    let rounds = 0, alive = true, busy = false;
    copyStale.current = true;
    keepCopy.current = async () => {
      if (!alive || busy || !c.ids.size || !rendered.current || !copyStale.current) return;
      copyStale.current = false;
      busy = true;
      try {
        const at0 = camNow.current;
        const found = await renderer.litFeatures([...c.ids]);
        if (!alive) return;
        const fresh = c.take(found, at0.zoom);
        // (T399) EACH SECTION'S OWN CEILING (`copy_until`, read by the copy layers' filter): the zoom it was kept at, or
        // the view's floor for its layer (the Conditions view's z9 for streams). Data only: no style swap mid-flight.
        const floorOf = (id: string) =>
          ((lookNow.current.style.layers as { id: string; minzoom?: number }[]).find((l) => l.id === id)?.minzoom) ?? 0;
        if (fresh.length) {
          // what the atlas features hold now goes on the copy first (later writes are mirrored as they are made)
          for (const id of fresh) {
            const held = await atlasRef.current?.getFeatureState({ id, sourceLayer: c.layerOf(id)! }).catch(() => null);
            const st = c.fresh(id, (held ?? {}) as Record<string, unknown>);
            if (st) void copyRef.current?.setFeatureState({ id }, st as never).catch(report);
          }
          setCopyData(c.collection(floorOf));
        }
        if (camProbe.on()) {
          // a z<13 atlas tile is a 2,048 grid (tippe LOW_DETAIL): the zoom of the tile each piece was cut from
          const grids = (g: { type?: string; coordinates?: unknown } | null | undefined) => {
            const c = Array.isArray(g?.coordinates) ? g!.coordinates as unknown[] : [];
            const pieces = g?.type === "LineString" || g?.type === "Polygon" ? [c] : c;
            return [...new Set(pieces.map((p) => pieceGridZoom(p)))].sort();
          };
          const foundBy: Record<number, (number | null)[]> = {};
          for (const f of found) for (const z of grids(f.geometry)) (foundBy[f.id] ??= []).includes(z) || foundBy[f.id]!.push(z);
          camProbe.copy("copy", { zoom: at0.zoom, fresh,
            found: Object.entries(foundBy).map(([id, zs]) => ({ id: Number(id), grid: zs.sort() })),
            kept: c.collection(floorOf).features.map((f) => ({ id: f.id, until: f.properties[COPY_UNTIL], grid: grids(f.geometry) })) });
        }
        const next = clamps.current
          ? probeZoom({ zoom: at0.zoom, found: found.some((f) => lineIds.current.has(f.id)),
                        kept: c.keptOf(lineIds.current), rounds, touched: copyTouched.current })
          : null;
        if (next !== null) {
          rounds += 1;
          camProbe.move("probe", rounds, size.current.height);
          renderer.easeTo(zoomAround(at0, lineAt.current, at0.zoom, next), { duration: cameraMs(300) });
        }
      } finally { busy = false; }
    };
    void keepCopy.current().catch(report);
    return () => { alive = false; keepCopy.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the water (its ids) and the archive are the key
  }, [keepKey, at.atlas, renderer, report]);

  /*
   * SEND THE CAMERA to a subject, then let the water's own shape frame it (as on the web): after each move settles and
   * draws, the `highlight` features the tiles have delivered are measured and the camera re-fits while `refineFit` says
   * there is more to see. Bounded rounds. Waits for the camera to exist: the binding mounts it with the map.
   */
  /** (test bed only) the map's rect in the window, dp, and the pending `[target]` search — see `findTarget` */
  const winRect = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const targetAt = useRef<ReturnType<typeof setTimeout> | null>(null);
  const findTarget = useRef<(() => Promise<void>) | null>(null);
  const lit = useRef(highlight);
  lit.current = highlight;
  const refine = useRef<(() => Promise<void>) | null>(null);
  const fitted = useRef<string | null>(null);
  /** (T443) frame the current fit's box again (the map's size changed), and whether the reader has moved the camera */
  const refit = useRef<(() => void) | null>(null);
  const fitTouched = useRef(false);
  /** (T508) a fit (or refit) sent and the camera not yet at rest from it: the map is not drawn whole (`onDrawn`) */
  const fitMoving = useRef(false);
  const fitSentAt = useRef(0);
  const fitGlide = useRef(0);
  const fitDone = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (fitDone.current) clearTimeout(fitDone.current); }, []);
  // (T303) My location: the camera goes to the fix each time the button asks and, while following, to each new fix (as
  // the web's `useMe`). The dot is ours (`me.ts`), not MapLibre's UserLocation, which drew nothing on Android.
  const centred = useRef(0);
  useEffect(() => {
    if (!me?.on || !me.fix) return;
    const pressed = me.centre !== centred.current;
    centred.current = me.centre;
    if (!pressed && !me.following) return;
    renderer.easeTo({ lon: me.fix.lon, lat: me.fix.lat, zoom: pressed && me.zoom != null ? me.zoom : Math.max(camNow.current.zoom, 15) },
                    { duration: cameraMs(pressed ? 500 : 300) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.centre, me?.on, me?.following, me?.fix?.lat, me?.fix?.lon]);
  const meFix = me?.on ? me.fix : null;
  const meJson = useMemo(() => meData(meFix), [meFix?.lat, meFix?.lon]);  // eslint-disable-line react-hooks/exhaustive-deps
  const meLook = useMemo(() => mePaint(theme, meFix), [theme, meFix?.lat, meFix?.accuracy]);  // eslint-disable-line react-hooks/exhaustive-deps
  /** the reader's own pan or pinch stops following (our eases are not user interaction); the dot stays */
  const meNow = useRef(me);
  meNow.current = me;
  // (test bed only) the camera link puts this map where a scenario asks, at once (`native/camProbe.ts`)
  useEffect(() => camProbe.mount((c) => renderer.easeTo(c, { duration: 0 })), [renderer]);
  const pinsNow = useRef(pins);
  pinsNow.current = pins;
  /** (T621, G19) a titled pin's words and where the press was, until the next press or pan */
  const [callout, setCallout] = useState<{ title: string; x: number; y: number } | null>(null);
  const onRegionWillChange = useCallback((e: RegionEvent) => {
    const ne = e.nativeEvent;
    // (T876) not for a fit: it glides behind a held pane, and the labels would only delay "drawn whole" (`label-hold.ts`)
    if (holdOn.current && !fitMoving.current) hold.machine.start(ne?.zoom);
    if (ne?.userInteraction && meNow.current?.following) meNow.current.onRelease?.();
  }, [hold]);
  useEffect(() => {
    // (T443) not before the map's first style has loaded: a fit sent while the native map was still being made was lost
    // to its initial camera (test bed: a water's map opened on the last water's place, its fit and refit both dropped)
    if (!fit || !camRef.current || !styled || fitted.current === fit.key) return;
    fitted.current = fit.key;
    let rounds = 0;
    let alive = true;
    /** The camera moved since the last measure: a render with nothing new is not a reason to measure again. */
    let moved = false;
    /** (T443) the box last framed, framed again when the map's size changes (`refit`) */
    let last: Bbox | null = null;
    fitTouched.current = false;
    const go = (b: Bbox) => {
      last = b;
      const { width, height } = size.current;
      const p = Math.max(8, Math.round(Math.min(56, (width || 400) * 0.12, (height || 800) * 0.12)));
      moved = true;
      // (T508) moving until the glide's time is up: the camera's first settle report right after a fit is sent is the
      // camera it starts from (emulator: 4 ms after the fit, the glide itself 450 ms on); a glide that goes nowhere (the
      // camera already there) reports no settle, so its time running out ends it too
      const glide = cameraMs(450);
      fitMoving.current = true;
      fitSentAt.current = clockNow();
      fitGlide.current = glide;
      if (fitDone.current) clearTimeout(fitDone.current);
      fitDone.current = setTimeout(() => { fitDone.current = null; fitMoving.current = false; if (lastFull.current) whole.current(); }, glide + 100);
      camProbe.move(rounds ? "refine" : "fit", rounds, height);
      // (T443) a function of the box and the map's size only: a part is framed the same however it was reached; no closer
      // than the limit (the camera goes to z18)
      // (T929) sent as a centre and a zoom worked out from the size the map was LAID OUT at (`fitCamera`), never as the
      // binding's fitBounds: that fits to the native frame as it is when the command lands, and on iOS a "Show all parts"
      // pick's refit landed before the 48 pt strip had grown back (zoom 4, the part a speck). Android reads the same.
      const limit = fitZoomLimit(fit, fitZoomOf(b, width, height, p));
      renderer.easeTo(fitCamera(b, limit, width, height, p), { duration: cameraMs(450) });
    };
    /*
     * (T443, owner on 0.6.7: "the first open frames the part differently from ▲ then ▼") THE MAP'S SIZE CHANGED AFTER THE
     * FIT: framed again, as the web's `useFit` refit does (`followSize`). A water's first fit is sent in the render that
     * also grows the bar under the map (its names and steps arrive with the same view model), so it framed the part in
     * the taller map the loading bar left; a step later framed it in the real one. Not after the reader moved the camera.
     */
    refit.current = () => { if (alive && last && !fitTouched.current) go(last); };
    // (T48) an exact camera to return to (search's cancel): put back as it was, nothing measured
    if (fit.camera) { renderer.easeTo(fit.camera, { duration: cameraMs(450) }); refine.current = null; refit.current = null; return () => { alive = false; }; }
    // (T831) and the route lines drawn, as the web's `useFit`: a river that bends outside its gauges stays on screen
    if (fit.bbox) go(unionBbox([...fit.bbox] as Bbox, traceBox.current)!);
    if (!fit.refine) { refine.current = null; return () => { alive = false; }; }
    refine.current = async () => {
      const ids = (lit.current ?? []).map(Number).filter(Number.isFinite);
      if (!alive || !moved || !ids.length || !rendered.current) return;
      moved = false;
      const found = await renderer.waterBox(ids);
      const next = refineFit(await renderer.bounds() as Bbox, found, rounds);
      if (!alive) return;
      if (next) { rounds += 1; go(padBbox(next, 0.4)); } else refine.current = null;
    };
    return () => { alive = false; refine.current = null; };
  }, [fit?.key, styled, renderer]);

  /*
   * (test bed only: the open probe's build, `__openProbe`) THE TAP TARGET of the selected water: once the camera rests,
   * points on a 24 dp grid (nearest the middle first, clear of the top bar and the bottom chrome) are hit-tested as a tap
   * would be (`renderer.press`) until one answers with a highlighted section; logged as `[target] {x, y, win}` (dp, in
   * the map view and the map's rect in the window). A scenario taps there: never a colour hunted on screen, which the
   * "has its own regulations" lines share with the highlight. (T478) Never a point with ANOTHER water's still water under
   * the box as well: the search fires while the water is open and lit, and a lit river answered at a lake's tip; the
   * scenario taps after Back, unlit, and the same point opened the lake. (T689) The lit water's own still water is no
   * reason to skip: a lake is all still water (`isTapTarget`).
   */
  findTarget.current = async () => {
    const STILL_WATER = TAP_GROUPS.find((g) => g.as === "lake")!.layers;
    const ids = new Set((lit.current ?? []).map(Number).filter(Number.isFinite));
    const { width: w, height: h } = size.current;
    if (!ids.size || !w || !h || !rendered.current) return;
    const pts: [number, number][] = [];
    for (let y = Math.round(h * 0.18); y < h * 0.78; y += 24) for (let x = 24; x < w - 24; x += 24) pts.push([x, y]);
    pts.sort((a, b) => Math.hypot(a[0] - w / 2, a[1] - h / 2) - Math.hypot(b[0] - w / 2, b[1] - h / 2));
    // (T716) the nearest point that answers with ANOTHER stream (no still water under it): a tap on a neighbour, most
    // often an unnamed tributary, for the open bench's never-opened case; logged once per search, beside `[target]`
    let other = false;
    for (const [x, y] of pts.slice(0, 400)) {
      const hit = await renderer.press(x, y).catch(() => null);
      if (hit && !other && !ids.has(Number(hit.id)) && hit.layer !== "lake") {
        const still = await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [...STILL_WATER] })
          .catch((e: unknown) => { report(e); return null; }) ?? null;
        if (still !== null && still.length === 0) {
          other = true;
          console.log(`[target-other] ${JSON.stringify({ x, y, id: hit.id, win: winRect.current })}`);
        }
      }
      if (!hit || !ids.has(Number(hit.id))) continue;
      const still = await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [...STILL_WATER] })
        .catch((e: unknown) => { report(e); return null; }) ?? null;
      if (isTapTarget(hit, ids, still)) {
        console.log(`[target] ${JSON.stringify({ x, y, id: hit.id, win: winRect.current })}`);
        return;
      }
    }
    console.log(`[target] ${JSON.stringify({ none: true, win: winRect.current })}`);
  };

  /** (T1194) The gauge under a press: its station, or null. A failed query is reported and says none (the host's tap goes on). */
  const pressGaugeAt = useCallback(async (x: number, y: number, lon: number, lat: number): Promise<string | null> => {
    const m = mapRef.current;
    if (!m) return null;
    return queryGauge((box, layer) => m.queryRenderedFeatures(box, { layers: [layer] })
      .catch((e: unknown) => { report(e); return []; }) as Promise<readonly GaugeFeature[]>, x, y, [lon, lat]);
  }, [report]);
  /** (T716) the last tap's lift and what it found (`onTapUp`), for that tap's click */
  const lift = useRef<Lift<PressHit> | null>(null);
  /** A tap: the 24 px box, streams first, the section as a number (`MapRenderer.press`). */
  const onPress = useCallback(async (e: PressEvent) => {
    // READ THE EVENT BEFORE ANY await: React Native recycles it, and `nativeEvent` is null afterwards (N1 §3)
    const ne = e.nativeEvent;
    if (!ne) return;
    // (T286) the open probe's zero (test bed only: `@app/data` openProbe), before the hit test
    // (T716) and the press as an instant (epoch ms): the test bed sets it beside the device clock read just after the
    // injected tap, which is how long the press took to reach JS (MapLibre's single-tap confirmation included)
    const probe = globalThis as { __openProbe?: boolean; __openPressAt?: number; __openPressWall?: number };
    if (probe.__openProbe) { probe.__openPressAt = globalThis.performance?.now?.() ?? clockNow(); probe.__openPressWall = clockNow(); }
    const [x, y] = Array.isArray(ne.point) ? ne.point : [ne.point.x, ne.point.y];
    const [lon, lat] = ne.lngLat;
    // (T716) this tap's lift already asked what is under it (a spot, a mark, an obstacle, the water): its answer, if it
    // decided, stands for the queries below; undecided (or no lift, a lift elsewhere) asks as before
    const early = await (liftFor(lift.current, x, y, clockNow()) ?? Promise.resolve(null));
    lift.current = null;
    // (T145) a tap on a spot is the spot's: never ALSO the map's — no water opens under it, and the off-spot tap that
    // clears the selection does not clear the one this tap makes. (T316) the marks are map layers: their 44 px target is
    // `spotUnder` at the zoom they were placed at, and the press is `pressSpot`
    const spotHit = spotUnder(spotsAt.current.marks, lat, lon, spotsAt.current.zoom);
    if (spotHit) {
      const sp = spotsNow.current;
      if (sp) pressSpot(spotHit, sp, (c, o) => renderer.easeTo(c, o));
      return;
    }
    // (T1332, owner 2026-11-30 C) A TAP ON AN INFO CLUSTER zooms in to where it splits (the source's own expansion zoom), and
    // is nothing else's. The phone's query names no layer, so each cluster layer is asked with its own source
    if (infoMarked.current && rendered.current) {
      for (const [layer, source] of Object.entries(INFO_CLUSTER_LAYERS)) {
        const hit = clusterTap(await mapRef.current?.queryRenderedFeatures(tapRing(x, y, CLUSTER_TAP / 2), { layers: [layer] })
          .catch((e: unknown) => { report(e); return []; }) ?? [], source);
        if (!hit) continue;
        const src = (hit.source === INFO_CLUSTER_LAYERS["t1332-info-access-cluster"] ? accessSource : numberSource).current;
        // (W46) no handle on the source that drew it: said, never a tap that quietly does nothing
        if (!src) { report(new Error(`info marks: no handle on the tapped cluster's source ${hit.source}`)); return; }
        const zoom = await src.getClusterExpansionZoom(hit.clusterId).catch((e: unknown) => { report(e); return null; });
        if (zoom != null) renderer.easeTo({ lon: hit.lon, lat: hit.lat, zoom }, { duration: cameraMs(300) });
        return;
      }
    }
    // (T317) a boundary mark's 44 px target: the mark's layers, asked first; the tap opens no water under it
    if (!early && marksNow.current?.length && rendered.current) {
      const hit = markHit(await mapRef.current?.queryRenderedFeatures(markBox(x, y), { layers: [MARK_RING, MARK_LABEL] })
        .catch((e: unknown) => { report(e); return []; }) ?? []);   // (T368, Q2) the tap falls through; the host reports it
      if (hit !== null) { pressMarkNow.current?.(hit); return; }
    }
    // (T1194) a gauge dot's 44 px box (the shared `queryGauge`, as the web's), asked before the water and every
    // other query below; the tap opens that gauge and nothing else. It is asked here, after the lift's answer: the lift
    // (`onTapUp`) leaves a gauge tap undecided (`early` null), so the click is the one that opens it
    if (!early && cb.current.onPressGauge && rendered.current) {
      const g = await pressGaugeAt(x, y, lon, lat);
      if (g !== null) { cb.current.onPressGauge(g); return; }
    }
    // (T621, G19) a titled pin says its words on a tap, as the web's popup does; any other tap puts them away
    setCallout(null);
    if (pinsNow.current?.some((p) => p.title) && rendered.current) {
      const p = titledPin(await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [PIN_DOT] })
        .catch((e: unknown) => { report(e); return []; }) ?? [], pinsNow.current);
      if (p) setCallout({ title: p.title, x, y });
    }
    cb.current.onMapPoint?.(lat, lon);
    const press = cb.current.onPressFeature, obstacle = cb.current.onPressObstacle;
    const notFishing = cb.current.onPressNotFishing;
    if ((!press && !obstacle && !notFishing) || !rendered.current) return;       // no renderer to query yet (see `rendered`)
    try {
      // (T173) a fish obstacle mark first: a tap on the mark is the mark's, and opens no water under it
      const ob = !early && obstacle ? await renderer.pressObstacle(x, y) : null;
      if (ob) { obstacle!(ob); return; }
      const hit = early ? early.hit : press ? await renderer.press(x, y) : null;
      if (probe.__openProbe) console.log(`[tap] ${JSON.stringify({ x, y, hit })}`);   // (T478) beside the [target] line
      if (hit) { press!(hit.layer, hit.id, lat, lon); return; }
      // (T292) no water under the tap: a sewage lagoon / tailings pond / dump says what it is
      const nf = notFishing ? await renderer.pressNotFishing(x, y) : null;
      if (nf) notFishing!(nf.kind);
    } catch (err) { report(err); }
  }, [report, renderer, pressGaugeAt]);

  /**
   * (T716) A TAP'S LIFT (the patched binding's `onTapUp`, Android; iOS T719): what the tap would open, said at once
   * (`onPressStart`) — the click (`onPress`) comes once a double tap is ruled out, 300 ms after the finger went down. The
   * same precedence as the click: a spot, a boundary mark or a fish obstacle mark under the finger is theirs, and no
   * water is said. A failed query is reported and says nothing (the click still asks for itself).
   */
  const onTapUp = useCallback((e: PressEvent) => {
    const ne = e.nativeEvent;          // before any await: React Native recycles the event
    if (!ne) return;
    const start = cb.current.onPressStart;
    if (!start || !cb.current.onPressFeature || !rendered.current) return;
    const [x, y] = Array.isArray(ne.point) ? ne.point : [ne.point.x, ne.point.y];
    const [lon, lat] = ne.lngLat;
    const ask = async (): Promise<LiftAnswer<PressHit> | null> => {
      if (spotUnder(spotsAt.current.marks, lat, lon, spotsAt.current.zoom)) return null;
      try {
        if (marksNow.current?.length) {
          const mk = markHit(await mapRef.current?.queryRenderedFeatures(markBox(x, y), { layers: [MARK_RING, MARK_LABEL] })
            .catch((err: unknown) => { report(err); return []; }) ?? []);
          if (mk !== null) return null;
        }
        // the three asked together: the cue waits on one round trip, not two. (T1194) a gauge under the finger (its pill, or its dot's
        // 44 px box) is the gauge's: no water is said, the click opens the gauge
        const [g, ob, hit] = await Promise.all([cb.current.onPressGauge ? pressGaugeAt(x, y, lon, lat) : null,
                                                cb.current.onPressObstacle ? renderer.pressObstacle(x, y) : null, renderer.press(x, y)]);
        if (g !== null || ob) return null;
        if (hit) start(hit.layer, hit.id, lat, lon);
        return { hit };
      } catch (err) { report(err); return null; }
    };
    // (T716) the click of this same tap reads this answer (`liftFor`) instead of asking again
    lift.current = { x, y, at: clockNow(), answer: ask() };
  }, [report, renderer, pressGaugeAt]);

  /**
   * A LONG PRESS (owner 2026-10-21): the SDK's own (`onLongPress`), decided by its gesture detector beside its pan and pinch, so
   * it cannot fight them; the tap it replaces is not reported. Only where the place under the finger is.
   */
  const onLongPressed = useCallback((e: PressEvent) => {
    const ne = e.nativeEvent;          // before anything else, as with a press: React Native recycles the event
    if (!ne) return;
    const [lon, lat] = ne.lngLat;
    cb.current.onLongPress?.(lat, lon);
  }, []);

  const statusNow = useRef(status);
  statusNow.current = status;
  /** (T74) Development measurement only (`EXPO_PUBLIC_COLOUR_PROBE`): pans' frames with a section not yet coloured. */
  const probe = useMemo(() => colourProbe({
    query: async () => visibleSections(await mapRef.current?.queryRenderedFeatures({ layers: [...VISIBLE_LAYERS] }) ?? []),
    coloured: colouring.coloured,
    // a section the day's index labels (the Map tab's status; nothing is wanted where no status is handed over)
    wanted: (id) => { const st = statusNow.current; return !!st && profileLabel(st.index, id) !== undefined; },
  }), [colouring.coloured]);
  /** (T420/T401) the pan probe's build (the test bed): frames full/partial and the camera's rest, for "streams drawn" */
  const PAN_PROBE = panProbe.on();

  /** (T50, T929) how each mark's label hangs from its own point, kept inside the map as the web's `markers.ts` does
   *  (`labelAnchor`): chosen where the camera settles, from each ring's screen x; the label's point never moves */
  const [labelAt, setLabelAt] = useState<{ key: string; at: readonly (MarkLabelAnchor | null)[] }>({ key: "", at: [] });
  // (T734) only a map that is mounted, styled and has drawn is asked (`nativeLabelAnchors`): asked before, the binding's
  // `project` threw a NullPointerException on the native main thread and closed the app
  const mountedNow = useRef(false);
  useEffect(() => { mountedNow.current = true; return () => { mountedNow.current = false; }; }, []);
  const anchorMarks = useCallback(async () => {
    const ms = marksNow.current ?? [], w = size.current.width;
    if (!ms.some((k) => k.label) || !w) return;
    const next = await nativeLabelAnchors(ms, w, mapRef.current,
                                          () => mountedNow.current && styledNow.current && rendered.current, report);
    const key = JSON.stringify(ms);
    if (!next || JSON.stringify(marksNow.current ?? []) !== key) return;
    setLabelAt((was) => (was.key === key && JSON.stringify(was.at) === JSON.stringify(next) ? was : { key, at: next }));
  }, [report]);
  // asked again once the map has drawn (anchors asked before it were skipped)
  useEffect(() => { void anchorMarks(); }, [JSON.stringify(marks ?? []), anchorMarks, drawn]);  // eslint-disable-line react-hooks/exhaustive-deps

  const onRegionDidChange = useCallback((e: RegionEvent) => {
    hold.machine.rest();
    // (T508) the fit's glide at its end (not the camera it started from), and the last frame drawn had every tile in
    if (fitMoving.current && clockNow() - fitSentAt.current >= fitGlide.current * 0.8) fitMoving.current = false;
    if (lastFull.current) whole.current();
    probe?.settled();
    panProbe.settled();
    const ne = e.nativeEvent;          // before anything async, as with a press
    if (ne?.userInteraction) { setCallout(null); asked.current.reset(); }      // (T621, G19) a pan puts a pin's words away
    if (ne?.center && ne.zoom !== undefined) {
      const b = ne.bounds;
      cb.current.onMoved?.({ lon: ne.center[0], lat: ne.center[1], zoom: ne.zoom,
                             ...(b && b.length === 4 ? { bounds: [b[0], b[1], b[2], b[3]] as const } : {}) });
      camNow.current = { lon: ne.center[0], lat: ne.center[1], zoom: ne.zoom };
      camProbe.settled({ ...camNow.current, user: !!ne.userInteraction });
      // (test bed only, the open probe's build) once the camera rests: a point the selected water answers a tap at
      if ((globalThis as { __openProbe?: boolean }).__openProbe) {
        if (targetAt.current) clearTimeout(targetAt.current);
        targetAt.current = setTimeout(() => { void findTarget.current?.(); }, 1200);
      }
      const next = { lat: ne.center[1], zoom: ne.zoom };
      setScaleAt((was) => (was.lat === next.lat && was.zoom === next.zoom ? was : next));
      const lon = ne.center[0];
      setSeenAt((was) => (was.lon === lon && was.lat === next.lat && was.zoom === next.zoom ? was : { ...was, lon, ...next }));
    }
    void anchorMarks();
    // the next full render reports what is on screen (and measures a fit): the tiles for here may not be in yet
    stale.current = true;
    copyStale.current = true;
    if (settleAsk.current) clearTimeout(settleAsk.current);
    // (T411) …and the water copy's pass with it: a settle over held tiles fires no full render, and the copy kept what
    // the last one saw (the step back to a part already drawn)
    settleAsk.current = setTimeout(() => {
      settleAsk.current = null; void reportVisible();
      // (T508) a settle over tiles already held draws no full render (T348): at rest, nothing more is coming
      whole.current();
      void keepCopy.current?.().catch(report)
        .then(() => { if (camProbe.on()) setTimeout(() => void copyDraw.current().catch(report), 400); });
    }, SETTLE_ASK_MS);
    // (T175) the reader's own pan or pinch: the copy never steps in against it (T443: nor does a refit)
    if (ne?.userInteraction) { copyTouched.current = true; fitTouched.current = true; }
  }, [anchorMarks, reportVisible, report, hold]);

  // a new style dropped every feature-state (`forget`: send them all again) and may draw other features
  const onStyle = useCallback(() => {
    panProbe.styleLoaded();
    looks.current.styleLoaded();
    renderer.forget();
    colouringSwapped();
    copy.current.forgetStates();
    stale.current = true;
    copyStale.current = true;
    setStyled(true);
    setGen((g) => g + 1);
  }, [renderer, colouringSwapped]);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const was = size.current;
    box.current = e.currentTarget;
    size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
    const { width, height } = size.current;
    setSeenAt((s) => (s.width === width && s.height === height ? s : { ...s, width, height }));
    // (T443) a fit framed in the old size is framed again in this one
    if (was.width !== size.current.width || was.height !== size.current.height) refit.current?.();
    if ((globalThis as { __openProbe?: boolean }).__openProbe) {
      const t = e.currentTarget as unknown as { measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void };
      t?.measureInWindow?.((x, y, w, h) => { winRect.current = { x, y, w, h }; });
    }
  }, []);

  const scale = metricScale(scaleAt.lat, scaleAt.zoom, SCALE_MAX_WIDTH);
  const spotKey = spotsKey(spots?.points, spots?.selected ?? null);
  const spotMarks = useMemo(() => (spots ? spotMarkers(spots.points, scaleAt.zoom, spots.selected, spots.ownMap === true) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spotKey, scaleAt.zoom, spots?.ownMap]);
  spotsAt.current = { marks: spotMarks, zoom: scaleAt.zoom };
  // (T674) the marks a screen reader is given a button for: the ones on the map now, never a spot the camera has left
  const spotsSaid = useMemo(() => spotsInView(spotMarks, seenAt), [spotMarks, seenAt]);
  const spotJson = useMemo(() => (spotColours ? spotsData(spotMarks, spotColours) : EMPTY_FC_OBJ),
    [spotMarks, spotColourKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  const spotLook = useMemo(() => (spotColours ? spotsLayers(spotColours) : []), [spotColourKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  const marksKey = JSON.stringify(marks ?? []);
  const markJson = useMemo(() => marksData(marks, labelAt.key === marksKey ? labelAt.at : undefined), [marksKey, labelAt]);  // eslint-disable-line react-hooks/exhaustive-deps
  const markLook = useMemo(() => marksLayers(furniture, markBoxName), [furniture, markBoxName]);
  const pinKey = `${marker ? `${marker.lon},${marker.lat}` : ""}|${(pins ?? []).map((p) => `${p.lon},${p.lat},${p.tone ?? ""},${p.title ?? ""}`).join("|")}`;
  const pinJson = useMemo(() => pinsData(marker, pins, furniture.accent), [pinKey, furniture.accent]);  // eslint-disable-line react-hooks/exhaustive-deps
  const pinLook = useMemo(() => pinDotLayer(furniture.card), [furniture.card]);
  // (T499, the pan probe's build) each GeoJSON source handed new data: a redraw with no camera move
  useEffect(() => { panProbe.src("gauges"); }, [gaugeData]);
  useEffect(() => { panProbe.src("trace-pins"); }, [tracePinJson]);
  useEffect(() => { panProbe.src("trace"); }, [traceLines]);
  useEffect(() => { panProbe.src("copy"); }, [copyData]);
  useEffect(() => { panProbe.src("me"); }, [meJson]);
  useEffect(() => { panProbe.src("pins"); }, [pinJson]);
  useEffect(() => { panProbe.src("spots"); }, [spotJson]);
  // (T812) the closed-area circles: the day's, Salmon view only (`salmon-circles.ts`); under the streams and the labels
  const circleJson = useMemo(() => salmonCirclesData(salmon, modes?.stream),
    [salmon?.facts, salmon?.day?.getTime(), salmon?.only, modes?.stream]);  // eslint-disable-line react-hooks/exhaustive-deps
  const circleLook = useMemo(() => salmonCircleLayers(theme), [theme]);
  useEffect(() => { panProbe.src("salmon-circles"); }, [circleJson]);
  useEffect(() => { panProbe.src("marks"); }, [markJson]);
  useEffect(() => { panProbe.src("images"); }, [images]);
  useEffect(() => { panProbe.src("style"); }, [shown]);
  return (
    <>
      <EngineView
        refs={engineRefs}
        atlasAttached={atlasAttached}
        style={style}
        onLayout={onLayout}
        mapStyle={shown}
        // (T448) at most 2 device pixels per dp, like the web (`pixel-ratio.ts`); 0: the device's own
        pixelRatio={lab.pixelCap ? MAX_PIXEL_RATIO : 0}
        // (T401) parent tiles loaded as placeholders while a tile loads
        prefetchDelta={LAB_ON ? lab.prefetch : PREFETCH_ZOOM_DELTA}
        initial={camera0.current}
        lockTo={lockTo ?? null}
        onPress={onPress}
        onTapUp={onPressStart && onPressFeature ? onTapUp : undefined}
        onLongPress={onLongPress ? onLongPressed : undefined}
        onRegionDidChange={onRegionDidChange}
        // (T876) always: the label hold starts on it
        onRegionWillChange={(e: RegionEvent) => { probe?.moving(); panProbe.moving(); onRegionWillChange(e); }}
        // (T876) only while the hold is on: otherwise nothing reads a camera frame
        onRegionIsChanging={lab.holdLabels ? onRegionIsChanging : undefined}
        onFrame={probe || PAN_PROBE || wantWhole
          ? () => { lastFull.current = false; probe?.frame(); if (PAN_PROBE) panProbe.frame(false); } : undefined}
        // (T420/T401, test bed only) a frame with every tile in: the pan probe's "streams drawn"; (T508) and while someone
        // waits for this map to be drawn whole, each such frame is asked whether it is the whole one
        onFrameFull={PAN_PROBE || wantWhole || lookWaiting
          ? () => { lastFull.current = true; if (PAN_PROBE) panProbe.frame(true); if (PAN_PROBE || wantWhole) whole.current();
                    if (looks.current.waiting()) sayLook(looks.current.fullFrame()); } : undefined}
        onStyleLoaded={onStyle}
        onRenderedFully={onRendered}
        // an empty map and a map whose tiles failed look the same: say so
        onFail={() => report(new Error("map failed to load"))}
        // (T1431) the engine's own logo and credit button (Mapbox's) in the row over the foot, before the scale drawn below
        logoAt={row.logo}
        attributionAt={engineCredits.sdkButton && (!bare || creditsChip) ? row.credit : null}
        // (T876) the label layers adopted by id under their sources, for the hold
        held={{ store: hold, ids: adopted, now: heldNow }}
        images={images}
        gauges={gaugeData}
        // (T831) handed only once a style has loaded: what changes before then is in the style itself
        trace={styled ? traceLines : EMPTY_TRACE}
        tracePins={styled ? tracePinJson : NO_PINS}
        copy={copyData}
        circles={{ data: circleJson, layers: circleLook }}
        me={{ data: meJson, look: meLook }}
        pins={{ data: pinJson, layer: pinLook }}
        spots={{ data: spotJson, layers: spotLook }}
        marks={{ data: markJson, layers: markLook }}
        info={{ reach: { data: infoLines.reach, layers: infoLook.reach },
                numbers: { data: infoLines.numbers, layers: infoLook.numbers, cluster: NUMBER_CLUSTER, source: numberSource },
                access: { data: infoAccess, layers: infoLook.access, cluster: ACCESS_CLUSTER, source: accessSource } }}
      />
      {/* (T316) the spot marks' buttons, for a screen reader only, as the boundary marks' below; (T674) only for the
          marks on the map now (`spotsInView`): a spot the camera has left is neither announced nor reachable */}
      {spots && spotsSaid.length ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "hidden" }}>
          {spotsSaid.map((mk) => (
            <Pressable key={mk.key} testID={`spot-mark:${mk.key}`} accessibilityRole="button" aria-label={mk.a11y}
                       onPress={() => pressSpot(mk, spots, (c, o) => renderer.easeTo(c, o))}>
              <Text>{mk.label ?? ""}</Text>
            </Pressable>))}
        </View>) : null}
      {/* (T317) the marks' buttons, for a screen reader only: 1 px, out of the way, never moved with the map */}
      {marks?.length ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "hidden" }}>
          {marks.map((k, i) => (
            <Pressable key={i} onPress={() => onPressMark?.(i)} accessibilityRole="button" aria-label={k.a11y}>
              <Text>{k.label ?? ""}</Text>
            </Pressable>))}
        </View>) : null}
      {zoomControls ? (
        // (T621, G15) the + / − a small map in a scrolling sheet owes a reader (MapProps.zoomControls): the web has them from
        // MapLibre's NavigationControl, top-right, square, a hard ink edge. One level a press, inside the camera's limits.
        <View accessibilityLabel="zoom" style={{ position: "absolute", right: 10, top: 10 + insetTop, borderWidth: 1.5, borderColor: furniture.ink,
                                                backgroundColor: furniture.card }}>
          {([["Zoom in", "+", 1], ["Zoom out", "\u2212", -1]] as const).map(([label, glyph, dir]) => (
            <Pressable key={label} accessibilityRole="button" aria-label={label} testID={`zoom:${dir}`}
                       style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center",
                                borderTopWidth: dir === -1 ? 1.5 : 0, borderColor: furniture.ink }}
                       onPress={() => renderer.easeTo({ ...camNow.current, zoom: asked.current.next(camNow.current.zoom, dir, clockNow()) }, { duration: 250 })}>
              <Text style={{ color: furniture.ink, fontSize: 20, lineHeight: 22, fontFamily: "Archivo_600SemiBold" }}>{glyph}</Text>
            </Pressable>))}
        </View>) : null}
      {callout ? (
        // (T621, G19) the web's popup: the pin's words in a card above the press, never over a tap (it takes none)
        <View pointerEvents="none" accessibilityLiveRegion="polite" testID="pin-callout"
              style={{ position: "absolute", left: Math.max(8, callout.x - 90), top: Math.max(8, callout.y - 64), width: 180,
                       paddingHorizontal: 8, paddingVertical: 5, backgroundColor: furniture.card,
                       borderWidth: 1.5, borderColor: furniture.ink }}>
          <Text style={{ color: furniture.ink, fontSize: 12, lineHeight: 15, fontFamily: "Archivo_600SemiBold" }}>{callout.title}</Text>
        </View>) : null}
      {/* (T424, T1431) THE CREDITS: the web's own component, in the row over the foot (the © where the engine's own (i) stands
          on a Mapbox map, so none of ours there), Esri's "Powered by Esri" after the scale while its imagery is drawn */}
      {(!bare || creditsChip) && <MapCredits look={{ view, modes, groups, basemap }} chrome={furniture} row={row} button={!engineCredits.sdkButton} onOpenLink={onOpenLink} where={mapAt} useBackLayer={useBackLayer} modalBack={modalBack}
                            onLongPress={LAB_ON ? onOpenLab : undefined} />}
      {bare || !SHOW_SCALE ? null : (
        // THE WEB'S SCALE BAR (controls.css `.maplibregl-ctrl-scale`): bottom-left (T424), a RULER — a hairline with a tick at
        // each end, the distance above its left end, a paper halo and no box — so the bar's LENGTH is the measurement
        // and the number only names it.
        // A SIBLING of the map, positioned in the map's own container — NOT a wrapper View around the map: wrapped,
        // the map's surface left a black rectangle over the next screen on Android when it unmounted (emulator, N2
        // review; the unwrapped map does not)
        <View pointerEvents="none" accessibilityLabel="scale"
              style={{ position: "absolute", left: row.scaleLeft, bottom: row.foot,
                       width: Math.round(scale.width) }}>
          {/* (T1400) THE CARD UNDER THE RULER, over the map: a gauge label ("1.4× today") is a symbol in the map and can sit
              where the scale is; the map cannot keep a symbol clear of this view, so this is opaque and hides it. The web's
              scale has the same card (controls.css), 5 px round the ruler and a muted frame. */}
          <View pointerEvents="none"
                style={{ position: "absolute", left: -6, right: -6, top: -5, bottom: -6, backgroundColor: furniture.card,
                         borderWidth: 1, borderColor: furniture.sub }} />
          <Text numberOfLines={1}
                style={{ color: furniture.ink, fontSize: 12, lineHeight: 15, letterSpacing: 0.2, paddingLeft: 4,
                         marginBottom: 2, fontFamily: "Archivo_600SemiBold", fontVariant: ["tabular-nums"],
                         textShadowColor: furniture.card, textShadowRadius: 2, textShadowOffset: { width: 0, height: 0 } }}>
            {scale.label}
          </Text>
          <View style={{ height: 7, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderBottomWidth: 1.5,
                         borderColor: furniture.ink }} />
        </View>
      )}
    </>
  );
}
