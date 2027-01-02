/**
 * (T1506: `shell/factsWindow.ts`) THE SHELL'S HALF OF THE FACTS WINDOW. While the card's map slot stands over the kept browse
 * map it works out, from the slot's ask and the browse map's own size, the camera to send (core `factsWindowFit`), the marks and the
 * lock, for `BrowseHost`; when the slot goes (Back, another view, another water) it hands back, once, the camera the reader's map
 * had when the window opened, sent at once (`fit.instant`: the map is shown at it as it comes back in front).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { MutableRefObject } from "react";
import type { View } from "react-native";
import { factsWindowFit } from "@app/core";
import { openProbe } from "@app/data";
import { mapError } from "@app/ui";
import type { Camera, MapProps } from "@app/map";
import { factsSlotKey, factsWindowStore, useFactsWindowClaimedBy, useFactsWindowSpec, type FactsWindowSpec, type FactsWindowStore } from "./factsWindow";

/** (T1629) how long the browse map stays covered after Facts, waiting for the reader's camera to be drawn, before it is shown anyway (reported) */
export const FACTS_RESTORE_WAIT_MS = 4000;

export interface FactsWindowState {
  open: boolean;
  /** where the credits row stands: the map's foot to the slot's foot, px (the logo and the (i) are the engine's, so they show in the window) */
  creditsBottom: number;
  fit: NonNullable<MapProps["fit"]>;
  info: MapProps["info"];
  look: FactsWindowSpec["look"] | null;
  /** (T1742) where the window's water is, for its line (`MapProps.waterLine`) */
  box: FactsWindowSpec["box"] | null;
  lockTo: MapProps["lockTo"];
  /** (T2211) who asks about land of "No entry or no fishing", and the slot's part of the map's height */
  closedLand: { on: NonNullable<MapProps["onClosedLand"]>; band: NonNullable<MapProps["closedLandBand"]> } | null;
  /** (T1629) the browse map's `onDrawn` while the window is open: the fit is drawn, the slot's cover lifts */
  drawn: (() => void) | null;
  /** (T1629) an open window: the reader's camera to put back and the opening's number, so the close can be derived in the commit the slot goes */
  back?: { camera: { lon: number; lat: number; zoom: number }; opens: number };
}

/** (T1629) the state of a window whose slot has gone: the restore, at once, with no marks, look or lock */
function closedWindow(camera: { lon: number; lat: number; zoom: number }, opens: number): FactsWindowState {
  return { open: false, creditsBottom: 0, fit: { key: `facts-back:${opens}`, bbox: null, camera, instant: true }, info: null, look: null, box: null, lockTo: null, closedLand: null, drawn: null };
}

export function useFactsWindow(o: { browseKept: boolean; camera: MutableRefObject<Camera>; browseRef: RefObject<ComponentRef<typeof View> | null>;
  /** the window exists on a phone only (the web's map is MapLibre, no such window): the Shell says it */ on: boolean;
  /** (T1629) the browse map is in front (no page over it): only then does a restore not drawn count against its wait */ front: boolean }):
    { store: FactsWindowStore | null; win: FactsWindowState | null;
      /** (T1629) Back's restore sent and not yet drawn: the browse map is covered (the Shell's `FactsWindowCover`), never seen at the Facts camera or look */
      restoring: boolean;
      /** the browse map's `onDrawn` while `restoring`: the reader's camera is drawn, the cover lifts */
      restoreDrawn: () => void;
      /** (T1629, owner "A: hold the card") a close asked while the window stands: true from then until the restore is drawn (the card stays up) */
      leaving: boolean;
      /** the route's close/back asks here first: true = held, `fire` is called once the browse map has drawn the reader's camera and look (or the wait is out) */
      leave: (fire: () => void) => boolean }{
  const { browseKept, camera, browseRef, on, front } = o;
  const store = useMemo(() => (on ? factsWindowStore() : null), [on]);
  const spec = useFactsWindowSpec(store);
  const [win, setWin] = useState<FactsWindowState | null>(null);
  /** the reader's camera when the window opened, to put back */
  const saved = useRef<{ lon: number; lat: number; zoom: number } | null>(null);
  /** (T1629) each opening of the window, in the fit's key: a quick Facts -> Rules -> Facts is a new fit, never a draw said for the last one */
  const opens = useRef(0);
  /** (T1629) Back's restore sent (its fit key) and the last restore the browse map said it drew */
  const [pending, setPending] = useState<string | null>(null);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const restoreKey = useRef<string | null>(null);
  const [leaving, setLeaving] = useState<{ fire: () => void; sent: boolean; fired: boolean } | null>(null);
  const restoreDrawn = useCallback(() => setDrawnKey(restoreKey.current), []);
  const claimed = useFactsWindowClaimedBy(store);
  // (T1629, device run 7) A TAB SWITCH RELEASES THE SLOT WHILE THE CARD IS STILL IN FRONT (`front` false: the browse map is under the page). The phone paints
  // the page's views a frame or two after the map surface moves, so the Facts map in the slot was seen jumping to the browse camera (Fraser River: zoomed in
  // round Quesnel) with the Facts tab still drawn. So the restore waits two animation frames after the release (the window stays at the Facts camera and
  // look); whatever shows next (the Map view's own cover, the Rules page) is up by then. A close that brings the browse map to the front restores at once.
  const slotOut = !claimed && !front && browseKept && win?.open === true && leaving === null;
  const [lagged, setLagged] = useState(false);
  useEffect(() => {
    if (!slotOut) { setLagged(false); return undefined; }
    const raf = globalThis.requestAnimationFrame ?? ((f: () => void) => setTimeout(f, 16) as unknown as number);
    const stop = globalThis.cancelAnimationFrame ?? ((h: number) => clearTimeout(h));
    let h2 = 0;
    const h1 = raf(() => { h2 = raf(() => setLagged(true)); });
    return () => { stop(h1); stop(h2); };
  }, [slotOut]);
  const hold = slotOut && !lagged;
  useEffect(() => {
    if (!store) return;
    if (hold) return;
    if (!spec || !browseKept) {
      const camera0 = saved.current;
      saved.current = null;
      if (camera0) {
        // test bed only (T1629, `facts-switch`): Back's restore is sent now; the browse map's next rest is `window idle`
        if (openProbe.on()) { openProbe.stamp("window back"); (globalThis as { __t1506Fit?: boolean }).__t1506Fit = true; }
        setPending(`facts-back:${opens.current}`);
        setWin(closedWindow(camera0, opens.current));
      }
      return;
    }
    setPending(null);   // the window again (Map > Facts before the restore was drawn): its own cover holds the slot
    const view = browseRef.current;
    if (!view) return;
    // the reader's camera, taken NOW (not in the async measure below: a quick Back and re-open could take the lake's). The browse map
    // is north up with no tilt (MAP_GESTURES rotate and tilt are off), so lon, lat and zoom are the whole camera.
    if (!saved.current) { const c = camera.current; saved.current = { lon: c.lon, lat: c.lat, zoom: c.zoom }; opens.current += 1; }
    const open = opens.current;
    let alive = true;
    view.measureInWindow((_x, y, w, h) => {
      if (!alive || !(w > 0 && h > 0)) return;
      const { camera: cam, lock } = factsWindowFit(spec.box, { maxZoom: spec.maxZoom, mapWidth: w, mapHeight: h,
        slot: { top: spec.windowY - y, height: spec.height }, room: spec.room,
        keepZoom: saved.current?.zoom });
      // test bed only: the open probe's marks (`facts-open`): the fit is sent now; the browse map's next rest is `window idle` (`mapbox/View.tsx`)
      if (openProbe.on()) { openProbe.stamp("window fit"); (globalThis as { __t1506Fit?: boolean }).__t1506Fit = true; }
      setWin({ open: true, creditsBottom: Math.max(0, Math.round(h - (spec.windowY - y) - spec.height)), fit: { key: `facts:${spec.key}:${open}:${Math.round(spec.windowY - y)}:${Math.round(h)}:${factsSlotKey(spec)}`, bbox: null, camera: cam, instant: true },
               info: spec.info, look: spec.look ?? null, box: spec.box, lockTo: lock, closedLand: spec.onClosedLand ? { on: spec.onClosedLand, band: { top: spec.windowY - y, height: spec.height } } : null, drawn: () => store.reveal(spec.key, factsSlotKey(spec)),
               back: saved.current ? { camera: saved.current, opens: open } : undefined });
    });
    return () => { alive = false; };
  }, [store, spec, browseKept, camera, browseRef, hold]);
  // the restore is sent once: a while after the map is back in front the shell hands it nothing (a later fit of the shell's own wins again)
  useEffect(() => {
    if (!win || win.open) return;
    const t = setTimeout(() => setWin((w) => (w && !w.open ? null : w)), 3000);
    return () => clearTimeout(t);
  }, [win]);
  // (T1629) THE CLOSE IS DERIVED IN THE COMMIT THE SLOT GOES: the effect above hands the restore a render later, and in that one render the
  // browse map (shown at once when a card closes with x) still had the window's camera and the Facts look. The restore's key is the same
  // as the effect's, so the map is never sent it twice.
  const shown = useMemo(() => (win?.open && ((!claimed && !hold) || leaving?.sent) && win.back ? closedWindow(win.back.camera, win.back.opens) : win), [win, claimed, leaving, hold]);
  const now = useRef({ win, claimed });
  now.current = { win, claimed };
  const leave = useCallback((fire: () => void) => {
    const n = now.current;
    if (!n.win?.open || !n.claimed || !n.win.back) return false;
    setLeaving({ fire, sent: false, fired: false });
    return true;
  }, []);
  // (W46) a restore never drawn is reported and the map shown as it is: never a cover that stays
  // (a map behind a page may draw late or not at all: its wait counts only once it is in front, as after the card's x)
  // the close derived in this commit is a restore not yet drawn too: the browse map is covered from it. By key, so a draw said before
  // the effect's own `pending` lands is never lost
  const key = pending ?? (shown !== win && shown && !shown.open ? shown.fit.key : null);
  restoreKey.current = key;
  const restoring = key !== null && key !== drawnKey;
  const waiting = restoring && (front || leaving !== null);
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => {
      if (openProbe.on()) openProbe.stamp("restore gave up");
      mapError(new Error(`T1629: the browse map did not draw the reader's camera after Facts in ${FACTS_RESTORE_WAIT_MS} ms; shown uncovered`));
      setDrawnKey(restoreKey.current);
    }, FACTS_RESTORE_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting]);
  // (T1629, device run 5) THE COVER FIRST: the restore (the window's camera and look going back) is sent two frames after the commit that
  // shows the slot's cover, so the reader never sees the Facts map in the slot move before the cover is drawn
  useEffect(() => {
    if (!leaving || leaving.sent) return undefined;
    const raf = globalThis.requestAnimationFrame ?? ((f: () => void) => setTimeout(f, 16) as unknown as number);
    const stop = globalThis.cancelAnimationFrame ?? ((h: number) => clearTimeout(h));
    let h2 = 0;
    const h1 = raf(() => { h2 = raf(() => setLeaving((l) => (l && !l.sent ? { ...l, sent: true } : l))); });
    return () => { stop(h1); stop(h2); };
  }, [leaving]);
  // the held close goes on once the restore is drawn (or its wait is out, reported above): the card closes onto the finished map.
  // `leaving` stays (so the window stays closed for the browse map, never the Facts look again, and the Shell keeps the slot covered) until the
  // window itself is gone (device run 4: it was cleared as the close fired, a render before the route moved, and the Facts look came back)
  useEffect(() => {
    if (!leaving || !leaving.sent || leaving.fired || restoring) return;
    if (openProbe.on()) openProbe.stamp("leave fired");
    setLeaving({ ...leaving, fired: true });
    leaving.fire();
  }, [leaving, restoring]);
  useEffect(() => { if (leaving?.fired && !win?.open) setLeaving(null); }, [leaving, win]);
  return { store, win: shown, restoring, restoreDrawn, leaving: leaving !== null, leave };
}

/** Back's restore, held by the browse host: the camera to keep sending (so the map's fit key stays that of the restore) and the shell's own subject at the time. */
export interface RestoreHold { fit: FactsWindowState["fit"]; shellKey: string | null }

/**
 * (T1506) WHICH FIT THE BROWSE MAP KEEPS AFTER THE WINDOW. The map re-fits whenever the fit's key differs from the last one sent, so once
 * the window is gone the shell's own subject (`rail.fly`, a search pick, `arrive`: a key unchanged since before the card) must not take
 * over, nor must it when the 3 s clear drops the restore. The hold starts at the restore and ends only when the shell's subject changes
 * (a new fly, pick or arrival) or the window opens again.
 */
export function nextRestoreHold(prev: RestoreHold | null, o: { winOpen: boolean; win: FactsWindowState | null; shellKey: string | null }): RestoreHold | null {
  if (o.winOpen) return null;
  let hold = prev;
  const w = o.win;
  if (w && !w.open && w.fit.camera && hold?.fit.key !== w.fit.key) hold = { fit: w.fit, shellKey: o.shellKey };
  return hold && hold.shellKey !== o.shellKey ? null : hold;
}
