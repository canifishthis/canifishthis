/**
 * (T175) THE WATER'S OWN LINE, KEPT ON THE PHONE (`PhoneMap.tsx`) — as on the web (`../web/WebMap.tsx`, `../water-copy.ts`).
 * (T1742) With the water's box, the copy is read from the atlas file at once (`../water-read.ts`) and the camera never steps in.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { cameraMs } from "../motion";
import { COPY_UNTIL, copyIds, pieceGridZoom, probeZoom, zoomAround } from "../water-copy";
import { followWater } from "../water-read";
import { serverArchive } from "./serverTiles";
import { camProbe } from "./camProbe";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";
import type { nativeStyle } from "./style";
import { featureOfSection } from "../tile-keys";

export function useWaterCopyKeep(live: Live, p: Pick<MapProps, "at" | "highlight" | "water" | "waterLine"> & {
  copy: MapRefs["copy"];
  look: ReturnType<typeof nativeStyle>;
  renderer: MapRenderer;
  /** (T1742) the colouring engine's labels for the kept sections (`NativeColouring.water`) */
  labelWater: () => void;
  report: (e: unknown) => void;
}) {
  const { at, highlight, water, waterLine, copy: copyRef, look, renderer, labelWater, report } = p;
  /*
   * (T175) THE WATER'S OWN LINE, KEPT — as on the web (`../web/WebMap.tsx`, `../water-copy.ts`). Keyed on the water's ids and
   * the archive. After each settle's full render the map's own pick (`litFeatures`, the binding's
   * `querySourceFeatures`) is asked for the water's sections; what a zoom has the first time is kept, given the state
   * its atlas features hold (`getFeatureState`), and drawn from the copy source below the ceiling. With `waterLine`, while
   * no zoom has shown the water, the camera steps in about a point on it, never against the reader's own gesture.
   */
  const keep = useMemo(() => copyIds(highlight, water, waterLine?.sections),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids' text
    [(highlight ?? []).join(","), (water ?? []).join(","), (waterLine?.sections ?? []).join(",")]);
  const keepKey = keep.join(",");
  const [copyData, setCopyData] = useState(() => live.copy.current.collection());
  const lineAt = useRef(waterLine?.at ?? null);
  lineAt.current = waterLine?.at ?? null;
  const lineIds = useRef<ReadonlySet<number>>(new Set());
  lineIds.current = useMemo(() => new Set(copyIds(waterLine?.sections)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids' text
    [(waterLine?.sections ?? []).join(",")]);
  const clamps = useRef(false);
  const box = waterLine?.box ?? null, boxKey = box ? box.join(",") : "";
  clamps.current = waterLine != null && !box;
  const lookNow = useRef(look);
  lookNow.current = look;
  useEffect(() => {
    const c = live.copy.current;
    const had = c.ids.size > 0;
    if (c.reset(keep, at.atlas) && had) {
      setCopyData(c.collection());
      void copyRef.current?.removeFeatureState().catch(report);
      live.copyTouched.current = false;
    }
    let rounds = 0, alive = true, busy = false, steps = false;
    live.copyStale.current = true;
    // (T399) EACH SECTION'S OWN CEILING (`copy_until`, read by the copy layers' filter): the zoom it was kept at, or
    // the view's floor for its layer (the Conditions view's z9 for streams). Data only: no style swap mid-flight.
    const floorOf = (id: string) =>
      ((lookNow.current.style.layers as { id: string; minzoom?: number }[]).find((l) => l.id === id)?.minzoom) ?? 0;
    /** What the atlas features hold now goes on the copy first (later writes are mirrored as they are made); then it is drawn. */
    const dress = async (ids: readonly number[]) => {
      for (const id of ids) {
        const key = featureOfSection(id);               // (T1446) the handle's atlas feature: its key
        const held = key === null ? null
          : await live.atlas.current?.getFeatureState({ id: key, sourceLayer: c.layerOf(id)! }).catch(() => null);
        if (!alive) return;
        const st = c.fresh(id, (held ?? {}) as Record<string, unknown>);
        if (st) void copyRef.current?.setFeatureState({ id }, st as never).catch(report);
      }
      setCopyData(c.collection(floorOf));
    };
    // (T1742) read before the first full render: worn and drawn at that render (no state is asked of a map with no renderer yet, `live.ts`)
    let waiting: number[] = [];
    const wear = (ids: readonly number[]) => { labelWater(); return dress(ids); };
    const line = [...lineIds.current];
    const reading = box && line.length ? followWater({ atlas: at.atlas, ids: line, box, open: serverArchive, report,
      none: () => { steps = true; live.copyStale.current = true; void live.keepCopy.current?.().catch(report); },
      got: (pieces, whole) => {
        const held = c.hold(pieces, whole);
        if (!live.rendered.current) waiting = held;
        else if (held.length) void wear(held).catch(report);
      } }) : null;
    live.keepCopy.current = async () => {
      if (!alive || !c.ids.size || !live.rendered.current) return;
      if (waiting.length) { const ids = waiting; waiting = []; await wear(ids); }
      if (!alive || busy || !live.copyStale.current) return;
      live.copyStale.current = false;
      busy = true;
      try {
        const at0 = live.camNow.current;
        const found = await renderer.litFeatures([...c.ids]);
        if (!alive) return;
        const fresh = c.take(found, at0.zoom);
        if (fresh.length) await dress(fresh);
        if (camProbe.on()) {
          // a z<13 atlas tile is a 2,048 grid (tippe LOW_DETAIL): the zoom of the tile each piece was cut from
          const grids = (g: { type?: string; coordinates?: unknown } | null | undefined) => {
            const c = Array.isArray(g?.coordinates) ? g!.coordinates as unknown[] : [];
            const pieces = g?.type === "LineString" || g?.type === "Polygon" ? [c] : c;
            return [...new Set(pieces.map((p) => pieceGridZoom(p)))].sort();
          };
          const foundBy: Record<number, (number | null)[]> = {};
          for (const f of found) for (const z of grids(f.geometry)) (foundBy[f.id] ??= []).includes(z) || foundBy[f.id]!.push(z);
          camProbe.copy("copy", { zoom: at0.zoom, fresh,
            found: Object.entries(foundBy).map(([id, zs]) => ({ id: Number(id), grid: zs.sort() })),
            kept: c.collection(floorOf).features.map((f) => ({ id: f.id, until: f.properties[COPY_UNTIL], grid: grids(f.geometry) })) });
        }
        const next = clamps.current || steps
          ? probeZoom({ zoom: at0.zoom, found: found.some((f) => lineIds.current.has(f.id)),
                        kept: c.keptOf(lineIds.current), rounds, touched: live.copyTouched.current })
          : null;
        if (next !== null) {
          rounds += 1;
          camProbe.move("probe", rounds, live.size.current.height);
          renderer.easeTo(zoomAround(at0, lineAt.current, at0.zoom, next), { duration: cameraMs(300) });
        }
      } finally { busy = false; }
    };
    void live.keepCopy.current().catch(report);
    return () => { alive = false; reading?.stop(); live.keepCopy.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the water (its ids) and the archive are the key
  }, [keepKey, at.atlas, renderer, report, boxKey]);

  return copyData;
}
