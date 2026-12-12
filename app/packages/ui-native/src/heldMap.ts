/**
 * (T1386) THE OWNER'S MAPBOX SWITCH, as the screens around a phone map read it: while the map is held (`@app/map` `useMapGuard`)
 * the paused card stands where the map would be (`PausedMap`: step 3 "paused" for everyone, step 2 "closed" for an install with
 * none) and the Key and fish buttons are hidden. null: the map is drawn (or its first answer is not in yet).
 */
import { useMapGuard } from "@app/map";
import type { PausedStep } from "@app/core";

export function useHeldStep(): PausedStep | null {
  const { view, settled } = useMapGuard();
  return settled && !view.map && view.held ? (view.held === "closed" ? 2 : 3) : null;
}
