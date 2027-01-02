/**
 * WHAT THE PHONE MAP HAS DRAWN (`PhoneMap.tsx`), asked at each full render (`onRendered`, the binding's idle) and at a
 * camera rest that draws none:
 *
 *   the visible set   (`onVisible`) and (T1296) whether a very shallow lake's bands are drawn (`onDepthFine`): ONE query
 *                     per camera move (`live.ts` `stale`), asked again for a new listener
 *   drawn whole       (T508, `onDrawn`): a full render after the style loaded, the lit sections written into it and the
 *                     camera at rest where the fit sent it; (T876) not while the labels are held
 *   the copy's probe  (T411, test bed only) which of the water's sections the copy and the atlas both draw
 */
import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { now as clockNow } from "@app/core";
import type { MapRenderer } from "../contract";
import type { NativeLookTracker } from "./lookTracker";
import type { MapProps } from "../map-props";
import { CLOSED_LAND_LAYERS, DEPTH_FINE_LAYERS, visibleSections } from "../sections";
import { COPY_LINE } from "../water-copy";
import { notWholeBecause } from "./wholeWhy";
import { camProbe } from "./camProbe";
import type { holdStore } from "./labelHold";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";
import { panProbe } from "./panProbe";

/** (T876) After the labels come back with no frame drawn for it, how long until the last full frame counts as whole. */
const RELEASE_WHOLE_MS = 400;

export function useDrawn(live: Live, p: Pick<MapProps, "highlight" | "fit" | "onDrawn" | "onVisible" | "onDepthFine" | "onClosedLand" | "closedLandBand"> & {
  map: MapRefs["map"];
  renderer: MapRenderer;
  hold: ReturnType<typeof holdStore>;
  looks: NativeLookTracker;
  sayLook: (key: string | null, handed?: boolean) => void;
  litText: string; litWritten: MutableRefObject<string | null>;
  gen: number; styled: boolean;
  setDrawn: Dispatch<SetStateAction<boolean>>;
  report: (e: unknown) => void;
}) {
  const { highlight, fit, onDrawn, onVisible, onDepthFine, onClosedLand, closedLandBand, map: mapRef, renderer, hold, looks, sayLook, litText, litWritten, gen,
          styled, setDrawn, report } = p;
  /** The visible set last reported. */
  const lastSeen = useRef("");
  /** (T1296) whether a very shallow lake's bands were drawn, last said (`onDepthFine`); null: not said to this listener */
  const lastFine = useRef<boolean | null>(null);
  /** (T2211) the same for land of "No entry or no fishing" (`onClosedLand`), and the part of the map's height it is asked in */
  const lastClosed = useRef<boolean | null>(null), band = useRef(closedLandBand);
  band.current = closedLandBand;
  const reportVisible = useCallback(async () => {
    const { onVisible: seenTo, onDepthFine: fineTo, onClosedLand: closedTo } = live.cb.current;
    if ((!seenTo && !fineTo && !closedTo) || !live.rendered.current || !live.stale.current) return;
    live.stale.current = false;
    if (seenTo) {
      try {
        const seen = await renderer.visible();
        const key = seen.join(",");
        if (seen.length && key !== lastSeen.current) { lastSeen.current = key; seenTo(seen); }
      } catch (e) { report(e); }
    }
    // (T1296) the Info map's Depth key asks what the map DRAWS: `false` for a screen with none (an empty one too, so a pan
    // away clears it), said when it changes; its own ask, so a failed visible set never holds it back. The web half is
    // `web/useVisible.ts` `useDepthFine`
    if (fineTo) {
      try {
        const drawn = await renderer.drawn(DEPTH_FINE_LAYERS);
        // the listener as it is NOW: one removed (or swapped) during the asks is never handed this answer
        const fineNow = live.cb.current.onDepthFine;
        if (fineNow === fineTo && drawn !== lastFine.current) { lastFine.current = drawn; fineNow(drawn); }
      } catch (e) { report(e); }
    }
    if (closedTo) {
      try {
        const b = band.current, drawn = await renderer.drawn(CLOSED_LAND_LAYERS, b && [[0, b.top], [live.size.current.width, b.top + b.height]]);
        const closedNow = live.cb.current.onClosedLand;
        if (closedNow === closedTo && drawn !== lastClosed.current) { lastClosed.current = drawn; closedNow(drawn); }
      } catch (e) { report(e); }
    }
  }, [report, renderer]);
  // asked again as soon as someone (new) listens: a settled map does not draw again by itself (a tab switch). (T826) BY
  // WHO LISTENS, not only whether anyone does: the Map tab zoomed in listens too (its read-ahead), so a switch to the
  // Conditions tab handed the legend's listener a map whose set it had "already said" — the bar under the Conditions map
  // had no marks and no count until a pan (iPhone, owner 2026-11-16). Both listeners are stable callbacks.
  useEffect(() => { lastSeen.current = ""; lastFine.current = null; lastClosed.current = null; live.stale.current = true; void reportVisible(); },
            [onVisible, onDepthFine, onClosedLand, closedLandBand?.top, closedLandBand?.height, reportVisible]);
  /**
   * (T348, problem report 98935871: "the number of reaches coloured doesn't change when zoom or scroll changes") A
   * settle over tiles the map already holds need not render "fully" again, so nothing asked and the legend's count and
   * marks kept the old view's. The settle asks itself when no full render has by `SETTLE_ASK_MS`; one that comes first
   * asks (and clears `stale`), so it stays one query per camera move.
   */
  const settleAsk = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (settleAsk.current) clearTimeout(settleAsk.current); }, []);
  /**
   * (T411, test bed only) which of the water's sections the copy AND the atlas both draw now (`camProbe.copy`).
   * (T848 follow-up) Behind the `rendered` gate like every other query: the settle's timer schedules it, and a route map
   * whose camera rests before its first full render (a slow pane, 0.8.1 bench) was asked here with no renderer — SIGSEGV
   * in `MapRenderer::actor()`, the app gone under the test bed's Conditions-map tap.
   */
  const copyDraw = useRef(async () => {
    const m = mapRef.current;
    if (!camProbe.on() || !m || !live.rendered.current || !live.copy.current.ids.size) return;
    const ids = new Set(live.copy.current.ids);
    const drawn = async (layers: string[]) => new Set(visibleSections(
      await m.queryRenderedFeatures({ layers }).catch((e: unknown) => { report(e); return []; })).filter((id) => ids.has(id)));
    const byCopy = await drawn([COPY_LINE]), byAtlas = await drawn(["stream"]);
    camProbe.copy("copydraw", { zoom: live.camNow.current.zoom, both: [...byCopy].filter((id) => byAtlas.has(id)).sort(),
                                copyOnly: [...byCopy].filter((id) => !byAtlas.has(id)).sort() });
  });
  /*
   * (T508) DRAWN WHOLE (`MapProps.onDrawn`): a full render that came after the style loaded, after the sections handed
   * to light were written into it, and with the camera at rest where the fit sent it. Re-read at every full render (a
   * ref, refreshed each render of this map); said once per lit + fit pair, and at once to a listener that arrives after.
   */
  const wholeSaid = useRef<string | null>(null);
  const drawnNow = useRef(onDrawn);
  drawnNow.current = onDrawn;
  const wholeKey = `${litText}|${fit?.key ?? ""}`;
  live.whole.current = () => {
    // (test bed only, the open probe's build) why a full render was or was not the whole one
    const why = notWholeBecause({ styled: live.styledNow.current, rendered: live.rendered.current,
      unlit: !!highlight && litWritten.current !== `${litText}|${gen}`,
      moving: !!fit && (live.fitted.current !== fit.key || live.fitMoving.current),
      lookWaiting: looks.waiting(), labelsHeld: hold.machine.isHeld() });
    if (drawnNow.current && (globalThis as { __openProbe?: boolean }).__openProbe)
      console.log(`[whole] ${JSON.stringify({ t: clockNow(), why: why ?? "whole", h: live.size.current.height, fit: fit?.key ?? null })}`);
    // (T1433) said ONCE per lit + fit pair: Mapbox's one idle is both a full frame and the full render, and each asks
    if (why || wholeSaid.current === wholeKey) return;
    wholeSaid.current = wholeKey;
    drawnNow.current?.();
  };
  live.styledNow.current = styled;
  useEffect(() => { if (onDrawn && wholeSaid.current === wholeKey) onDrawn(); }, [onDrawn, wholeKey]);
  /*
   * (T508, emulator, MapLibre Native before T1433) its "map fully rendered" (`onRendered`) came ONCE, at the map's first draw: the fit's
   * glide and the lit sections after it drew frames with every tile in, but no second "map fully rendered" — a held
   * Fraser waited out its whole hold. So while someone waits (`onDrawn`, not yet said for these props) the map also hears
   * each frame (`lastFull`: whether the last one had every tile in), and a camera coming to rest after a full frame is
   * whole at once.
   */
  const wantWhole = !!onDrawn && wholeSaid.current !== wholeKey;
  /*
   * (T876) the labels back after a hold: their full frame says the map is whole (`onDidFinishRenderingFrameFully`); a
   * release that changes nothing on screen draws no frame, so a short while later the last full frame stands for it
   */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const off = hold.subscribe(() => {
      if (t) clearTimeout(t);
      t = hold.held() ? null : setTimeout(() => { t = null; if (live.lastFull.current) live.whole.current(); }, RELEASE_WHOLE_MS);
    });
    return () => { off(); if (t) clearTimeout(t); };
  }, [hold]);
  const onRendered = useCallback(() => {
    if (looks.waiting()) sayLook(looks.fullFrame());
    panProbe.src("idle");               // (T499) a full render (MapLibre's "map idle")
    live.rendered.current = true;
    setDrawn(true);
    live.whole.current();
    void reportVisible();
    void live.refine.current?.().catch(report);
    void live.keepCopy.current?.().catch(report);
    void copyDraw.current().catch(report);
  }, [reportVisible, report, sayLook]);

  return { reportVisible, settleAsk, copyDraw, wantWhole, onRendered };
}
