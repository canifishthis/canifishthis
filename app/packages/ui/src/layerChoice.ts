/**
 * THE LAYER CHOICE, KEPT (owner 2026-10-22: the Spots switch "persists like the other layer toggles"). The Shell's one
 * piece of layer state, read once from the app's own store and written back whole on every change, so a reload — or
 * the next launch — opens the maps the way the reader left them. What is stored, and what a stored value may restore
 * to, is `@app/core` (`saveLayers` / `restoreLayers`); the store is the platform's (`@app/data/spots` `openLayerStore`:
 * a file beside the spots on a phone, a browser key on the web).
 *
 * A write that fails is swallowed: this is a preference, and losing it costs a tap, where refusing the tap would cost
 * the map. (A spot is a record and its store says so; this is not one.)
 */
import { useCallback, useState } from "react";
import { LAYER_DEFAULTS, restoreLayers, saveLayers, type LayerChoice, type SpotPoint } from "@app/core";
import { spotLabel, type Spot } from "@app/data/spots";

/** Whole text, by one name: what a phone's file and a browser's key both are. */
export interface LayerStore {
  read(): string | null;
  write(text: string): void;
}

export function useLayerChoice(store?: LayerStore):
  readonly [LayerChoice, (change: (c: LayerChoice) => LayerChoice) => void] {
  const [choice, setChoice] = useState<LayerChoice>(() => {
    if (!store) return LAYER_DEFAULTS;
    try { return restoreLayers(store.read()); } catch { return LAYER_DEFAULTS; }
  });
  const set = useCallback((change: (c: LayerChoice) => LayerChoice) => {
    setChoice((c) => {
      const next = change(c);
      if (next !== c && store) { try { store.write(saveLayers(onto(restoreLayers(store.read()), c, next))); } catch { /* a preference: see above */ } }
      return next;
    });
  }, [store]);
  return [choice, set] as const;
}

/**
 * (T1703) ONE CHANGE, PUT ONTO WHAT IS STORED NOW: only the values this change moved (`was` to `next`) are written over `held`.
 * Another tab of the site may have written since this one read the store, and writing this tab's whole choice undid that.
 */
function onto<T>(held: T, was: T, next: T): T {
  if (Object.is(was, next)) return held;
  const fields = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (!fields(held) || !fields(was) || !fields(next)) return next;
  const out: Record<string, unknown> = { ...held };
  for (const k of new Set([...Object.keys(was), ...Object.keys(next)])) {
    if (k in next) out[k] = onto(held[k], was[k], next[k]);
    else delete out[k];
  }
  return out as T;
}

/**
 * THE SAVED SPOTS A MAP IS HANDED (owner 2026-10-22: "toggle our spots on and off in the layer menu"): every spot, at
 * its place, under the name its row in the Spots tab shows, by its id (T131: a tap on its pin opens it) — while the
 * Layers sheet's Spots switch is on (`layersVM(...).effective.pins.spots`); none while it is off. How each is drawn is
 * `@app/core` `spotMarkers` (grouped, named, selected) drawn by the map engine (`@app/map` `spot-marks`, T316), in the spot tokens.
 */
export function spotPins(spots: readonly Spot[], shown: boolean): readonly SpotPoint[] {
  if (!shown) return [];
  // (T310) a spot's parking is a second point (a P) that opens the same spot
  return spots.flatMap((s): SpotPoint[] => [
    { id: s.id, lat: s.lat, lon: s.lon, title: spotLabel(s) },
    ...(s.parking ? [{ id: s.id, lat: s.parking.lat, lon: s.parking.lon, title: spotLabel(s), parking: true as const }] : []),
  ]);
}
