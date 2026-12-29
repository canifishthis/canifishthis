/**
 * WHAT OPENS BY ITSELF, ONE AT A TIME (T1795, moved out of Shell.tsx as it was): after the first-run notice the guided walkthrough, then the
 * phone's location question (T2120), then the bell, then a newer version of the app, then new data, then a spot left unfinished. `Shell.tsx` draws each.
 */
import { useEffect, useMemo } from "react";
import { appTooOld, appVersionNeeded } from "@app/core";
import { openSpotDraftStore } from "@app/data/spots";
import { useAppUpdate, useDataUpdatePopup, useOpenAtMe, useSpotDraft, type MyLocation, type useInSeasonInbox, type useSync } from "@app/ui";
import { SPOTS_HERE } from "../spotParts";
import { useGuide } from "../Walkthrough";
import type { ShellProps } from "./props";

export function usePopups({ p, source, noticeOpen, onMapTab, bellOpen, inbox, sheetUp, updates, offline, resumed, updateAsk, spotAsked, adding, me, opensHere }: {
  p: Pick<ShellProps, "walkthrough" | "appUpdater" | "appUpdateStore" | "onAppUpdateStarted" | "locate" | "locationAsk" | "photos" | "spotsReady" | "spots">;
  source: ShellProps["source"];
  /** (T236) the first-run notice is up: nothing else opens by itself meanwhile */
  noticeOpen: boolean;
  onMapTab: boolean;
  /** the bell was opened by hand */
  bellOpen: boolean;
  inbox: Pick<ReturnType<typeof useInSeasonInbox>, "open" | "shown">;
  /** a page or sheet the reader opened is up */
  sheetUp: boolean;
  updates: ReturnType<typeof useSync>["updates"];
  offline: boolean;
  /** (T605) how often the app has come back to the front */
  resumed: Parameters<typeof useAppUpdate>[2]["resume"];
  /** (T234) the last ask for the app update, from a tapped notification */
  updateAsk: number;
  /** (T1572) a shared spot's question is up */
  spotAsked: boolean;
  /** a spot is being added */
  adding: boolean;
  /** (T384) my location, and whether this open goes to the reader (`opensAtMe`) */
  me: MyLocation | null; opensHere: boolean;
}) {
  const guide = useGuide(p.walkthrough ?? null, noticeOpen || !onMapTab);
  // (T2120, ui-g-map 3) the phone's location question waits for the tour's end or its Skip: it stood over the first card, the map unseen.
  // And one opened by itself at that same moment stood under it: the bell's sheet and the rest wait for its answer
  const place = useOpenAtMe(me, p.locate ?? null, p.locationAsk ?? null, opensHere, !noticeOpen && !guide.open && !guide.pending && !bellOpen);
  /** (T230, T700) the bell's sheet is up: from the bell, or by itself once for an in-season notice not on the map yet
   *  (the same expression as `InSeasonNotice`'s `open`, in Shell.tsx) */
  const bellUp = (inbox.open && !noticeOpen && !guide.open && !guide.pending && !place.up) || bellOpen;
  // (T867) opening the inbox reads what it shows: this open's "New" is what was unread now
  const { shown: inboxShown } = inbox;
  // (T867 review) only when the sheet is in front: not under the walkthrough about to open
  const inboxInFront = bellUp && !guide.pending;
  useEffect(() => { inboxShown(inboxInFront); }, [inboxInFront, inboxShown]);
  /*
   * (T888) THE POPUP ON OPENING (a newer version, once; then the bell) waits behind the first-run notice, the walkthrough
   * (due or under way), the bell's sheet (open, or opening by itself for an in-season notice), and anything else up (`sheetUp`) — so
   * a late check or a return to the app never stacks its window over another. The bell's sheet shown while it is due
   * (`bell`: opened from the new-version notification, say) answers that version: closing the bell pops nothing.
   */
  const popupsHeld = noticeOpen || guide.open || guide.pending || place.up || bellOpen || inbox.open || sheetUp;
  const appUpdate = useAppUpdate(p.appUpdater ?? null, p.appUpdateStore ?? null,
                                 // (T676 item 2) a release or a live feed this app is too old for: the same prompt
                                 { offline, tooOld: appTooOld(updates), needs: appVersionNeeded(updates),
                                   ask: updateAsk, resume: resumed, held: popupsHeld, bell: bellUp, onStarted: p.onAppUpdateStarted });
  // (T1330) the downloaded-data popup: held back as the app-update popup is, and behind it while it is up
  const dataPopup = useDataUpdatePopup(updates?.release ?? null, popupsHeld || !!appUpdate?.popup);
  // (T2039) a spot that was being written when the phone ended the app: offered once nothing else is up
  const draftStore = useMemo(() => (SPOTS_HERE ? openSpotDraftStore() : null), []);
  const unfinished = useSpotDraft(draftStore, source, p.photos?.store, p.spotsReady ? p.spots ?? [] : null,
                                  popupsHeld || !!appUpdate?.popup || !!dataPopup.popup || spotAsked, adding);
  return { guide, place, bellUp, appUpdate, dataPopup, unfinished, draftStore };
}
