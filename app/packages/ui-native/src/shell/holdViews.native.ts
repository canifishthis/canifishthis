/** (T508) A phone holds every view of a water opened over the map until it is drawn whole — `holdViews.d.ts`. */
import type { WaterView } from "@app/core";
export function holdsView(_view: WaterView): boolean {
  return true;
}
