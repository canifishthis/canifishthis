/**
 * THE SPOTS FLOW (owner 2026-10-21; T48 owner 2026-10-22; T1315 2026-11-30): the Spots TAB's list and the long press that
 * drops a spot on either map. (The rail that once held a Spots button is Layers only now.) Decided here and drawn by
 * `@app/ui-native` `SpotsScreen` / `SpotDropSheet`, which compute nothing.
 *
 *   spotsMenu   the Spots tab's view model: your spots as rows (their words are `@app/data/spots`'), ADD (one button:
 *               it opens the add page, `useAddSpot`, and moves no row of the list), the empty state, the stale line,
 *               an unreadable file.
 *   useMapRail  the PROVISIONAL pin a long press dropped (Cancel, back or a drag away removes it and nothing is saved;
 *               Continue opens the add page at its second step with the pin set), and where "Show" sent the map. Every
 *               way of adding ends in the route's own `addSpot`, so there is ONE add page.
 *               The pin and the framing belong to the map where they were made: the route moving anywhere (a tab, a
 *               spot opened, a water, back) forgets them on that same render — else a map remounted on the way back
 *               would be framed on an old spot again and wear its pin. The one exception is Show's own move to the Map
 *               tab, which is what the framing was made for.
 */
import { useState } from "react";
import { SPOTS_MENU, SPOT_FOLDER_WORDS, SPOT_PIN_WORDS, boxAround, type Bbox, type LatLon } from "@app/core";
import type { RefreshNone } from "./spots";
import { latestVisitId, needsRefresh, noVisitRowLines, spotLabel, spotRowLines, spotVisits, staleSpotsLine, visitSpot,
         type Folder, type Spot } from "@app/data/spots";
import { folderRows, looseSpots, moveInChoices, spotsIn, type FolderRow, type MoveInChoice } from "./spotFolders";
import { HOME, type Route, type RouteAction } from "./route";
import type { StartWater } from "./startWater";

/** (T2099) the pin on a water's page: the one add page, over that water */
export const addOverWater = (water: StartWater): RouteAction => ({ type: "addSpot", water });

/** Whether the app may read where the device is: asked of the platform, never assumed. */
export type LocatePermission = "granted" | "prompt" | "denied" | "unavailable";

/** The platform's location (the app's `locate`, beside `pickPhoto`). Absent where the platform has none wired. */
export interface Locate {
  /** What the platform says now — no prompt is raised by asking this. */
  permission(): Promise<LocatePermission>;
  /** Where the device is. May raise the platform's own prompt: called only from the reader's own tap.
   *  (T1093) `ask: true` (the locate button, "At my location", parking) also asks the system's "turn on location" prompt when
   *  Location is off; without it (the open's centring, the distance read) that prompt is not asked by us. */
  here(o?: { ask?: boolean }): Promise<LatLon & { accuracy?: number }>;
  /**
   * (T303) Keep telling where the device is (the map's following). Called only after `here()` has been allowed; returns the
   * stop. Absent: the map follows by `here()` alone.
   */
  watch?(on: (fix: LatLon & { accuracy?: number }) => void, failed: (e: unknown) => void): () => void;
}

export interface SpotsMenuRow {
  id: string;
  /** The row's name, said aloud too. */
  title: string;
  /** What was recorded, then where: `spotRowLines` whole. */
  lines: string;
  /** The first photo's reference, for the thumbnail; null: NO PHOTO. */
  photo: string | null;
  /** "Show" — the map goes to the spot — said aloud. */
  showLabel: string;
}
/** (T1334) The list's folder part: the folders above the spots, and the heading of the spots that are in none. */
export interface SpotsFoldersVM {
  heading: string;
  rows: FolderRow[];
  newFolder: { label: string; a11yLabel: string };
  /** over the spots in no folder ("Not in a folder · 3"); null when there are none */
  looseHeading: string | null;
}
export interface SpotsMenuVM {
  title: string;
  /** The spots could not be read (P01): said, never an empty list. */
  error: string | null;
  /** No spots (and no error): what a spot is, since this is the only place that says so. */
  empty: { title: string; body: string } | null;
  rows: SpotsMenuRow[];
  /** every saved spot, in a folder or not (the backup line is said for all of them) */
  count: number;
  /** How many spots are missing their weather, when they can be refreshed; null otherwise. */
  stale: string | null;
  /** The header's Add (it opens the add page): its words, or null where spots cannot be saved. */
  add: { label: string; a11yLabel: string } | null;
  /** (T1334) folders: null where the build has no folders' file (then `rows` is every spot) */
  folders: SpotsFoldersVM | null;
}

/** (T1334) One folder's page: its name, its count line, its spots as the list's rows, what "Move spots in" offers. */
export interface FolderPageVM {
  id: string; title: string; countLine: string; rows: SpotsMenuRow[];
  /** a folder with no spot: what to do about it; null otherwise */
  empty: { title: string; hint: string } | null;
  choices: MoveInChoice[];
  /** under Delete in the page's menu: where its spots go */
  deleteDetail: string;
  /** the question before Delete */
  confirm: { title: string; detail: string };
}

/** One folder's page; null when the folder is not there (deleted meanwhile): the list shows instead. */
export function folderPage(spots: readonly Spot[], folders: readonly Folder[], id: string): FolderPageVM | null {
  const f = folders.find((x) => x.id === id);
  if (!f) return null;
  const inside = spotsIn(spots, folders, id);
  return { id, title: f.name, countLine: SPOT_FOLDER_WORDS.count(inside.length), rows: inside.map(spotMenuRow),
           empty: inside.length === 0 ? { title: SPOT_FOLDER_WORDS.empty, hint: SPOT_FOLDER_WORDS.emptyHint } : null,
           choices: moveInChoices(spots, folders, id), deleteDetail: SPOT_FOLDER_WORDS.deleteDetail(inside.length),
           confirm: { title: SPOT_FOLDER_WORDS.confirm.title(f.name), detail: SPOT_FOLDER_WORDS.confirm.detail(inside.length) } };
}

/** (T1838) The page of the spots a map mark stands for ("2 spots at this place"): one row each. */
export interface PlacedSpotsVM { title: string; rows: SpotsMenuRow[] }
/** Null when fewer than two of them are left (one was deleted or moved meanwhile): the list shows instead. */
export function placedSpots(spots: readonly Spot[], ids: readonly string[] | null): PlacedSpotsVM | null {
  const here = ids === null ? [] : spots.filter((s) => ids.includes(s.id));
  return here.length < 2 ? null : { title: SPOT_PIN_WORDS.placeTitle(here.length), rows: here.map(spotMenuRow) };
}

/** One spot's row (the list's and a folder page's alike). */
export function spotMenuRow(s: Spot): SpotsMenuRow {
  const title = spotLabel(s);
  // (T1317) the row reads the latest visit (the one the spot opens on); its picture the newest visit's first photo. A spot
  // with no visit (T1317 E): its water and "No visit yet", no day and no flow, and no picture
  const photo = spotVisits(s).reverse().find((v) => v.photos.length)?.photos[0] ?? null;
  const latest = latestVisitId(s);
  const lines = latest === null ? noVisitRowLines(s) : spotRowLines(visitSpot(s, latest));
  return { id: s.id, title, lines: lines.join("\n"), photo, showLabel: SPOTS_MENU.showLabel(title) };
}

export function spotsMenu(spots: readonly Spot[], o: {
  error?: string | null; canAdd: boolean; canRefresh: boolean;
  /** (T1334) the folders there are ([] with a file and no folder); absent: no folders on this build */
  folders?: readonly Folder[];
  /** (T1732) the last Refresh got nothing (`usePressedRefresh`) */
  refreshNone?: RefreshNone | null;
}): SpotsMenuVM {
  const error = o.error ?? null;
  const loose = o.folders ? looseSpots(spots, o.folders) : spots;
  const stale = spots.filter(needsRefresh).length;
  return {
    title: SPOTS_MENU.title,
    error,
    empty: error === null && spots.length === 0 && !o.folders?.length ? { title: SPOTS_MENU.emptyTitle, body: SPOTS_MENU.emptyBody } : null,
    rows: error !== null ? [] : loose.map(spotMenuRow),
    count: error !== null ? 0 : spots.length,
    // no Folders part over the empty page (no spot, no folder); and none when the folders could not be read (`o.folders` absent)
    folders: error === null && o.folders && (spots.length > 0 || o.folders.length > 0)
      ? { heading: SPOT_FOLDER_WORDS.heading, rows: folderRows(spots, o.folders),
          newFolder: { label: SPOT_FOLDER_WORDS.newFolder, a11yLabel: SPOT_FOLDER_WORDS.newFolderLabel },
          looseHeading: loose.length > 0 ? SPOT_FOLDER_WORDS.looseHeading(loose.length) : null }
      : null,
    stale: error === null && o.canRefresh && stale > 0
      ? [staleSpotsLine(stale), ...(o.refreshNone ? [SPOTS_MENU.refreshNone[o.refreshNone]] : [])].join(" ") : null,
    add: o.canAdd ? { label: SPOTS_MENU.add, a11yLabel: SPOTS_MENU.addLabel } : null,
  };
}

/** Where "Show" sends the map: a box about the spot (the map's `fit`, keyed so it moves once), and the pin there. */
export interface SpotFly { key: string; bbox: Bbox; at: LatLon }

/** How far either side of a shown spot the map frames: a reach's worth, which the map's fit floor (z14) then caps. */
export const SPOT_FLY_KM = 0.4;

export interface MapRail {
  /** The provisional pin a long press dropped, or null. Only the drop sheet's Continue makes anything of it. */
  drop: LatLon | null;
  /** A long press on the map. */
  pressLong(lat: number, lon: number): void;
  /** Cancel, back, Done or a drag away: the pin goes and nothing is saved. */
  cancelDrop(): void;
  /** Continue: the add page, at its second step with the pin set. */
  continueDrop(): void;
  /** The Spots list's Add: the add page, at its first step (where). */
  add(): void;
  /** A visit to a saved spot: the add page at its third step (the Shell hands it to a spot's page, "Add a visit"). */
  addVisit(id: string): void;
  /** (T1482) The add page at a point a search typed. */
  addAt(at: LatLon): void;
  /**
   * "Show" — from the Spots tab's row or a spot's own screen alike (one function): the Map tab, framed on the spot with
   * its pin. The framing is made FOR the Map tab, so the move there keeps it; any later move forgets it.
   */
  show(spot: Pick<Spot, "id" | "lat" | "lon">): void;
  fly: SpotFly | null;
  /**
   * (T131) THE SELECTED PIN: the spot Show framed, while that framing holds; else the spot last opened from its pin,
   * once back on the map it was tapped on. Null otherwise.
   */
  selected: string | null;
  /** (T131) A spot's pin tapped, on any map: that spot opens over the map (one back layer), as its row opens it. */
  openPin(id: string): void;
  /**
   * (T145) THE MAP TAPPED OFF EVERY SPOT (owner 2026-10-23: they "dont deselect if click off them"): no pin is selected
   * any more — the spot last opened is forgotten, and Show's framing keeps its place but selects nothing. The map does
   * not move and nothing else changes; a later Show or pin tap selects again.
   */
  deselect(): void;
  /** (T131) A group of spots no zoom parts was tapped: the Spots tab (out of a water first, when on a water's map), (T1838) on a page of
   *  those spots alone: they may be in a folder, and another folder may be the one last open. */
  listSpots(ids: readonly string[]): void;
  /** (T1838) the spots that tap named, while the Spots tab has not been left since; null: the list */
  placed: readonly string[] | null;
  /** (T1838) back from their page to the Spots list */
  leavePlaced(): void;
  /**
   * The map's own marker: the provisional pin, else where Show sent the map — unless the spots are drawn
   * (`spotsShown`), when the selected spot's pin already marks it.
   */
  marker(spotsShown: boolean): LatLon | null;
}

/**
 * WHAT A TAP ON A MAP, OFF EVERY SPOT, DOES to the spots flow (the map's `onMapPoint`; a tap ON a spot is the spot's own
 * press and never reaches here — `@app/core` `spotUnder`): it closes a wide search beside the map (`closeSearch`, when
 * given) and clears the selected pin (T145). Undefined when it would do nothing, so the map listens for no tap it does not
 * need.
 */
export function mapPointTap(rail: Pick<MapRail, "selected" | "deselect">,
                            closeSearch: (() => void) | null): ((lat: number, lon: number) => void) | undefined {
  const deselect = rail.selected === null ? null : rail.deselect;
  if (closeSearch === null) return deselect ?? undefined;
  return deselect === null ? closeSearch : () => { closeSearch(); deselect(); };
}

/** Where the route is, as far as the rail cares: any change of it forgets the pin and the framing. */
export function railPlace(r: Route): string {
  return r.mode === "water" ? `water|${r.spot ?? ""}${r.adding ? "|adding" : ""}`
    : r.mode === "gauge" ? `gauge|${r.station}`       // (T1194)
    : `${r.tab}|${r.spot ?? ""}|${r.adding === null ? "" : "adding"}|${r.search ? "search" : ""}`;
}

/** Where Show lands: the Map tab's root. */
const MAP_ROOT = railPlace(HOME);

export function useMapRail(go: (a: RouteAction) => void, route: Route | null = null): MapRail {
  const [drop, setDrop] = useState<LatLon | null>(null);
  /** Show's framing, and the spot it selects (null once the map is tapped off it: T145). */
  const [fly, setFly] = useState<(SpotFly & { for: string; spot: string | null }) | null>(null);
  /**
   * (T131) The spot last opened from its pin, and the map it was on: selected there again when back returns to it. Not
   * forgotten by the route moving (the spot's own screen is a move) — it simply is not that map any more.
   */
  const [opened, setOpened] = useState<{ id: string; for: string } | null>(null);
  const [flights, setFlights] = useState(0);
  /** (T1838) the spots at one place whose page the Spots tab shows; a spot opened from it comes back to it, another tab forgets it */
  const [placed, setPlaced] = useState<readonly string[] | null>(null);
  // the route moved: forget, during this render (React's "state from the previous render"), and draw nothing stale —
  // but a Show made for where the route went (the Map tab) is what that move was for
  const place = route === null ? "" : railPlace(route);
  const [madeAt, setMadeAt] = useState(place);
  const moved = madeAt !== place;
  const keepFly = fly !== null && fly.for === place;
  if (moved) {
    setMadeAt(place);
    setDrop(null);
    if (!keepFly) setFly(null);
    const spotsTab = (p: string) => p.startsWith("spots|");
    if (placed !== null && spotsTab(madeAt) && !spotsTab(place)) setPlaced(null);
    // the pin's spot open, or back on its map: kept; anywhere else, forgotten
    const spotOpen = route === null || route.mode === "gauge" ? null : route.spot ?? null;
    if (opened !== null && place !== opened.for && spotOpen !== opened.id) setOpened(null);
  }

  const addAt = (at: LatLon) => {
    setDrop(null);
    go({ type: "addSpot", at });
  };

  const flying = fly === null || (moved && !keepFly) ? null : fly;
  return {
    drop: moved ? null : drop,
    fly: flying && { key: flying.key, bbox: flying.bbox, at: flying.at },
    pressLong: (lat, lon) => setDrop({ lat, lon }),
    cancelDrop: () => setDrop(null),
    continueDrop: () => { if (drop) addAt(drop); },
    add: () => go({ type: "addSpot" }),
    /** (T1482) the add page at a point a search typed */
    addAt,
    addVisit: (id) => go({ type: "addSpot", visitOf: id }),
    show: (spot) => {
      const n = flights + 1;
      setFlights(n);
      const at = { lat: spot.lat, lon: spot.lon };
      setFly({ key: `spot:${spot.id}:${n}`, bbox: boxAround(at, SPOT_FLY_KM), at, for: MAP_ROOT, spot: spot.id });
      if (place !== MAP_ROOT) go({ type: "tab", tab: "map" });
    },
    selected: flying ? flying.spot : opened !== null && opened.for === place && !moved ? opened.id : null,
    openPin: (id) => {
      setOpened({ id, for: place });
      go({ type: "openSpot", id });
    },
    deselect: () => {
      setOpened(null);
      setFly((f) => (f === null || f.spot === null ? f : { ...f, spot: null }));
    },
    listSpots: (ids) => {
      setPlaced(ids);
      if (route?.mode === "water") go({ type: "close" });
      go({ type: "tab", tab: "spots" });
    },
    placed,
    leavePlaced: () => setPlaced(null),
    marker: (spotsShown) => (moved ? null : drop) ?? (flying && !spotsShown ? flying.at : null),
  };
}
