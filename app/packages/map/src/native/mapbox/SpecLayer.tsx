/**
 * (T1155) A STYLE-SPEC LAYER AS THE MAPBOX BINDING TAKES IT. The shell hands its runtime layers (the location dot, the
 * pin, the spots', the marks', the closed-area circles', the Info card's) as style-spec objects — `{ id, type, paint,
 * layout, filter, minzoom, maxzoom }` — which MapLibre's binding takes as they are. `@rnmapbox/maps` has one element per
 * layer type and one `style` prop holding paint and layout together in camelCase (`circle-color` → `circleColor`, the
 * binding's own key table, `styleMap.ts`); the values (expressions included) are the spec's, unchanged. MapLibre's
 * `beforeId` (draw under that layer) is Mapbox's `belowLayerID`. The source is the enclosing source element's.
 */
import { useEffect } from "react";
import { CircleLayer, FillLayer, LineLayer, SymbolLayer } from "@rnmapbox/maps";
import { reportFailure } from "@app/core";

type Json = Record<string, unknown>;
/** A style-spec layer as the shell writes one (the source is the element's parent). */
export interface Spec { id: string; type: string; paint?: Json; layout?: Json; filter?: unknown; minzoom?: number; maxzoom?: number;
                        "source-layer"?: string }

const ELEMENT = { fill: FillLayer, line: LineLayer, circle: CircleLayer, symbol: SymbolLayer } as const;

const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** A layer's paint and layout as the binding's one `style` object. */
export function specStyle(paint: Json | undefined, layout: Json | undefined): Json {
  return Object.fromEntries([...Object.entries(layout ?? {}), ...Object.entries(paint ?? {})].map(([k, v]) => [camel(k), v]));
}

export function SpecLayer({ spec, below, sourceID }: { spec: Spec; below?: string; sourceID?: string }) {
  const El = (ELEMENT as Record<string, typeof CircleLayer | undefined>)[spec.type];
  // a layer type the shell does not hand today: said once, never drawn as something else
  useEffect(() => {
    if (!El) reportFailure(new Error(`map: the Mapbox engine draws no runtime "${spec.type}" layer (${spec.id})`));
  }, [El, spec.type, spec.id]);
  if (!El) return null;
  return (
    <El id={spec.id} sourceID={sourceID} sourceLayerID={spec["source-layer"]} filter={spec.filter as never}
        minZoomLevel={spec.minzoom} maxZoomLevel={spec.maxzoom} belowLayerID={below}
        style={specStyle(spec.paint, spec.layout) as never} />
  );
}
