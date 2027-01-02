/**
 * THE SHEETS THE ROUTE AND THE RAIL OPEN: the dropped pin's sheet and the menu's pages (T62 3.4: out of the Shell,
 * unchanged). G1: an open sheet is a back layer — every platform's back closes it before it pops the route. The two
 * sheets the Shell's own state opens (Layers, the map's day) are drawn by the Shell itself, beside that state, so the
 * back-layers gate sees each open state handed to its registered sheet.
 */
import { Platform } from "react-native";
import type { ReleaseLoader } from "@app/data/release";
import type { DepthChartSource, WaterSource } from "@app/data";
import { reportLayerLine, type ReportMap } from "@app/core";
import type { Camera } from "@app/map";
import { useOfflineMaps, type MapRail, type MenuControls, type SyncState } from "@app/ui";
import { SpotDropSheet } from "../SpotDropSheet";
import type { MenuInfo } from "../menu/MenuHost";
import type { Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import type { ShellNav } from "./useShellNav";
import { part } from "../part";
import { useCorridorOffline } from "../corridors/useCorridorOffline";
import { useChartSave } from "../info/useChartSave";

// (T282) loaded later on the web (`part`): not on the first screen's path
const MenuHost = part(() => import("../later").then((m) => m.MenuHost), (p) => p.menu.state.page !== null);

/**
 * (T352) THE MAP AS A REPORT LISTS IT: what it colours (the Conditions quantity, Run timing, or the water colouring) on
 * which ground, the Conditions forecast offset, and the camera's zoom and centre.
 */
function reportMapOf(col: Pick<MapColouring, "flowParam" | "horizon" | "dayAhead" | "layers" | "mm">, mapTab: ShellNav["mapTab"],
                            camera: Camera | null): ReportMap {
  const conditions = mapTab === "conditions";   // (T2198) that map shows flow on its own day, whatever a panel's chart is on
  return { layer: reportLayerLine(mapTab, conditions ? "discharge" : col.flowParam, col.layers.effective.water, col.mm.basemap), horizon: conditions ? col.dayAhead : col.horizon,
           zoom: camera?.zoom ?? null, lat: camera?.lat ?? null, lon: camera?.lon ?? null };
}

export function ShellSheets({ nav, col, rail, menu, palette, loader, menuInfo, mapDay, theme, onWalkthrough, sync = null,
                              camera = null, source = null, depthCharts = null, dropOverlay, onPickWater = null }: {
  /** (T1911) the Province's depth charts, for the rows a phone's reader saves by region */
  depthCharts?: DepthChartSource | null;
  /** (T466) the walkthrough's card, drawn in the drop sheet's window while it is up */
  dropOverlay?: React.ReactNode;
  /** (T234 v1.1) the waters, for More → Notifications (the editor's context, "Add an alert") */
  source?: WaterSource | null;
  /** (T352) the camera of the map in front (the Shell's ref, read at its render) */
  camera?: Camera | null;
  theme?: string; onWalkthrough?: () => void;
  /** (T2144) the Layers sheet's "Pick a water on the map", for the Offline maps page; null: none (the web) */
  onPickWater?: (() => void) | null;
  /** (T238) the sync state: a phone's release download and its mobile-data setting, for the Offline maps page */
  sync?: SyncState | null;
  nav: ShellNav; col: MapColouring; rail: MapRail; menu: MenuControls; palette: Palette; loader: ReleaseLoader | null;
  menuInfo?: MenuInfo; mapDay: Date | null;
}) {
  const { route } = nav;
  // (T238) More → Offline maps: the web's release cache region by region, a phone's installed set and its downloads
  // (T1411) a phone's saved satellite corridors (the web keeps none), held for Wi-Fi by the same setting as the updates
  const wifiOnly = sync?.updates ? !sync.updates.allowMetered : null;
  const imagery = useCorridorOffline({ wifiOnly });
  const charts = useChartSave({ source: depthCharts, open: menu.state.page === "offline", wifiOnly });
  const offline = useOfflineMaps({ loader, open: menu.state.page === "offline", platform: Platform.OS === "web" ? "web" : "phone",
                                   imagery, charts,
                                   updates: sync?.updates ?? null,
                                   allowMetered: sync?.allowMetered ?? null, setMobileData: sync?.setMobileData ?? null });
  return (
    <>
      <SpotDropSheet at={route.mode === "browse" ? rail.drop : null} palette={palette}
                     onCancel={rail.cancelDrop} onContinue={rail.continueDrop} overlay={dropOverlay} />
      {/* the menu's pages: each open level a back layer (back closes a term, then the page) */}
      <MenuHost menu={menu} palette={palette} theme={theme} onWalkthrough={onWalkthrough} loader={loader} info={menuInfo} tiles={col.vintage.tiles ?? null}
                route={route} day={mapDay} mode={col.regsLayer} map={reportMapOf(col, nav.mapTab, camera)} offline={offline}
                source={source} onPickWater={onPickWater ? () => { menu.closeAll(); nav.toTab("map"); onPickWater(); } : null} />
    </>
  );
}
