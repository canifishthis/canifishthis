/**
 * (T1155) THE ADOPTED LABEL LAYERS, Mapbox's half of the label hold (`../labelHold.tsx` keeps the store), as
 * `../maplibre/HeldLabels.tsx` is MapLibre's. The binding's `SymbolLayer` with `existing` takes over the style's own layer
 * of that id and sets only what it is given — here `visibility` (`layout`, the binding's `style`), nothing else. Each sits
 * under its own source element (also `existing`), which hands it its id.
 */
import { useSyncExternalStore } from "react";
import { SymbolLayer } from "@rnmapbox/maps";
import type { HeldLayer } from "../../label-hold";
import type { HoldStore } from "../labelHold";

/** The adopted label layers of one source: the style's own visibility, or none while the hold is on. */
export function HeldLabels({ store, ids, now, sourceID }:
    { store: HoldStore; ids: readonly string[]; now: readonly HeldLayer[]; sourceID?: string }) {
  const held = useSyncExternalStore(store.subscribe, store.held, store.held);
  return (
    <>
      {ids.map((id) => {
        const base = now.find((l) => l.id === id)?.visibility ?? "none";
        return <SymbolLayer key={id} id={id} existing sourceID={sourceID} style={{ visibility: held ? "none" : base }} />;
      })}
    </>
  );
}
