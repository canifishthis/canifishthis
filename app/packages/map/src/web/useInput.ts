/**
 * WHAT THE READER DOES TO THE WEB MAP, reported to the caller: a settled camera (`onMoved`), a long press
 * (`onLongPress`), a tap on the map (`onMapPoint`) and a tap on a section (`onPressFeature`).
 */
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import { longPressWatch } from "./longPress";
import type { MapProps } from "../map-props";
import type { WebMapRefs } from "./refs";
import { hitMark } from "./markers";
import { hitGauge } from "./gaugeHit";
import { PIN_ICON } from "../point-marks";
import { hitStocked, openStockedGroup } from "./useStockedMarks";
import { hitSign } from "./useConditionsMarks";

export function useMoved({ map }: WebMapRefs, onMoved: MapProps["onMoved"]) {
  useEffect(() => {
    const m = map.current;
    if (!m || !onMoved) return;
    // `moveend`, not `move`: one report per gesture rather than one per frame.
    const report = () => {
      const c = m.getCenter(), b = m.getBounds();
      onMoved({ lon: c.lng, lat: c.lat, zoom: m.getZoom(),
                bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] });
    };
    m.on("moveend", report);
    return () => { m.off("moveend", report); };
  }, [onMoved]);
}

/*
 * THE LONG PRESS (owner 2026-10-21, `onLongPress`): a held finger timed by the one policy (`longPressWatch`), or the
 * browser's own long press / a right click (`contextmenu`) — whichever comes first, once per press. Any pan, a second
 * finger, a lift or the map starting to move ends it, so it never fights pan or pinch. Keyed on whether there is a
 * listener (the latest one is read through a ref), so an inline arrow from a caller cannot make it thrash.
 */
export function useLongPress({ map, longPress }: WebMapRefs, onLongPress: MapProps["onLongPress"], at: MapProps["at"]) {
  const longPressCb = useRef(onLongPress);
  longPressCb.current = onLongPress;
  useEffect(() => {
    const m = map.current;
    if (!m || onLongPress === undefined) return;
    const w = longPressWatch((x, y) => {
      const at = m.unproject([x, y]);
      longPressCb.current?.(at.lat, at.lng);
    });
    longPress.current = w;
    const fingers = (e: maplibregl.MapTouchEvent) => e.originalEvent.touches.length;
    const down = (e: maplibregl.MapTouchEvent) => w.down(e.point.x, e.point.y, fingers(e));
    const move = (e: maplibregl.MapTouchEvent) => w.move(e.point.x, e.point.y, fingers(e));
    const mouse = (e: maplibregl.MapMouseEvent) => w.down(e.point.x, e.point.y, 0);
    const up = () => w.up();
    // a finger lifted: the mousedown the browser makes up next is this touch. After a long press that lift is
    // cancelled: the drop sheet is now under the finger, and the click the browser would make of it lands on the
    // sheet's scrim — which closes the sheet the press just raised
    const lift = (e: maplibregl.MapTouchEvent) => {
      if (w.fired()) e.originalEvent?.preventDefault?.();
      w.up(true);
    };
    const context = (e: maplibregl.MapMouseEvent) => {
      e.originalEvent?.preventDefault?.();          // the browser's own menu would cover the sheet
      w.context(e.point.x, e.point.y);
    };
    m.on("touchstart", down); m.on("touchmove", move); m.on("touchend", lift); m.on("touchcancel", lift);
    m.on("mousedown", mouse); m.on("movestart", up); m.on("contextmenu", context);
    return () => {
      m.off("touchstart", down); m.off("touchmove", move); m.off("touchend", lift); m.off("touchcancel", lift);
      m.off("mousedown", mouse); m.off("movestart", up); m.off("contextmenu", context);
      w.dispose();
      longPress.current = null;
    };
    // ...and on the map's own keys: new endpoints (the release's tiles replacing the dev ones) build a NEW map, and
    // a listener left on the old one would never hear a press again
  }, [onLongPress !== undefined, at.atlas, at.basemap, at.glyphs, at.sprite, at.assets]);
}

export function useMapPoint({ map, longPress }: WebMapRefs, onMapPoint: MapProps["onMapPoint"],
                            onPressGauge?: MapProps["onPressGauge"]) {
  useEffect(() => {
    const m = map.current;
    if (!m || !onMapPoint) return;
    // the click a long press may leave behind is not also a tap
    const onTap = (e: maplibregl.MapMouseEvent) => {
      // (T317) nor is a tap on a boundary mark: the mark's layer took it (`useMarks`)
      // (T1194) nor on a gauge dot: it opens that gauge
      if (!longPress.current?.fired() && hitMark(m, e.point.x, e.point.y) === null
          && (!onPressGauge || hitGauge(m, e.point.x, e.point.y, e.lngLat) === null)) onMapPoint(e.lngLat.lat, e.lngLat.lng);
    };
    m.on("click", onTap);
    return () => { m.off("click", onTap); };
  }, [onMapPoint, onPressGauge]);
}

export function usePressFeature({ map, renderer, longPress }: WebMapRefs, onPressFeature: MapProps["onPressFeature"],
                                onError: MapProps["onError"], onPressObstacle?: MapProps["onPressObstacle"],
                                onPressNotFishing?: MapProps["onPressNotFishing"], onPressStart?: MapProps["onPressStart"],
                                onPressGauge?: MapProps["onPressGauge"]) {
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r || (!onPressFeature && !onPressObstacle && !onPressNotFishing && !onPressGauge)) return;
    const onClick = (e: maplibregl.MapMouseEvent) => {
      if (longPress.current?.fired()) return;       // the click a long press may leave behind is not a tap
      if (hitMark(m, e.point.x, e.point.y) !== null) return;   // (T317) a boundary mark's: it opens no water under it
      /**
       * A BOX, not a point.
       *
       * A river is a one-pixel line and a finger is about forty-four. Querying the exact
       * pixel means most taps land on nothing, and the ones that do land feel like luck —
       * which is what "hard to click things" is. 12 px each way is roughly a fingertip at
       * this density and still small enough that two rivers rarely both qualify.
       */
      /*
       * ONLY THE SECTION LAYERS, IN `TAP_GROUPS` ORDER (`MapRenderer.press`, shared with the native map).
       *
       * A label, the under-lake route (the topology's path through a lake, not water anybody fishes: a person aiming
       * at it means the LAKE) and the area layers name no section, so they are not asked — every caller turns the id
       * into a SECTION (`Number(id)`), and a park's `area_id` used to come back as NaN. Of a stream and
       * still water in the box the nearer one wins, the stream at the same distance (T1821, `pickSection`): a person
       * aiming at a creek inside a lake is on its line. The first argument is the group ("stream" or
       * "lake"), the same on both maps: a native feature does not say which style layer it came from.
       */
      const { lat, lng } = e.lngLat;
      // (T1194) a gauge dot first of all (Conditions tab): the finger means the dot, and no water under it opens
      if (onPressGauge) {
        const g = hitGauge(m, e.point.x, e.point.y, e.lngLat);
        if (g !== null) { onPressGauge(g); return; }
      }
      // (T173) a fish obstacle mark first: a tap on the mark is the mark's, and opens no water under it
      const { x, y } = e.point;
      void (async () => {
        const ob = onPressObstacle ? await r.pressObstacle(x, y) : null;
        if (ob) { onPressObstacle!(ob); return; }
        // (T2192) far out an arrow is the way in to its river
        const sign = onPressFeature ? hitSign(m, x, y) : null;
        if (sign) { m.easeTo({ center: [sign.lon, sign.lat], zoom: sign.zoom }); return; }
        // (T200) a stocked lake's badge is its lake, however small the lake is drawn; a badge with a number zooms in to where it parts
        const st = onPressFeature ? hitStocked(m, x, y) : null;
        if (st && "clusterId" in st) { await openStockedGroup(m, st); return; }
        if (st) { onPressStart?.("lake", st.sid, st.lat, st.lon); onPressFeature!("lake", st.sid, st.lat, st.lon); return; }
        const hit = onPressFeature ? await r.press(x, y) : null;
        // WHERE ON THE FEATURE, not just which feature. A river is hundreds of kilometres
        // long and the answer to "how does this spot reach the gauge" starts at the point
        // under the finger — without it the route panel can mark the station and nothing
        // else. The coordinate is snapped to nothing: it is where the person tapped.
        // (T716) the tap's first word, then the press — one turn here: a browser's click is not held back for a double tap
        if (hit) { onPressStart?.(hit.layer, hit.id, lat, lng); onPressFeature!(hit.layer, hit.id, lat, lng); return; }
        // (T292) no water under the tap: a sewage lagoon / tailings pond / dump says what it is
        const nf = onPressNotFishing ? await r.pressNotFishing(x, y) : null;
        if (nf) onPressNotFishing!(nf.kind);
      })().catch((err: unknown) => onError?.(err instanceof Error ? err : new Error(String(err))));
    };
    m.on("click", onClick);
    return () => { m.off("click", onClick); };
  }, [onPressFeature, onPressObstacle, onPressNotFishing, onPressStart, onPressGauge]);
}

/*
 * (owner 2026-11-04: "on webapp on a computer could we make it so clickable items change the cursor? like the map
 * streams") THE POINTER OVER WHAT A CLICK WOULD OPEN: a mouse resting on a boundary mark, a spot, a titled pin, an
 * obstacle, a water, or a not-fishing site shows the hand; anywhere else the map's own grab. Asked through
 * THE SAME hit tests the clicks above ask (`hitMark`, `MapRenderer.press*`), so the hand never promises a
 * click that does nothing. Once per frame at most, never while the map moves or a button is held (a drag), and a
 * slower answer than the next move is dropped. A failed ask goes to `onError`, as a click's does.
 */
export function useHoverCursor({ map, renderer }: WebMapRefs, on: {
  feature: boolean; obstacle: boolean; notFishing: boolean; mark: boolean; gauge?: boolean },
                               onError: MapProps["onError"]) {
  const key = `${on.feature}${on.obstacle}${on.notFishing}${on.mark}${!!on.gauge}`;
  useEffect(() => {
    const m = map.current, r = renderer.current;
    if (!m || !r) return;
    const canvas = m.getCanvasContainer();
    let frame = 0, asked = 0;
    const set = (hand: boolean) => { canvas.style.cursor = hand ? "pointer" : ""; };
    const ask = async (x: number, y: number, lat: number, lng: number): Promise<boolean> => {
      if (on.mark && hitMark(m, x, y) !== null) return true;
      if (on.gauge && hitGauge(m, x, y, { lat, lng }) !== null) return true;
      if (m.getLayer(PIN_ICON) && m.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: [PIN_ICON] })
        .some((g) => typeof g.properties?.title === "string" && g.properties.title)) return true;
      if (on.obstacle && await r.pressObstacle(x, y)) return true;
      if (on.feature && (hitSign(m, x, y) !== null || hitStocked(m, x, y) !== null || await r.press(x, y))) return true;
      return !!(on.notFishing && await r.pressNotFishing(x, y));
    };
    const move = (e: maplibregl.MapMouseEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (m.isMoving() || (e.originalEvent as MouseEvent).buttons) return;
        const n = ++asked;
        ask(e.point.x, e.point.y, e.lngLat.lat, e.lngLat.lng)
          .then((hand) => { if (n === asked) set(hand); })
          .catch((err: unknown) => onError?.(err instanceof Error ? err : new Error(String(err))));
      });
    };
    const out = () => { asked++; set(false); };
    m.on("mousemove", move); m.on("mouseout", out); m.on("movestart", out);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      m.off("mousemove", move); m.off("mouseout", out); m.off("movestart", out);
      set(false);
    };
  }, [key, map.current]);
}
