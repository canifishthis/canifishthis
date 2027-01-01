/**
 * (T2172) A WATER'S INSECT HATCHES, as data: core's list for the water, for a river the list of its spring (the air at the river's own middle point,
 * `WaterSource.waterPoint`, and the heights the release's facts give). A lake, a source with no geometry, and a river whose point is not known read
 * nothing more: a river is then told with the one list for all rivers, and the page says so. A failed point read is a failed `useAsync`, reported there.
 */
import { hatchesOf, springOf, type Hatches, type StreamHeights } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import { useMemo } from "react";
import { useAsync, type Async } from "./async";

export function useHatches(source: Pick<WaterSource, "waterPoint">, w: { item: ItemId | null; kind: string | null; stream: StreamHeights | null },
                           /** a new number asks again (`useAskAgain`) */ retry = 0): Async<Hatches | null> {
  const asks = w.kind === "stream" && w.item !== null && w.stream !== null && !!source.waterPoint;
  const point = useAsync(async () => (asks ? source.waterPoint!(w.item!) : null), `hatch-point:${asks ? w.item : ""}${retry ? `#${retry}` : ""}`, asks);
  const at = point.value ?? null, named = w.item !== null;
  const value = useMemo(() => (named ? hatchesOf({ kind: w.kind, item: w.item, spring: w.kind === "stream" ? springOf(at, w.stream) : null }) : null),
                        [named, w.kind, w.item, at, w.stream]);
  if (asks && point.state !== "ready") return point as Async<never>;
  return { state: "ready", value, error: null } as Async<Hatches | null>;
}
