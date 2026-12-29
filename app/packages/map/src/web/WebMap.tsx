/**
 * The web map: maplibre-gl, reading PMTiles by byte range. (T1433) Its own folder, `web/`, holds every part of it; the
 * app reaches it through `../Map.web.tsx`, the web half of the platform switch.
 *
 * This is the ONLY component in the workspace that renders a map SDK (layers.json), and it is
 * deliberately thin. It creates the map, hands it the composed style, and forwards the
 * adapter's calls. Everything about how water is coloured lives in the generated style and
 * the view definitions — not here — because a colour decided in a component is a colour
 * the native map will not have.
 *
 * ONE HOOK PER CONCERN, beside it in `web/` (T62): the map itself (`useMapInstance`), the basemap labels confined to BC
 * (`outsideMask`), the look and pushed data (`useLook`), what the reader does (`useInput`), the DOM markers
 * (`markers`: map layers since T317), the highlight (`useHighlight`), the colouring channels (`useChannels`), the fit
 * (`useFit`), the gauges and the route overlay (`useOverlays`), the water copy (`useWaterCopy`) and the visible set
 * (`useVisible`). They are CALLED IN THIS ORDER ON PURPOSE: React runs effects in the order they are declared, and the
 * map has to exist (`useMapInstance`) before anything that writes to it.
 *
 * Renders a plain <div>, which is correct even inside a react-native-web tree: maplibre
 * needs a real DOM node to attach a canvas to, and on this platform RNW is producing divs
 * anyway. The phone map (`../native/PhoneMap.tsx`) is a different folder for exactly this reason.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { mapUnavailableWords, now, type MapUnavailableReason } from "@app/core";
import "maplibre-gl/dist/maplibre-gl.css";
import "./controls.css";
import { footRow, mapChrome, NO_ENGINE_CREDITS, scaleAt } from "../chrome";
import { badgeShown, printedCreditWeb } from "../credits";
import { MapCredits } from "../MapCredits";
import { LAB_ON } from "../lab";
import { setReducedMotion } from "../motion";
import { onMapZoomRequest } from "../zoom-request";
import { pendingZoom, ZOOM_EASE_MS } from "../zoom-step";
import { useMapLayer } from "../map-layer";
import type { MapProps } from "../map-props";
import { useMapInstance } from "./useMapInstance";
import { useLabelsInBC, useOutsideMask } from "./outsideMask";
import { useDepthLabels } from "./useDepthLabels";
import { useLook, usePushedData } from "./useLook";
import { useHoverCursor, useLongPress, useMapPoint, useMoved, usePressFeature } from "./useInput";
import { useMarks, usePins } from "./markers";
import { useHighlight } from "./useHighlight";
import { useSalmonCircles } from "./useSalmonCircles";
import { useLaunchMarks } from "./useLaunchMarks";
import { useStockedMarks } from "./useStockedMarks";
import { useChannels } from "./useChannels";
import { useFit } from "./useFit";
import { useInsetLeft } from "./useInsetLeft";
import { useGauges, useTrace } from "./useOverlays";
import { useWaterCopy } from "./useWaterCopy";
import { useInfo } from "./useInfo";
import { useScan } from "./useScan";
import { useDepthFine, useDrawn, useRegion, useVisible } from "./useVisible";
import { useWebMapRefs } from "./refs";
import { useMe } from "./useMe";
import { useFirstSeen } from "./firstSeen";
import { pageWorker } from "./workerAgain";
import { setTileKeys } from "../tile-keys";

/**
 * (T409, owner 2026-11-05) BUILT WHEN FIRST SEEN: until the map's box is seen (`web/firstSeen.ts`: under the Shell's
 * opacity-0 warm map behind a water's own page, at any width) only an empty box of the same size is drawn; then
 * the one map below mounts with the props of that moment — the same mount a map shown at once gets.
 * (T1928) Made again once GL's lost worker file has come (`workerAgain.ts`).
 */
export function Map(props: MapProps) {
  const probe = useRef<HTMLDivElement | null>(null);
  const seen = useFirstSeen(probe);
  const made = useSyncExternalStore(pageWorker.subscribe, pageWorker.get, pageWorker.get);
  if (seen && !made.down) return <SeenMap key={made.round} {...props} />;
  return <div ref={probe} data-map-unbuilt="" style={{ position: "absolute", inset: 0, ...(props.style as object) }} />;
}

function SeenMap({ at, theme, view, modes, groups, hide, show, initial, data, onPressFeature, onPressStart, onPressObstacle, onPressNotFishing, onPressGauge,
                     chrome,
                      onError, onWhole, onMoved, onMapPoint, onLongPress, onOpenLab, highlight, inSeason, water, waterLine, selection = "outline", marker,
                      style,
                      gauges, onVisible, onDepthFine, pins, bare, creditsChip, cornerButton, fit, basemap, trace, info, scan, onImageryError, lockTo,
                      zoomControls, zoomButtons = true, status, standing, lakes, stocked, launches, salmon, method, issue, halves, closedParts, runs, marks, onPressMark, me, insetTop = 0, cornerHeight, insetBottom = 0, creditsBottom = 0, insetLeft = 0, onRegion, onOpenLink, useBackLayer, modalBack, focus, veil, near, onDrawn, lookKey, onLookDrawn }: MapProps) {
  // (T1446) the atlas's key map in force BEFORE any effect reads or writes a feature (`tile-keys.ts`, the one boundary)
  setTileKeys(at.keys);
  const refs = useWebMapRefs(onError);
  // (T243) the camera's own glides jump while the OS asks for reduced motion (`motion.ts`)
  useEffect(() => {
    const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (!mq) return;
    const on = () => setReducedMotion(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  // Confines the BASEMAP's labels to British Columbia — see `useOutsideMask`. Absent on the
  // first frame and present a moment later, which is why it is applied by an effect after the map is made
  // rather than only in the constructor.
  const outsideData = useOutsideMask(at.outside);
  /** MapLibre's own controls and markers, in this theme's chrome unless told otherwise. */
  const furniture = useMemo(() => chrome ?? mapChrome(theme), [chrome, theme]);

  // (T1005) a browser that cannot draw a map (no WebGL) is told so on the map, not left with a blank box; (T1252) and so is
  // a site whose GL worker did not load, in its own words
  const [unavailable, setUnavailable] = useState<MapUnavailableReason | null>(null);
  // the map is made in an effect, and the hooks below read it from `refs`: one render once it exists (state, never a ref) lets
  // them attach. (Spot marks used to cause it by accident; the web draws none now, T1424.)
  const [, setMade] = useState(0);
  useMapInstance(refs, { at, theme, modes, gauges, initial, bare, zoomControls, onError, onWhole, onImageryError, lockTo }, setUnavailable,
                 () => setMade((n) => n + 1));
  /** (T1214 review) the level last asked for: MapLibre's getZoom is half-way mid-ease, so a quick second press steps from this */
  const asked = useRef(pendingZoom());
  const layer = useMapLayer();
  // (T1214 review) a hand on the map (drag, wheel, touch, key) forgets the level last asked for, as the phone's `userInteraction` does
  useEffect(() => {
    const host = refs.host.current;
    if (!host) return;
    const forget = () => asked.current.reset();
    const kinds = ["pointerdown", "wheel", "touchstart", "keydown"] as const;
    for (const k of kinds) host.addEventListener(k, forget, { passive: true });
    return () => { for (const k of kinds) host.removeEventListener(k, forget); };
  }, [refs]);
  // (T1214) the rail's + / − (the "Zoom buttons" switch): one level, on the browse map under the press (a bare map is a sheet's)
  useEffect(() => bare ? undefined : onMapZoomRequest({
    rect: async () => { const r = refs.host.current?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; },
    layer,
    zoom: (dir) => { const m = refs.map.current; if (m) m.easeTo({ zoom: asked.current.next(m.getZoom(), dir, now()) }, { duration: ZOOM_EASE_MS }); },
  }), [bare, refs, layer]);
  useLabelsInBC(refs.map, outsideData);
  useLook(refs, { at, view, theme, modes, groups, hide, show, basemap, focus, veil }, { lookKey, onLookDrawn });
  // (T1910) right after the look, which sets what is drawn: a scanned chart hides some of it again
  useScan(refs, { scan, theme, look: JSON.stringify([view, modes ?? null, groups ?? null, hide ?? null, show ?? null, basemap ?? "map", !!focus, !!veil]) });
  useDepthLabels(refs);
  usePushedData(refs, data);
  useMoved(refs, onMoved);
  useLongPress(refs, onLongPress, at);
  useMapPoint(refs, onMapPoint, onPressGauge);
  useMe(refs, me, theme);
  usePins(refs, marker, pins, furniture);
  const lit = useHighlight(refs, { highlight, water, selection, near, inSeason });
  useMarks(refs, marks, onPressMark, furniture, { insetTop, cornerHeight });
  useChannels(refs, lit, { at, theme, data, status, standing, lakes, salmon, method, issue, halves, runs });
  // (T812) the closed-area circles, Salmon view only
  useSalmonCircles(refs, { salmon, parts: closedParts, status }, modes, theme);
  useStockedMarks(refs, stocked, theme);
  useLaunchMarks(refs, launches, theme);
  useInsetLeft(refs, insetLeft, at);
  const traceBox = useFit(refs, fit, highlight);
  useGauges(refs, gauges);
  useTrace(refs, { trace, at, onError }, traceBox);
  // (T1332) the Info card's marks: a stream's reach line and numbers, a lake's clustered access marks
  useInfo(refs, { info, at, theme, onError, scan });
  useWaterCopy(refs, { highlight, water, waterLine, at, onError });
  useVisible(refs, onVisible);
  useDepthFine(refs, onDepthFine);
  useRegion(refs, onRegion);
  useDrawn(refs, onDrawn);
  usePressFeature(refs, onPressFeature, onError, onPressObstacle, onPressNotFishing, onPressStart, onPressGauge);
  useHoverCursor(refs, { feature: !!onPressFeature, obstacle: !!onPressObstacle,
                        notFishing: !!onPressNotFishing, mark: !!onPressMark, gauge: !!onPressGauge }, onError);

  /**
   * THE CONTROLS' COLOURS, from the map's own theme.
   *
   * `controls.css` reads `--map-ink`, `--map-card` and friends, and NOTHING HAD EVER SET
   * THEM — every rule fell through to its light-theme literal, so the dark map wore a white
   * control stack and a light-grey scale bar. Silent, because a fallback in `var()` is
   * indistinguishable from a value that was supplied.
   *
   * Set on the host rather than on `:root`: two maps in one tree (the screen map and a
   * `MiniMap` in a sheet) can be on different themes, and a document-level variable would
   * make the last one to mount win.
   */
  // (T1431) the row over the foot: our © first (the web draws no Mapbox logo), the scale after it, Esri's badge after that
  // the MAP'S OWN width (the host's box, not the window's: a water pane's small map is ~330 px in a 1280 window), for the badge's
  // stacking and the credit words' wrap (`footRow`, `MapCredits mapWidth`): a resize of the box re-plans the row. Not yet measured
  // (no layout, a test's jsdom): the window's.
  const [boxWidth, setBoxWidth] = useState(0);
  useEffect(() => {
    const el = refs.host.current;
    const read = () => setBoxWidth(Math.round(el?.getBoundingClientRect().width ?? 0));
    read();
    if (!el || typeof ResizeObserver === "undefined") { window.addEventListener("resize", read); return () => window.removeEventListener("resize", read); }
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [refs.host]);
  const mapWidth = boxWidth || window.innerWidth;
  // (T1497) the credits row stands under the foot line, at the map's own foot (the line keeps `creditRow` for it): not lifted by `insetBottom`;
  // (T1532) lifted by what covers the map's foot UNDER the line (`creditsBottom`: a runs card, the day tiles), so no card hides it
  const row = footRow(creditsBottom, NO_ENGINE_CREDITS.logo, { width: mapWidth - insetLeft, badge: badgeShown(basemap), small: !!cornerButton, corner: !!(bare && creditsChip) });
  const vars = useMemo(() => ({
    "--map-ink": furniture.ink,
    "--map-card": furniture.card,
    "--map-tint": furniture.tint,
    "--map-line": furniture.line,
    "--map-line2": furniture.line2,
    "--map-sub": furniture.sub,
    "--map-shadow": furniture.shadow,
    "--map-icon-filter": furniture.iconFilter,
    // (T48) the app's own bar over the map's top: the top-right controls start under it
    "--map-inset-top": `${insetTop}px`,
    // (T275) a block over the map's foot: the credits and the scale sit above it
    "--map-inset-bottom": `${insetBottom}px`,
    "--map-inset-left": `${insetLeft}px`,
    // (T1464) where the scale stands: at the top under the day chip (controls.css), on the grid's left edge
    "--map-scale-top": `${scaleAt(insetTop, cornerHeight).top}px`,
    "--map-scale-left": `${scaleAt(insetTop, cornerHeight).left}px`,
  } as React.CSSProperties), [furniture, insetTop, cornerHeight, insetBottom, insetLeft]);

  // (T1424) the web draws no spot: spots are phone-only (owner 2026-12-05), so `MapProps.spots` is read by the native map alone
  return <>
    {/* (T1212) no + / − on a phone-wide window: the stack is hidden by controls.css (`data-zoom-buttons`), keys still zoom */}
    <div ref={refs.host} data-zoom-buttons={zoomButtons ? undefined : "off"} style={{ position: "absolute", inset: 0, ...vars, ...(style as object) }} />
    {unavailable ? (
      <div role="alert" data-map-unavailable={unavailable} style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center",
                                                          justifyContent: "center", padding: 24, background: furniture.card,
                                                          color: furniture.ink, textAlign: "center" }}>
        <div style={{ maxWidth: 420 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>{mapUnavailableWords(unavailable).title}</div>
          <div>{mapUnavailableWords(unavailable).body}</div>
        </div>
      </div>
    ) : null}
    {/* (T317) the boundary marks are map layers now; their buttons stay, for the keyboard and a screen reader only —
        out of sight and never moved with the map (a tap on the map is the layer's: `useMarks`) */}
    {marks?.length ? (
      <div data-marks-a11y="" style={SR_ONLY}>
        {marks.map((k, i) => (
          <button key={i} type="button" aria-label={k.a11y} data-mark={k.on ? "on" : ""}
                  onClick={() => onPressMark?.(i)}>{k.label ?? ""}</button>))}
      </div>) : null}
    {/* (T424, T1431) THE CREDITS: our own chip and card, the phone's component, first in the row over the foot (Esri's "Powered
        by Esri" after the scale while its imagery is drawn); the renderer's own attribution control is off */}
    {(!bare || creditsChip) && <MapCredits look={{ view, modes, groups, basemap }} chrome={furniture} row={row} insetLeft={insetLeft} mapWidth={mapWidth} words={printedCreditWeb()} onOpenLink={onOpenLink} useBackLayer={useBackLayer} modalBack={modalBack}
                         onLongPress={LAB_ON ? onOpenLab : undefined} />}
  </>;
}

/** Out of sight, still read and focused (the usual visually-hidden recipe). */
const SR_ONLY = { position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden",
                  clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 } as const;
