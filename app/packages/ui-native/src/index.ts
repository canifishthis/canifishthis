/**
 * @app/ui-native — the app's components.
 *
 * Rendered by the native app AND by the web through react-native-web, so the two match
 * by construction rather than by discipline. Tablet and desktop are layout classes of these
 * same components (`useLayoutClass`, T45), which stays cheap because there is no logic in
 * here to duplicate — every one of these takes data from a hook and draws it.
 *
 * (T282) Metro does not tree-shake: whatever this file exports is in the web's first bundle. The parts loaded later
 * (`part.tsx`: menu pages, More, Spots, a spot, Conditions charts, the water's map, the rarer sheets, T910 the water's
 * Regulations page) are NOT exported here — import them by path.
 */
export { Shell, type ShellProps } from "./Shell";
export { DepthUnitMapRoot } from "./shell/DepthUnitMapRoot";
export { SearchSheet } from "./SearchSheet";
export { TopBar, TOP_BAR, topBarBottom } from "./TopBar";
export { SpotDropSheet } from "./SpotDropSheet";
export { MapRail } from "./MapRail";
export { FaceBar, ViewTabs, type Face } from "./Faces";
export { WaterFrame, WaterInset, WaterTitle } from "./WaterFrame";
export { TabBar, TABS, TAB_BAR, type TabKey } from "./TabBar";
export { NavRail, NAV_RAIL } from "./NavRail";
export { LegendStrip, LegendCount, LegendRamp } from "./Chrome";
export { Sheet, Choice } from "./Sheet";
export { PausedMap } from "./PausedMap";
export { EdgeBack } from "./EdgeBack";
export { ViewSwipe, WaterViewsContext, type WaterViews } from "./ViewSwipe";
export { LayersSheet, legendColour } from "./LayersSheet";
export { OptionRow, type Option } from "./OptionRow";
export { Button, type ButtonKind } from "./Button";
export { SayingLine } from "./SayingLine";
export { LoaderLine, loaderLineText } from "./LoaderLine";
export { Icon, IconText, ICONS, DRAWN_STROKE, gridStroke, LUCIDE_NAME, type IconName } from "./icons";
export * from "./type";
export type { FishImages } from "./regs/types";
export { setSynopsisSource, setSynopsisNet } from "./regs/synopsisSource";
// (T269) the SEO prerender's width for the year bars (it never lays out); 0 in the app
export { StripWidthHint } from "./regs/stripWidth";
export { Credits } from "./Credits";
export { LoadingState, useDelayedShow, SPINNER_TIMING } from "./LoadingState";
export { COHO_WIDTH, cohoHeight } from "./coho";
export { StageBar } from "./StageBar";
export { FirstDownload } from "./FirstDownload";
export { Disclosure } from "./Disclosure";
export { ErrorState } from "./ErrorState";
export { ScreenBoundary } from "./ScreenBoundary";
// (T746) the curtain over the app while a downloaded data release is put in use
// (T231) the "Updated to …" toast and the device's word on its network (online, metered) for the update service
export { UpdateToast } from "./UpdateToast";
// (T1016) this page older than what the server serves: the line and its one action
export { ReplacedBanner } from "./ReplacedBanner";
export { KeptRulesBar } from "./KeptRulesBar";
export { LinkFailedBar } from "./LinkFailedBar";
export { connectivity } from "./connectivity";
export { setNetworkCost, type NetworkCost } from "./networkCost";
export { MenuContext } from "./menu/MenuContext";
export type { MenuInfo } from "./menu/MenuHost";
export type { UpdatesLogControls, UpdateChannelKey } from "./menu/UpdatesLogPage";
export { ReportLink, WaterReportLink } from "./menu/ReportLink";
export * from "./theme";
export { preloadParts } from "./part";
export { openLinkShown, setLinkFailedSink } from "./openLink";
export { setChartHasher } from "./info/chartHasher";
export { setCorridorService } from "./corridors/corridorService";
export type { DownloadService, ServiceNotice } from "./corridors/corridorService";
export { platformLine } from "./platformLine";
// (T319) the store-shots web build draws the phone's Spots and Help lines
export { drawPhoneScreensOnWeb } from "./storeShots";
