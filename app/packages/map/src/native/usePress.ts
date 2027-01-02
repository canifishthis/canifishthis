/**
 * A PRESS ON THE PHONE MAP (`PhoneMap.tsx`): the tap (`onPress`, the binding's click), (T716) its lift (`onTapUp`: what
 * the tap would open, said at once) and the long press. One order for both: a spot, (T1332) an info cluster, (T317) a
 * boundary mark, (T1194) a gauge, (T621) a titled pin, (T173) a fish obstacle mark, the water, (T292) a not-fishing place.
 *
 * READ THE EVENT BEFORE ANY await: React Native recycles it, and `nativeEvent` is null afterwards (N1 §3).
 */
import { useCallback, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { SPOT_PIN, spotUnder, type SpotMarker, now as clockNow } from "@app/core";
import type { MapRenderer } from "../contract";
import { queryGauge, type GaugeFeature } from "../gauge-hit";
import { CLUSTER_TAP, INFO_CLUSTER_LAYERS, clusterTap } from "../info-marks";
import type { MapProps } from "../map-props";
import { cameraMs } from "../motion";
import { MARK_LABEL, MARK_RING, PIN_DOT, markBox, markHit, titledPin } from "../point-marks";
import { tapBox, tapRing } from "../sections";
import { pressSpot, spotDrawnUnder } from "../spots";
import type { Live } from "./live";
import { CHART_LAYER_IDS, CHART_SOURCE } from "../chart-marks";
import { SIGN_FAR, signTap } from "../conditions-marks";
import { STOCKED_GROUP_SOURCE, STOCKED_LAYER_IDS, markTaps, stockedGroupZoom, stockedHit } from "../stocked-marks";
import { SPOT_FACE, SPOT_TEXT } from "./spot-marks";
import type { ClusterSource, MapRefs, PressEvent } from "./mapbox/types";
import { liftFor, type Lift, type LiftAnswer } from "./tapLift";

/** What a tap's hit test answers (`MapRenderer.press`). */
type PressHit = { layer: string; id: number };

export function usePress(live: Live, p: {
  map: MapRefs["map"];
  renderer: MapRenderer;
  report: (e: unknown) => void;
  /** (T145) the spot marks drawn, and the zoom they were placed at: what a tap is checked against (`spotUnder`) */
  spotsAt: MutableRefObject<{ marks: readonly SpotMarker[]; zoom: number }>;
  spotsNow: MutableRefObject<MapProps["spots"]>;
  infoMarked: MutableRefObject<boolean>;
  numberSource: MutableRefObject<ClusterSource | null>;
  accessSource: MutableRefObject<ClusterSource | null>;
  marksNow: MutableRefObject<MapProps["marks"]>;
  pressMarkNow: MutableRefObject<MapProps["onPressMark"]>;
  pinsNow: MutableRefObject<MapProps["pins"]>;
  /** (T2192) the Conditions map has arrows now */
  signsNow: MutableRefObject<boolean>;
  /** (T200) the stocked lakes marked now */
  stockedNow: MutableRefObject<MapProps["stocked"]>;
  /** (T2125) or the lakes with a depth chart, and their source: never both */
  chartsNow: MutableRefObject<MapProps["charts"]>;
  chartsSource: MutableRefObject<ClusterSource | null>;
  /** (T200) their groups' source far out: the zoom a tapped one parts at */
  stockedSource: MutableRefObject<ClusterSource | null>;
  setCallout: Dispatch<SetStateAction<{ title: string; x: number; y: number } | null>>;
}) {
  const { map: mapRef, renderer, report, spotsAt, spotsNow, infoMarked, numberSource, accessSource, marksNow, pressMarkNow,
          pinsNow, signsNow, stockedNow, stockedSource, chartsNow, chartsSource, setCallout } = p;
  /** (T1194) The gauge under a press: its station, or null. A failed query is reported and says none (the host's tap goes on). */
  const pressGaugeAt = useCallback(async (x: number, y: number, lon: number, lat: number): Promise<string | null> => {
    const m = mapRef.current;
    if (!m) return null;
    return queryGauge((box, layer) => m.queryRenderedFeatures(box, { layers: [layer] })
      .catch((e: unknown) => { report(e); return []; }) as Promise<readonly GaugeFeature[]>, x, y, [lon, lat], !!signsNow.current);
  }, [report]);
  /**
   * (T1427) THE SPOT UNDER A TAP: the dot the map drew there (its face or its count / P, in the 44 px box), else the marks'
   * own 44 px measure (`spotUnder`). Asked only while there are marks; a failed query is reported and the measure answers.
   */
  const pressSpotAt = useCallback(async (x: number, y: number, lon: number, lat: number): Promise<SpotMarker | null> => {
    const { marks, zoom } = spotsAt.current;
    if (marks.length === 0) return null;
    const drawn = await mapRef.current?.queryRenderedFeatures(tapRing(x, y, SPOT_PIN.hit / 2), { layers: [SPOT_FACE, SPOT_TEXT] })
      .catch((e: unknown) => { report(e); return []; }) ?? [];
    // the marks NOW: a settle during the query may have regrouped them (the drawn keys are the source's latest)
    return spotDrawnUnder(drawn, spotsAt.current.marks) ?? spotUnder(marks, lat, lon, zoom);
  }, [report]);
  /** (T200) The stocked lake or the group whose mark the map drew under a press, or null (no marks: nothing is asked). */
  const pressStockedAt = useCallback(async (x: number, y: number, lon: number, lat: number) => {
    if (!stockedNow.current?.length && !chartsNow.current?.length) return null;
    for (const layers of markTaps(stockedNow.current?.length ? STOCKED_LAYER_IDS : CHART_LAYER_IDS)) {
      const hit = stockedHit(await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers })
        .catch((e: unknown) => { report(e); return []; }) ?? [], { lat, lon });
      if (hit) return hit;
    }
    return null;
  }, [report]);
  /** (T2192) Where the far arrow under a press takes the map, or null (no arrows: nothing is asked). */
  const pressSignAt = useCallback(async (x: number, y: number) => (signsNow.current
    ? signTap(await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [SIGN_FAR] }).catch((e: unknown) => { report(e); return []; }) ?? []) : null), [report]);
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
    // `spotUnder` at the zoom they were placed at, and the press is `pressSpot`; (T1427) the dot DRAWN under the finger is
    // asked first (`pressSpotAt`): a camera not yet at rest since a zoom left the measure's zoom stale and the dot untappable
    const spotHit = await pressSpotAt(x, y, lon, lat);
    if (spotHit) {
      const sp = spotsNow.current;
      if (sp) pressSpot(spotHit, sp, (c, o) => renderer.easeTo(c, o));
      return;
    }
    // (T1332, owner 2026-11-30 C) A TAP ON AN INFO CLUSTER zooms in to where it splits (the source's own expansion zoom), and
    // is nothing else's. The phone's query names no layer, so each cluster layer is asked with its own source
    if (infoMarked.current && live.rendered.current) {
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
    if (!early && marksNow.current?.length && live.rendered.current) {
      const hit = markHit(await mapRef.current?.queryRenderedFeatures(markBox(x, y), { layers: [MARK_RING, MARK_LABEL] })
        .catch((e: unknown) => { report(e); return []; }) ?? []);   // (T368, Q2) the tap falls through; the host reports it
      if (hit !== null) { pressMarkNow.current?.(hit); return; }
    }
    // (T1194) a gauge dot's 44 px box (the shared `queryGauge`, as the web's), asked before the water and every
    // other query below; the tap opens that gauge and nothing else. It is asked here, after the lift's answer: the lift
    // (`onTapUp`) leaves a gauge tap undecided (`early` null), so the click is the one that opens it
    if (!early && live.cb.current.onPressGauge && live.rendered.current) {
      const g = await pressGaugeAt(x, y, lon, lat);
      if (g !== null) { live.cb.current.onPressGauge(g); return; }
    }
    // (T621, G19) a titled pin says its words on a tap, as the web's popup does; any other tap puts them away
    setCallout(null);
    if (pinsNow.current?.some((p) => p.title) && live.rendered.current) {
      const p = titledPin(await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [PIN_DOT] })
        .catch((e: unknown) => { report(e); return []; }) ?? [], pinsNow.current);
      if (p) setCallout({ title: p.title, x, y });
    }
    live.cb.current.onMapPoint?.(lat, lon);
    const press = live.cb.current.onPressFeature, obstacle = live.cb.current.onPressObstacle;
    const notFishing = live.cb.current.onPressNotFishing;
    if ((!press && !obstacle && !notFishing) || !live.rendered.current) return;       // no renderer to query yet (see `rendered`)
    try {
      // (T173) a fish obstacle mark first: a tap on the mark is the mark's, and opens no water under it
      const ob = !early && obstacle ? await renderer.pressObstacle(x, y) : null;
      if (ob) { obstacle!(ob); return; }
      // (T2192) far out an arrow is the way in to its river
      const sign = !early && press ? await pressSignAt(x, y) : null;
      if (sign) { renderer.easeTo(sign, { duration: cameraMs(300) }); return; }
      // (T200) a stocked lake's badge is its lake, however small the lake is drawn; the lift leaves it to this click.
      // A badge with a number zooms in to where it parts
      const st = !early && press ? await pressStockedAt(x, y, lon, lat) : null;
      if (st && "clusterId" in st) {
        // (W46) no handle on the source that drew it: said, never a tap that quietly does nothing
        const [group, id] = stockedNow.current?.length ? [stockedSource.current, STOCKED_GROUP_SOURCE] : [chartsSource.current, CHART_SOURCE];
        if (!group) { report(new Error(`stocked lakes: no handle on the tapped group's source ${id}`)); return; }
        renderer.easeTo({ lon: st.lon, lat: st.lat, zoom: stockedGroupZoom(await group.getClusterExpansionZoom(st.clusterId)) }, { duration: cameraMs(300) });
        return;
      }
      if (st) { press!("lake", st.sid, st.lat, st.lon); return; }
      const hit = early ? early.hit : press ? await renderer.press(x, y) : null;
      if (probe.__openProbe) console.log(`[tap] ${JSON.stringify({ x, y, hit })}`);   // (T478) beside the [target] line
      if (hit) { press!(hit.layer, hit.id, lat, lon); return; }
      // (T292) no water under the tap: a sewage lagoon / tailings pond / dump says what it is
      const nf = notFishing ? await renderer.pressNotFishing(x, y) : null;
      if (nf) notFishing!(nf.kind);
    } catch (err) { report(err); }
  }, [report, renderer, pressGaugeAt, pressSpotAt, pressSignAt, pressStockedAt]);

  /**
   * (T716) A TAP'S LIFT at (x, y) dp (`useStillTap`): what the tap would open, said at once
   * (`onPressStart`) — the click (`onPress`) comes once a double tap is ruled out, 300 ms after the finger went down. The
   * same precedence as the click: a spot, a boundary mark or a fish obstacle mark under the finger is theirs, and no
   * water is said. A failed query is reported and says nothing (the click still asks for itself).
   */
  const onTapUp = useCallback((x: number, y: number) => {
    const start = live.cb.current.onPressStart;
    if (!start || !live.cb.current.onPressFeature || !live.rendered.current) return;
    if (infoMarked.current) return;    // (T1332) a mark or a cluster of the Info card may be under it: the click's to tell
    const ask = async (): Promise<LiftAnswer<PressHit> | null> => {
      try {
        const at = await mapRef.current?.unproject([x, y]);
        if (!at) return null;
        const [lon, lat] = at as [number, number];
        if (marksNow.current?.length) {
          const mk = markHit(await mapRef.current?.queryRenderedFeatures(markBox(x, y), { layers: [MARK_RING, MARK_LABEL] })
            .catch((err: unknown) => { report(err); return []; }) ?? []);
          if (mk !== null) return null;
        }
        // the three asked together: the cue waits on one round trip, not two. (T1194) a gauge under the finger (its pill, or its dot's
        // 44 px box) is the gauge's: no water is said, the click opens the gauge
        // (T1427) and the spot dot DRAWN there, as the click asks (`pressSpotAt`): the marks' own measure alone misses one
        // after a zoom with no rest, and the lift would cue the water under a spot
        const [sp, g, ob, sign, st, hit] = await Promise.all([pressSpotAt(x, y, lon, lat),
                                                live.cb.current.onPressGauge ? pressGaugeAt(x, y, lon, lat) : null,
                                                live.cb.current.onPressObstacle ? renderer.pressObstacle(x, y) : null, pressSignAt(x, y), pressStockedAt(x, y, lon, lat), renderer.press(x, y)]);
        if (sp !== null || g !== null || ob || sign || st) return null;
        if (hit) start(hit.layer, hit.id, lat, lon);
        return { hit };
      } catch (err) { report(err); return null; }
    };
    // (T716) the click of this same tap reads this answer (`liftFor`) instead of asking again
    lift.current = { x, y, at: clockNow(), answer: ask() };
  }, [report, renderer, pressGaugeAt, pressSpotAt, pressSignAt, pressStockedAt]);

  /**
   * A LONG PRESS (owner 2026-10-21): the SDK's own (`onLongPress`), decided by its gesture detector beside its pan and pinch, so
   * it cannot fight them; the tap it replaces is not reported. Only where the place under the finger is.
   */
  const onLongPressed = useCallback((e: PressEvent) => {
    const ne = e.nativeEvent;          // before anything else, as with a press: React Native recycles the event
    if (!ne) return;
    const [lon, lat] = ne.lngLat;
    live.cb.current.onLongPress?.(lat, lon);
  }, []);

  /** a new touch: the last tap's lift is over, clicked or not (a zoom since may have put another water under that point) */
  const onTouchDown = useCallback(() => { lift.current = null; }, []);

  return { onPress, onTapUp, onTouchDown, onLongPressed };
}
