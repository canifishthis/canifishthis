/**
 * (T1423, owner 2026-12-05: "no spot code on the shipped web") THE APP'S SPOTS, phone only: the spots store, the photos
 * and their backup set, every write (`useSpots`), the refresh and the refresh on reconnect, the saved-id follow, and
 * "Get the flow for that day". Moved out of App.tsx so the shipped web never loads it: `spotsApp.web.ts` is the web's,
 * all empty, and the Shell then draws the "Get the app" notice (`@app/ui-native` spotParts). Chosen by file at bundle
 * time (rule 34a); a store-shots build resolves THIS file (spot-parts.js).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { fillDayFlow, onVisit, visitIdOf, openPhotos, openSpots, spotWantsRefresh, refreshSpot, syncBackupSet,
         type DayFlowAnswer, type Spot } from "@app/data/spots";
import { followSavedItems } from "@app/data";
import { connectivity } from "@app/ui-native";
import { reportFailure, useRefreshOnReconnect, useSpots, type SpotPhotos } from "@app/ui";
import { notifications } from "./notify";
import { PHOTO_SOURCES, pickPhoto } from "./pickPhoto";
import type { SpotsAppDeps, SpotsApp } from "./spotsApp";

/** (T732) The phone backup's photo set: Android's cloud backup only (25 MB quota; see `@app/data` `syncBackupSet`). */
const BACKUP_SET = Platform.select({ android: true, default: false });

/** `useSpotsApp(deps)`: the spots' state and the props the Shell takes for them (see `spotsApp.d.ts`). */
export function useSpotsApp({ dataSource, weather, feed, hydat, online }: SpotsAppDeps): SpotsApp {
  // Spots live in their own store — a `.spots` file on a phone. Never in the release: that is replaced wholesale on every update.
  const spotStore = useMemo(() => openSpots(), []);
  // S1: a spot's photographs — files beside the spots file — and the platform's picker (`./pickPhoto.native.ts`). The
  // user's own: never in a release, never uploaded.
  // (T732) `photoEpoch`: a new store when photos were put back from the backup set (a restored phone), so every tile
  // that drew "no photo" asks again; `backupLine`: what the Spots tab says the phone's backup holds (Android only)
  const [photoEpoch, setPhotoEpoch] = useState(0);
  const [backupLine, setBackupLine] = useState<string | null>(null);
  const photoStore = useMemo(() => openPhotos(), [photoEpoch]);   // eslint-disable-line react-hooks/exhaustive-deps
  const photos = useMemo<SpotPhotos>(
    () => ({ store: photoStore, pick: pickPhoto, sources: PHOTO_SOURCES, backupLine }), [photoStore, backupLine]);
  const [refreshing, setRefreshing] = useState(false);
  // P01: every write awaited and serialised; a failure reaches the screen that asked
  const spotsHook = useSpots(spotStore);
  const spots: Spot[] = spotsHook.spots.state === "ready" ? spotsHook.spots.value : [];
  // (T732) THE PHONE BACKUP'S PHOTO SET, in step with the spots: at the start and after every save or delete (the list
  // changes). Android only: its cloud backup has a 25 MB quota; iCloud carries the photos as kept (no set, no line).
  const spotsReady = spotsHook.spots.state === "ready";
  useEffect(() => {
    if (!BACKUP_SET || !spotsReady) return;
    let live = true;
    syncBackupSet(spots, () => spotStore.list()).then((r) => {
      if (!live || !r) return;
      setBackupLine(r.line);
      if (r.restored.length) setPhotoEpoch((n) => n + 1);
    }, reportFailure);
    return () => { live = false; };
  }, [spots, spotsReady]);
  const refreshSpots = useCallback(async () => {
    if (!dataSource) return;
    setRefreshing(true);
    // through `patch`: a spot deleted or edited meanwhile is never overwritten (P01)
    // the source reads the station's daily means for a spot's week before (S1); the feed's index tells a
    // station it does not carry (settled) from a feed not reached (asked again)
    // (T170) and HYDAT for the visit day's own flow where the reading is not the day's
    try { await spotsHook.refresh((s) => refreshSpot(s, weather, dataSource, feed, { hydat })); }
    catch { /* said by spotsHook.error; the list keeps what was saved */ }
    finally { setRefreshing(false); }
  }, [dataSource, spotsHook, weather, feed, hydat]);
  // (T255) back online (or opened online) with a spot made offline: its weather and gauge context fill in by themselves
  useRefreshOnReconnect(dataSource ? { online, subscribe: (on: (o: boolean) => void) => connectivity.subscribe(on) } : null,
                        spots.some((s) => spotWantsRefresh(s)), refreshSpots);
  // (T555 item 5) ONCE PER RELEASE OPENED (a cold start and an applied update, the one path): a spot's or an alert's
  // water id that this release absorbed into another water is rewritten to the id in use (`core.item_alias`)
  const spotsRef = useRef(spotsHook);
  spotsRef.current = spotsHook;
  useEffect(() => {
    if (!dataSource) return;
    followSavedItems(dataSource, {
      spots: { list: () => spotStore.list(), rewrite: (fill) => spotsRef.current.refresh(fill) },
      alerts: notifications ? notifications.settings : null,
    }).catch(reportFailure);
  }, [dataSource, spotStore]);
  return {
    spots, photos, refreshing,
    onSaveSpot: spotsHook.save, onPatchSpot: spotsHook.patch, onDeleteSpot: spotsHook.remove, onRefreshSpots: refreshSpots,
    spotsError: spotsHook.spots.state === "failed" ? spotsHook.error : null,
    // T170 "Get the flow for that day": that one spot, through the same fill a refresh uses; the others come back as
    // they are (no write), and an edit made meanwhile wins (`refresh`'s patch)
    onDayFlow: async (spot) => {
      if (!dataSource) throw new Error("spotsApp: the day's flow was asked before the release was in use");
      let answer: DayFlowAnswer | null = null;
      await spotsHook.refresh(async (s) => {
        if (s.id !== spot.id) return s;
        // (T294) the visit the page shows (`spot` is the spot read as it), written back to that visit alone
        return onVisit(s, visitIdOf(spot), async (v) => {
          const got = await fillDayFlow(v, { source: dataSource, hydat });
          answer = got.answer;
          return got.spot;
        });
      });
      return answer;
    },
  };
}
