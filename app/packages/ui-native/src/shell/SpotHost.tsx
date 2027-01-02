/**
 * AN OPEN SPOT, over the map it was opened from (or, T131, over a water): its page, its visits' pages and the tab bar under it
 * (T62 3.4: out of the Shell). The edit drafts are held by the Shell (`useSpotEdit`), so leaving the screen cannot strand half an
 * edit inside an unmounted component.
 *
 * (T1317, owner 2026-11-30: "A: spot + visit pages") TWO PAGES, ONE HOST: the SPOT's page (`SpotPage`) and, from a visit card, that
 * VISIT's page (`VisitPage`). The visit page is a back layer over the spot page, not a route: the system back and the iOS edge swipe
 * return to the spot page. "Add a visit" is the add flow's (`onAddVisit`, step 3 of it): this host no longer reads a visit itself.
 */
import { now, shiftVisitDay, spotBack, spotReportWhere, SPOT_REACH_KM, type ReportWhere } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import type { MutableRefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { nextRating, parkingHere, rereadVisit, reportFailure, spotPageView, spotSaveFailed, tabsAsRail, useBackLayer, useLayoutClass,
         useSpotShare, useSpotOutside, useSpotToday, useUnits, visitPageView, type RefreshNone, type SharePort, type SpotPhotos, type useDayFlow, type useLikeVisit } from "@app/ui";
import { folderOf, isUntitled, moveSpot, removeVisit, spotLabel, visitSpot, withRereadRecord, withVisit, withVisitOf, type FolderStore, type Spot } from "@app/data/spots";
import type { AddVisitOptions } from "@app/ui";
import type { Camera, TileEndpoints } from "@app/map";
import type { Locate } from "@app/ui";
import { ParkingPick } from "../spot/ParkingPick";
import { FolderPick } from "../spot/FolderPick";
import { SpotPage } from "../spot/SpotPage";
import { SpotShareSheet } from "../spot/SpotShareSheet";
import { VisitPage } from "../spot/VisitPage";
import { ClarityTell } from "../clarity/ClarityTell";
import { TABS, TabBar } from "../TabBar";
import { NavRail } from "../NavRail";
import type { Palette } from "../theme";
import type { ShellNav } from "./useShellNav";
import type { PendingLeave, useSpotEdit } from "./useSpotEdit";
import { useSpotFolders } from "./useSpotFolders";
import { openDirections } from "../directions";

/** The open spot's visit-day flow block and its action (`useDayFlow`). */
type DayFlowBlock = ReturnType<typeof useDayFlow>;

type Point = { lat: number; lon: number };
const same = (a?: Point | null, b?: Point | null) => (a?.lat ?? null) === (b?.lat ?? null) && (a?.lon ?? null) === (b?.lon ?? null);

export function SpotHost({ viewing, spotEdit, nav, palette, camera, like, dayFlow, photos, onSaveSpot, onPatchSpot, onDeleteSpot,
                           onRefreshSpots, refreshing, refreshNone = null, show, onAddVisit, tiles, theme, locate, names, folders: folderStore,
                           onReport, sharePort, visitSources, loader = null }: {
  viewing: Spot; spotEdit: ReturnType<typeof useSpotEdit>; nav: ShellNav; palette: Palette;
  camera: MutableRefObject<Camera>;
  like: ReturnType<typeof useLikeVisit>; dayFlow: DayFlowBlock;
  photos?: SpotPhotos;
  onSaveSpot?: (spot: Spot) => void | Promise<void>;
  /** one spot changed as the store holds it now (`useSpots.patch`); absent: a visit is not edited, and no "Read the day again" */
  onPatchSpot?: (id: string, change: (spot: Spot) => Spot) => Promise<void>;
  onDeleteSpot?: (id: string) => void | Promise<void>;
  onRefreshSpots?: () => void | Promise<void>; refreshNone?: RefreshNone | null;
  refreshing?: boolean;
  /** THE ONE SHOW (the rail's): the Map tab, framed on the spot with its pin. */
  show: (s: Spot) => void;
  /**
   * (T1317) "Add a visit": the add flow, entered at its step 3 for this spot (the Shell's route). Absent: no button.
   * `visitSources`: what a visit's day change reads the day with (`rereadVisit`); absent, a changed day keeps its old record, said as such.
   */
  onAddVisit?: (id: string) => void;
  visitSources?: AddVisitOptions | null;
  /** the parking picker's map, and the phone's location for "Use my location" */
  tiles?: TileEndpoints; theme: string; locate?: Locate | null;
  /** (T819 item 7) the release's station names, so the page names its gauges */
  names?: ReadonlyMap<string, string>;
  /** (T1334) the folders' file: names the spot's folder, and "Move to folder"; absent: neither */
  folders?: FolderStore;
  /** (T1197) Report a problem: opens the report form with this context (`menu.report(where)`); absent: no row */
  onReport?: (where: ReportWhere) => void;
  /** Share (the phone's sheet, the web's share or clipboard): absent: no Share */
  sharePort?: SharePort | null;
  /** (T2098) the open release: the Rules button and the line of today; null: neither */
  loader?: ReleaseLoader | null;
}) {
  const units = useUnits();   // (T1458) the visit's weather in the reader's units
  const { edit, setEdit, visitEdit, setVisitEdit, visitSave, dropVisitEdit, savingVisit, setSavingVisit, photoEdit, spotError, setSpotError, pendingTab, setPendingTab, leaveGate, shownVisit,
          setShownVisit, visitSaved, setVisitSaved } = spotEdit;
  const { route, tab, back, toTab } = nav;
  const tabsRail = tabsAsRail(useLayoutClass());
  const [pickingParking, setPickingParking] = useState<Point | null | false>(false);
  /** (T1658) the visits whose day is being read again */
  const [rereading, setRereading] = useState<ReadonlySet<string>>(new Set());
  const [parkingNotice, setParkingNotice] = useState<string | null>(null);
  // (T1700) a location asked for the parking belongs to the edit that asked, and to the parking as it was: a later choice, or that
  // edit's end, drops it
  const parkingAsk = useRef(0);
  const editing = edit !== null;
  useEffect(() => () => { parkingAsk.current++; }, [viewing.id, editing]);
  // the folder picker: from ⋯ Move to folder (moves at once) or from the edit's folder row (sets the draft)
  const [pickingFolder, setPickingFolder] = useState<"move" | "edit" | null>(null);
  const share = useSpotShare(sharePort ?? null, viewing);
  // (T2098) the water's rules, at the part nearest to the spot, and what they say of today
  const spotToday = useSpotToday(loader, viewing), outside = useSpotOutside(loader, viewing), { item, lat, lon } = viewing;
  const [openingRules, setOpeningRules] = useState(false);
  /** an edit or a visit's page is opened: a water still being looked up opens nothing over it, or what is typed there would go unasked */
  const rulesAsk = useRef(0);
  const stopOpening = () => { rulesAsk.current++; setOpeningRules(false); nav.opener.cancel(); };
  // (T1572) a spot with visits asks "Include my visits (N)" before its link is made; one with none sends at once
  const [sharing, setSharing] = useState(false);
  const shareControl = share ? { press: () => (share.visits > 0 ? setSharing(true) : share.press(false)), said: share.said, busy: share.busy } : null;
  const { folders, error: foldersError } = useSpotFolders(folderStore, viewing.id, viewing.folder);
  const folderName = folderOf(viewing, folders)?.name ?? null;

  // the visit page open (a removed visit's id reads as the spot page)
  const openId = shownVisit !== null && viewing.visits.some((v) => v.id === shownVisit) ? shownVisit : null;
  // BACK on a visit's page returns to the spot's page (not a route: a layer), unless its edit is open (that has its own)
  useBackLayer(openId !== null && visitEdit === null, () => setShownVisit(null));

  // the visit whose page is open; none while the spot page shows (a spot may have no visit at all, T1317 E)
  const shown = openId !== null ? visitSpot(viewing, openId) : null;
  const ts = now();
  const dirty = (edit !== null && (edit.title !== viewing.title || edit.about !== viewing.about || edit.folder !== viewing.folder
                                   || !same(edit.parking, viewing.parking)))
    || (visitEdit !== null && shown !== null && (visitEdit.visitedAt !== shown.visitedAt || visitEdit.rating !== shown.rating
                               || visitEdit.clarity !== shown.clarity || visitEdit.notes !== shown.notes
                               || photoEdit.busy || photoEdit.refs.join("\n") !== shown.photos.join("\n")));
  /** the tab asked for, read when a save ENDS (it can be pressed while the save reads the new day) */
  const pendingRef = useRef(pendingTab);
  pendingRef.current = pendingTab;
  // (T1709) an alert or a link tapped over an unsaved edit asks first, as a tab does (P01)
  useEffect(() => {
    leaveGate.current = dirty ? (go) => { setPickingParking(false); setPickingFolder(null); setPendingTab({ go }); return true; } : null;
    return () => { leaveGate.current = null; };
  }, [dirty, leaveGate, setPendingTab]);
  /** Save; true only when it was written (a caller that goes on after it goes on only then) */
  const saveOr = async (next: Spot, what: "moved" | "visitDeleted"): Promise<boolean> => {
    try { await onSaveSpot!(next); setSpotError(null); return true; }
    catch (e) { reportFailure(e); setSpotError(spotSaveFailed(e, what)); return false; }
  };
  /**
   * (T1317 review) A VISIT'S DAY CHANGED: its record is read again for the new day (`rereadVisit`). A read that fails or finds nothing
   * (offline) is reported and the OLD record is kept, which the visit's page says is of another day and hides (`visitPageView`).
   */
  const reread = async (spot: Spot, id: string, at: number): Promise<Spot> => {
    if (!visitSources) return spot;
    try {
      const r = await rereadVisit(spot, id, at, visitSources);
      if (!r.ok) reportFailure(new Error("A visit's day was changed and its readings could not be read again"));
      return r.spot;
    } catch (e) { reportFailure(e); return spot; }
  };
  /**
   * (T1658) "READ THE DAY AGAIN": the read can take half a minute, and the page stays in use. What it found goes onto the spot as it is
   * when the read ends (`withRereadRecord`, inside the store's queue), never onto the copy it began with: notes and photos saved
   * meanwhile stay, and a visit removed meanwhile stays removed. Nothing read: nothing is written.
   */
  const readAgain = async (id: string, at: number) => {
    setRereading((s) => new Set(s).add(id));
    try {
      const r = await rereadVisit(viewing, id, at, visitSources!);
      if (r.ok) { await onPatchSpot!(viewing.id, (cur) => withRereadRecord(cur, r.spot, id, at)); setSpotError(null); }
      else reportFailure(new Error("A visit's day was changed and its readings could not be read again"));
    } catch (e) { reportFailure(e); setSpotError(spotSaveFailed(e)); }
    finally { setRereading((s) => { const n = new Set(s); n.delete(id); return n; }); }
  };
  // an unsaved edit's added photos go with it; after a save there are none left to delete
  const endSpotEdit = () => { setEdit(null); setParkingNotice(null); setPickingFolder(null); };
  const endVisitEdit = () => { if (visitEdit) dropVisitEdit(); };
  const endEdits = () => { endSpotEdit(); endVisitEdit(); };
  const close = () => { endEdits(); setSpotError(null); setPendingTab(null); setShownVisit(null); back(); };
  const goTab = (k: PendingLeave) => {
    endEdits(); setSpotError(null); setPendingTab(null);
    if (typeof k === "string") toTab(k); else k.go();
  };

  if (pickingParking !== false && edit && tiles) {
    return (
      <ParkingPick palette={palette} tiles={tiles} theme={theme} point={pickingParking}
                   camera={edit.parking ? { ...edit.parking, zoom: 15 } : { lat: viewing.lat, lon: viewing.lon, zoom: 15 }}
                   onPoint={setPickingParking} onCancel={() => setPickingParking(false)}
                   onUse={() => {
                     if (pickingParking) { parkingAsk.current++; setEdit({ ...edit, parking: pickingParking }); }
                     setPickingParking(false);
                   }} />
    );
  }

  const report = onReport ? () => onReport(spotReportWhere(viewing.id)) : undefined;
  const errorLine = spotError ?? foldersError;
  const backToTab = spotBack(route.mode === "water" ? null : TABS.find((t) => t.k === tab)!.t);
  const discardEdit = () => { endEdits(); if (pendingTab) goTab(pendingTab); };

  const spotPage = (
    <SpotPage palette={palette} theme={theme} vm={spotPageView(viewing, folderName, ts)} about={viewing.about}
              untitled={isUntitled(viewing)} like={like} photoStore={photos?.store}
              back={backToTab} onBack={close}
              onMap={() => {
                // THE ONE SHOW (the Spots tab's row does the same): the Map tab, framed on the spot with its pin. The camera is a
                // ref, so setting it first means the map mounts there already.
                camera.current = { lon: viewing.lon, lat: viewing.lat, zoom: 14 };
                endEdits(); setSpotError(null); setPendingTab(null);
                show(viewing);
              }}
              parking={viewing.parking ?? null}
              onDirections={() => { const q = viewing.parking; if (q) void openDirections(q); }}
              share={shareControl}
              onRules={loader && item !== null && !outside ? () => {
                setOpeningRules(true);
                const ask = ++rulesAsk.current;
                void nav.opener.spotRules(item, { at: { lat, lon }, km: SPOT_REACH_KM }).finally(() => { if (rulesAsk.current === ask) setOpeningRules(false); });
              } : undefined} openingRules={openingRules} today={spotToday} waterName={viewing.waterName}
              visitSaved={visitSaved === viewing.id}
              onOpenVisit={(id) => { if (!edit) { stopOpening(); setVisitSaved(null); setShownVisit(id); } }}
              onAddVisit={onAddVisit && onSaveSpot ? () => { setVisitSaved(null); onAddVisit(viewing.id); } : undefined}
              onMove={onSaveSpot && folderStore && foldersError === null ? () => setPickingFolder("move") : undefined}
              onReport={report}
              onDelete={onDeleteSpot && (async () => {
                try { await onDeleteSpot(viewing.id); close(); }
                catch (e) { reportFailure(e); setSpotError(spotSaveFailed(e, "deleted")); }
              })}
              error={errorLine}
              edit={edit} folderName={edit ? folderOf({ folder: edit.folder }, folders)?.name ?? null : folderName} dirty={dirty}
              onEdit={onSaveSpot && (() => {
                stopOpening();
                setVisitSaved(null);
                setEdit({ title: viewing.title, about: viewing.about, parking: viewing.parking ?? null, folder: viewing.folder });
                setParkingNotice(null);
              })}
              onSave={edit && onSaveSpot ? async () => {
                try {
                  const { parking: _was, ...rest } = viewing;
                  const base: Spot = { ...rest, ...(edit.parking ? { parking: edit.parking } : {}), title: edit.title.trim(),
                                       about: edit.about, updatedAt: now() };
                  // (T1700) the folder is touched only when it was changed: a folders file that cannot be read stops no other edit
                  await onSaveSpot(edit.folder === viewing.folder ? base : moveSpot(base, folders, edit.folder));
                  setEdit(null); setParkingNotice(null); setSpotError(null);
                  if (pendingTab) goTab(pendingTab);
                } catch (e) {
                  setPendingTab(null);
                  reportFailure(e);
                  setSpotError(spotSaveFailed(e));    // the edit stays open, nothing dropped
                }
              } : undefined}
              onDiscard={discardEdit}
              onTitle={edit ? (t) => setEdit({ ...edit, title: t }) : undefined}
              onAbout={edit ? (a) => setEdit({ ...edit, about: a }) : undefined}
              onParkingPick={edit && tiles ? () => setPickingParking(edit.parking ?? null) : undefined}
              onParkingHere={edit && locate ? () => {
                setParkingNotice(null);
                // (T1163 G5 / G6) a rough fix is said, a refusal says so with "Open Settings" under it (`parkingHere`)
                const ask = ++parkingAsk.current;
                void parkingHere(locate).then((r) => {
                  if (parkingAsk.current !== ask) return;
                  // functional: what was typed while the fix was coming is kept
                  if (r.parking) setEdit((e) => e && { ...e, parking: r.parking });
                  setParkingNotice(r.notice);
                });
              } : undefined}
              onParkingRemove={edit ? () => { parkingAsk.current++; setEdit({ ...edit, parking: null }); } : undefined}
              parkingNotice={parkingNotice}
              onFolder={edit && folderStore && foldersError === null ? () => setPickingFolder("edit") : undefined}
              askToDiscard={pendingTab !== null && edit !== null} onKeepEditing={() => setPendingTab(null)}
              overlay={pickingFolder && (
                <FolderPick palette={palette} folders={folders} current={pickingFolder === "edit" ? edit?.folder ?? null : viewing.folder}
                            onCancel={() => setPickingFolder(null)}
                            onPick={(id) => {
                              if (pickingFolder === "edit" && edit) setEdit({ ...edit, folder: id });
                              else void saveOr(moveSpot(viewing, folders, id), "moved");
                              setPickingFolder(null);
                            }} />
              )} />
  );

  const visitPage = openId !== null && shown !== null && (
    <VisitPage palette={palette} theme={theme} tell={visitSources && <ClarityTell key={openId} palette={palette} visit={openId} source={visitSources.source} clarity={shown.clarity} visitedAt={shown.visitedAt} spot={viewing} tiles={tiles} theme={theme} />} vm={visitPageView(viewing, openId, ts, units)} record={shown} names={names}
               photoStore={photos?.store} back={spotLabel(viewing)} onBack={() => setShownVisit(null)}
               dayFlow={dayFlow} onRefresh={onRefreshSpots && (() => onRefreshSpots())} refreshing={refreshing} refreshNone={refreshNone}
               // (T1317 E) the last visit too: the spot stays, with no visit (`removeVisit`)
               onRemove={onSaveSpot ? async () => {
                 if (await saveOr(removeVisit(viewing, openId), "visitDeleted")) setShownVisit(null);
               } : undefined}
               onReport={report} error={errorLine}
               onReread={onPatchSpot && visitSources ? () => readAgain(shown.visitId, shown.visitedAt) : undefined} rereading={rereading.has(shown.visitId)}
               edit={visitEdit} dirty={dirty} photoEdit={visitEdit ? photoEdit : undefined}
               onEdit={onPatchSpot && (() => {
                 stopOpening();
                 setVisitEdit({ visitedAt: shown.visitedAt, rating: shown.rating, clarity: shown.clarity, notes: shown.notes });
                 // a visit's new photos are named after the visit (a converted first visit's id is the spot's)
                 photoEdit.begin(shown.visitId, shown.photos);
               })}
               saving={savingVisit}
               // (T1658) written onto the spot as it is when the read ends, the edited visit alone (`withVisitOf`): the read of a
               // moved day can take half a minute, and another visit can be edited in it
               onSave={visitEdit && onPatchSpot ? async () => {
                 if (visitSave.current || photoEdit.busy) return;
                 const run = { live: true, writing: false };
                 visitSave.current = run;
                 setSavingVisit(true);
                 try {
                   let next = withVisit({ ...viewing, updatedAt: now() }, shown.visitId,
                                        { ...shown, visitedAt: visitEdit.visitedAt, rating: visitEdit.rating, clarity: visitEdit.clarity,
                                          notes: visitEdit.notes, photos: [...photoEdit.refs] });
                   if (visitEdit.visitedAt !== shown.visitedAt) next = await reread(next, shown.visitId, visitEdit.visitedAt);
                   if (!run.live) return;             // discarded or left while the day was read: nothing is saved
                   run.writing = true;
                   await onPatchSpot(viewing.id, (cur) => withVisitOf(cur, next, shown.visitId, now()));
                   if (!run.live) return;             // left meanwhile: saved, and that edit is already closed
                   photoEdit.committed();
                   setVisitEdit(null); setSpotError(null);
                   if (pendingRef.current) goTab(pendingRef.current);
                 } catch (e) {
                   setPendingTab(null);
                   reportFailure(e);
                   setSpotError(spotSaveFailed(e));    // the edit stays open, nothing dropped
                 } finally {
                   if (visitSave.current === run) { visitSave.current = null; setSavingVisit(false); }
                 }
               } : undefined}
               onDiscard={discardEdit}
               onRating={visitEdit && !savingVisit ? (n) => setVisitEdit({ ...visitEdit, rating: nextRating(visitEdit.rating, n) }) : undefined}
               onClarity={visitEdit && !savingVisit ? (n) => setVisitEdit({ ...visitEdit, clarity: nextRating(visitEdit.clarity, n) }) : undefined}
               onNotes={visitEdit ? (t) => setVisitEdit({ ...visitEdit, notes: t }) : undefined}
               onDay={visitEdit ? (n) => savingVisit || setVisitEdit({ ...visitEdit, visitedAt: shiftVisitDay(visitEdit.visitedAt, n, now()) }) : undefined}
               askToDiscard={pendingTab !== null && visitEdit !== null} onKeepEditing={() => setPendingTab(null)} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.card, flexDirection: tabsRail ? "row" : "column" }}>
      {/* (T839) a desktop window: the four tabs are the left rail here too, the spot to its right */}
      {tabsRail && <NavRail active={tab} palette={palette}
                            onChange={(k) => (dirty ? setPendingTab(k) : goTab(k))} />}
      <View style={{ flex: 1 }}>{visitPage || spotPage}</View>
      {share && <SpotShareSheet open={sharing} visits={share.visits} tooLong={share.tooLong} palette={palette} onSend={share.press} onClose={() => setSharing(false)} />}
      {!tabsRail && <TabBar active={tab} palette={palette}
              // an unsaved edit is never dropped by a tab change without asking (P01)
              onChange={(k) => (dirty ? setPendingTab(k) : goTab(k))} />}
    </View>
  );
}
