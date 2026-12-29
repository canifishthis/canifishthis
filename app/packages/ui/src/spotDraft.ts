/**
 * (T2039) AN UNFINISHED SPOT, KEPT. An iPhone ends the app when its camera switch is changed in Settings, and "Open Settings"
 * under the camera sends the reader there from the middle of a spot. What the add page holds lives in memory alone, so it is
 * written to the phone when that button is pressed (`useAddSpot`'s `keep`), and the next start offers it (`useSpotDraft`).
 * (T2087) Android can end the app, or take the page away and make it again, whenever another app is in front (its camera and photo picker
 * too): it is written before either opens and each time the app goes to the background, and a page made again opens with it.
 *
 * The page lets it go when it is saved or left for good. An app that was ended never did that, and a page that failed did not either.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { reportFailure, type AddStep, type LatLon } from "@app/core";
import type { WaterSource } from "@app/data";
import { spotVisits, type PhotoStore, type Spot } from "@app/data/spots";
import type { PickedWater } from "./capture";

export interface DraftStore { read(): string | null; write(text: string): void }

/** What the add page held. `id`: the draft's own, which its photos are filed under and the spot or visit is saved as. */
export interface SpotDraft {
  id: string;
  step: AddStep;
  /** the saved spot a visit is being added to; null: a new spot. `picked`: chosen on step 1 */
  visitOf: string | null; picked: boolean;
  point: LatLon | null; water: PickedWater | null;
  title: string; about: string; parking: LatLon | null; folder: string | null;
  notes: string; rating: number | null; clarity: number | null;
  visitedAt: number; /** the day or hour was changed by the reader */ moved: boolean;
  photos: readonly string[];
  /** coordinates typed and not used yet */
  coords: string;
  /** the section numbering `water` is in (`WaterSource.handles`); null: not known */
  handles: string | null;
  /** (T2087) written while the camera or the picker was open: the phone may still hold the photo. Absent: it was not */
  picking?: true;
  /** (T2087) a pin and at most its water, nothing typed, written because the app went away: for the page made again alone, never offered */
  bare?: true;
}

const isText = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const orNull = (is: (x: unknown) => boolean) => (x: unknown) => x === null || is(x);
const isPoint = (x: unknown): boolean => typeof x === "object" && x !== null && isNum((x as LatLon).lat) && isNum((x as LatLon).lon);
const isWater = (x: unknown): boolean => {
  const w = x as PickedWater;
  return typeof x === "object" && x !== null && isNum(w.section) && (w.item === null || isText(w.item) || isNum(w.item))
    && (w.name === null || isText(w.name)) && Array.isArray(w.lit) && w.lit.every(isNum);
};
const SHAPE: { [K in keyof SpotDraft]-?: (x: unknown) => boolean } = {
  id: (x) => isText(x) && x !== "", step: (x) => x === 1 || x === 2 || x === 3, visitOf: orNull(isText), picked: (x) => typeof x === "boolean",
  point: orNull(isPoint), water: orNull(isWater), title: isText, about: isText, parking: orNull(isPoint), folder: orNull(isText),
  notes: isText, rating: orNull(isNum), clarity: orNull(isNum), visitedAt: isNum, photos: (x) => Array.isArray(x) && x.every(isText),
  moved: (x) => typeof x === "boolean", coords: isText, handles: orNull(isText),
  picking: (x) => x === undefined || x === true, bare: (x) => x === undefined || x === true,
};

/** (T2097) What a new spot holds that a visit to a saved one does not. A pin or the water's own name alone is nothing typed. */
export const spotTyped = (d: Pick<SpotDraft, "coords" | "about" | "parking" | "folder" | "title" | "water">): boolean =>
  d.coords.trim() !== "" || d.about.trim() !== "" || d.parking !== null || d.folder !== null || (d.title.trim() !== "" && d.title !== (d.water?.name ?? ""));

/** (T2097) What Discard would delete, for the question to name: a visit alone ("the spot stays") only when no new spot was begun with it.
 *  Notes with no pin can only be a visit's: Back to step 1 clears which spot it was for, and a new spot's visit is past its pin. */
export const discards = (d: Parameters<typeof spotTyped>[0] & Pick<SpotDraft, "visitOf" | "point">): "draft" | "draftVisit" =>
  spotTyped(d) || (d.visitOf === null && d.point !== null) ? "draft" : "draftVisit";

const V = 1;

/** The kept text as its drafts, the newest first; nothing kept: none. Text of another shape: the error that says why (text that
 *  is no JSON throws, and the caller reports it). */
export function readDrafts(text: string | null): SpotDraft[] | Error {
  if (!text) return [];
  const got = JSON.parse(text) as { v?: unknown; drafts?: unknown } | null;
  if (got?.v !== V || !Array.isArray(got.drafts)) return new Error("the kept spots cannot be read: v");
  const list = got.drafts as (Record<keyof SpotDraft, unknown> | null)[];
  for (const x of list) {
    const bad = (Object.keys(SHAPE) as (keyof SpotDraft)[]).find((k) => !SHAPE[k](x?.[k]));
    if (bad) return new Error(`the kept spots cannot be read: ${bad}`);
  }
  return list as unknown as SpotDraft[];
}
const writeDrafts = (store: DraftStore, list: readonly SpotDraft[]) => store.write(list.length ? JSON.stringify({ v: V, drafts: list }) : "");
/** what is kept; text that cannot be read is reported and holds nothing back */
const keptNow = (store: DraftStore): SpotDraft[] => {
  let got: SpotDraft[] | Error;
  try { got = readDrafts(store.read()); } catch (e) { reportFailure(e); return []; }
  if (got instanceof Error) { reportFailure(got); return []; }
  return got;
};

/** (T2087) The spot the add page wrote down last, held outside React: when Android takes the page away the JS runtime lives on, and the
 *  page made again (the route still stands on it) is that one's. `saving`: its save was under way, and ends without the page. */
let last: { id: string; saving: boolean } | null = null;
/** An add page has opened, with draft `id` or none: a page made again after this is that one's, never an earlier page's. */
export const draftPageOpened = (id: string | null): void => { if (last?.id !== id) last = null; };

/** Written down, in place of an earlier writing of itself; another one put off stays. A refused write is reported and handed back: the page goes on.
 *  (T2121) So is a store that cannot be read now: a write over it would lose the others. */
export function keepDraft(store: DraftStore, d: SpotDraft, saving = false): Error | null {
  last = { id: d.id, saving };
  try { store.read(); writeDrafts(store, [d, ...keptNow(store).filter((x) => x.id !== d.id)]); return null; } catch (e) { reportFailure(e); return e as Error; }
}
/** (T2121) What is kept as draft `id`; null: none. */
export const keptDraft = (store: DraftStore, id: string): SpotDraft | null => keptNow(store).find((x) => x.id === id) ?? null;
/** (T2121) The visit to `spot` that waits, the newest; one that was saved after all does not. */
export const waitingVisit = (store: DraftStore, spot: string, spots: readonly Spot[]): SpotDraft | null =>
  keptNow(store).find((x) => x.visitOf === spot && !x.bare && !spots.some((s) => spotVisits(s).some((v) => v.id === x.id))) ?? null;
/** Saved or thrown away: nothing left to offer of it. */
export function forgetDraft(store: DraftStore, id: string): void {
  if (last?.id === id) last = null;
  try {
    const was = keptNow(store), left = was.filter((x) => x.id !== id);
    if (left.length !== was.length) writeDrafts(store, left);
  } catch (e) { reportFailure(e); }
}

/**
 * The draft as the page can open it. A section's number is one map's own, and the start can be on newer data, where the same number
 * can be another reach of the same river: the water is kept only on the very same numbering (`handles`), else it is picked again, on step 1.
 */
export const draftHere = (source: Pick<WaterSource, "handles">, d: SpotDraft): SpotDraft =>
  d.visitOf !== null || d.water === null || (d.handles !== null && d.handles === (source.handles ?? null)) ? d : { ...d, water: null, step: 1 };

export interface SpotDraftOffer {
  /** the draft to offer now; null: none */
  offered: SpotDraft | null;
  /** the one the add page opens with; null: an empty page */
  resume: SpotDraft | null;
  /** Keep adding: `open` the add page */
  keepAdding(open: (d: SpotDraft) => void): void;
  /** Not now: it is offered at the next start */
  later(): void;
  /** its photos and what was typed are deleted */
  discard(): Promise<void>;
}

/** `spots`: null while they are read, or when they cannot be: nothing is offered then, for a draft that was saved after all must not be. */
export function useSpotDraft(store: DraftStore | null, source: Pick<WaterSource, "handles">, photos: Pick<PhotoStore, "remove"> | undefined,
                             spots: readonly Spot[] | null, held: boolean, adding: boolean): SpotDraftOffer {
  // read once, at the start: what is kept later is this run's own page
  const [start] = useState<{ found: SpotDraft | null; resume: SpotDraft | null }>(() => {
    const none = { found: null, resume: null };
    if (!store) return none;
    let text: string | null;
    // a read that failed now says nothing of what is kept: it stays for the next start, never written over
    try { text = store.read(); } catch (e) { reportFailure(e); return none; }
    try {
      const got = readDrafts(text);
      if (!(got instanceof Error)) {
        const d = got[0];
        // (T2087) the app was made again with the add page open: its own spot, and only that, is taken up with nothing asked
        if (d && adding && last?.id === d.id) return last.saving ? none : { found: null, resume: draftHere(source, d) };
        for (const x of got) if (x.bare) forgetDraft(store, x.id);
        return { found: got.find((x) => !x.bare) ?? null, resume: null };
      }
      reportFailure(got);
    } catch (e) { reportFailure(e); }
    // reported once: the text no one can read is let go
    try { store.write(""); } catch (w) { reportFailure(w); }
    return none;
  });
  const [found, setFound] = useState(start.found);
  const [resume, setResume] = useState(start.resume);
  // the page it opened has closed: the next one opens empty
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !adding) {
      setResume(null);
      setFound((f) => f && store && keptDraft(store, f.id));     // (T2121) that page may have taken it up itself: a visit waits with its spot
    }
    was.current = adding;
  }, [adding, store]);
  // the app was ended between the save and the page's close: it is saved, and its photos are the saved spot's
  const saved = useMemo(() => found !== null && spots !== null
    && spots.some((s) => s.id === found.id || spotVisits(s).some((v) => v.id === found.id)), [found, spots]);
  useEffect(() => {
    if (!saved || !found || !store) return;
    forgetDraft(store, found.id);
    setFound(null);
  }, [saved, found, store]);
  return {
    offered: held || saved || spots === null ? null : found, resume,
    keepAdding: (open) => {
      if (!found) return;
      const d = draftHere(source, found);
      setResume(d);
      setFound(null);
      open(d);
    },
    later: () => setFound(null),
    discard: async () => {
      if (!found) return;
      setFound(null);
      if (store) forgetDraft(store, found.id);
      for (const r of found.photos) { try { await photos?.remove(r); } catch (e) { reportFailure(e); } }
    },
  };
}
