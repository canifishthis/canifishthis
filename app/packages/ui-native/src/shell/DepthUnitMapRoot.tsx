/**
 * (T1403 item 4) Hands the Depth units setting (T1397, `@app/ui`) to the map, which draws the depth lines' numbers in that
 * one unit (`@app/map` `MapDepthUnitContext`). Inside `DepthUnitRoot`, around every screen that holds a map.
 */
import type { ReactNode } from "react";
import { useDepthUnit } from "@app/ui";
import { MapDepthUnitContext } from "@app/map";

export function DepthUnitMapRoot({ children }: { children?: ReactNode }) {
  return <MapDepthUnitContext.Provider value={useDepthUnit()}>{children}</MapDepthUnitContext.Provider>;
}
