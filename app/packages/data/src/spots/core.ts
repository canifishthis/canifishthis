/**
 * THE SPOTS STORE, ONCE (P01): every rule about not losing a spot, over a four-call file system that each platform
 * supplies (`store.native.ts`: expo-file-system; `store.web.ts`: localStorage). The rules live here so one test proves
 * them for both.
 *
 *   - SAVE IS ATOMIC. Write `<name>.writing` whole, keep the old file as `<name>.bak`, then rename `.writing` into place.
 *     A crash at any point leaves a complete list in one of the three.
 *     (T1700) ONCE `.writing` IS WHOLE THE LIST IS SAVED: `load` prefers it. A step after that which fails is reported, never
 *     told to the reader as "not saved" (they would save the visit twice, or discard it and lose its photo); `load`
 *     tries the move again, and no later save writes over a `.writing` that still waits.
 *   - LOAD RECOVERS. A `.writing` that parses is a save that did not finish, so it is the newest list and is preferred.
 *     Then the file itself, then `.bak`.
 *   - A CORRUPT FILE IS KEPT, NEVER OVERWRITTEN. It is renamed to `<name>.corrupt-<time>` and `SpotsCorrupt` is thrown,
 *     so the next save cannot write over the only copy of someone's notes, and the reader is told.
 *   - (T1317) AN OLDER APP'S FILE IS CONVERTED ONCE, NEVER CHANGED. With no file of this store's at all (nor its
 *     `.writing` or `.bak`) and no MARKER (`legacy.marker`), the older app's file (`legacy.name`: its `.writing`, the
 *     file, its `.bak`, as above) is read, converted (`./migrate` `convertSpots`, pure), SAVED to this store, and the
 *     marker written; each oddity the conversion carried is reported. With the marker, a new file that was SET ASIDE
 *     (unreadable: renamed, noted in `<name>.set-aside`, said once) leaves no spots, as the v1 store did; a new file
 *     that is simply GONE with nothing set aside (a backup restored without it) has the old file read again, reported. The old file,
 *     its `.writing` and `.bak` are never renamed, written or removed. One that is not JSON or not a list is COPIED
 *     aside (`<old>.corrupt-<hash of its text>`, once) and `SpotsCorrupt` is thrown on EVERY load: no save can happen
 *     (each save loads first), so no new file can hide the unconverted spots without a word. A conversion that cannot
 *     be stored (the browser's quota) says so the same way. The conversion deletes no photo (it is no save of a spot).
 *   - A SPOT IS CHECKED BEFORE IT IS SAVED: one the reader would refuse (the old shape, a visit with no id or day) is
 *     refused, nothing saved or deleted. (T1317 E) A spot with no visit is a spot, saved and read like any other.
 *   - A PHOTO IS DELETED ONLY WHEN NO SPOT HOLDS IT ANY MORE (two spots never lose a shared file to one's delete).
 *   - WRITES ARE SERIALISED (`queue.ts`). `patch` re-reads inside the queue and changes a spot only if it is still
 *     there, so a refresh that finishes after a delete never brings the spot back.
 */
import type { Spot, SpotStore } from "./model";
import { reportFailure } from "@app/core";
import { convertSpots, isNewSpot, readSpots, type Converted } from "./migrate";
import { serialised } from "./queue";
import { allPhotos, photosDropped, type PhotoStore } from "./photos";

/** What a platform must provide: whole-file text by name, in one directory. `write` throws when it cannot store. */
export interface SpotsFs {
  exists(name: string): boolean;
  read(name: string): string;
  /** (T1730) Asked after `read` failed: true = the file's bytes can be read, so what is wrong is what they hold. */
  notText?(name: string): boolean;
  write(name: string, text: string): void;
  /** Move `from` onto `to`, replacing `to` if it exists. */
  rename(from: string, to: string): void;
  remove(name: string): void;
}

export class SpotsCorrupt extends Error {
  constructor(readonly keptAt: string, cause: unknown, said?: string) {
    super(said ?? `The saved spots could not be read. The file was kept as ${keptAt} and nothing was overwritten.`);
    this.name = "SpotsCorrupt";
    (this as { cause?: unknown }).cause = cause;
  }
}

/** (T1730) The phone did not read a file of the store: nothing is known of what it holds, so it stays where it is. */
export class SpotsUnread extends Error {
  constructor(cause: unknown) {
    super("The saved spots could not be read. Nothing was overwritten.");
    this.name = "SpotsUnread";
    (this as { cause?: unknown }).cause = cause;
  }
}

/** A store's extra: change one spot only if it still exists (the refresh's write). */
export interface SpotsStore extends SpotStore {
  patch(id: string, change: (spot: Spot) => Spot): Promise<void>;
}

const parse = (text: string): Spot[] => readSpots(JSON.parse(text));

/** A short, stable name for a text (FNV-1a, 32 bits): the same old file is copied aside once, a different one again. */
const hashOf = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
};

/**
 * `photos`: where a spot's photographs are deleted from (S1). A spot deleted takes its photos with it, and a spot saved
 * without a photo it had deletes that photo — AFTER the list is saved, so a save that fails deletes nothing. A photo
 * that will not delete is left behind rather than failing a save that already happened: an orphaned file costs space,
 * a failed save costs a record.
 */
/** (T1317) The older app's spots file, read once to convert, and the marker that says it has been. */
export interface LegacySpots { name: string; marker: string }

/** A spot the reader would refuse is never saved. */
const checked = (spot: Spot): Spot => {
  if (!isNewSpot(spot)) throw new Error("a spot must hold its visits as a list (it may be empty), each with an id, a day and its photos");
  return spot;
};

export function openSpotsWith(fs: SpotsFs, name: string, now: () => number = Date.now,
                              photos?: Pick<PhotoStore, "remove">, legacy?: LegacySpots): SpotsStore {
  const writing = `${name}.writing`, bak = `${name}.bak`;
  /** Written when a file of this store is set aside (the reader told then); removed by the next save. */
  const setAsideNote = `${name}.set-aside`;
  const queue = serialised();
  /** A file of this store that cannot be read: renamed aside, noted, and the error that says where. */
  const setAside = (file: string, e: unknown): SpotsCorrupt => {
    const keptAt = `${file}.corrupt-${now()}`;
    fs.rename(file, keptAt);
    fs.write(setAsideNote, keptAt);
    return new SpotsCorrupt(keptAt, e);
  };
  const drop = async (refs: readonly string[]) => {
    for (const r of refs) { try { await photos?.remove(r); } catch { /* left behind; see above */ } }
  };

  /** (T1730) A file's text, asked for twice. A read that fails is not a damaged file: it is never set aside for it. */
  const textOf = (file: string): string => {
    try { return fs.read(file); } catch { /* once more, below */ }
    try { return fs.read(file); } catch (e) {
      // its bytes are there and are no text (the iPhone's reader refuses them): damaged contents, handled below as any other
      if (fs.notText?.(file)) return "";
      throw new SpotsUnread(e);
    }
  };

  const load = (): Spot[] => {
    if (fs.exists(writing)) {
      const text = textOf(writing);
      let parsed: unknown = undefined;
      try { parsed = JSON.parse(text); } catch { fs.remove(writing); }           // a torn write: the old file still holds
      if (parsed !== undefined) {
        // a WHOLE write the reader refuses is no torn write: kept aside and said, never removed
        let spots: Spot[];
        try { spots = readSpots(parsed); } catch (e) { throw setAside(writing, e); }
        settle();
        return spots;
      }
    }
    if (fs.exists(name)) {
      const text = textOf(name);
      try { return parse(text); } catch (e) { throw setAside(name, e); }
    }
    if (fs.exists(bak)) {
      // (T307) the recovery copy is read like the file itself: an unreadable one — EMPTY included (T446's un-awaited
      // write emptied files) — is kept aside and said, never dropped as "no spots"; it used to throw a raw parse error
      // from every later save, for good
      const text = textOf(bak);
      try { return parse(text); } catch (e) { throw setAside(bak, e); }
    }
    // PRECEDENCE: this store's files, then (never once converted: the marker) the older app's. Accepted (T1317 review):
    // what a downgraded app, or a browser tab still on the older app, writes to the old file afterwards is not read.
    if (!legacy) return [];
    if (fs.exists(legacy.marker)) {
      // converted before: a file of ours set aside was said then (the v1 store's rule: no spots now); none set aside,
      // something removed the new file (a backup restored without it): read the older app's file again, and say so
      if (fs.exists(setAsideNote)) return [];
      reportFailure(new Error(`Spots: ${name} was gone after the conversion, with nothing set aside; the older app's `
        + `file (${legacy.name}) is read again`));
    }
    return convertLegacy(legacy);
  };

  /** The older app's list, converted and saved here (the header's rules); none at all: no spots yet. */
  const convertLegacy = ({ name: old, marker }: LegacySpots): Spot[] => {
    /** The copy aside (once per text) and the error that says where it is. */
    const refused = (file: string, text: string, e: unknown): SpotsCorrupt => {
      const keptAt = `${file}.corrupt-${hashOf(text)}`;
      if (!fs.exists(keptAt)) fs.write(keptAt, text);
      return new SpotsCorrupt(keptAt, e);
    };
    const from = (file: string): Converted => {
      const text = fs.read(file);
      try { return convertSpots(JSON.parse(text)); } catch (e) { throw refused(file, text, e); }
    };
    let spots: Converted | null = null;
    if (fs.exists(`${old}.writing`)) {
      // the older app's save that did not finish: the newest list when it is whole (it re-read it so); torn, its file holds
      const text = fs.read(`${old}.writing`);
      let parsed: unknown = undefined;
      try { parsed = JSON.parse(text); } catch { /* torn: the file below is the list */ }
      if (parsed !== undefined) {
        try { spots = convertSpots(parsed); } catch (e) { throw refused(`${old}.writing`, text, e); }
      }
    }
    if (!spots && fs.exists(old)) spots = from(old);
    if (!spots && fs.exists(`${old}.bak`)) spots = from(`${old}.bak`);
    if (!spots) return [];
    try { save(spots.spots); } catch (e) {
      // (T1317 review item 10) a browser's quota, a full phone: said whole, never a bare storage error
      throw new SpotsCorrupt(old, e, "Your saved spots could not be moved to this version's file: this device would not "
        + `store them (${e instanceof Error ? e.message : String(e)}). Nothing was changed; they are still in ${old}.`);
    }
    fs.write(marker, String(now()));
    // every oddity carried is said once (W46): the conversion runs once
    for (const line of spots.said) reportFailure(new Error(`Spots converted: ${line}`));
    return spots.spots;
  };

  const save = (spots: Spot[]): void => {
    // `load` moved a whole `.writing` into place first. One still here is the only copy of saves the reader was told are saved:
    // a torn write over it would lose them, so this save is refused and said
    if (fs.exists(writing)) throw new Error("the spots file could not be replaced");
    fs.write(writing, JSON.stringify(spots));                      // throws: not saved
    settle();
  };
  /** The whole `.writing` moved into place. The list is saved already, so a failure is reported and the next load tries again. */
  const settle = (): void => {
    try {
      if (fs.exists(name)) fs.rename(name, bak);
      fs.rename(writing, name);
      if (fs.exists(setAsideNote)) fs.remove(setAsideNote);
    } catch (e) { reportFailure(e); }
  };
  /** Of `refs`, the photos no spot in `all` holds any more: only those may be deleted (two spots never share a file). */
  const unheld = (refs: readonly string[], all: readonly Spot[]) => {
    const held = new Set(all.flatMap((s) => allPhotos(s)));
    return refs.filter((r) => !held.has(r));
  };

  return {
    list: () => queue(async () => load()),
    get: (id) => queue(async () => load().find((s) => s.id === id) ?? null),
    put: (spot) => queue(async () => {
      checked(spot);
      const all = load();
      const i = all.findIndex((s) => s.id === spot.id);
      // T294: every visit's photos, so a visit removed (or a photo dropped from any visit) takes its files with it
      const before = i >= 0 ? allPhotos(all[i]) : [];
      if (i >= 0) all[i] = spot; else all.unshift(spot);
      save(all);
      await drop(unheld(photosDropped(before, allPhotos(spot)), all));
    }),
    remove: (id) => queue(async () => {
      const all = load();
      const gone = all.find((s) => s.id === id);
      const kept = all.filter((s) => s.id !== id);
      save(kept);
      await drop(unheld(photosDropped(allPhotos(gone), []), kept));
    }),
    patch: (id, change) => queue(async () => {
      const all = load();
      const i = all.findIndex((s) => s.id === id);
      if (i < 0) return;                                           // deleted meanwhile: never resurrected
      const before = allPhotos(all[i]!);
      all[i] = checked(change(all[i]!));
      save(all);
      await drop(unheld(photosDropped(before, allPhotos(all[i]!)), all));   // (T1658) an edit goes through here: a photo it took off takes its file
    }),
  };
}
