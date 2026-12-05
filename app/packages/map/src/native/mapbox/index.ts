/**
 * (T1155) MAPBOX AS THE PHONE MAP'S ENGINE (`@rnmapbox/maps` 10.3.19, Maps SDK 11.33.0; a trial: deps.md): what
 * `../engine.ts` hands the shell (`../../Map.native.tsx`) in every phone build (T1433). Nothing else imports this folder.
 * `./setup` runs first: telemetry off before any map mounts.
 */
import "./setup";
import type { EngineCredits } from "../../chrome";
export { mapboxTiles as engineTiles } from "./tiles";
export { engineLog } from "./log";
export { useEngineRefs } from "./handle";
export { EngineView } from "./View";
/** (T1431) Mapbox draws its logo (required) and its own (i) credit button (the only one that may fold the credits away) */
export const engineCredits: EngineCredits = { logo: true, sdkButton: true };
export { mapboxDialect as engineDialect } from "./dialect";
