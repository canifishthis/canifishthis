/**
 * A spot's photographs, as hooks (S1): adding and removing them while a spot is drafted or edited, and resolving their
 * references to something an `<Image>` can draw.
 *
 * A PHOTO IS A FILE THE MOMENT IT IS PICKED — the picker's copy does not last (`@app/data/spots` photos.ts) — but it
 * belongs to the spot only once the spot is saved. So:
 *   - a photo added and then removed, or added in an edit that is discarded, is deleted at once;
 *   - a photo the saved spot already had is never deleted here: the store deletes it when the spot is saved without
 *     it (`openSpotsWith`), so discarding the edit brings it back;
 *   - (T1700) a photo that arrives after its edit was cancelled or saved is deleted, never added to the next edit. The
 *     pages keep Save off while one is on its way (`busy`), so a save never leaves it behind.
 *
 * The picker itself is the app's (`apps/mobile/src/pickPhoto.native.ts` / `.web.ts`): this package names no platform.
 */
import { reportFailure } from "@app/core";
import { useEffect, useRef, useState } from "react";
import { isPhotoRef, photoFailed, somePhotosFailed, type PhotoSource, type PhotoStore, type PickedPhoto } from "@app/data/spots";

/** What the app hands the screens: the photo store, its platform's picker, and the sources that picker offers. */
export interface SpotPhotos {
  store: PhotoStore;
  /** (T2121) The photos chosen, in their order: several from the library, one from the camera. None: it was closed without a choice. */
  pick(from: PhotoSource): Promise<readonly PickedPhoto[]>;
  /** (T2087) The photos the phone still holds from a picker it ended the app under (Android). Absent: it never holds any. */
  pending?(): Promise<readonly PickedPhoto[]>;
  sources: readonly PhotoSource[];
  /** (T732) What the phone's backup holds of the spots and photos (core `backupLine`); null: nothing to say here. */
  backupLine?: string | null;
}

export interface PhotoEdit {
  /** The photos the spot will be saved with. */
  refs: readonly string[];
  /** The sources the add buttons offer; empty when the app wired no photos. */
  sources: readonly PhotoSource[];
  /** Start editing this spot's photos, from what it has saved. */
  /** `added`: photos an unfinished spot already took (T2039): in the list, and deleted if it is discarded. */
  begin(spotId: string, saved: readonly string[], added?: readonly string[]): void;
  add(from: PhotoSource): Promise<void>;
  /** (T2087) Add the photos the phone still holds (`SpotPhotos.pending`), if any, as `add` does. */
  addPending(): Promise<void>;
  remove(ref: string): Promise<void>;
  /** Back to the saved photos; the files this edit added are deleted. */
  discard(): Promise<void>;
  /** The spot was saved with `refs`: they are its photos now. */
  committed(): void;
  busy: boolean;
  /** (T2121) more than one is on its way */
  many: boolean;
  /** A photo that could not be added, said whole (`photoFailed`). */
  error: string | null;
}

export function usePhotoEdit(photos: SpotPhotos | undefined): PhotoEdit {
  const [refs, setRefsState] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [many, setMany] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Mirrors, so an add that resolves after another change reads the list as it is now, not as it was when it began.
  const cur = useRef<readonly string[]>([]);
  const session = useRef<{ id: string; saved: readonly string[]; added: Set<string> }>(
    { id: "", saved: [], added: new Set() });
  const setRefs = (next: readonly string[]) => { cur.current = next; setRefsState(next); };
  const drop = async (list: Iterable<string>) => {
    for (const r of [...list]) { try { await photos?.store.remove(r); } catch { /* an orphan, not a lost record */ } }
  };

  const take = async (ask: (() => Promise<readonly PickedPhoto[]>) | undefined) => {
    if (!photos || !ask) return;
    // the edit that asked, known BEFORE the picker opens: it can answer after Cancel, or after another visit's edit began
    const s = session.current;
    setError(null);
    setBusy(true);
    setMany(false);
    const say = (e: unknown) => { if (session.current === s) setError(photoFailed(e)); };
    try {
      const picked = await ask();
      if (session.current !== s) return;                         // its edit has ended
      setMany(picked.length > 1);
      let lost = 0;
      for (const one of picked) {                                // one after the other: each takes the next number
        try {
          // `taken` holds the saved photos too, so a number removed in this edit is never reused for a new file
          const ref = await photos.store.add(s.id, one, [...new Set([...s.saved, ...cur.current, ...s.added])]);
          if (session.current !== s) { await drop([ref]); return; }   // stored too late: no visit holds it
          s.added.add(ref);
          setRefs([...cur.current, ref]);
        } catch (e) { reportFailure(e); lost++; say(e); }                       // said, and the others are still added
      }
      if (lost > 0 && lost < picked.length) setError(somePhotosFailed(lost));
    } catch (e) {
      reportFailure(e);
      say(e);
    } finally {
      if (session.current === s) setBusy(false);
    }
  };

  return {
    refs, busy, many, error,
    sources: photos?.sources ?? [],
    begin: (id, saved, added = []) => {
      session.current = { id, saved: [...saved], added: new Set(added) };
      setError(null);
      setBusy(false);
      setRefs([...saved, ...added]);
    },
    add: (from) => take(photos && (() => photos.pick(from))),
    addPending: () => take(photos?.pending),
    remove: async (ref) => {
      setRefs(cur.current.filter((r) => r !== ref));
      const s = session.current;
      if (s.added.delete(ref)) await drop([ref]);                  // never saved: nothing else holds it
    },
    discard: async () => {
      const s = session.current;
      const added = [...s.added];
      session.current = { id: s.id, saved: s.saved, added: new Set() };   // a new session: a photo still on its way finds its own gone
      setError(null);
      setBusy(false);
      setRefs(s.saved);
      await drop(added);
    },
    committed: () => {
      const s = session.current;
      session.current = { id: s.id, saved: [...cur.current], added: new Set() };
      setBusy(false);
    },
  };
}

/**
 * Each reference as something an `<Image>` can draw: absent while it is being looked up, null when the photo is no
 * longer on this device. An entry from before S1 (not a reference) is drawn as it is; a reference with no store to ask
 * is null.
 */
export function usePhotoUris(store: Pick<PhotoStore, "uri"> | undefined,
                             refs: readonly string[]): ReadonlyMap<string, string | null> {
  const key = refs.join("\n");
  const [got, setGot] = useState<ReadonlyMap<string, string | null>>(() => new Map());
  useEffect(() => {
    let live = true;
    void (async () => {
      const next = new Map<string, string | null>();
      for (const r of refs) {
        if (!isPhotoRef(r)) { next.set(r, r); continue; }
        try { next.set(r, store ? await store.uri(r) : null); } catch (e) { reportFailure(e); next.set(r, null); }   // (T368) a blank tile, reported
      }
      if (live) setGot(next);
    })();
    return () => { live = false; };
    // `key` stands for `refs`: a new array with the same references is the same question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]);
  return got;
}
