/**
 * THE WEB'S `<Map/>` (T1433): the platform switch is this FILE (AGENTS 34a), typed with its phone twin by `./Map.d.ts`;
 * the bundler picks `Map.web.tsx` or `Map.native.tsx`. The web map itself, MapLibre GL JS over PMTiles, is `web/`.
 * (T1324 scratch) `?tv=<id>` on the page's address names a tile-size look variant (`look-variant.ts`); `?tb=` its folder.
 */
import { createElement } from "react";
import { Map as WebMap } from "./web/WebMap";
import { lookVariantFor, setLookVariant, useLooked } from "./look-variant";
import type { MapProps } from "./map-props";

if (typeof window !== "undefined") {
  const q = new URLSearchParams(window.location.search);
  const tv = q.get("tv");
  if (tv) setLookVariant(lookVariantFor(tv, q.get("tb") ?? "http://localhost:39319/"));
}

export const Map = (p: MapProps) => createElement(WebMap, { ...p, at: useLooked(p.at) });
