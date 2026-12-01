/**
 * (T1334, owner 2026-11-30: list look A) THE SPOTS LIST'S FOLDERS: what the list and a folder's page show, and the hook that
 * changes them. The folders' file is the store's (`@app/data/spots` folders); a spot's folder is its own field (`Spot.folder`).
 * The rules are the store's pure functions (`createFolder`, `renameFolder`, `deleteFolder`, `moveSpot`); this file only groups,
 * counts, sorts and calls them, so ui-native draws and decides nothing.
 *
 *   folderRows / looseSpots / spotsIn   the folders (in the file's order) with their counts, the spots in none ("Not in a folder"),
 *                             the spots in one (a folder's page is `folderPage`, mapRail.ts)
 *   moveInChoices             the spots that are not in a folder yet, or are in another: what "Move spots in" offers
 *   useFolderBook             the folders read from the file, the open folder, and create / rename / delete / move, each saved
 *
 * A failed save is reported and SAID (`SPOT_FOLDER_WORDS.failed`), never dropped; a file that cannot be read is said, never
 * read as "no folders" (the store throws `FoldersUnreadable`).
 */
import { useCallback, useMemo, useState } from "react";
import { SPOT_FOLDER_WORDS, reportFailure } from "@app/core";
import { createFolder, deleteFolder, folderOf, moveSpot, renameFolder, spotLabel, type Folder, type FolderStore, type Spot } from "@app/data/spots";

export interface FolderRow { id: string; name: string; count: number; label: string; countLine: string }

/** The folders in the file's order, each with how many spots are in it (a spot naming a folder that is not there is in none). */
export function folderRows(spots: readonly Spot[], folders: readonly Folder[]): FolderRow[] {
  return folders.map((f) => {
    const count = spots.filter((s) => folderOf(s, folders)?.id === f.id).length;
    return { id: f.id, name: f.name, count, countLine: SPOT_FOLDER_WORDS.count(count), label: SPOT_FOLDER_WORDS.rowLabel(f.name, count) };
  });
}

/** The spots in no folder, in the list's own order. */
export const looseSpots = (spots: readonly Spot[], folders: readonly Folder[]): Spot[] => spots.filter((s) => folderOf(s, folders) === null);

/** The spots in one folder, in the list's own order. */
export const spotsIn = (spots: readonly Spot[], folders: readonly Folder[], id: string): Spot[] =>
  spots.filter((s) => folderOf(s, folders)?.id === id);

export interface MoveInChoice { id: string; title: string; now: string }

/** What "Move spots in" offers: every spot not already in this folder, with where it is now. */
export function moveInChoices(spots: readonly Spot[], folders: readonly Folder[], id: string): MoveInChoice[] {
  return spots.filter((s) => folderOf(s, folders)?.id !== id)
    .map((s) => ({ id: s.id, title: spotLabel(s), now: SPOT_FOLDER_WORDS.pick.now(folderOf(s, folders)?.name ?? null) }));
}

export interface FolderBook {
  /** the folders, in order; [] when the file could not be read (then `error` says so) */
  folders: readonly Folder[];
  error: string | null;
  /** the last change that could not be saved, said; cleared by the next change */
  said: string | null;
  /** the folder whose page is open, or null (a folder that is gone reads as null) */
  open: string | null;
  openFolder(id: string | null): void;
  /** each returns the reason it was refused (an empty or taken name), or null when it was done */
  create(name: string): Promise<string | null>;
  rename(id: string, name: string): Promise<string | null>;
  /** the folder goes and its spots move to "Not in a folder", written first; no spot is deleted */
  remove(id: string): Promise<void>;
  /** these spots into a folder, or out of every folder (null) */
  move(spotIds: readonly string[], folder: string | null): Promise<void>;
}

/**
 * The folders' book over the store and the spots' save; null where there is no store, spots cannot be saved, or the Spots tab
 * is not the screen (`enabled`: the file is read only where it is shown, so a browser that refuses storage is not reported on
 * every other screen). The open folder is kept while it is off.
 */
export function useFolderBook(store: FolderStore | undefined, spots: readonly Spot[],
                              save: ((s: Spot) => void | Promise<void>) | undefined, enabled: boolean): FolderBook | null {
  const [version, setVersion] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // the file is read again when a folder is written (`version`) or when a spot's folder changed (the add flow may have made one)
  const spotFolders = spots.map((s) => `${s.id}:${s.folder ?? ""}`).join("|");
  const read = useMemo((): { folders: readonly Folder[]; error: string | null } => {
    if (!store || !enabled) return { folders: [], error: null };
    try { return { folders: store.load(), error: null }; }
    catch (e) { reportFailure(e); return { folders: [], error: SPOT_FOLDER_WORDS.unreadable }; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, enabled, version, spotFolders]);
  const { folders } = read;
  const write = useCallback(async (next: readonly Folder[]): Promise<boolean> => {
    try { store!.save(next); setVersion((v) => v + 1); return true; }
    catch (e) { reportFailure(e); setSaid(SPOT_FOLDER_WORDS.failed); return false; }
  }, [store]);

  if (!store || !save || !enabled) return null;
  const name = async (make: () => Folder[]): Promise<string | null> => {
    setSaid(null);
    let next: Folder[];
    try { next = make(); } catch (e) { return e instanceof Error ? e.message : String(e); }   // a refused name: said by the form
    await write(next);
    return null;
  };
  return {
    folders, error: read.error, said,
    open: openId !== null && folders.some((f) => f.id === openId) ? openId : null,
    openFolder: (id) => { setSaid(null); setOpenId(id); },
    create: (n) => name(() => createFolder(folders, n)),
    rename: (id, n) => name(() => renameFolder(folders, id, n)),
    remove: async (id) => {
      setSaid(null);
      try {
        // the spots are written FIRST (a failure between the two leaves an empty folder, never a spot pointing at nothing)
        const gone = deleteFolder(folders, spots, id);
        for (const [i, s] of gone.spots.entries()) if (s !== spots[i]) await save(s);
        await write(gone.folders);
      } catch (e) { reportFailure(e); setSaid(SPOT_FOLDER_WORDS.failed); }
    },
    move: async (ids, folder) => {
      setSaid(null);
      try {
        for (const s of spots) if (ids.includes(s.id)) { const moved = moveSpot(s, folders, folder); if (moved !== s) await save(moved); }
        setVersion((v) => v + 1);
      } catch (e) { reportFailure(e); setSaid(SPOT_FOLDER_WORDS.failed); }
    },
  };
}
