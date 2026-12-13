/**
 * (T1506, trial: `shell/factsWindow.ts`) THE SHELL'S HALF OF THE FACTS WINDOW. While the card's map slot stands over the kept browse
 * map it works out, from the slot's ask and the browse map's own size, the camera to send (core `factsWindowFit`), the marks and the
 * lock, for `BrowseHost`; when the slot goes (Back, another view, another water) it hands back, once, the camera the reader's map
 * had when the window opened, sent at once (`fit.instant`: the map is shown at it as it comes back in front).
 */
import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { MutableRefObject } from "react";
import type { View } from "react-native";
import { factsWindowFit } from "@app/core";
import { openProbe } from "@app/data";
import type { Camera, MapProps } from "@app/map";
import { FACTS_REUSE, factsWindowStore, useFactsWindowSpec, type FactsWindowStore } from "./factsWindow";

export interface FactsWindowState {
  open: boolean;
  fit: NonNullable<MapProps["fit"]>;
  info: MapProps["info"];
  lockTo: MapProps["lockTo"];
}

export function useFactsWindow(o: { browseKept: boolean; camera: MutableRefObject<Camera>; browseRef: RefObject<ComponentRef<typeof View> | null> }):
    { store: FactsWindowStore | null; win: FactsWindowState | null } {
  const { browseKept, camera, browseRef } = o;
  const store = useMemo(() => (FACTS_REUSE ? factsWindowStore() : null), []);
  const spec = useFactsWindowSpec(store);
  const [win, setWin] = useState<FactsWindowState | null>(null);
  /** the reader's camera when the window opened, to put back */
  const saved = useRef<{ lon: number; lat: number; zoom: number } | null>(null);
  const back = useRef(0);
  useEffect(() => {
    if (!store) return;
    if (!spec || !browseKept) {
      const camera0 = saved.current;
      saved.current = null;
      if (camera0) {
        back.current += 1;
        setWin({ open: false, fit: { key: `facts-back:${back.current}`, bbox: null, camera: camera0, instant: true }, info: null, lockTo: null });
      }
      return;
    }
    const view = browseRef.current;
    if (!view) return;
    let alive = true;
    view.measureInWindow((_x, y, w, h) => {
      if (!alive || !(w > 0 && h > 0)) return;
      if (!saved.current) { const c = camera.current; saved.current = { lon: c.lon, lat: c.lat, zoom: c.zoom }; }
      const { camera: cam, lock } = factsWindowFit(spec.box, { maxZoom: spec.maxZoom, mapWidth: w, mapHeight: h,
        slot: { top: spec.windowY - y, height: spec.height }, room: spec.room });
      // test bed only: the open probe's marks (`facts-open`): the fit is sent now; the browse map's next rest is `window idle` (`mapbox/View.tsx`)
      if (openProbe.on()) { openProbe.stamp("window fit"); (globalThis as { __t1506Fit?: boolean }).__t1506Fit = true; }
      setWin({ open: true, fit: { key: `facts:${spec.key}:${Math.round(spec.windowY - y)}:${Math.round(h)}`, bbox: null, camera: cam, instant: true },
               info: spec.info, lockTo: lock });
    });
    return () => { alive = false; };
  }, [store, spec, browseKept, camera, browseRef]);
  // the restore is sent once: a while after the map is back in front the shell hands it nothing (a later fit of the shell's own wins again)
  useEffect(() => {
    if (!win || win.open) return;
    const t = setTimeout(() => setWin((w) => (w && !w.open ? null : w)), 3000);
    return () => clearTimeout(t);
  }, [win]);
  return { store, win };
}
