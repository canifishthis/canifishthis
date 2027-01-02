/**
 * (T1910) A LAKE'S DEPTH CHARTS ON ITS FACTS MAP, the state: the menu open or shut, the chart laid on the map, its white paper, how tall
 * the map is meanwhile and where its camera goes. The menu is `DepthChartMenu`; the map gets `scan`, `fit` and `lockTo`.
 *
 * A chart is laid on the map only once its pictures are on this device (`chartFile`): with no line the map stays as it is and the menu
 * says so. What was asked for before (`asked`) is dropped when the reader picks another, shuts the menu or leaves.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chartCover, chartMapHeight, CHART_MAP_LOCK, depthChartFile, depthChartName, sheetBox, type DepthChart } from "@app/core";
import type { ItemId } from "@app/data";
import type { Camera, MapProps, MapScan } from "@app/map";
import { reportFailure } from "@app/ui";
import { chartFile, openDepthChart } from "./chartFile";

/** the charts of one lake, and where their files are */
export interface LakeCharts { readonly item: ItemId; readonly list: readonly DepthChart[]; readonly url: (file: string) => string }
/** px: the credits row's room at the map's foot while the menu is shut; the menu before it is measured */
const CREDITS = 52, MENU = 168;
/** ms: a chart that takes longer is said to be on its way */
export const SLOW_MS = 600;

export function useChartOnMap({ charts, rest, page, fill, box, camera }: {
  charts: LakeCharts | null;
  /** the map's own height; the page's, that it may grow to; or it fills its pane and does not grow */
  rest: number; page: number | null; fill: boolean;
  /** the lake's box, and the map's own camera, to go back to */
  box: readonly [number, number, number, number] | null; camera: Camera;
}) {
  const [open, setOpen] = useState(false);
  const [laid, setLaid] = useState<{ sheet: string; image: string; far: string } | null>(null);
  const [paper, setPaper] = useState(true);
  const [menu, setMenu] = useState(MENU);
  const [paneHeight, setPaneHeight] = useState(0);
  const [used, setUsed] = useState(false);     // the camera is this hook's only once the menu has been open
  /** what is being had, or could not be: a chart for the map, or the whole one to read */
  const [file, setFile] = useState<{ sheet: string; what: "map" | "read"; state: "opening" | "failed" } | null>(null);
  const on = charts?.list.find((c) => c.sheet === laid?.sheet && c.corners) ?? null;
  const getting = file?.state === "opening" && file.what === "map";
  const active = !!charts && (open || !!on || getting);

  const asked = useRef(0);
  const drop = useCallback(() => { asked.current += 1; setFile(null); }, []);
  useEffect(() => () => { asked.current += 1; }, []);
  const ask = useCallback((sheet: string, what: "map" | "read", get: (wanted: () => boolean) => Promise<(() => void) | void>) => {
    const n = ++asked.current, wanted = () => asked.current === n;
    setFile({ sheet, what, state: "opening" });
    get(wanted).then((then) => { if (wanted()) { setFile(null); then?.(); } },
                     (e: unknown) => { reportFailure(e); if (wanted()) { setFile({ sheet, what, state: "failed" }); setOpen(true); } });   // the menu says it
  }, []);
  const read = useCallback((c: DepthChart) => {
    if (!charts || (file?.state === "opening" && file.what === "read" && file.sheet === c.sheet)) return;      // a second tap while it opens
    ask(c.sheet, "read", (wanted) => openDepthChart({ sheet: c.sheet, url: charts.url(depthChartFile.pdf(c.sheet)), title: depthChartName(charts.list, c).line }, wanted));
  }, [charts, ask, file]);
  const pick = useCallback((c: DepthChart | null) => {
    if (!charts) return;
    if (!c) { drop(); setLaid(null); return; }
    // a chart with no sure place is never laid on the map: it is opened
    if (!c.corners) { read(c); return; }
    const get = (f: string) => chartFile(f, charts.url(f));
    ask(c.sheet, "map", async () => {
      const [image, far] = await Promise.all([get(depthChartFile.map(c.sheet)), get(depthChartFile.far(c.sheet))]);
      return () => setLaid({ sheet: c.sheet, image, far });
    });
  }, [charts, ask, drop, read]);

  /** (T2211) The word Chart on the map: the newest chart that has a place on it is laid at once, and the menu opens where there is a choice, or where the
   *  chart is slow to come (`SLOW_MS`): it says "opening", and goes again once the chart is laid. With none of them
   *  placed, or one laid or on its way already, the menu alone. */
  const show = useCallback(() => { slow.current = false; setUsed(true); setOpen(true); }, []);
  const press = useCallback(() => {
    const first = charts?.list.find((c) => c.corners);   // newest first (`parseDepthCharts`)
    if (!charts || !first || on || getting) { show(); return; }
    setUsed(true);
    if (charts.list.length > 1) setOpen(true);
    pick(first);
  }, [charts, on, getting, pick, show]);

  const slow = useRef(false);                  // the menu is open for the wait alone
  useEffect(() => {
    if (!getting || open) return;
    const t = setTimeout(() => { slow.current = true; setOpen(true); }, SLOW_MS);
    return () => clearTimeout(t);
  }, [getting, open]);
  useEffect(() => {
    if (getting) return;
    if (slow.current && on) setOpen(false);
    slow.current = false;
  }, [getting, on]);

  const scan = useMemo<MapScan | null>(() => (on?.corners && laid
    ? { key: on.sheet, image: laid.image, far: laid.far, corners: on.corners, paper } : null), [laid, on, paper]);
  const height = chartMapHeight({ rest, page: fill ? null : page, open: active && open });
  const foot = open ? menu : on ? CREDITS : 0;
  // keyed by what is shown, never by the room round it: a reader who has zoomed into a bay keeps it when the menu opens or shuts (the map
  // frames its subject again by itself when its size changes and nobody has moved it, with the newest `cover`)
  const fit = useMemo<MapProps["fit"]>(() => {
    if (!charts || !used) return null;
    const cover = chartCover(fill ? paneHeight : height, foot);
    if (on?.corners) return { key: `chart:${on.sheet}`, bbox: sheetBox(on.corners), cover };
    if (open && box) return { key: "lake", bbox: box, cover, maxZoom: camera.zoom };
    return { key: "rest", bbox: null, camera };
  }, [charts, used, on, open, box, camera, fill, paneHeight, height, foot]);
  return {
    charts, open, on, paper, file, active, scan, fit, height,
    /** a white page hides what lies under it: no launch marks, so no key for them */
    covered: !!on && paper,
    lockTo: active ? CHART_MAP_LOCK : null,
    show, press,
    close: useCallback(() => { drop(); setOpen(false); }, [drop]),
    pick, read, setPaper, onMenuHeight: setMenu, onMapHeight: setPaneHeight,
  };
}
export type ChartOnMap = ReturnType<typeof useChartOnMap>;
