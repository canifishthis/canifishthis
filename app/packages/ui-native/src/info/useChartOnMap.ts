/**
 * (T1910) A LAKE'S DEPTH CHARTS ON ITS FACTS MAP, the state: the menu open or shut, the chart laid on the map, its white paper, how tall
 * the map is meanwhile and where its camera goes. The menu is `DepthChartMenu`; the map gets `scan`, `fit` and `lockTo`.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { chartCover, chartMapHeight, CHART_MAP_LOCK, depthChartFile, depthChartName, sheetBox, type DepthChart } from "@app/core";
import type { ItemId } from "@app/data";
import type { Camera, MapProps, MapScan } from "@app/map";
import { reportFailure } from "@app/ui";
import { openDepthChart } from "./openDepthChart";

/** the charts of one lake, and where their files are */
export interface LakeCharts { readonly item: ItemId; readonly list: readonly DepthChart[]; readonly url: (file: string) => string }
/** the bar that names the chart while the menu is shut, px with its edge */
const BAR = 52;

export function useChartOnMap({ charts, rest, page, box, camera }: {
  charts: LakeCharts | null;
  /** the map's own height; the page's, for a map that may grow (null: a map that fills its pane) */
  rest: number; page: number | null;
  /** the lake's box, and the map's own camera, to go back to */
  box: readonly [number, number, number, number] | null; camera: Camera;
}) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [paper, setPaper] = useState(true);
  const [menu, setMenu] = useState(0);
  const [mapHeight, setMapHeight] = useState(0);
  const [used, setUsed] = useState(false);     // the camera is this hook's only once the menu has been open
  const [file, setFile] = useState<{ sheet: string; state: "opening" | "failed" } | null>(null);
  const on = charts?.list.find((c) => c.sheet === sheet && c.corners) ?? null;
  const active = !!charts && (open || !!on);
  const close = useCallback(() => setOpen(false), []);
  const opening = useRef<string | null>(null);
  const read = useCallback((c: DepthChart) => {
    if (!charts || opening.current === c.sheet) return;      // a second tap while it opens
    opening.current = c.sheet;
    const over = (then: typeof file) => { if (opening.current === c.sheet) { opening.current = null; setFile(then); } };
    setFile({ sheet: c.sheet, state: "opening" });
    openDepthChart({ sheet: c.sheet, url: charts.url(depthChartFile.pdf(c.sheet)), title: depthChartName(charts.list, c).line }).then(
      () => over(null),
      (e: unknown) => { reportFailure(e); over({ sheet: c.sheet, state: "failed" }); });
  }, [charts]);
  const pick = useCallback((c: DepthChart | null) => {
    setFile(null);
    // a chart with no sure place is never laid on the map: it is opened
    if (c && !c.corners) read(c); else setSheet(c?.sheet ?? null);
  }, [read]);
  const scan = useMemo<MapScan | null>(() => (charts && on?.corners
    ? { key: on.sheet, image: charts.url(depthChartFile.map(on.sheet)), far: charts.url(depthChartFile.far(on.sheet)), corners: on.corners, paper } : null), [charts, on, paper]);
  const foot = open ? menu : on ? BAR : 0;
  const fit = useMemo<MapProps["fit"]>(() => {
    if (!charts || !used) return null;
    const cover = chartCover(mapHeight, foot), at = `${mapHeight}:${foot}`;
    if (on?.corners) return { key: `chart:${on.sheet}:${at}`, bbox: sheetBox(on.corners), cover };
    if (open && box) return { key: `lake:${at}`, bbox: box, cover, maxZoom: camera.zoom };
    return { key: `rest:${mapHeight}`, bbox: null, camera };
  }, [charts, used, on, open, box, camera, mapHeight, foot]);
  return {
    charts, open, on, paper, file, active, scan, fit,
    /** a white page hides what lies under it: no launch marks, so no key for them */
    covered: !!on && paper,
    height: chartMapHeight({ rest, page, open: active && open, on: !!on }),
    lockTo: active ? CHART_MAP_LOCK : null,
    show: useCallback(() => { setUsed(true); setOpen(true); }, []), close, pick, read, setPaper,
    onMenuHeight: setMenu, onMapHeight: setMapHeight,
  };
}
export type ChartOnMap = ReturnType<typeof useChartOnMap>;
