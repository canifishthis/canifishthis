/**
 * (T1154) MAPLIBRE NATIVE AS THE PHONE MAP'S ENGINE (`@maplibre/maplibre-react-native` 11.5.0, patched: deps.md): what
 * `../engine.ts` hands the shell (`../../Map.native.tsx`). Nothing else imports this folder.
 */
import type { EngineCredits } from "../../chrome";
export { maplibreTiles as engineTiles } from "./tiles";
export { engineLog } from "./log";
export { useEngineRefs } from "./handle";
export { EngineView } from "./View";
/** (T1431) MapLibre Native draws no logo and no credit button of its own: the © is the shell's */
export const engineCredits: EngineCredits = { logo: false, sdkButton: false };
export { maplibreDialect as engineDialect } from "./dialect";
