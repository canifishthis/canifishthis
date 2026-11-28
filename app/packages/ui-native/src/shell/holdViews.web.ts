/**
 * (T508) The web holds the Regulations view only: a web map is built once it is seen (`@app/map` `firstSeen`), so the
 * Conditions and Map views' maps could never draw in a held pane — `holdViews.d.ts`. The phone twin is
 * holdViews.native.ts.
 */
import type { WaterView } from "@app/core";
export function holdsView(view: WaterView): boolean {
  return view === "regs";
}
