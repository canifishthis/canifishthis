/**
 * THE PHONE MAP'S OWN SOURCES BESIDE THE ATLAS (`PhoneMap.tsx`), each handed to the binding by `mapbox/View.tsx`:
 *
 *   gauges        the feed's dots, to the style's own `gauges` source (a tick never swaps the style)
 *   (T831) route  the route map's pins (`trace-pins`) and its lines (`trace`), the lines copied out of the atlas
 *   (T1332) info  the info card's reach line, numbers and access marks, the last two clustered
 *
 * The lines are read through the app's file reader (`at.readRange`): `fetch` cannot read a range of an installed
 * `file://` archive, so a phone without one draws none and says so.
 */
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { nativeImageName } from "./images";
import { EMPTY_INFO, accessData, infoLayers, infoOverlay, type InfoCollection } from "../info-marks";
import type { MapProps } from "../map-props";
import { collectionBbox, traceOverlay, type TraceCollection } from "../trace-geometry";
import { EMPTY_TRACE, pinCollection } from "../trace-overlay";
import type { Live } from "./live";
import type { ClusterSource } from "./mapbox/types";
import { EMPTY_FC } from "./usePhoneStyle";

export function useAtlasOverlays(live: Live, p: Pick<MapProps, "at" | "theme" | "gauges" | "trace" | "info"> & {
  setTraceLines: Dispatch<SetStateAction<TraceCollection>>;
  report: (e: unknown) => void;
}) {
  const { at, theme, gauges, trace, info, setTraceLines, report } = p;
  const gaugeData = useMemo(() => JSON.parse(gauges ?? EMPTY_FC) as GeoJSON.FeatureCollection, [gauges]);
  // (T831) keyed on the pins' content: a caller hands a new `trace` object on every render (`DonorMap`)
  const tracePinKey = JSON.stringify(trace?.pins ?? []);
  const tracePinJson = useMemo(() => pinCollection(trace?.pins ?? []), [tracePinKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * (T831) THE ROUTE LINES, as the web's `useTrace`: copied out of the atlas when the routes change (`trace.key`) and at no
   * other time; the previous route goes the moment the subject changes. Read through the app's reader (`at.readRange`):
   * without one a phone draws none and says so — never a `fetch` of the installed file, which would read it whole.
   */
  const traceRead = at.readRange;
  useEffect(() => {
    let alive = true;
    live.traceBox.current = null;
    setTraceLines(EMPTY_TRACE);
    const routes = (trace?.routes ?? []).filter((r) => r.path.length > 0);
    if (!routes.length) return;
    if (!traceRead) {
      report(new Error("route map: no atlas reader on this phone (TileEndpoints.readRange), so no route lines are drawn"));
      return;
    }
    traceOverlay(at.atlas, routes, traceRead).then(({ fc }) => {
      if (!alive) return;
      live.traceBox.current = collectionBbox(fc);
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
  const infoLook = useMemo(() => infoLayers(theme, nativeImageName("", theme), info?.look), [theme, info?.look?.scale, info?.look?.labelsFrom]);  // eslint-disable-line react-hooks/exhaustive-deps
  // (owner 2026-11-30, C) the clustered sources' handles, and whether either holds a mark: a tap on a cluster zooms in
  const numberSource = useRef<ClusterSource | null>(null), accessSource = useRef<ClusterSource | null>(null);
  const infoMarked = useRef(false);
  infoMarked.current = infoAccess.features.length > 0 || infoLines.numbers.features.length > 0;
  return { gaugeData, tracePinJson, infoLines, infoAccess, infoLook, numberSource, accessSource, infoMarked };
}
