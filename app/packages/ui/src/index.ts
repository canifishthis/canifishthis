/**
 * @app/ui — headless React hooks. Shared by ALL THREE targets:
 * native app, mobile web, desktop web.
 *
 * Hooks are shareable because they return DATA, not elements. The moment a file here
 * imports react-dom or react-native, this package has forked — layers.json bans both.
 *
 * ⚠️ THE RULE THAT MAKES THE DESKTOP SPLIT FREE:
 * behaviour lives here, components stay thin. If you ever want to share a component
 * with desktop *in order to avoid duplicating logic*, the logic is in the wrong place.
 * Move it into a hook and the urge disappears.
 */
export * from "./async";
export * from "./today";
export * from "./mapDay";
export * from "./frontTimer";
export * from "./answers";
export * from "./chartPrefs";
export * from "./zoomButtons";
export * from "./drafts";
export * from "./linkHold";
export * from "./spotDraft";
export * from "./startWater";
export * from "./units";
export * from "./forecastModel";
export * from "./heldHeight";
export * from "./heldLook";
export * from "./hooks";
export * from "./gaugePage";
export * from "./panel";
export * from "./hydrograph";
export * from "./chart";
// (T1039) one gauge's chart as data: the Conditions card's and the public gauge page's
export * from "./stationChart";
export * from "./standingChart";
export * from "./outlook";
export * from "./creekDays";
export * from "./clarity";
export * from "./sprite";
export * from "./search";
export type { MapAnswers } from "./hooks/lakeGroups";
export * from "./gaugeSearch";
export * from "./recentSearches";
export * from "./spots";
export * from "./stationNames";
export * from "./capture";
export * from "./addSpot";
export * from "./photos";
export * from "./photoZoom";
export * from "./leadUp";
export * from "./likeVisit";
export * from "./spotRules";
export * from "./visits";
export * from "./visitPage";
export * from "./spotShare";
export * from "./dayFlow";
export * from "./route";
export * from "./openWater";
export * from "./openAsk";
export { gaugeHomeOf } from "./gaugeHome";
export * from "./pressCue";
// (T369) NOT `./place`: links are web-only (`@app/ui/place`, imported by the app's .web.ts modules alone)
// (T385) the water header's Share: the reload address on the production site (`./place`'s linkSearch, through it)
export * from "./share";
export * from "./mapModes";
export * from "./lastingConditions";
export * from "./conditionsColour";
export * from "./conditionsMap";
export { plainDots } from "./gaugePoints";
// (T376) the watershed group a Conditions view is about: the map centre's, a water's own
export * from "./basin";
// (T377) one watershed group's standing per forecast day
export * from "./basinDays";
export * from "./forecastRow";
export * from "./askAgain";
export * from "./lakeColour";
// (T1332) one water's facts (the Info tab's data; no UI yet)
export * from "./useWaterFacts";
export * from "./hatches";
// (T1332 M2 + R3) a stream's map card: its main stem from the release, core's view over its facts
export * from "./useStreamMap";
export * from "./salmonColour";
export * from "./runTiming";
export * from "./stocking";
export type { KeptFeedSource } from "./keptFeed";
export * from "./depthCharts";
export * from "./stockedMap";
export * from "./chartMap";
export * from "./release";
export * from "./boot";
export * from "./regs";
export * from "./sun";
export * from "./frameView";
export * from "./carry";
export * from "./waterMap";
export * from "./mapRail";
export * from "./spotFolders";
export * from "./layerChoice";
export * from "./imagery";
export * from "./sync";
// (T390) a newer app: the store asked once a day, the bell's "App update" section and its one button
export * from "./appUpdate";
// (owner 2026-10-29) the open page follows the feeds: their versions
export * from "./feedVersion";
export * from "./backOnline";
export * from "./inseason";
export * from "./dfoNotice";
export * from "./prefetch";
// (T238) More → Offline maps, headless
export * from "./offline";
// (T254) low-bandwidth mode: the Data setting, the platform's word and the meter as one mode; what is downloading
export * from "./net";
export * from "./standingNotices";

export * from "./layout";
export * from "./gestures";
export * from "./leave";
export * from "./menu";
export * from "./report";
export * from "./claritySend";
export { useReportDrafts, reportDrafts, type ReportDrafts } from "./reportDrafts";
export * from "./errorLog";
export * from "./crashReport";
export { createFirstStart, type FirstStart, type FirstStartStore } from "./firstStart";
// (T1016) a page older than what the server serves: the triage that tells it from a defect, the notice and its one action
export * from "./replaced";
// (T1330) where the reader was, kept across the restart that applies a data update
export * from "./resume";
// (T1330) the popup once new data is downloaded
export * from "./dataUpdate";
// (T234) phone-only notifications: the settings, the permission asked when something is turned on, the schedule
export * from "./notify";
export * from "./startLink";
export * from "./mapSpot";
export { createLastPlace } from "./lastPlace";
export * from "./appLink"; export * from "./linkFail";
export * from "./myLocation";
export * from "./parkingHere";
