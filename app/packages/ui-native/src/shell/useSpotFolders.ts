/**
 * (T1317) THE FOLDERS A SPOT PAGE NEEDS: the folders' file read once per spot (and again after its folder changes), so the page can
 * name the spot's folder and offer "Move to folder". A file that cannot be read is reported and SAID (`FOLDER_PICK.failed`), never
 * read as "no folders": a move over it would lose them. No store (a build with no folders): none, and no Move.
 */
import { useMemo } from "react";
import { reportFailure, SPOT_PAGE_WORDS } from "@app/core";
import type { Folder, FolderStore } from "@app/data/spots";

export function useSpotFolders(store: FolderStore | undefined, spotId: string, folder: string | null): { folders: readonly Folder[]; error: string | null } {
  return useMemo(() => {
    if (!store) return { folders: [], error: null };
    try { return { folders: store.load(), error: null }; }
    catch (e) { reportFailure(e); return { folders: [], error: SPOT_PAGE_WORDS.folderPick.failed }; }
    // a spot's own folder changing means the file was written: read it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, spotId, folder]);
}
