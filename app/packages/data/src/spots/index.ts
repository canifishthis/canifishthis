/**
 * Spots — the user's own records.
 *
 * The store is a platform pair behind a relative import, so a package `exports` target
 * cannot defeat platform resolution (which is exactly what happened with the bundle
 * driver: naming the file directly handed the web build the native one).
 */
export type { Spot, SpotReading, SpotWeather, WeatherSample, DailyWeather, DailyGauge, LeadUp, Visit, VisitSpot } from "./model";
// T294 / T1317: a spot holds every visit; each reads as a spot (`visitSpot`) and is written back alone (`withVisit`)
export { addVisit, captureVisit, latestVisitId, onVisit, rateVisit, removeVisit, rereadVisitRecord, spotOf, spotVisits,
         visitIdOf, visitSpot, withVisit } from "./visits";
export { spotLabel, isUntitled } from "./model";
export { captureSpot, type WeatherSource } from "./capture";
export type { Folder } from "./folders";
export { openSpots, openFolders, openLayerStore, openLikeStore, openSalmonFeedStore, openGaugeHistoryStore, openInSeasonStore, openInSeasonSeenStore, openInSeasonInboxStore, openFirstRunStore, openDataModeStore, openWalkthroughStore, openLocationAskStore, openAppUpdateStore, openRecentSearchStore, openRunSpeciesStore,
         openUpdateStore, openUpdateLogStore, openReportOutboxStore, openCrashSettingStore, openZoomButtonsStore, openCrashPendingStore, openCrashExitStore,
         openInstallIdStore, openNotifyStore, openHeldCopyStore, openPushStore } from "./store";
export { openSpotsWith, type SpotsFs } from "./core";
// (T1317) the spot page's ⋯ Move to folder: the folders' file and the move
export { folderOf, moveSpot, type Folder, type FolderStore } from "./folders";
export { openMeteo } from "./weather";
export { needsRefresh, refreshReason, refreshSpot, spotWantsRefresh } from "./refresh";
// T1317 B: a visit's readings for the one table (the week before, then the hour before / at / after)
/** @public */
export { visitReadings, type VisitReadings } from "./readings";
export { observedLine, skyIcon, spotHeadline, spotRecordSummary, spotPlaceLine, spotTraceLine, spotWaterLine, spotReadingFigure, spotRowLines, weatherTrend, LEAD_UP_WORDS, leadUpDayLabel,
         leadUpGaugeCells, leadUpGaugeMeta, leadUpGaugeSentence, leadUpGaugeTrend, leadUpGaugePending, leadUpQuantity,
         leadUpUnit, leadUpRainLine, leadUpWeatherCells, leadUpWeatherPending, leadUpWeatherSentence, PHOTO_WORDS,
         photoCounter, photoFailed, photoLabel, removePhotoLabel, staleSpotsLine } from "./words";
export { DRAFT_WORDS } from "./words";
// S1: the week before a visit, and a spot's photographs (the platform pair behind `./photoStore`)
export { leadUpPendingDays } from "./leadup";
export { isPhotoRef, type PhotoSource, type PhotoStore, type PickedPhoto } from "./photos";
export { openPhotos } from "./photoStore";
// T732: the phone backup's photo set (compressed copies, newest first, fitted to the quota) and the restore of its copies
export { syncBackupSet } from "./backupSet";
// T51: "Like your visit?" — the inputs to core's `likeDay`, and the last fetched forecast kept for offline
export { comingConditions, fetchLike, NOTHING_FETCHED, readLike, visitConditions, visitHour, writeLike,
         type LikeFetched, type LikeSources, type LikeStore } from "./likeVisit";
// T170: the visit day's flow from the day's record — the one read (`flowOnDay`), HYDAT from our data host, the fill
export { dayFlowAskable, dayFlowStation, fillDayFlow, storedHydat, readingIsTheDays, visitDay, type DayFlowAnswer,
         type HydatDaily } from "./dayFlow";
// Q161: the trip day's gauge panel for a spot added for an earlier day
export { savedGauges } from "./dayFlow";
export { DAY_FLOW_WORDS, DAY_PANEL_WORDS, dayFlowLine } from "./words";

export type { SkyIcon } from "./words";
