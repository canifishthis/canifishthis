/**
 * Spots — the user's own records.
 *
 * The store is a platform pair behind a relative import, so a package `exports` target
 * cannot defeat platform resolution (which is exactly what happened with the bundle
 * driver: naming the file directly handed the web build the native one).
 */
export type { Spot, SpotReading, DailyWeather, DailyGauge, LeadUp, Visit, VisitSpot } from "./model";
// T294 / T1317: a spot holds every visit; each reads as a spot (`visitSpot`) and is written back alone (`withVisit`)
export { addVisit, captureVisit, latestVisitId, onVisit, rateVisit, removeVisit, rereadVisitRecord, withRereadRecord, spotOf, spotOnly, spotVisits,
         visitIdOf, visitSpot, withVisit, withVisitOf } from "./visits";
export { spotLabel, isUntitled } from "./model";
export { hasSameSpot, spotFromSharedLink } from "./sharedSpot";
export { captureSpot, type WeatherSource } from "./capture";
export { openSpots, openFolders, openLayerStore, openLikeStore, openSalmonFeedStore, openGaugeHistoryStore, openInSeasonStore, openRiverStore, openClarityStore, openClarityPlacesStore, openStockingStore, openDepthChartStore, openInSeasonSeenStore, openInSeasonInboxStore, openFirstRunStore, openDataModeStore, openWalkthroughStore, openLocationAskStore, openAppUpdateStore, openRecentSearchStore, openRunSpeciesStore,
         openUpdateStore, openUpdateLogStore, openReportOutboxStore, openReportRefusedStore, openClarityOutboxStore, openClarityRefusedStore, openCrashSettingStore, openZoomButtonsStore, openThemeStore, openUnitsStore, openForecastModelStore, openLastPlaceStore, openSpotDraftStore, openCrashPendingStore, openCrashExitStore, openMapCacheStore, openSatelliteSweepStore,
         openInstallIdStore, openNotifyStore, openHeldCopyStore, openPushStore, openMapGuardStore, openFirstStartStore } from "./store";
export { openSpotsWith, type SpotsFs } from "./core";
// (T1317) the spot page's ⋯ Move to folder: the folders' file and the move
export { createFolder, deleteFolderSaved, folderOf, moveSpot, renameFolder, type Folder, type FolderStore } from "./folders";
export { openMeteo } from "./weather";
export { needsRefresh, refreshReason, refreshSpot, spotWantsRefresh, flowHoursFillable, windowFillable } from "./refresh";
// T1317 B: a visit's readings for the one table (the week before, then the hour before / at / after)
export { visitReadings } from "./readings";
export { observedLine, skyIcon, spotTraceLine, spotReadingFigure, spotRowLines, noVisitRowLines, LEAD_UP_WORDS, leadUpDayLabel,
         leadUpGaugeCells, leadUpGaugeMeta, leadUpGaugeSentence, leadUpGaugeTrend, leadUpGaugePending, leadUpQuantity,
         leadUpUnit, leadUpRainLine, leadUpRows, leadUpWeatherCells, leadUpWeatherPending, leadUpWeatherSentence, PHOTO_WORDS,
         photoCounter, photoFailed, photoLabel, removePhotoLabel, somePhotosFailed, staleSpotsLine } from "./words";
export { DRAFT_WORDS } from "./words";
// S1: the week before a visit, and a spot's photographs (the platform pair behind `./photoStore`)
export { leadUpPendingDays } from "./leadup";
export { isPhotoRef, type PhotoSource, type PhotoStore, type PickedPhoto } from "./photos";
export { openPhotos } from "./photoStore";
// T732: the phone backup's photo set (compressed copies, newest first, fitted to the quota) and the restore of its copies
export { syncBackupSet } from "./backupSet";
export { sentPhoto } from "./sentPhoto";
// T51: "Like your visit?" — the inputs to core's `likeDay`, and the last fetched forecast kept for offline
export { comingConditions, fetchLike, NOTHING_FETCHED, readLike, visitConditions, visitHour, writeLike,
         type LikeFetched, type LikeSources, type LikeStore } from "./likeVisit";
// T170: the visit day's flow from the day's record — the one read (`flowOnDay`), HYDAT from our data host, the fill
export { dayFlowAskable, dayFlowOf, dayFlowStation, fillDayFlow, storedHydat, readingIsTheDays, visitDay, type DayFlowAnswer,
         type HydatDaily } from "./dayFlow";
// Q161: the trip day's gauge panel for a spot added for an earlier day
export { savedGauges } from "./dayFlow";
// (T1927) a visit drawn with the flow of its own hour
export { atItsHour } from "./hourFlow";
export { DAY_FLOW_WORDS, DAY_PANEL_WORDS, dayFlowLine } from "./words";

export type { SkyIcon } from "./words";
