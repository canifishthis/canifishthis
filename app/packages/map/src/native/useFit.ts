/**
 * THE PHONE MAP'S FIT (`PhoneMap.tsx`, `MapProps.fit`): the camera sent to a subject, framed again when the map's size
 * changes (T443), and refined from the water's own shape as its tiles arrive. The web's twin is `../web/useFit.ts`.
 */
import { useEffect, useRef } from "react";
import { coverRoom, fitCamera, fitCameraIn, fitZoomLimit, fitZoomOf, padBbox, refineFit, uncovered, unionBbox, type Bbox, now as clockNow } from "@app/core";
import type { MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { cameraMs } from "../motion";
import { useCoverRefit } from "../useCoverRefit";
import { camProbe } from "./camProbe";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";

export function useFit(live: Live, p: Pick<MapProps, "fit" | "highlight"> & {
  camera: MapRefs["camera"];
  styled: boolean;
  renderer: MapRenderer;
}) {
  const { fit, highlight, camera: camRef, styled, renderer } = p;
  /*
   * SEND THE CAMERA to a subject, then let the water's own shape frame it (as on the web): after each move settles and
   * draws, the `highlight` features the tiles have delivered are measured and the camera re-fits while `refineFit` says
   * there is more to see. Bounded rounds. Waits for the camera to exist: the binding mounts it with the map.
   */
  const lit = useRef(highlight);
  lit.current = highlight;
  // the newest cover: a window made narrow puts the list under the same subject, and the resize frames it again
  const cover = useRef(fit?.cover);
  if (fit?.cover) cover.current = fit.cover;
  const fitDone = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (fitDone.current) clearTimeout(fitDone.current); }, []);
  useEffect(() => {
    // (T443) not before the map's first style has loaded: a fit sent while the native map was still being made was lost
    // to its initial camera (test bed: a water's map opened on the last water's place, its fit and refit both dropped)
    if (!fit || !camRef.current || !styled || live.fitted.current === fit.key) return;
    live.fitted.current = fit.key;
    cover.current = fit.cover;
    let rounds = 0;
    let alive = true;
    /** The camera moved since the last measure: a render with nothing new is not a reason to measure again. */
    let moved = false;
    /** (T443) the box last framed, framed again when the map's size changes (`refit`) */
    let last: Bbox | null = null;
    live.fitTouched.current = false;
    const go = (b: Bbox) => {
      last = b;
      const { width, height } = live.size.current;
      const p = Math.max(8, Math.round(Math.min(56, (width || 400) * 0.12, (height || 800) * 0.12)));
      moved = true;
      // (T508) moving until the glide's time is up: the camera's first settle report right after a fit is sent is the
      // camera it starts from (emulator: 4 ms after the fit, the glide itself 450 ms on); a glide that goes nowhere (the
      // camera already there) reports no settle, so its time running out ends it too
      const glide = cameraMs(450);
      live.fitMoving.current = true;
      live.fitSentAt.current = clockNow();
      live.fitGlide.current = glide;
      if (fitDone.current) clearTimeout(fitDone.current);
      fitDone.current = setTimeout(() => { fitDone.current = null; live.fitMoving.current = false; if (live.lastFull.current) live.whole.current(); }, glide + 100);
      camProbe.move(rounds ? "refine" : "fit", rounds, height);
      // (T443) a function of the box and the map's size only: a part is framed the same however it was reached; no closer
      // than the limit (the camera goes to z18)
      // (T929) sent as a centre and a zoom worked out from the size the map was LAID OUT at (`fitCamera`), never as the
      // binding's fitBounds: that fits to the native frame as it is when the command lands, and on iOS a "Show all parts"
      // pick's refit landed before the 48 pt strip had grown back (zoom 4, the part a speck). Android reads the same.
      if (cover.current && height > 0) {
        const room = coverRoom(cover.current, height, p);
        const free = fitZoomOf(b, width - room.left - room.right, height - room.top - room.bottom, 0);
        renderer.easeTo(fitCameraIn(b, fitZoomLimit(fit, free), width, height, room), { duration: cameraMs(450) });
        return;
      }
      const limit = fitZoomLimit(fit, fitZoomOf(b, width, height, p));
      renderer.easeTo(fitCamera(b, limit, width, height, p), { duration: cameraMs(450) });
    };
    /*
     * (T443, owner on 0.6.7: "the first open frames the part differently from ▲ then ▼") THE MAP'S SIZE CHANGED AFTER THE
     * FIT: framed again, as the web's `useFit` refit does (`followSize`). A water's first fit is sent in the render that
     * also grows the bar under the map (its names and steps arrive with the same view model), so it framed the part in
     * the taller map the loading bar left; a step later framed it in the real one. Not after the reader moved the camera.
     */
    live.refit.current = () => { if (alive && last && !live.fitTouched.current) go(last); };
    // (T48) an exact camera to return to (search's cancel): put back as it was, nothing measured
    if (fit.camera) { renderer.easeTo(fit.camera, { duration: fit.instant ? 0 : cameraMs(450) }); live.refine.current = null; live.refit.current = null; return () => { alive = false; }; }
    // (T831) and the route lines drawn, as the web's `useFit`: a river that bends outside its gauges stays on screen
    if (fit.bbox) go(unionBbox([...fit.bbox] as Bbox, live.traceBox.current)!);
    if (!fit.refine) { live.refine.current = null; return () => { alive = false; }; }
    live.refine.current = async () => {
      const ids = (lit.current ?? []).map(Number).filter(Number.isFinite);
      if (!alive || !moved || !ids.length || !live.rendered.current) return;
      moved = false;
      const found = await renderer.waterBox(ids);
      const next = refineFit(uncovered(await renderer.bounds() as Bbox, cover.current, live.size.current.width, live.size.current.height), found, rounds);
      if (!alive) return;
      if (next) { rounds += 1; go(padBbox(next, 0.4)); } else live.refine.current = null;
    };
    return () => { alive = false; live.refine.current = null; };
  }, [fit?.key, styled, renderer]);
  useCoverRefit(fit, live.refit);

  return lit;
}
