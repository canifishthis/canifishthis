/**
 * (test bed only) THE TAP TARGET OF THE SELECTED WATER on the phone map (`PhoneMap.tsx`): asked by the camera's rest
 * (`useCameraEvents.ts`) in the open probe's build, never in a reader's.
 */
import type { MutableRefObject } from "react";
import type { MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { isTapTarget, TAP_GROUPS, tapBox } from "../sections";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";

export function useFindTarget(live: Live, p: {
  lit: MutableRefObject<MapProps["highlight"]>;
  map: MapRefs["map"];
  renderer: MapRenderer;
  report: (e: unknown) => void;
}): void {
  const { lit, map: mapRef, renderer, report } = p;
  /*
   * (test bed only: the open probe's build, `__openProbe`) THE TAP TARGET of the selected water: once the camera rests,
   * points on a 24 dp grid (nearest the middle first, clear of the top bar and the bottom chrome) are hit-tested as a tap
   * would be (`renderer.press`) until one answers with a highlighted section; logged as `[target] {x, y, win}` (dp, in
   * the map view and the map's rect in the window). A scenario taps there: never a colour hunted on screen, which the
   * "has its own regulations" lines share with the highlight. (T478) Never a point with ANOTHER water's still water under
   * the box as well: the search fires while the water is open and lit, and a lit river answered at a lake's tip; the
   * scenario taps after Back, unlit, and the same point opened the lake. (T689) The lit water's own still water is no
   * reason to skip: a lake is all still water (`isTapTarget`).
   */
  live.findTarget.current = async () => {
    const STILL_WATER = TAP_GROUPS.filter((g) => g.as === "lake").flatMap((g) => g.layers);
    const ids = new Set((lit.current ?? []).map(Number).filter(Number.isFinite));
    const { width: w, height: h } = live.size.current;
    if (!ids.size || !w || !h || !live.rendered.current) return;
    const pts: [number, number][] = [];
    for (let y = Math.round(h * 0.18); y < h * 0.78; y += 24) for (let x = 24; x < w - 24; x += 24) pts.push([x, y]);
    pts.sort((a, b) => Math.hypot(a[0] - w / 2, a[1] - h / 2) - Math.hypot(b[0] - w / 2, b[1] - h / 2));
    // (T716) the nearest point that answers with ANOTHER stream (no still water under it): a tap on a neighbour, most
    // often an unnamed tributary, for the open bench's never-opened case; logged once per search, beside `[target]`
    let other = false;
    for (const [x, y] of pts.slice(0, 400)) {
      const hit = await renderer.press(x, y).catch(() => null);
      if (hit && !other && !ids.has(Number(hit.id)) && hit.layer !== "lake") {
        const still = await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [...STILL_WATER] })
          .catch((e: unknown) => { report(e); return null; }) ?? null;
        if (still !== null && still.length === 0) {
          other = true;
          console.log(`[target-other] ${JSON.stringify({ x, y, id: hit.id, win: live.winRect.current })}`);
        }
      }
      if (!hit || !ids.has(Number(hit.id))) continue;
      const still = await mapRef.current?.queryRenderedFeatures(tapBox(x, y), { layers: [...STILL_WATER] })
        .catch((e: unknown) => { report(e); return null; }) ?? null;
      if (isTapTarget(hit, ids, still)) {
        console.log(`[target] ${JSON.stringify({ x, y, id: hit.id, win: live.winRect.current })}`);
        return;
      }
    }
    console.log(`[target] ${JSON.stringify({ none: true, win: live.winRect.current })}`);
  };

}
