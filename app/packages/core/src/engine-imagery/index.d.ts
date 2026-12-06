/**
 * (T1411, T1433) THE IMAGERY PROVIDER OF THIS PLATFORM'S MAP ENGINE, split by file (AGENTS 34a): the web map (MapLibre GL
 * JS) draws Esri's (`index.web.ts`), the phone map (Mapbox) Mapbox's (`index.native.ts`). The bundler picks one; vitest
 * reads the web file (vitest.config.ts `extensions`). Nothing else imports this folder's files.
 */
import type { ImageryProvider } from "../imagery";

export declare const ENGINE_IMAGERY: ImageryProvider;
