/** (T1411) MapLibre's imagery (the web map and a MapLibre phone build): Esri World Imagery. Read through `./index.ts`. */
import type { ImageryProvider } from "../imagery";
import { ESRI } from "../imagery-providers";

export const ENGINE_IMAGERY: ImageryProvider = ESRI;
