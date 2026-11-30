/**
 * THE SPOTS STORE, ONCE (P01): every rule about not losing a spot, over a four-call file system that each platform
 * supplies (`store.native.ts`: expo-file-system; `store.web.ts`: localStorage). The rules live here so one test proves
 * them for both.
 *
 *   - SAVE IS ATOMIC. Write `<name>.writing` whole, keep the old file as `<name>.bak`, then rename `.writing` into place.
 *     A crash at any point leaves a complete list in one of the three.
 *   - LOAD RECOVERS. A `.writing` that parses is a save that did not finish, so it is the newest list and is preferred.
 *     Then the file itself, then `.bak`.
 *   - A CORRUPT FILE IS KEPT, NEVER OVERWRITTEN. It is renamed to `<name>.corrupt-<time>` and `SpotsCorrupt` is thrown,
 *     so the next save cannot write over the only copy of someone's notes, and the reader is told.
 *   - (T1317) AN OLDER APP'S FILE IS CONVERTED ONCE, NEVER CHANGED. With no file of this store's at all (nor its
 *     `.writing` or `.bak`) and no MARKER (`legacy.marker`), the older app's file (`legacy.name`: its `.writing`, the
 *     file, its `.bak`, as above) is read, converted (`./migrate` `convertSpots`, pure), SAVED to this store, and the
 *     marker written; each oddity the conversion carried is reported. With the marker, the old file is never read
 *     again: a lost or unreadable new file behaves exactly as the v1 store's did (kept aside, said once). The old file,
 *     its `.writing` and `.bak` are never renamed, written or removed. One that is not JSON or not a list is COPIED
 *     aside (`<old>.corrupt-<hash of its text>`, once) and `SpotsCorrupt` is thrown on EVERY load: no save can happen
 *     (each save loads first), so no new file can hide the unconverted spots without a word. A conversion that cannot
 *     be stored (the browser's quota) says so the same way. The conversion deletes no photo (it is no save of a spot).
 *   - A SPOT IS CHECKED BEFORE IT IS SAVED: one the reader would refuse (no visit) is refused, nothing saved or deleted.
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
  if (!isNewSpot(spot)) throw new Error("a spot must hold at least one visit, each with an id, a day and its photos");
  return spot;
};

export function openSpotsWith(fs: SpotsFs, name: string, now: () => number = Date.now,
                              photos?: Pick<PhotoStore, "remove">, legacy?: LegacySpots): SpotsStore {
  const writing = `${name}.writing`, bak = `${name}.bak`;
  const queue = serialised();
  const drop = async (refs: readonly string[]) => {
    for (const r of refs) { try { await photos?.remove(r); } catch { /* left behind; see above */ } }
  };

  const load = (): Spot[] => {
    if (fs.exists(writing)) {
      const text = fs.read(writing);
      let parsed: unknown = undefined;
      try { parsed = JSON.parse(text); } catch { fs.remove(writing); }           // a torn write: the old file still holds
      if (parsed !== undefined) {
        // a WHOLE write the reader refuses is no torn write: kept aside and said, never removed
        try { return readSpots(parsed); } catch (e) {
          const keptAt = `${writing}.corrupt-${now()}`;
          fs.rename(writing, keptAt);
          throw new SpotsCorrupt(keptAt, e);
        }
      }
    }
    if (fs.exists(name)) {
      let text = "";
      try { text = fs.read(name); return parse(text); } catch (e) {
        const keptAt = `${name}.corrupt-${now()}`;
        fs.rename(name, keptAt);
        throw new SpotsCorrupt(keptAt, e);
      }
    }
    if (fs.exists(bak)) {
      // (T307) the recovery copy is read like the file itself: an unreadable one — EMPTY included (T446's un-awaited
      // write emptied files) — is kept aside and said, never dropped as "no spots"; it used to throw a raw parse error
      // from every later save, for good
      try { return parse(fs.read(bak)); } catch (e) {
        const keptAt = `${bak}.corrupt-${now()}`;
        fs.rename(bak, keptAt);
        throw new SpotsCorrupt(keptAt, e);
      }
    }
    // PRECEDENCE: this store's files, then (never once converted: the marker) the older app's. Accepted (T1317 review):
    // what a downgraded app, or a browser tab still on the older app, writes to the old file afterwards is not read.
    if (!legacy || fs.exists(legacy.marker)) return [];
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
    fs.write(writing, JSON.stringify(spots));
    if (fs.exists(name)) fs.rename(name, bak);
    fs.rename(writing, name);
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
      await drop(photosDropped(before, allPhotos(spot)));
    }),
    remove: (id) => queue(async () => {
      const all = load();
      const gone = all.find((s) => s.id === id);
      save(all.filter((s) => s.id !== id));
      await drop(photosDropped(allPhotos(gone), []));
    }),
    patch: (id, change) => queue(async () => {
      const all = load();
      const i = all.findIndex((s) => s.id === id);
      if (i < 0) return;                                           // deleted meanwhile: never resurrected
      all[i] = checked(change(all[i]!));
      save(all);
    }),
  };
}
