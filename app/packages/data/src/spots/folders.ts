/**
 * (T1334, owner 2026-11-30) SPOT FOLDERS: flat, one folder per spot (`Spot.folder`), the place of a spot in none "Not in
 * a folder" (core `FOLDER_WORDS.none`). The folders' names and order are a file of their own, `spots/folders.json` (a
 * key of its own on the web), so an EMPTY folder survives; a deleted folder's spots go to "Not in a folder", NEVER
 * deleted. The rules are pure functions here; each platform only says how to touch its file (`store.native.ts`,
 * `store.web.ts` `openFolders`).
 *
 * A folders file that cannot be read is REPORTED (thrown, `FoldersUnreadable`), never read as "no folders": a save over
 * it would lose every folder's name. It is kept as it is; nothing is written over it.
 */
import { FOLDER_WORDS, now as clockNow } from "@app/core";
import type { Spot } from "./model";
import type { SpotsStore } from "./core";

export interface Folder { id: string; name: string }

export class FoldersUnreadable extends Error {
  constructor(cause: unknown) {
    super(`The spot folders could not be read (${cause instanceof Error ? cause.message : String(cause)}). `
      + "Nothing was written over them.");
    this.name = "FoldersUnreadable";
    (this as { cause?: unknown }).cause = cause;
  }
}

/** The folders file's text, checked: an ordered list of {id, name}. */
export function parseFolders(text: string): Folder[] {
  let v: unknown;
  try { v = JSON.parse(text); } catch (e) { throw new FoldersUnreadable(e); }
  if (!Array.isArray(v) || !v.every((f) => typeof f === "object" && f !== null && typeof f.id === "string"
                                         && typeof f.name === "string"))
    throw new FoldersUnreadable(new Error("not a list of folders"));
  return v as Folder[];          // kept as written: a key a later app adds is carried, never dropped
}

const nameOf = (folders: readonly Folder[], name: string, except?: string): string => {
  const n = name.trim();
  if (!n) throw new Error(FOLDER_WORDS.emptyName);
  if (folders.some((f) => f.id !== except && f.name.trim().toLowerCase() === n.toLowerCase())) throw new Error(FOLDER_WORDS.taken(n));
  return n;
};

/** A new folder at the end. */
export function createFolder(folders: readonly Folder[], name: string,
                             id: string = `folder_${clockNow().toString(36)}_${Math.random().toString(36).slice(2, 8)}`): Folder[] {
  return [...folders, { id, name: nameOf(folders, name) }];
}

/** A folder renamed, kept in its place. */
export function renameFolder(folders: readonly Folder[], id: string, name: string): Folder[] {
  if (!folders.some((f) => f.id === id)) throw new Error(FOLDER_WORDS.gone);
  const n = nameOf(folders, name, id);
  return folders.map((f) => (f.id === id ? { id, name: n } : f));
}

/** The folder a spot is in, read against the folders there are: an unknown or missing id is null ("Not in a folder"). */
export function folderOf(spot: Pick<Spot, "folder">, folders: readonly Folder[]): Folder | null {
  return spot.folder === null || spot.folder === undefined ? null : folders.find((f) => f.id === spot.folder) ?? null;
}

/** A folder deleted: its spots go to "Not in a folder" (folder null), every one kept. */
export function deleteFolder(folders: readonly Folder[], spots: readonly Spot[], id: string,
                             now: number = clockNow()): { folders: Folder[]; spots: Spot[] } {
  return {
    folders: folders.filter((f) => f.id !== id),
    spots: spots.map((s) => (s.folder === id ? { ...s, folder: null, updatedAt: now } : s)),
  };
}

/** A spot moved into a folder, or out of every folder (null). A folder that is not there is refused. */
export function moveSpot(spot: Spot, folders: readonly Folder[], folder: string | null, now: number = clockNow()): Spot {
  if (folder !== null && !folders.some((f) => f.id === folder)) throw new Error(FOLDER_WORDS.gone);
  return spot.folder === folder ? spot : { ...spot, folder, updatedAt: now };
}

/** What a platform provides for the folders file: whole text, `write` atomic (the old text whole until the new is). */
export interface FoldersFs {
  /** The file's text; null: there is no file (no folders yet). A read that fails THROWS. */
  read(): string | null;
  write(text: string): void;
}

/** The folders store over a platform's file. */
export interface FolderStore {
  /** The folders in order; none yet: []. Unreadable: `FoldersUnreadable`, thrown. */
  load(): Folder[];
  save(folders: readonly Folder[]): void;
}

export function openFoldersWith(fs: FoldersFs): FolderStore {
  const load = (): Folder[] => {
    let text: string | null;
    try { text = fs.read(); } catch (e) { throw new FoldersUnreadable(e); }
    return text === null ? [] : parseFolders(text);
  };
  return {
    load,
    // never over a file that cannot be read: it is read first, and an unreadable one throws
    save: (folders) => { load(); fs.write(JSON.stringify(folders)); },
  };
}

/**
 * A folder deleted, ON DISK: THE SPOTS ARE WRITTEN FIRST (each moved to "Not in a folder", through `patch`: a spot changed
 * meanwhile keeps its change), THEN `folders.json`. A failure between the two leaves the folder listed and empty, never a
 * spot pointing at nothing it cannot be found by; and `folderOf` reads any unknown id as "Not in a folder" anyway.
 */
export async function deleteFolderSaved(spots: Pick<SpotsStore, "list" | "patch">, store: FolderStore, id: string,
                                        now: number = clockNow()): Promise<void> {
  const folders = store.load();                     // an unreadable folders file stops it here: nothing written
  for (const s of await spots.list()) {
    if (s.folder === id) await spots.patch(s.id, (cur) => (cur.folder === id ? { ...cur, folder: null, updatedAt: now } : cur));
  }
  store.save(deleteFolder(folders, [], id, now).folders);
}
