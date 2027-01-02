/**
 * @app/core — domain logic. Pure TypeScript, no React, no platform.
 *
 * Flow, gauge trust, the zoom ladder and the trace. The Regulations page's logic is
 * `./regs` (re-exported through `./regulations`) — pure functions from a hydrated `RegsInputs` to a `RegsPage`. The
 * day's STATUS of a section or a water is (`./statusIndex`, read through `./status`). How old a value is, and how that
 * is said, is `./freshness`.
 *
 * A PURE BARREL: no logic lives here (T61 2.15).
 */

export * from "./flow";
export * from "./standing";
export * from "./standingRows";
export * from "./readingHoles";
export * from "./trace";
export * from "./ladder";
export * from "./trust";
export * from "./section";
export * from "./regulations";
export * from "./status";
export * from "./statusIndex";
export * from "./access";
export * from "./accessTags";
export * from "./ageClosed";
export * from "./lakeFacts";
export * from "./stocking";
export * from "./depthCharts";
export * from "./stockAlerts";
// (T1332) the water facts: the release's three water-facts files, decoded per water (no UI yet)
export * from "./waterFacts";
// (T1332 stage C) the Info card's facts in words: tiles, fish seen, reach (R3), along the river, runs (F5), access marks
export * from "./infoWords";
export * from "./borderLakes";
export * from "./infoCard";
export * from "./factsCards";
export * from "./factsCharts";
export * from "./hatches";
export * from "./infoReach";
export * from "./infoAlong";
export * from "./infoRuns";
export * from "./infoAccess";
// (T1332 stage C, M2) the Info card's maps: the pinned lake map's rule, the stream map card, the access marks' map words
export * from "./infoMap";
export * from "./dayWords";
export * from "./salmon";
export * from "./salmonFeed";
export * from "./dfoClosures";
export * from "./salmonIssues";
export * from "./runTiming";
export * from "./inseason";
export * from "./inseasonWindow";
export * from "./inseasonKeep";
export * from "./inseasonInbox";
export * from "./glance";
export * from "./method";
export * from "./paint";
export * from "./sliced";
export * from "./search";
export * from "./searchGeometry";
// (T247) the in-memory search index: typos, management units, regions, towns
export * from "./searchIndex";
export * from "./lakeGroups";
export * from "./recentSearches";
export * from "./near";
export * from "./nearbyWaters";
export * from "./day";
// (T382) the ONE place the app reads the device clock: instants (`now`) and the B.C. day (`bcNow`, `bcToday`)
export * from "./clock";
export * from "./sun";
export * from "./conditions";
export * from "./bigChange";
export * from "./conditionsMap";
export * from "./ice";
export * from "./dayLink";
// (T377) one watershed group's standing per forecast day
export * from "./basinDays";
export * from "./forecastFrom";
export * from "./gaugeSide";
export * from "./change";
export * from "./changeWords";
export * from "./chartZoom";
export * from "./photoZoom";
export * from "./photoViewer";
export * from "./routeMap";
// (T1005) a browser that cannot draw the map (no WebGL): the words and the one error reported
export * from "./mapUnavailable";
// (T1005) the web's platform line: a reader, a crawler or a driven browser
export * from "./webAgent";
export * from "./temperature";
export * from "./install";
export * from "./firstDownload";
export * from "./pairing";
export * from "./menu";
export * from "./tabSources";
export * from "./salmonSheets";
export * from "./iconSet";
export * from "./more";
// (T238) More → Offline maps: each region's size, kept or not, save / remove, storage used
export * from "./offline";
export * from "./regionPages";
// (T248) the first-run walkthrough and the Help page, generated from the legend tokens
export * from "./help";
// (T231) the data updates in words: the sources' lines, the sync icon's failure sheet, the toast
export * from "./updates";
// (T1330) a data release is put in use by restarting the app, watched
export * from "./restart";
// (T1330 review) a permission dialog, a picker or the share chooser is not a return from the background
export * from "./externalFlow";
// (T251) the app's version (one source, the release gate) and the Updates log's events and words
export * from "./appVersion";
export * from "./trimSlash";
// (T676 item 2) a feed index newer than the app: refused, the capture kept, the update prompt raised
export * from "./feedGate";
// (T390) a newer app: the channel, once a day, the gentle and the strong prompt
export * from "./appUpdate";
export * from "./updateLog";
export * from "./imagery";
export * from "./staleness";
export * from "./freshness";
export * from "./gaugeFeed";
export * from "./feedFile";
export * from "./riverClarity";
export * from "./outlookWords";
export * from "./damWords";
export * from "./clarityPlaces";
export * from "./riverLists";
export * from "./likeVisit";
export * from "./weatherFigure";
export * from "./grouped";
export * from "./tone";
export * from "./format";
export * from "./a11y";
export * from "./spotVisits";
export * from "./clarityAnswer";
export * from "./gestures";
export * from "./waterViews";
export * from "./tabs";
export * from "./answers";
export * from "./spotWords";
// (T1317) the spot page and a visit's page: their words, the one table and the summary card
export * from "./spotLink";
export * from "./spotPageWords";
export * from "./visitTable";
export * from "./visitSummary";
export * from "./visitRecord";
export * from "./linkFailed";
export * from "./permissions";
export * from "./approxFix";
// (T864) is the device near enough to B.C. for its position to mean anything here
export * from "./nearBc";
export * from "./uiWords";
export * from "./otherNames";
export * from "./ends";
export * from "./place";
export * from "./waterNav";
export * from "./mapRail";
// (T385) the water header's Share: its words, and the production link it sends
export * from "./share";
export * from "./storeLinks";
export * from "./joinTest";
export * from "./gaugePage";
export * from "./spotPins";
export * from "./layers";
export * from "./mapKey";
export * from "./depthUnits";
export * from "./units";
export * from "./footPickers";
export * from "./obstacles";
export * from "./obstacleIcons";
export * from "./tidal";
// (T292) a tapped sewage lagoon / tailings pond / dump: what it is, and that it is not a fishing water
export * from "./notFishing";
export * from "./dayPicker";
// (T254) bad connections in words: the Data setting, the slow / offline banner, waiting and missing parts, the rule book offer
export * from "./net";
// (T368) one way a caught failure is reported, from every package; the environment (offline, a refused permission) never
export * from "./failure";
// (T1164) a screen that could not be drawn: what it says, and the two ways on
export * from "./screenFault";
// (T1016) a page older than what the server serves now (a pruned release, a site deploy): a known state, said with one action
export * from "./replaced";
// (T234) phone-only notifications: gauge alerts (once per crossing) and new data ready, their words
export * from "./alerts";
export * from "./chartTicks";
// (T234 v1.1) the app's changelog: one source, bundled; the incoming version's bullets travel in the version file
export * from "./changelog";
export * from "./chartMarks";
// (T732) Android's phone backup: which photos fit beside the spots under the 25 MB quota, and the line that says so
export * from "./backupSet";
export * from "./addSpot";
export * from "./addSpotWords";

// (T1497, T1483) the map chrome words of the 0.12.1 picks
export * from "./mapChromeWords";

// (0.12.1) a point typed into search (T1482), and the spot's picked day (T1476)
export * from "./searchPoint";
export * from "./spotDayPane";
export * from "./accessFold";
export * from "./lakeRunDam";
export * from "./pausedMap";
export * from "./estimateRank";
export * from "./changeChartLook";
export * from "./mapGuard";
export * from "./loadOnce";
