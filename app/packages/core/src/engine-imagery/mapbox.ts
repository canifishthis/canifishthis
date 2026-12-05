/**
 * (T1411) A Mapbox phone build's imagery: Mapbox Satellite. Metro sends `./index.ts`'s `./maplibre` here in a phone bundle
 * made with EXPO_PUBLIC_MAP_ENGINE=mapbox (`apps/mobile/map-engine.js`); no file imports it, so its export is `@public`.
 */
import type { ImageryProvider } from "../imagery";
import { MAPBOX } from "../imagery-providers";

/** @public */
export const ENGINE_IMAGERY: ImageryProvider = MAPBOX;
