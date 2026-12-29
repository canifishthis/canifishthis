/**
 * (T1315, owner 2026-11-30: design B) THE ADD PAGE, as a hook: three steps on one page, 1 Where · 2 The spot · 3 This visit.
 * It holds EVERYTHING typed or chosen, so going back and forward keeps it (the page draws one step at a time from it);
 * the steps' order is core's (`addStart` / `addNext` / `addBack`), the typed point core's (`parseCoordinates`), and the
 * save the one hook of `./capture`.
 *
 *   1 Where     at my location (the phone's location, once, only while the app is open) · pick on the map (the whole
 *               water lights, `pickedWater`) · enter coordinates (shown on the map first) — each point then taps the water
 *               near it, and Next waits for one — · or "+ Visit" on a saved spot
 *               (nearest first from the phone when it has said where it is, else as listed and no distance said)
 *   2 The spot  the pin and its water (move either), name, about, parking, folder
 *   3 The visit day, arrival hour, how good the day was, water clarity, notes, photos — saved with the spot
 *
 * A VISIT TO A SAVED SPOT (route `visitOf`, or "+ Visit") is the same step 3, saved with `addVisit`; its back returns to
 * where it came from.
 *
 * (T2121, owner 2026-12-28) A NOTE STAYS WITH ITS OWN SPOT. What step 3 holds is one visit's: going from it to step 1, or from a new
 * spot to "+ Visit", writes it down as its own draft (`SpotDraft`, its photos with it) and the next form starts empty (`turnTo`). It
 * stands there again when its own spot is chosen, here or on a later page, and is offered at the next start like any draft.
 *
 * (T1317 E, owner 2026-11-30: "user adds spot seperate from visits") "SKIP: SPOT ONLY" beside the save on step 3 of a NEW
 * spot (never on a visit to a saved one): the spot from steps 1-2 saved with no visit (`recordSpotOnly`). What step 3 holds
 * (the day or hour moved, notes, stars, clarity, photos) is the visit's and is not saved, so when any of it was put in the
 * reader is asked first.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ADD_SPOT_WORDS as W, addBack, addNext, addStart, MY_LOCATION, nearBC, nearestFirst, distanceText, parseCoordinates,
         reportFailure, isRoughFix, roughFixLine, roughFixZoom, roughPlaceLine, SPOTS_MENU, type AddNav, type CoordsResult, type LatLon } from "@app/core";
import type { WaterSource } from "@app/data";
import { spotLabel, spotVisits, type PickedPhoto, type Spot } from "@app/data/spots";
import type { Folder } from "@app/data/spots";
import { useDraft } from "./drafts";
import { discards, draftPageOpened, forgetDraft, keepDraft, keptDraft, spotTyped, waitingVisit, type DraftStore, type SpotDraft } from "./spotDraft";
import { useBackLayer } from "./gestures";
import { pickedWater, useCaptureSpot, type CaptureOptions, type CaptureSpotApi, type PickedWater } from "./capture";
import type { SpotPhotos } from "./photos";
import { refusedLine, type Fix } from "./myLocation";
import type { Locate, LocatePermission } from "./mapRail";
import { parkingHere } from "./parkingHere";
import { spotSaveFailed } from "./spots";
import { nearPart, type StartWater } from "./startWater";
import type { SectionId } from "@app/data";

/** What the page is showing over its steps: the coordinates, the map to pick on, or the parking's map. */
export type AddView =
  | { kind: "steps" }
  | { kind: "coords" }
  /** `only`: "both" (water, then place), "point" (Move the pin), "water" (Pick / Change the water) */
  | { kind: "pick"; only: "both" | "point" | "water" }
  | { kind: "parking" };

export interface AddSpotOptions extends CaptureOptions {
  at: (LatLon & { accuracy?: number }) | null;
  /** (T2099) From a water's own page: that water picked, the map open on it. */
  startWater?: StartWater | null;
  visitOf: string | null;
  spots: readonly Spot[];
  locate: Locate | null;
  /** A count that goes up each time the app returns to the front: the permission is read again. */
  resumed?: number;
  /** The app's last known fix (the map's my-location), if it holds one: used to order the saved spots before any read. */
  lastFix?: Fix | null;
  /** The folders to offer (the folders file's list); throws when it cannot be read. Absent: none. */
  loadFolders?: () => Folder[];
  /** Awaited: a rejection is shown and the page stays as it is. */
  onSaved: (spot: Spot) => void | Promise<void>;
  /** (T1658) A visit to a saved spot: the change to it, made on the spot as the store holds it. Awaited, as `onSaved`. */
  onVisitSaved: (id: string, change: (spot: Spot) => Spot) => void | Promise<void>;
  /** Cancel or back off the first step: the route goes back. */
  onCancel: () => void;
  /** (T1731) Set here while the page holds unsaved work: a tapped alert or link asks it first, and true = held behind the question. */
  leaveGate?: { current: ((go: () => void) => boolean) | null };
  /** "All saved spots": the Spots list. */
  onAllSpots: () => void;
  /** (T2039) An unfinished spot to go on with (`draftHere`), and where `keep` writes one. */
  resume?: SpotDraft | null;
  draftStore?: DraftStore | null;
}

export interface SavedSpotRow { id: string; title: string; line: string; photo: string | null; label: string }

export interface AddSpotApi {
  nav: AddNav;
  view: AddView;
  setView(v: AddView): void;
  /** (T1700) Cancel on a map: back to the steps with the place, water and parking as they were when the map opened. */
  cancelPick(): void;
  /** Step 1 */
  point: LatLon | null;
  water: PickedWater | null;
  /** the phone's own reading, for a rough-fix line under the pin */
  fixLine: string | null;
  /** (T2038) the same on the map where the water is picked, before any pin is judged: the main map's line; null: a good place, or a picked one */
  placeLine: string | null;
  /** (T2038) the zoom that shows the whole circle of a rough place; null: the map opens near, as before */
  placeZoom: number | null;
  permission: LocatePermission | null;
  /** why "At my location" is not offered or failed, said whole */
  mineNote: string | null;
  mineBusy: boolean;
  atMine(): Promise<void>;
  rows: SavedSpotRow[];
  visitTo(id: string): void;
  allSpots(): void;
  /** Enter coordinates */
  coordsText: string;
  setCoordsText(t: string): void;
  coords: CoordsResult | null;
  useCoords(): void;
  /** the map's picks */
  /** Tap a water: it lights whole. A read that fails is reported and said (`pickError`), never left as "No water picked". */
  pickWater(source: Pick<WaterSource, "waterFor" | "water">, section: SectionId): Promise<void>;
  pickError: string | null;
  pickPoint(p: LatLon): void;
  /** the map pick done, from step 1: on to step 2 once there is a pin AND a water */
  pickDone(): void;
  /** Step 2 */
  title: string; setTitle(t: string): void;
  about: string; setAbout(t: string): void;
  parking: LatLon | null; setParking(p: LatLon | null): void;
  /** "Use my location" for the parking; answers the line to say. (T1700) An answer that comes after the parking was picked or removed is dropped. */
  parkHere(): Promise<string | null>;
  folder: string | null; setFolder(id: string | null): void;
  folders: readonly Folder[];
  foldersError: string | null;
  /** Step 3 */
  notes: string; setNotes(t: string): void;
  rating: number | null; setRating(n: number | null): void;
  clarity: number | null; setClarity(n: number | null): void;
  cap: CaptureSpotApi;
  /** the saved spot a visit is added to (null: a new spot) */
  target: Spot | null;
  /** a visit asked for a spot that is gone */
  gone: boolean;
  next(): void;
  /** top-left: Back a step, or leave */
  back(): void;
  save(): Promise<void>;
  /** (T1317 E) "Skip: spot only" is offered: step 3 of a new spot, never a visit to a saved one */
  canSkip: boolean;
  /** "Skip: spot only": saves the spot with no visit, or first asks (`skipping`) when step 3 holds anything */
  skip(): Promise<void>;
  /** the skip is waiting on the reader's answer: step 3's notes, stars, clarity or photos would not be saved */
  skipping: boolean;
  /** a save asked for with no point set (never reachable through the steps), or (T2121) a note that could not be written down: said here, and reported; null otherwise */
  noPoint: string | null;
  /** the skip's answers: keep the visit (stay on step 3, nothing lost), or save the spot only */
  keepVisit(): void;
  skipAnyway(): Promise<void>;
  /** the leave is waiting on the reader's answer */
  asking: boolean;
  /** (T2097) what Discard would delete: a new spot, or only a visit */
  losing: "draft" | "draftVisit";
  keepAdding(): void;
  discard(): void;
  /** Cancel / the leave */
  cancel(): void;
  /** (T2039) The reader is sent to the phone's Settings, where the phone may end the app: what the page holds is written down.
   *  (T2087) The camera and the photo picker do it by themselves. */
  keep(): void;
  /** (T2087) The app went to the background (true), where the phone may take this page away: written down too; or is in front again. */
  away(gone: boolean): void;
}

/** (T2038, owner 2026-12-26: "No distance shows when the place is rough or old.") The phone is sure of this place: a distance from it is one. */
const sureOf = (f: Fix | null): f is Fix => f !== null && !f.old && !isRoughFix(f.accuracy);

const NO_SPOT = { coords: "", about: "", parking: null, folder: null, title: "", water: null, point: null };

/** Where no store is wired: the drafts last as long as the page. */
const pageStore = (): DraftStore => { let text = ""; return { read: () => text, write: (t) => { text = t; } }; };

const press = (cur: number | null, n: number): number | null => (cur === n ? null : n);

export function useAddSpot(o: AddSpotOptions): AddSpotApi {
  const [ownStore] = useState(pageStore);
  const draftStore = o.draftStore ?? ownStore;
  const [r] = useState<SpotDraft | null>(() => {
    if (o.resume || o.visitOf === null) return o.resume ?? null;
    const w = waitingVisit(draftStore, o.visitOf, o.spots);      // (T2121) this spot's own unfinished visit; back leaves to the spot's page
    return w && { ...w, step: 3, picked: false };
  });
  const [nav, setNav] = useState<AddNav>(() => (r ? { step: r.step, visitOf: r.visitOf, picked: r.picked } : addStart({ visitOf: o.visitOf })));
  // a point given at the start (a long press) opens the map on it, to pick the water near it
  const page = r ? null : o.startWater ?? null;
  const [view, showView] = useState<AddView>(() => (page ? { kind: "pick", only: "both" } : (r ? r.visitOf === null && r.point !== null && r.water === null : o.at !== null && o.visitOf === null) ? { kind: "pick", only: "water" }
    : r && r.step === 1 && r.coords !== "" ? { kind: "coords" } : { kind: "steps" }));
  const [point, setPoint] = useState<LatLon | null>(r ? r.point : o.at ? { lat: o.at.lat, lon: o.at.lon } : null);
  const [fix, setFix] = useState<Fix | null>(r ? null : o.at);
  const [water, setWater] = useState<PickedWater | null>(r?.water ?? page?.water ?? null);
  const [permission, setPermission] = useState<LocatePermission | null>(null);
  const [here, setHere] = useState<Fix | null>(null);
  const [mineError, setMineError] = useState<string | null>(null);
  const [mineBusy, setMineBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [coordsText, setCoordsText] = useState(r?.coords ?? "");
  const [title, setTitle] = useState(r?.title ?? "");
  const [about, setAbout] = useState(r?.about ?? "");
  const [parking, putParking] = useState<LatLon | null>(r?.parking ?? null);
  /** the parking's latest choice: a location asked for before it is out of date */
  const parkingAsk = useRef(0);
  const setParking = (p: LatLon | null) => { parkingAsk.current++; putParking(p); };
  const [folder, setFolder] = useState<string | null>(r?.folder ?? null);
  const [notes, setNotes] = useState(r?.notes ?? "");
  const [rating, setRating] = useState<number | null>(r?.rating ?? null);
  const [clarity, setClarity] = useState<number | null>(r?.clarity ?? null);
  const [asking, setAsking] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [noPoint, setNoPoint] = useState(false);
  /** (T2121) the note could not be written down, so the page stays on it: said */
  const [notKept, setNotKept] = useState<string | null>(null);
  /** (T2121) the new spot's draft, written down while a saved spot's visit is on the page */
  const spotAside = useRef<string | null>(null);
  /** what the open map may change, as it was when the map opened (Cancel puts it back) */
  const before = useRef<{ kind: "pick"; point: LatLon | null; water: PickedWater | null; fix: Fix | null }
                        | { kind: "parking"; parking: LatLon | null } | null>(view.kind === "pick" ? { kind: "pick", point, water, fix } : null);
  /** the latest tap on a water: only its answer is taken */
  const waterTap = useRef(0);
  /** (T2099) the map a water's page opened: Cancel there is that page again */
  const first = useRef(page !== null);
  const setView = (v: AddView) => {
    first.current = false;
    before.current = v.kind === "pick" ? { kind: "pick", point, water, fix } : v.kind === "parking" ? { kind: "parking", parking } : null;
    showView(v);
  };
  const cancelPick = () => {
    if (first.current) { cancel(); return; }
    const was = before.current;
    waterTap.current++;                       // a water still being read was the cancelled map's
    setPickError(null);
    // only what THAT map changes: a parking location still on its way is not the pin map's to drop
    if (was?.kind === "pick") { setPoint(was.point); setWater(was.water); setFix(was.fix); }
    if (was?.kind === "parking") setParking(was.parking);
    setView({ kind: "steps" });
  };
  /** (T2087) the camera or the photo picker is open: Android may end the app, or take this page away, before it answers */
  const picking = useRef(false), hidden = useRef(false), keepRef = useRef(() => {}), mounted = useRef(true);
  const photosKept: SpotPhotos | undefined = o.photos && { ...o.photos, pick: async (from) => {
    picking.current = true;
    keepRef.current();
    let got: readonly PickedPhoto[];
    try { got = await o.photos!.pick(from); }
    finally {
      // a page that is gone leaves the text as it was: the next one asks the phone for the photo
      if (mounted.current) { picking.current = false; if (written.current) keepRef.current(); }
    }
    return mounted.current ? got : [];
  } };
  const cap = useCaptureSpot({ ...o, resume: r, ...(photosKept ? { photos: photosKept } : {}) });
  const { start } = cap;
  useEffect(() => { start(); }, [start]);
  useEffect(() => draftPageOpened(r?.id ?? null), [r]);
  // (T2087) the app was ended under the camera: the photo it took is added, and the draft no longer waits for one
  useEffect(() => {
    if (r?.picking) void cap.photos.addPending().then(() => { if (mounted.current && written.current) keepRef.current(); });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the draft the page opened with
  }, []);

  // The folders file, read once; unreadable is said, never read as "no folders" (a save over it would lose them)
  const [folderList] = useState<{ list: Folder[]; error: string | null }>(() => {
    try { return { list: o.loadFolders ? o.loadFolders() : [], error: null }; }
    catch (e) { reportFailure(e); return { list: [], error: W.foldersUnreadable }; }
  });

  /*
   * The phone's permission, read without a prompt — on open and each time the app comes back to the front (`o.resumed`: the
   * reader may have changed it in Settings meanwhile). Where it is ALREADY granted, the fix is taken once (the map's last
   * known one when the app holds it, else one read) to order the saved spots nearest first and say how far; never asking,
   * never moving the reader or setting the point (only the At my location row does that, when pressed). Not granted: no
   * read and no distances.
   */
  const locate = o.locate;
  useEffect(() => {
    if (!locate) { setPermission("unavailable"); return; }
    let alive = true;
    locate.permission().then((p) => { if (alive) setPermission(p); },
                             (e) => { reportFailure(e); if (alive) setPermission("unavailable"); });
    return () => { alive = false; };
  }, [locate, o.resumed]);

  const lastFix = o.lastFix ?? null;
  useEffect(() => {
    if (permission !== "granted" || !locate) return;
    // (T2038) a rough or old place gives way to a sure one of the map's, and to nothing else (one read, never a second)
    if (here !== null && (sureOf(here) || !sureOf(lastFix))) return;
    if (lastFix) { setHere(lastFix); return; }
    let alive = true;
    locate.here().then((f) => { if (alive) setHere(f); },
                       (e) => { reportFailure(e); });          // no distance is said (never a guess); a refusal is not reported
    return () => { alive = false; };
  }, [permission, locate, here, lastFix]);

  // An answer that arrives after the reader moved on (another way, another step, left) is dropped
  const moved = useRef(0);
  useEffect(() => { moved.current++; }, [view, nav.step]);
  useEffect(() => () => { moved.current++; }, []);

  const target = useMemo(() => (nav.visitOf === null ? null : o.spots.find((s) => s.id === nav.visitOf) ?? null), [nav.visitOf, o.spots]);
  const gone = nav.visitOf !== null && target === null;

  const rows = useMemo<SavedSpotRow[]>(() => nearestFirst(o.spots, here).slice(0, 3).map(({ spot, km }) => {
    const title = spotLabel(spot);
    const photo = spotVisits(spot).reverse().find((v) => v.photos.length)?.photos[0] ?? null;
    return { id: spot.id, title, photo, label: W.visitLabel(title),
             line: W.spotLine(spot.waterName, km === null || !sureOf(here) ? null : W.away(distanceText(km))) };
  }), [o.spots, here]);

  /** what step 3 holds that a skip would not save: the visit's own, its day or hour moved from the default included */
  const visitHeld = notes.trim() !== "" || cap.photos.refs.length > 0 || cap.photos.busy || rating !== null || clarity !== null || cap.moved;
  /** the new spot this page alone holds: one put aside is written down, so no question speaks of it and Discard leaves it */
  const spotPart = spotAside.current === null ? { coords: coordsText, about, parking, folder, title, water, point } : NO_SPOT;
  const spotHeld = spotTyped(spotPart), held = spotHeld || visitHeld;
  useDraft(held || point !== null);            // (T1698) no restart onto an update while a spot or visit is being made
  // (T1731) what a tapped alert or link opens once this page is left: Discard goes to it, a save under way goes on to it, staying drops it
  const tapped = useRef<(() => void) | null>(null);
  /** (T2097) the visit's page a question about the half-written new spot was asked from: Keep adding goes back to it */
  const askedFrom = useRef<AddNav | null>(null);
  const stay = () => { tapped.current = null; setAsking(false); if (askedFrom.current) setNav(askedFrom.current); askedFrom.current = null; };
  const written = useRef(r !== null);
  /** (T2039) saved, or left for good: nothing of it is offered again */
  const forget = () => { const id = cap.draftId(); if (id !== null) { written.current = false; forgetDraft(draftStore, id); } };
  const cancel = () => {
    const go = tapped.current;
    tapped.current = null;
    forget();
    void cap.cancel();
    (go ?? o.onCancel)();
  };
  /** saved: on to what was tapped while the save ran, else where `done` went. Opened once the page `done` went to has replaced this one: an
   *  open notes the page it starts from, and one that waits on a lookup is dropped when that page has changed since (`openWater`) */
  const onGone = useRef<(() => void) | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; onGone.current?.(); };
  }, []);
  const andTapped = <A extends unknown[]>(done: (...a: A) => void | Promise<void>) => async (...a: A) => {
    await done(...a);
    forget();
    const go = tapped.current;
    tapped.current = null;
    if (mounted.current) onGone.current = go;
    else go?.();
  };
  const onSaved = andTapped(o.onSaved), onVisitSaved = andTapped(o.onVisitSaved);
  const { leaveGate } = o, unsaved = held || cap.busy;
  // (T2087) closed with nothing typed (the route's own back asks nothing then): left for good, unless the phone took the page away
  const letGo = useRef(() => {});
  letGo.current = () => { if (written.current && !unsaved && !picking.current && !hidden.current) forget(); };
  useEffect(() => () => letGo.current(), []);
  const cancelPickRef = useRef(cancelPick);
  cancelPickRef.current = cancelPick;
  useEffect(() => {
    if (!leaveGate) return;
    leaveGate.current = unsaved ? (go) => {
      tapped.current = go;
      if (view.kind !== "steps") cancelPickRef.current();      // the question is on the steps
      setSkipping(false);
      // (T2097) one draft of an earlier version can hold a visit AND a new spot: asked on the new spot's page, never under the saved spot's name
      if (nav.visitOf !== null && spotHeld) { askedFrom.current = nav; setNav(addStart({ visitOf: null })); }
      setAsking(true);
      return true;
    } : null;
    return () => { leaveGate.current = null; };
  }, [unsaved, leaveGate, view.kind, nav, spotHeld]);
  const leave = () => (held ? setAsking(true) : cancel());
  const back = () => {
    if (skipping) setSkipping(false);
    else if (asking) stay();
    else if (view.kind !== "steps") cancelPick();   // (T1813, owner 2026-12-23) "The same as Cancel, the old place comes back"
    else {
      const b = addBack(nav);
      if (!b) leave();
      else if (b.visitOf === nav.visitOf || turnTo(b.visitOf)) setNav(b);
      else if (!cap.photos.busy) leave();          // the phone would not write it down: the question, never a page that Back cannot leave
    }
  };
  const backRef = useRef(back);
  backRef.current = back;
  // one back is one step back; at step 1 with nothing typed, the route's own back leaves (it is not a layer)
  useBackLayer(asking || skipping || view.kind !== "steps" || addBack(nav) !== null || held, () => backRef.current());

  /** A point (my location, coordinates): the map opens on it and the water near it is tapped before step 2 (the readings come from the water). */
  const toWater = (p: LatLon, f: Fix | null) => {
    setView({ kind: "pick", only: "water" });      // first: it keeps what Cancel puts back
    waterTap.current++;
    setPoint(p); setWater(null); setFix(f);
  };
  const coords = useMemo<CoordsResult | null>(() => (coordsText.trim() === "" ? null : parseCoordinates(coordsText)), [coordsText]);

  /** (T2039) written down once, it follows the photos: one taken away later is a file that is gone */
  const { refs } = cap.photos;
  /** (T2087) "Open Settings" kept it: offered again even as a pin alone */
  const asked = useRef(r !== null && !r.bare);
  const keep = (visitAlone = false): Error | null => {
    const id = cap.draftId();
    if (id === null || !(written.current || held || point !== null || picking.current)) return null;
    const refused = keepDraft(draftStore, { id, step: nav.step, visitOf: nav.visitOf, picked: nav.picked, ...(visitAlone ? NO_SPOT : spotPart), notes, rating, clarity,
                             visitedAt: cap.visitedAt, moved: cap.moved, photos: refs, handles: o.source.handles ?? null,
                            ...(picking.current ? { picking: true } : {}), ...(unsaved || picking.current || asked.current ? {} : { bare: true }) }, cap.busy);
    written.current = true;
    return refused;
  };
  const photosNow = refs.join("\n"), photosWere = useRef(r?.photos.join("\n") ?? "");
  keepRef.current = () => { keep(); };
  useEffect(() => {
    if (cap.draftId() === null || photosWere.current === photosNow) return;
    photosWere.current = photosNow;
    if (written.current) keepRef.current();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change of the photos
  }, [photosNow]);

  /**
   * (T2121) The page turns to another spot's visit (`to`), or back to the new spot (null). What it holds is written down first, or let go
   * when nothing was put in; then that one's own draft, or an empty form. False: it stays (a photo is on its way, or the phone refused to write).
   */
  const turnTo = (to: string | null): boolean => {
    if (cap.photos.busy) return false;
    const refused = held ? keep(nav.visitOf !== null) : null;    // a new spot held with a visit (an older version's draft) stays on the page
    setNotKept(refused && spotSaveFailed(refused));
    if (refused) return false;
    if (!held) forget();
    if (nav.visitOf === null) spotAside.current = held ? cap.draftId() : null;
    const d = to !== null ? waitingVisit(draftStore, to, o.spots) : spotAside.current === null ? null : keptDraft(draftStore, spotAside.current);
    // (T2121) an older version's draft of a visit AND a new spot: the new spot is written down as its own, else the visit's next writing drops it
    if (to !== null && d && spotTyped(d) && !keepDraft(draftStore, { ...d, id: `${d.id}n`, step: 1, visitOf: null, picked: false, notes: "", rating: null, clarity: null, moved: false, photos: [], picking: undefined }))
      keepDraft(draftStore, { ...d, ...NO_SPOT });
    if (to === null) spotAside.current = null;
    draftPageOpened(d?.id ?? null);
    written.current = d !== null;
    asked.current = d !== null;
    photosWere.current = d?.photos.join("\n") ?? "";
    cap.begin(d);
    setNotes(d?.notes ?? "");
    setRating(d?.rating ?? null);
    setClarity(d?.clarity ?? null);
    if (d?.picking) void cap.photos.addPending();
    return true;
  };

  /** a save with no point: never silent (said and reported), though the steps never reach it */
  const pointMissing = () => {
    reportFailure(new Error("add: a spot was asked to be saved with no point set"));
    setNoPoint(true);
  };
  /** the spot of steps 1-2, with no visit */
  const saveSpotOnly = async () => {
    if (nav.visitOf !== null) return;
    if (!point) { pointMissing(); return; }
    await cap.recordSpotOnly(water ?? { section: null, item: null, name: null }, point, { title, about, parking, folder }, onSaved);
  };

  const mineNote = mineError
    ?? (permission === "denied" ? SPOTS_MENU.mineOff : permission === "unavailable" ? SPOTS_MENU.mineNone : null);

  return {
    nav, view, setView, cancelPick, point, water, permission, mineNote, mineBusy, rows, coordsText, setCoordsText, coords,
    fixLine: roughFixLine(fix?.accuracy), placeLine: roughPlaceLine(fix?.accuracy), placeZoom: fix && roughFixZoom(fix),
    atMine: async () => {
      if (!locate) return;
      setMineError(null);
      setMineBusy(true);
      const mine = moved.current;
      try {
        const f = await locate.here({ ask: true });
        if (moved.current !== mine) return;
        // (T864) a fix far outside B.C. starts no spot there (the map cannot show it): said, the other two ways still work
        if (!nearBC(f)) { setMineError(MY_LOCATION.far); return; }
        setHere(f);
        toWater({ lat: f.lat, lon: f.lon }, f);
      } catch (e) {
        reportFailure(e);
        if (moved.current !== mine) return;
        const refused = refusedLine(e);
        setMineError(refused === MY_LOCATION.denied ? refused : SPOTS_MENU.noLocation);
      } finally { setMineBusy(false); }
    },
    visitTo: (id) => { if (!turnTo(id)) return; setView({ kind: "steps" }); setNav({ step: 3, visitOf: id, picked: true }); },
    allSpots: () => { tapped.current = o.onAllSpots; leave(); },   // (T2087) asks as Cancel does; Discard goes to the list
    useCoords: () => { if (coords?.ok) toWater(coords.point, null); },
    pickWater: async (source, section) => {
      const tap = ++waterTap.current;
      setPickError(null);
      try { const w = await pickedWater(source, section); if (waterTap.current === tap) setWater(w); }
      catch (e) { reportFailure(e); if (waterTap.current === tap) setPickError(W.pickFailed); }
    },
    pickError,
    pickPoint: (p) => {
      // (T2099) beside the page's river, on no line: the readings are the nearest part's. A tap on a line says its own (`pickWater`)
      const now = page && water && water.item === page.water?.item ? nearPart(page.near, p) : null;
      if (now !== null) {
        // the part the water's section is in: the page's own, a part's middle, or (a line that was tapped) the one the last place was at
        const mid = page!.near.findIndex((n) => n.sid === water!.section);
        const was = water!.section === page!.water!.section ? page!.on : mid >= 0 ? mid : nearPart(page!.near, point);
        // in the part the page showed: the very section it was opened at
        if (now !== was) setWater({ ...water!, section: now === page!.on ? page!.water!.section : page!.near[now]!.sid });
      }
      setPoint(p); setFix(null);
    },
    pickDone: () => { if (point && water) { setView({ kind: "steps" }); setNav((n) => addNext(n)); } },
    title, setTitle, about, setAbout, parking, setParking, folder, setFolder,
    parkHere: async () => {
      if (!locate) return null;
      const ask = ++parkingAsk.current;
      const r = await parkingHere(locate);
      if (parkingAsk.current !== ask) return null;
      if (r.parking) putParking(r.parking);
      return r.notice;
    },
    folders: folderList.list, foldersError: folderList.error,
    notes, setNotes, rating, setRating: (n) => setRating(n === null ? null : press(rating, n)),
    clarity, setClarity: (n) => setClarity(n === null ? null : press(clarity, n)),
    cap, target, gone,
    next: () => setNav((n) => addNext(n)),
    back, cancel: leave, keep: () => { asked.current = true; keep(); }, away: (gone) => { hidden.current = gone; if (gone) keep(); },
    asking, losing: discards({ ...spotPart, visitOf: nav.visitOf }), keepAdding: stay, discard: () => { setAsking(false); cancel(); },
    canSkip: nav.visitOf === null,
    skipping,
    keepVisit: () => setSkipping(false),
    noPoint: notKept ?? (noPoint && !point ? W.noPoint : null),
    skip: async () => {
      if (nav.visitOf !== null) return;                        // not offered on a visit to a saved spot (`canSkip`)
      if (!point) { pointMissing(); return; }
      if (visitHeld) { setSkipping(true); return; }
      await saveSpotOnly();
    },
    skipAnyway: async () => { setSkipping(false); await saveSpotOnly(); },
    save: async () => {
      if (cap.photos.busy) return;                             // (T1700) a photo is on its way: a save now would leave it out
      const visit = { notes, rating, clarity };
      if (nav.visitOf !== null) {
        if (!target) return;
        await cap.recordVisit(target, visit, onVisitSaved);
      } else if (point) {
        await cap.recordSpot(water ?? { section: null, item: null, name: null }, point,
                             { title, about, parking, folder }, visit, onSaved);
      } else pointMissing();
    },
  };
}

