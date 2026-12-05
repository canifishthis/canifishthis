/** (T1411, T1433) The phone map's imagery (Mapbox, every phone build): Mapbox Satellite. Read through `./index` (`index.d.ts`). */
import type { ImageryProvider } from "../imagery";
import { MAPBOX } from "../imagery-providers";

export const ENGINE_IMAGERY: ImageryProvider = MAPBOX;
