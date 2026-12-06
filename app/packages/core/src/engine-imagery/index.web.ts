/** (T1411) The web map's imagery (MapLibre GL JS): Esri World Imagery. Read through `./index` (`index.d.ts`). */
import type { ImageryProvider } from "../imagery";
import { ESRI } from "../imagery-providers";

export const ENGINE_IMAGERY: ImageryProvider = ESRI;
