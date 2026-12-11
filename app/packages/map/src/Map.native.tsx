/**
 * THE PHONE'S `<Map/>` (T1433): the platform switch is this FILE (AGENTS 34a), typed with its web twin by `./Map.d.ts`;
 * the bundler picks `Map.native.tsx` or `Map.web.tsx`. The phone map itself, Mapbox through `@rnmapbox/maps`, is `native/`.
 *
 * (T1386) Mapbox bills a monthly user for VIEWING a map, so the owner's switch (`./guard`) decides whether a Mapbox view is
 * made at all: held, `MapHeldNotice` stands in and no view exists. Before the first answer (a new install with none kept) it
 * draws nothing for a moment, so a map the owner has already closed is never opened and then taken away.
 */
import { useEffect } from "react";
import { Map as PhoneMap } from "./native/PhoneMap";
import { MapHeldNotice } from "./native/MapHeldNotice";
import { useMapGuard } from "./guard";
import type { MapProps } from "./map-props";

export function Map(props: MapProps) {
  const { view, settled, drew } = useMapGuard();
  const draws = settled && view.map;
  useEffect(() => { if (draws) drew(); }, [draws, drew]);
  if (!settled) return null;
  if (!view.map && view.held) return <MapHeldNotice held={view.held} />;
  return <PhoneMap {...props} />;
}
