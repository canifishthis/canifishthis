/**
 * (T1155) MAPBOX AS THE PHONE MAP'S ENGINE (`@rnmapbox/maps` 10.3.19, Maps SDK 11.33.0; a trial: deps.md): what
 * `../engine.ts` hands the shell (`../../Map.native.tsx`), in a build made with EXPO_PUBLIC_MAP_ENGINE=mapbox (Metro
 * sends `../engine.ts`'s `./maplibre` here: `apps/mobile/map-engine.js`). Nothing else imports this folder.
 * `./setup` runs first: telemetry off and the token set before any map mounts.
 * Each export is `@public` for knip: no file imports this one (Metro's resolver reaches it), so its exports are the
 * contract `../engine.ts` re-exports, read by the shell in a Mapbox build.
 */
import "./setup";
import type { EngineCredits } from "../../chrome";
/** @public */
export { mapboxTiles as engineTiles } from "./tiles";
/** @public */
export { engineLog } from "./log";
/** @public */
export { useEngineRefs } from "./handle";
/** @public */
export { EngineView } from "./View";
/**
 * (T1431) Mapbox draws its logo (required) and its own (i) credit button (the only one that may fold the credits away)
 * @public
 */
export const engineCredits: EngineCredits = { logo: true, sdkButton: true };
/** @public */
export { mapboxDialect as engineDialect } from "./dialect";
