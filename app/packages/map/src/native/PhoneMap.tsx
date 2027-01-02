/**
 * THE PHONE MAP: Mapbox through `@rnmapbox/maps` (before T1433 MapLibre Native, N1 → N2), behind the SAME `<Map>`
 * contract as the web's (`../Map.d.ts`, `MapProps`); `../Map.native.tsx` is its entry.
 *
 * (T1154, T1433) THIS FILE IS THE SHELL: it holds the map's state and wires its jobs, each a hook or a component beside
 * it — the style (`usePhoneStyle.ts`), the sources beside the atlas (`useAtlasOverlays.ts`), feature-state
 * (`useFeatureState.ts`), what is drawn (`useDrawn.ts`), the water copy (`useWaterCopyKeep.ts`), the camera (`useFit.ts`,
 * `useMe.ts`, `useZoomButtons.ts`, `useCameraEvents.ts`), the press (`usePress.ts`), the marks (`useMapMarks.ts`,
 * `useMarkAnchors.ts`) and what is drawn over the map (`MapOverlays.tsx`, `ScaleBar.tsx`). What the jobs read of one
 * another between renders is `live.ts`. The SDK is only in `mapbox/` (`app/tools/check-boundaries.mjs`); this file
 * and its jobs name none of it.
 *
 * WHAT IS SHARED WITH THE WEB MAP, and therefore cannot drift:
 *   the style        `runtimeStyle()` (via `nativeStyle`): the same layers, paint, tokens and view logic, through the
 *                    same adapter and the same `applyLook` sequence. Only the URLs differ: `pmtiles://file:///…`
 *                    and `file://` glyphs/sprites from the installed release (P11), where the web has the release URL.
 *   the renderer     `renderer.ts` (`MapRenderer`), the contract's platform half, held by `parity.test.ts` to
 *                    the web renderer's command log: feature-state (status, standing, `selected`) on the layer's own
 *                    source-layer by the section's NUMBER id — the tiles' MVT feature id, the phone's style drops
 *                    `promoteId` (`style.ts`) — taps through the same 24 px box and `TAP_GROUPS` order, the id
 *                    made a number by `sectionIdOf` (Android hands it back as a STRING, "311274", N1 §3), the
 *                    visible set, the fit.
 *   area values      a layer keyed by a property (the Conditions basin field, `basin_id`) has no id on a phone: its
 *                    values from `data` go into the style (`nativeStyle`'s `areaData`), a style swap per change.
 *   gestures         `mapboxMapGestures()` — G1's one policy: pan, pinch, double-tap zoom; no rotate, no tilt, no
 *                    compass. The 8 px TAP SLOP is the Maps SDK's own here: the binding exposes no setting, its
 *                    gesture detector (the system touch slop on Android) decides what is a tap and what is a pan.
 *
 * WHAT IS DIFFERENT, because of the binding:
 *   - The style is handed over whole (`mapStyle`), and `mapbox/useStyleJson.ts` writes only what differs
 *     when it can (a tab, a day, a layer mode: T2149). A theme or view change is a STYLE SWAP (≈ 225 ms,
 *     N1) and a swap drops every feature-state: status and selection are re-applied each time a style finishes
 *     loading (`gen`). Gauge ticks do NOT swap the style: they go to the style's own `gauges` source.
 *   - The binding mounts its children (the atlas `VectorSource`, which attaches to the style's existing `atlas`
 *     source by id) only once the map is ready: refs, not copies, and nothing is pushed before both are there.
 *   - Every SDK call is async across the bridge. A press event's `nativeEvent` is GONE after the first `await`
 *     (measured, N1), so it is read first, always.
 *   - The generated images (the hatches, the gauge pill, the route's pin: `images.ts`, `addImage` on the web) go to
 *     the binding's `Images` as PNGs, under a name per theme (`nativeImages`, T74; `usePhoneStyle.ts`).
 *   - THE COLOURING ENGINE is the web's (`colouring.ts`), fed by the patched binding's per-tile event and sending its
 *     labels in batches (`useColouring.ts`, T74): status, standings, the lake modes and salmon colour each tile
 *     as it is requested, as GL JS's `sourcedata` does on the web. No colour is pushed through `data`.
 *   - The scale bar is drawn here (`ScaleBar.tsx`): the binding's is top-left only on Android and in the device's
 *     units, so it sat under the status bar in miles. Updated when the camera settles, not per frame of a pinch.
 *   - (T317) The marker, pins and boundary marks are GeoJSON layers (`point-marks.ts`); (T316) the spots too
 *     (`spot-marks.ts`): no view annotation is left (`useMapMarks.ts`).
 *   - (T831) THE ROUTE MAP (`trace`): its pins (the gauges' dots, "you are here") go to the style's own `trace-pins`
 *     source and its lines to `trace`, as the web's `setTrace` writes them: baked into each style (`nativeStyle`'s
 *     `tracePins` / `traceLines`: the binding never pushes a mounted source's data into a source the style declares) and
 *     changed in place after. The lines are copied out of the atlas as on the web (`traceOverlay`), read through the
 *     app's tile server (`serverTiles.ts`, `useAtlasOverlays.ts`): `fetch` cannot read a range of an installed `file://` archive.
 */
import "./mapbox/setup";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { profileLabel, type SpotMarker } from "@app/core";
import { mapChrome, footRow, SHOW_SCALE } from "../chrome";
import { baseAdapter } from "../contract";
import { badgeShown, printedCredit } from "../credits";
import { LAB_ON } from "../lab";
import { ACCESS_CLUSTER, NUMBER_CLUSTER } from "../info-marks";
import { CHART_CLUSTER } from "../chart-marks";
import { STOCKED_CLUSTER } from "../stocked-marks";
import type { MapProps } from "../map-props";
import { MapCredits } from "../MapCredits";
import { MAX_PIXEL_RATIO } from "../pixel-ratio";
import { spreadSections, unsetValue, VISIBLE_LAYERS, visibleSections } from "../sections";
import { EMPTY_TRACE, pinCollection } from "../trace-overlay";
import type { TraceCollection } from "../trace-geometry";
import type { CopyTarget } from "../water-copy";
import { camProbe } from "./camProbe";
import { useLive, type Handlers } from "./live";
import { MapOverlays } from "./MapOverlays";
import { StretchRings } from "./StretchRings";
import { stretchLayers, stretchShape } from "./corridorStretch";
import { litLayers, litShape } from "./litLine";
import { useMapRefs } from "./mapbox/handle";
import { mapboxTiles } from "./mapbox/tiles";
import type { AtlasHandle, ClusterSource, RegionEvent } from "./mapbox/types";
import { MAPBOX_CREDITS, MapboxView } from "./mapbox/View";
import { panProbe } from "./panProbe";
import { tabProbe } from "./tabProbe";
import { colourProbe } from "./probe";
import { nativeRenderer } from "./renderer";
import { ScaleBar } from "./ScaleBar";
import { areaLayer } from "./style";
import { useAtlasOverlays } from "./useAtlasOverlays";
import { useCameraEvents } from "./useCameraEvents";
import { useNativeColouring, type AtlasSource } from "./useColouring";
import { useDrawn } from "./useDrawn";
import { useFeatureState } from "./useFeatureState";
import { useFindTarget } from "./useFindTarget";
import { useFit } from "./useFit";
import { useMapMarks } from "./useMapMarks";
import { useMapReport, useReducedMotion } from "./useMapReport";
import { useMarkAnchors } from "./useMarkAnchors";
import { useMe } from "./useMe";
import { usePhoneStyle, valuesKeyOf } from "./usePhoneStyle";
import { usePress } from "./usePress";
import { useWaterCopyKeep } from "./useWaterCopyKeep";
import { useZoomButtons } from "./useZoomButtons";
import { setTileKeys } from "../tile-keys";

/** (T831) The route map's pins before a style has loaded (`trace-pins`): none pushed, the style holds them. */
const NO_PINS = pinCollection([]);

/** (T401) MapLibre's prefetch zoom delta: how many zooms below the shown one it also loads, drawn as the placeholder
 *  while a tile loads. -1 = MapLibre's own (4). Measured 2026-11-06 on the stressed emulator: 2 and 3 moved neither the
 *  frames missing tiles nor frame time beyond run-to-run noise (T401 ticket), so MapLibre's default stays */
const PREFETCH_ZOOM_DELTA = -1;

type Data = NonNullable<MapProps["data"]>;

export function Map({ at, theme, view, modes, groups, hide, show, initial, data, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge, chrome, onError,
                      onMoved, onMapPoint, onLongPress, onOpenLab, highlight, inSeason, water, waterLine, selection = "outline", marker, style, gauges,
                      onVisible, onDepthFine, onClosedLand, closedLandBand, pins, bare, creditsChip, creditsWindow, cornerButton, fit, status, standing, temps, lakes, stocked, charts, salmon, method, issue, known, conditions, halves, closedParts, runs, parked, focus, veil, near,
                      basemap, marks, onPressMark, spots, me, onImageryError: _noTileErrors,
                      onRegion: _noPrefetch, insetTop = 0, cornerHeight, rail, creditsBottom = 0, zoomControls, trace, info, scan, lockTo, onOpenLink, useBackLayer, modalBack, onDrawn, lookKey, onLookDrawn, corridors, stretch, litLine }: MapProps) {
  // (T1446) the atlas's key map in force BEFORE any effect reads or writes a feature (`tile-keys.ts`, the one boundary)
  setTileKeys(at.keys);
  // `onRegion` is accepted and never called: it feeds the WEB's prefetch, and a phone holds the release installed.
  // `onImageryError` is accepted and never called: the binding has no per-tile error event. A phone learns the imagery
  // is unreachable from `useImageryReach`'s probe instead (satellite is online-only, owner 2026-10-21).
  // (T243) the camera's own glides jump while the OS asks for reduced motion (`motion.ts`)
  useReducedMotion();
  const adapter = useRef(baseAdapter());
  /** (T1431) the row over the foot: the engine's logo and (i) or our ©, the scale, Esri's badge */
  const { width: windowWidth } = useWindowDimensions();
  // (T1497) the credits row stands under the foot line, at the map's own foot (the line keeps `creditRow` for it): not lifted by `insetBottom`;
  // (T1532) lifted by what covers the map's foot UNDER the line (`creditsBottom`: a runs card, the day tiles), so no card hides it
  // (T1506) the browse map seen through the Facts window stands its row as a small map's does (`creditsWindow`): a `bare` map with the chip
  const row = footRow(creditsBottom, MAPBOX_CREDITS.logo, { width: windowWidth, badge: badgeShown(basemap), small: !!cornerButton, corner: !!(bare && creditsChip) || !!creditsWindow });
  /** (T1154) the binding's element handles (`mapbox/handle.ts`); (T175) `copyRef`: the water copy's GeoJSON source. */
  const mapRefs = useMapRefs();
  const { map: mapRef, camera: camRef, copy: copyRef } = mapRefs;
  const live = useLive(initial);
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
  live.cb.current = { onError, onMoved, onMapPoint, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge,
                      onVisible, onDepthFine, onClosedLand, onLongPress } satisfies Handlers;
  const { report, gone } = useMapReport(live);
  /** (T317) the boundary marks and their press, read by the tap (`onPress`) and the label measure (`anchorMarks`) */
  const marksNow = useRef(marks);
  marksNow.current = marks;
  const pressMarkNow = useRef(onPressMark);
  pressMarkNow.current = onPressMark;


  /**
   * (T175) every state for one of the copy's sections is the copy's too: the one pathway, written twice — by the
   * renderer and by the colouring, through this one target (T1433: two copies of it merged).
   */
  const toCopy = useMemo((): CopyTarget => ({
    set: (id, s) => { void copyRef.current?.setFeatureState({ id }, s as never).catch(report); },
    // (T345) a key is unset by a null write, as on the atlas (`renderer.ts` `raw.remove`): MapLibre Native (before T1433) dropped
    // all but a frame's first per-feature removal in a source and applies removals after sets; (T826) a highlight key
    // is written `false` (`unsetValue`: iOS's bridge drops a null-valued key)
    remove: (id, key) => {
      const src = copyRef.current;
      if (src) void (key === undefined ? src.removeFeatureState({ id }) : src.setFeatureState({ id }, { [key]: unsetValue(key) } as never)).catch(report);
    },
  }), [report]);  // eslint-disable-line react-hooks/exhaustive-deps
  /** The contract's renderer (`renderer.ts`) over the binding's refs, read when called: they come and go. */
  const renderer = useMemo(() => nativeRenderer({
    map: () => mapRef.current as never,
    atlas: () => live.atlas.current as never,
    camera: () => camRef.current as never,
  }, report, { copy: () => live.copy.current, target: () => toCopy }), [report, toCopy]);  // eslint-disable-line react-hooks/exhaustive-deps

  /*
   * THE DATA, SPLIT BY WHO CAN TAKE IT. The sections (stream, lake, wetland: MVT ids) go to feature-state; a layer keyed
   * by a property (`basin`: `basin_id`) has no id on a phone, so its values go into the style (`areaData`). The
   * `SECTION_DATA` key is fanned out to every per-section layer first (`spreadSections`, T124).
   */
  const [sectionData, areaData] = useMemo(() => {
    const sec: Data = {}, area: Data = {};
    for (const [layerId, values] of Object.entries(spreadSections(data ?? {}))) (areaLayer(layerId) ? area : sec)[layerId] = values;
    return [sec, area];
  }, [data]);
  const areaKey = JSON.stringify(areaData);

  /** (T74) THE COLOURING ENGINE: each tile's sections labelled as the binding requests it (`useColouring.ts`). */
  const colouring = useNativeColouring({
    atlas: () => live.atlas.current as unknown as AtlasSource | null,
    tiles: mapboxTiles,
    copy: () => live.copy.current,
    toCopy,
    // what a clear took that was not the engine's (the highlight, pushed data) is sent again by the effects below
    restore: () => { renderer.forget(); setGen((g) => g + 1); },
    ready: styled && drawn, theme, atlasUrl: at.atlas, report, status, standing, temps, lakes, salmon, method, issue, halves, runs, known, parked,
  });
  const cv = colouring.values;
  /*
   * (T287) THE STYLE-BORNE VALUES BY CONTENT, not by object: an applied update (or a channel re-set) hands equal values
   * in new objects, and a style swap drops every feature-state and relabels the map (~150 ms on the JS thread, then the
   * map's own rebuild) for nothing. A few kB of label lists. (T733) Only the values the STYLE reads (`valuesKeyOf`).
   */
  const valuesKey = useMemo(() => valuesKeyOf(cv), [cv.status, cv.salmon, cv.method, cv.standing?.basins, cv.runs?.key]);

  /** (T831) the route lines copied out of the atlas for the current routes (`trace.key`), empty until they are in */
  const [traceLines, setTraceLines] = useState<TraceCollection>(EMPTY_TRACE);
  const { look, shown, images, markBoxName, lab, hold, holdOn, adopted, heldNow, onRegionIsChanging, looks, sayLook, lookWaiting } =
    usePhoneStyle({ at, theme, view, modes, hide, show, groups, basemap, focus, veil, gauges, trace, spots, info, scan, corridors, stocked, charts, conditions, lookKey,
                    onLookDrawn, values: cv, valuesKey, areaKey, traceLines, furniture, report });
  const { gaugeData, tracePinJson, infoLines, infoAccess, infoLook, numberSource, accessSource, infoMarked } =
    useAtlasOverlays(live, { at, theme, gauges, trace, info, scan, setTraceLines, report });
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
  const atlasAttached = useCallback((r: AtlasHandle | null) => {
    live.atlas.current = r;
    let tag: number | null = null;
    try { tag = r?.nativeTag() ?? null; } catch { /* not mounted yet: its tag is learnt on the next attach */ }
    gone.held(tag);
    if (r && !attachedOnce.current) { attachedOnce.current = true; setGen((g) => g + 1); }
  }, []);
  const { litText, litWritten, colouringSwapped } = useFeatureState(live, {
    highlight, water, near, inSeason, selection, colouring, adapter, renderer, sectionData, gen, styled, drawn, report });
  const { reportVisible, settleAsk, copyDraw, wantWhole, onRendered } = useDrawn(live, {
    highlight, fit, onDrawn, onVisible, onDepthFine, onClosedLand, closedLandBand, map: mapRef, renderer, hold, looks, sayLook, litText, litWritten, gen, styled,
    setDrawn, report });
  const mapAt = useZoomButtons(live, bare, renderer);
  const copyData = useWaterCopyKeep(live, { at, highlight, water, waterLine, copy: copyRef, look, renderer, labelWater: colouring.water, report });
  const { meJson, meLook, meNow } = useMe(live, me, theme, renderer);
  // (test bed only) the camera link puts this map where a scenario asks, at once (`camProbe.ts`)
  useEffect(() => camProbe.mount((c) => renderer.easeTo(c, { duration: 0 })), [renderer]);
  const lit = useFit(live, { fit, highlight, camera: camRef, styled, renderer });
  useFindTarget(live, { lit, map: mapRef, renderer, report });
  const pinsNow = useRef(pins);
  pinsNow.current = pins;
  const signsNow = useRef(false);
  signsNow.current = !!conditions?.signs?.at.length;
  const stockedNow = useRef(stocked);
  stockedNow.current = stocked;
  const chartsNow = useRef(charts);
  chartsNow.current = charts;
  const chartsSource = useRef<ClusterSource | null>(null);
  /** (T200) the stocked lakes' groups, asked how far to zoom in for a tapped one to part */
  const stockedSource = useRef<ClusterSource | null>(null);
  /** (T621, G19) a titled pin's words and where the press was, until the next press or pan */
  const [callout, setCallout] = useState<{ title: string; x: number; y: number } | null>(null);
  const { onPress, onTapUp, onTouchDown, onLongPressed } = usePress(live, {
    map: mapRef, renderer, report, spotsAt, spotsNow, infoMarked, numberSource, accessSource, marksNow, pressMarkNow, pinsNow, signsNow, stockedNow, stockedSource, chartsNow, chartsSource,
    setCallout });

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
  const { labelAt, anchorMarks } = useMarkAnchors(live, { marks, marksNow, map: mapRef, drawn, report, insetTop, cornerHeight, rail });
  const { camMoving, onCameraFrame, onRegionWillChange, onRegionDidChange, onStyle, onStylePatched, onLayout } = useCameraEvents(live, {
    hold, holdOn, meNow, probe, looks, renderer, colouringSwapped, anchorMarks, reportVisible, settleAsk, copyDraw, setCallout,
    setScaleAt, setSeenAt, setStyled, setGen, report });
  const { spotsSaid, spotJson, spotLook, markJson, markLook, pinJson, pinLook, circleJson, circleLook, stockedJson, stockedLook, stockedGroupJson, stockedGroupLook, chartJson, chartLook, signJson, signLook, warmthJson, warmthLook, dropJson, dropLook } = useMapMarks({
    spots, marks, marker, pins, salmon, stocked, charts, conditions, closedParts, status, modes, theme, spotsAt, scaleAt, seenAt, labelAt, furniture, markBoxName,
    sent: { gaugeData, tracePinJson, traceLines, copyData, meJson, images, shown } });
  // (T1411) the stretch of a river being chosen to save: drawn by the map, its rings taken by `StretchRings`
  const stretchLook = useMemo(() => stretchLayers(theme), [theme]);
  const stretchDrawn = useMemo(() => stretch ? { data: stretchShape(stretch.draw), layers: stretchLook } : null,
    [stretch?.draw, stretchLook]);  // eslint-disable-line react-hooks/exhaustive-deps
  // (T1545) an unnamed reach's own line, in the highlight's tokens
  const litLook = useMemo(() => litLayers(theme), [theme]);
  const litDrawn = useMemo(() => litLine && litLine.length ? { data: litShape(litLine), layers: litLook } : null, [litLine, litLook]);
  return (
    <>
      <MapboxView
        refs={mapRefs}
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
        onTouchDown={onTouchDown}
        onLongPress={onLongPress ? onLongPressed : undefined}
        onRegionDidChange={onRegionDidChange}
        // (T876) always: the label hold starts on it
        onRegionWillChange={(e: RegionEvent) => { probe?.moving(); panProbe.moving(); onRegionWillChange(e); }}
        // (T876) the hold reads it only while it is on; (T1681) where the camera is, always
        onRegionIsChanging={(e: RegionEvent) => { onCameraFrame(e); if (lab.holdLabels) onRegionIsChanging(e); }}
        onFrame={probe || PAN_PROBE || wantWhole
          ? () => { live.lastFull.current = false; probe?.frame(); if (PAN_PROBE) panProbe.frame(false); } : undefined}
        // (T420/T401, test bed only) a frame with every tile in: the pan probe's "streams drawn"; (T508) and while someone
        // waits for this map to be drawn whole, each such frame is asked whether it is the whole one
        onFrameFull={PAN_PROBE || wantWhole || lookWaiting
          ? () => { live.lastFull.current = true; if (PAN_PROBE) panProbe.frame(true); if (PAN_PROBE || wantWhole) live.whole.current();
                    if (looks.waiting()) { tabProbe.ev("full frame"); sayLook(looks.fullFrame()); } } : undefined}
        onStyleLoaded={onStyle}
        labelling={colouring.labelling}
        onStylePatched={onStylePatched}
        onStyleRefused={report}
        onRenderedFully={onRendered}
        // an empty map and a map whose tiles failed look the same: say so
        onFail={() => report(new Error("map failed to load"))}
        // (T1431) the engine's own logo and credit button (Mapbox's) in the row over the foot, before the scale drawn below
        logoAt={row.logo}
        attributionAt={null}
        // (T876) the label layers adopted by id under their sources, for the hold
        held={{ store: hold, ids: adopted, now: heldNow }}
        images={images}
        gauges={gaugeData}
        // (T831) handed only once a style has loaded: what changes before then is in the style itself
        trace={styled ? traceLines : EMPTY_TRACE}
        tracePins={styled ? tracePinJson : NO_PINS}
        copy={copyData}
        circles={{ data: circleJson, layers: circleLook }}
        stocked={{ data: stockedJson, layers: stockedLook, groups: { data: stockedGroupJson, layers: stockedGroupLook, cluster: STOCKED_CLUSTER, source: stockedSource } }}
        conditions={{ signs: { data: signJson, layers: signLook }, temps: { data: warmthJson, layers: warmthLook }, drops: { data: dropJson, layers: dropLook } }}
        charts={{ data: chartJson, layers: chartLook, cluster: CHART_CLUSTER, source: chartsSource }}
        me={{ data: meJson, look: meLook }}
        pins={{ data: pinJson, layer: pinLook }}
        spots={{ data: spotJson, layers: spotLook }}
        marks={{ data: markJson, layers: markLook }}
        info={{ reach: { data: infoLines.reach, layers: infoLook.reach },
                numbers: { data: infoLines.numbers, layers: infoLook.numbers, cluster: NUMBER_CLUSTER, source: numberSource },
                access: { data: infoAccess, layers: infoLook.access, cluster: ACCESS_CLUSTER, source: accessSource } }}
        stretch={stretchDrawn}
        lit={litDrawn}
      />
      <MapOverlays live={live} renderer={renderer} spots={spots} spotsSaid={spotsSaid} marks={marks} onPressMark={onPressMark}
                   zoomControls={zoomControls} insetTop={insetTop} furniture={furniture} callout={callout} />
      {stretch && <StretchRings map={mapRef} stretch={stretch} rest={seenAt} moving={camMoving} />}
      {/* (T424, T1431) THE CREDITS: the web's own component, in the row over the foot (the © where the engine's own (i) stands
          on a Mapbox map, so none of ours there), Esri's "Powered by Esri" after the scale while its imagery is drawn */}
      {(!bare || creditsChip) && <MapCredits look={{ view, modes, groups, basemap }} chrome={furniture} row={row} words={printedCredit(basemap)} mapWidth={seenAt.width} onOpenLink={onOpenLink} where={mapAt} useBackLayer={useBackLayer} modalBack={modalBack}
                            onLongPress={LAB_ON ? onOpenLab : undefined} />}
      {bare || !SHOW_SCALE ? null : <ScaleBar at={scaleAt} insetTop={insetTop} cornerHeight={cornerHeight} furniture={furniture} />}
    </>
  );
}
