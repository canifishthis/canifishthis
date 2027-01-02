/**
 * THE PHONE MAP'S MARKS AS SOURCE DATA (`PhoneMap.tsx`): (T316) the spots, (T317) the boundary marks, the marker and pins,
 * (T812) the closed-area circles — GeoJSON layers handed to the binding (`mapbox/View.tsx`), no view annotation.
 * Each keyed on its content: a caller's new-but-equal objects hand the binding nothing new.
 */
import { useEffect, useMemo, type MutableRefObject } from "react";
import { spotMarkers, spotsInView, type SpotMarker } from "@app/core";
import type { MapChrome } from "../map-props";
import type { MapProps } from "../map-props";
import type { MarkLabelAnchor } from "../marks";
import { marksData, marksLayers, pinDotLayer, pinsData } from "../point-marks";
import { closedAreasData, salmonCircleLayers } from "../salmon-circles";
import { spotsKey } from "../spots";
import { chartData, chartLayers } from "../chart-marks";
import { stockedData, stockedGroupData, stockedGroupLayers, stockedLayers } from "../stocked-marks";
import { dropData, dropLayers, signData, signLayers, warmthData, warmthLayers } from "../conditions-marks";
import { panProbe } from "./panProbe";
import { spotsData, spotsLayers } from "./spot-marks";

const EMPTY_FC_OBJ = { type: "FeatureCollection" as const, features: [] as unknown[] };

export function useMapMarks(p: Pick<MapProps, "spots" | "marks" | "marker" | "pins" | "salmon" | "stocked" | "charts" | "conditions" | "closedParts" | "status" | "modes" | "theme"> & {
  spotsAt: MutableRefObject<{ marks: readonly SpotMarker[]; zoom: number }>;
  scaleAt: { lat: number; zoom: number };
  seenAt: { lon: number; lat: number; zoom: number; width: number; height: number };
  labelAt: { key: string; at: readonly (MarkLabelAnchor | null)[] };
  furniture: MapChrome;
  markBoxName: string;
  /** what the other sources hand the binding, for the pan probe's redraw log (T499) */
  sent: { gaugeData: unknown; tracePinJson: unknown; traceLines: unknown; copyData: unknown; meJson: unknown; images: unknown;
          shown: unknown };
}) {
  const { spots, marks, marker, pins, salmon, stocked, charts, conditions, closedParts, status, modes, theme, spotsAt, scaleAt, seenAt, labelAt, furniture, markBoxName } = p;
  const { gaugeData, tracePinJson, traceLines, copyData, meJson, images, shown } = p.sent;
  const spotColours = spots?.colours;
  const spotColourKey = spotColours ? `${spotColours.mark}|${spotColours.ground}` : "";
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
  // (T812) the closed-area circles, Salmon view only; (T1801) the closed parts of lakes, Standard map only: the day's
  // (`salmon-circles.ts`), under the streams and the labels
  const circleJson = useMemo(() => closedAreasData({ salmon, parts: closedParts, status }, modes?.stream),
    [salmon?.facts, salmon?.day?.getTime(), salmon?.only, closedParts?.parts, status?.day?.getTime(), status?.only, modes?.stream]);  // eslint-disable-line react-hooks/exhaustive-deps
  const circleLook = useMemo(() => salmonCircleLayers(theme), [theme]);
  useEffect(() => { panProbe.src("salmon-circles"); }, [circleJson]);
  // (T200) the stocked lakes' badges, the Facts map's Stocked segment only
  const stockedJson = useMemo(() => stockedData(stocked, theme), [stocked, theme]);
  const stockedLook = useMemo(() => stockedLayers(), []);
  const stockedGroupJson = useMemo(() => stockedGroupData(stocked, theme), [stocked, theme]);
  const stockedGroupLook = useMemo(() => stockedGroupLayers(theme), [theme]);
  // (T2125) and the lakes with a depth chart, its Depth segment only
  const chartJson = useMemo(() => chartData(charts, theme), [charts, theme]);
  const chartLook = useMemo(() => chartLayers(theme), [theme]);
  useEffect(() => { panProbe.src("stocked"); }, [stockedJson, chartJson]);
  // (T2192) the Conditions map's arrows, temperature labels and drops
  const signs = conditions?.signs, temps = conditions?.temps, drops = conditions?.drops;
  const signJson = useMemo(() => signData(signs, theme), [signs, theme]), signLook = useMemo(() => signLayers(theme), [theme]);
  const warmthJson = useMemo(() => warmthData(temps, theme), [temps, theme]), warmthLook = useMemo(() => warmthLayers(theme), [theme]);
  const dropJson = useMemo(() => dropData(drops, theme), [drops, theme]), dropLook = useMemo(() => dropLayers(), []);
  useEffect(() => { panProbe.src("conditions"); }, [signJson, warmthJson, dropJson]);
  useEffect(() => { panProbe.src("marks"); }, [markJson]);
  useEffect(() => { panProbe.src("images"); }, [images]);
  useEffect(() => { panProbe.src("style"); }, [shown]);
  return { spotsSaid, spotJson, spotLook, markJson, markLook, pinJson, pinLook, circleJson, circleLook, stockedJson, stockedLook, stockedGroupJson, stockedGroupLook, chartJson, chartLook, signJson, signLook, warmthJson, warmthLook, dropJson, dropLook };
}
