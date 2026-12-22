/**
 * @app/data — ONE interface, one implementation per platform.
 *
 * The shapes are in types.ts and the interface, `WaterSource`, in source.ts. Every method exists because a screen asks
 * for it (the query census in "One Interface, Two Storages" §1), and every one is in the
 * conformance suite, which runs against EVERY implementation. That suite is what stops
 * the phone and the browser answering the same question two ways — the v1 failure where
 * `waterbodyDataService.ts` was 1,157 lines on web and 116 on mobile.
 *
 * One shape carries the design: bulk reads take an ARRAY, because the map
 * colours a viewport, not a feature — `panelsFor` and `lakeStationsFor` (who speaks: `speakerFor`, standing.ts).
 *
 * REGULATIONS ARE NOT READ HERE. There is no rule, rule-set or licensing query on this
 * interface: regulations are not integrated, and `@app/core`'s `regulations.ts` says where
 * they plug in and which bundle tables they will read.
 */
export * from "./types";
export { ITEM_ID_KINDS, isItemId, itemIdKind } from "./itemId";
export type { WaterSource } from "./source";
/** The driver seam (`Db`: four methods), for the layers that hand one to `@app/data` (T03). */
export type { Db, Row } from "./sql/db";
export { FEED_TTL_MS, httpFeed, type GaugeFeed } from "./feed/http";
export { stationChartSource, type StationClim } from "./feed/stationSource";
export { gaugeHistory } from "./feed/history";
export { draftSeriesOf } from "./sql/shared";
export { httpSalmonFeed, type SalmonFeedSource } from "./feed/salmon";
export { httpInSeason, type InSeasonData, type InSeasonSource } from "./feed/inseason";
export { httpRunTiming, type RunTimingSource } from "./feed/runtiming";
export { openRunTimingStore } from "./spots/runTimingStore";
export * from "./panel";
export * from "./standing";
export type { Basin } from "./basinGrid";
export { downstreamWater } from "./downstream";
export { fetchVerified, verify } from "./fetchVerified";
export { parseManifest, loadManifest, pair, type Held, type Manifest, type SynopsisAppend } from "./manifest";
export { tilesHandles } from "./tileKeys";
export { sha256Hex } from "./sha256";
export * from "./update";
export * from "./net";
export { openProbe } from "./openProbe";
export { followSavedItems } from "./savedIds";
export * from "./notify";
export { createMapGuard } from "./mapguard/guard";
