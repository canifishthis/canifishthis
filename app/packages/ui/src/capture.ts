/**
 * Adding a spot, as a hook (P12b; T1315): the visit's day and hour, the draft's photographs, and the one save.
 *
 * The never-ahead-of-now clamp, the call to `captureSpot` / `captureVisit`, and the save with what was typed. The add page
 * keeps only what is typed and which step it is on (`useAddSpot`) and draws what this returns. The day arithmetic itself
 * is `core/day.ts`.
 */
import { useRef, useState } from "react";
import { reportFailure, setVisitHour, shiftVisitDay, visitSteps, type VisitSteps } from "@app/core";
import type { ItemId, WaterSource, SectionId } from "@app/data";
import { addVisit, captureSpot, captureVisit, spotOf, spotOnly, type HydatDaily, type Spot, type WeatherSource } from "@app/data/spots";
import { spotSaveFailed } from "./spots";
import { usePhotoEdit, type PhotoEdit, type SpotPhotos } from "./photos";

export interface CaptureOptions {
  source: WaterSource;
  weather?: WeatherSource;
  /** The live index, so the estimate is frozen as the reader saw it. */
  feed?: { index(): Promise<any> };
  /** The clock. A test passes a fixed one. */
  now?: () => number;
  /** S1: the photo store and the platform's picker. Absent -> the draft offers no photos. */
  photos?: SpotPhotos;
  /** Q161: HYDAT and the online word, for a trip on an earlier day (read from that day's record). */
  history?: { hydat?: HydatDaily; online?: () => boolean };
  /** (T2039) an unfinished spot being taken up again: its id, its day and hour, its photos. */
  resume?: { readonly id: string; readonly visitedAt: number; readonly moved: boolean; readonly photos: readonly string[] } | null;
}

/** The water picked on the map. `section` is used to look things up while capturing and is never stored. */
export interface CaptureWater { section: SectionId | null; item: ItemId | null; name: string | null }

/**
 * (T1317) A water picked on the map: the tapped section's water, and EVERY section of it to light. The tile's feature
 * is one section; lighting only that left a long stream looking like a short one, and the reader could not tell which
 * water they had chosen (owner 2026-11-29). A tap that belongs to no water lights just what was tapped.
 */
export interface PickedWater extends CaptureWater { section: SectionId; lit: readonly SectionId[] }

export async function pickedWater(source: Pick<WaterSource, "waterFor" | "water">, section: SectionId): Promise<PickedWater> {
  const found = await source.waterFor(section);
  const whole = found ? await source.water(found.item) : null;
  const lit = whole && whole.sections.length > 0 ? whole.sections : [section];
  return { section, item: found?.item ?? null, name: found?.name ?? null, lit };
}

/** (T1315) What step 2 asked: the spot's own facts (a visit adds none). */
export interface SpotFields { title: string; about: string; parking: { lat: number; lon: number } | null; folder: string | null }
/** (T1315) What step 3 asked: the visit's own record. */
export interface VisitFields { notes: string; rating: number | null; clarity: number | null }

export interface CaptureSpotApi {
  /** When they were there. Starts at now: the common case, and a default nobody has to touch. */
  visitedAt: number;
  /** (T1317 E) the day or the hour was changed from that default: something put in for the visit */
  moved: boolean;
  steps: VisitSteps;
  /** Move the visit by days; a step into the future is refused. */
  shiftDay(n: number): void;
  /** Go to a day by its offset from today (a quick chip). */
  toDay(offset: number): void;
  /** Set the hour; one later than now becomes now. */
  setHour(h: number): void;
  /** A save is running: the water is being read for the visit. */
  busy: boolean;
  /** A save that failed, said whole (P01). */
  error: string | null;
  clearError(): void;
  /**
   * (T1315) SAVE A NEW SPOT AND ITS VISIT: read the water for the day picked, then make the whole spot (its description,
   * parking, folder, and its one visit with the stars, clarity, notes and photos) and hand it on. A failure sets `error`
   * and the page stays as it is, with everything typed.
   */
  recordSpot(water: CaptureWater, at: { lat: number; lon: number }, spot: SpotFields, visit: VisitFields,
             onSaved: (spot: Spot) => void | Promise<void>): Promise<void>;
  /**
   * (T1317 E, "Skip: spot only") SAVE A NEW SPOT WITH NO VISIT: the water is read once, only for what a later visit reads it
   * through (`spotOnly`: its gauge, never a day's record), and the spot is made from step 2 alone and handed on. The
   * draft's photos (step 3's) are deleted once it is saved: they were the visit's. A failure sets `error`, nothing deleted.
   */
  recordSpotOnly(water: CaptureWater, at: { lat: number; lon: number }, spot: SpotFields,
                 onSaved: (spot: Spot) => void | Promise<void>): Promise<void>;
  /**
   * (T1315) SAVE A VISIT TO A SAVED SPOT: read the water through what the spot froze (`captureVisit`), add the visit with
   * its stars, clarity, notes and photos, and hand on the CHANGE to the spot (T1658: never the spot, which another edit can
   * have changed while the water was read). The spot's own facts are never written through it.
   */
  recordVisit(spot: Spot, visit: VisitFields, onVisit: (id: string, change: (spot: Spot) => Spot) => void | Promise<void>): Promise<void>;
  /** S1: the page's photographs, named after the draft's id from the first (`start`). */
  photos: PhotoEdit;
  /** Begin the draft: its id, so photos added before anything is read are filed under it. Once; a second call does nothing. */
  start(): void;
  /** (T2121) Begin another draft on the same page, or go on with a kept one: its own id, day, hour and photos. */
  begin(d: NonNullable<CaptureOptions["resume"]> | null): void;
  /** (T2039) the draft's id; null before `start`. */
  draftId(): string | null;
  /** Leave without saving: the photos the draft added are deleted. */
  cancel(): Promise<void>;
}

export function useCaptureSpot(opts: CaptureOptions): CaptureSpotApi {
  const now = opts.now ?? Date.now;
  const [opened] = useState(() => now());
  const [visitedAt, setVisitedAt] = useState(() => Math.min(opts.resume?.visitedAt ?? opened, opened));
  /** the day and hour nobody has touched: an unfinished spot's own first ones (T2039) */
  const [started, setStarted] = useState(() => (opts.resume && !opts.resume.moved ? visitedAt : opened));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const steps = visitSteps(visitedAt, now());
  const photos = usePhotoEdit(opts.photos);
  // The draft's id: the spot's own and its first visit's, so the photos, named after it, stay named after what they are
  // saved on (T80 1). Made at `start`, so a photo added on the page before anything is read already has it.
  const begun = useRef<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try { await work(); }
    catch (e) { reportFailure(e); setError(spotSaveFailed(e)); }
    finally { setBusy(false); }
  };

  const newId = () => `spot_${now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    visitedAt, moved: visitedAt !== started, steps, busy, error, photos,
    start: () => {
      if (begun.current) return;
      begun.current = opts.resume?.id ?? newId();
      photos.begin(begun.current, [], opts.resume?.photos);
    },
    begin: (d) => {
      const t = now(), at = Math.min(d?.visitedAt ?? t, t);
      begun.current = d?.id ?? newId();
      setVisitedAt(at);
      setStarted(d?.moved ? t : at);
      setError(null);
      photos.begin(begun.current, [], d?.photos);
    },
    draftId: () => begun.current,
    cancel: async () => { begun.current = null; await photos.discard(); },
    clearError: () => setError(null),
    shiftDay: (n) => setVisitedAt((v) => shiftVisitDay(v, n, now())),
    toDay: (offset) => setVisitedAt((v) => shiftVisitDay(v, offset - visitSteps(v, now()).dayOffset, now())),
    setHour: (h) => setVisitedAt((v) => setVisitHour(v, h, now())),
    recordSpot: (water, at, spot, visit, onSaved) => run(async () => {
      if (!begun.current) throw new Error("the draft was not begun");
      const id = begun.current;
      const t = now();
      const read = await captureSpot({
        feed: opts.feed, source: opts.source, weather: opts.weather, at, visitedAt, now: t,
        ...(opts.history ? { history: opts.history } : {}),
        item: water.item, section: water.section, waterName: water.name,
        title: spot.title || water.name || "", id: () => id,
      });
      const { parking: _none, ...facts } = read;
      await onSaved(spotOf({ ...facts, ...(spot.parking ? { parking: spot.parking } : {}),
                             title: spot.title || read.title, about: spot.about, folder: spot.folder,
                             notes: visit.notes, rating: visit.rating, clarity: visit.clarity,
                             photos: [...photos.refs], updatedAt: t }));
      photos.committed();
    }),
    recordSpotOnly: (water, at, spot, onSaved) => run(async () => {
      if (!begun.current) throw new Error("the draft was not begun");
      const id = begun.current;
      const t = now();
      // the gauge only: no weather is asked (a spot keeps no day's weather), the day is the save's own (`visitedAt` is a visit's)
      const read = await captureSpot({
        feed: opts.feed, source: opts.source, at, now: t,
        ...(opts.history ? { history: opts.history } : {}),
        item: water.item, section: water.section, waterName: water.name,
        title: spot.title || water.name || "", id: () => id,
      });
      const { parking: _none, ...bare } = spotOnly(read);
      await onSaved({ ...bare, ...(spot.parking ? { parking: spot.parking } : {}), title: spot.title || read.title,
                      about: spot.about, folder: spot.folder, updatedAt: t });
      // step 3's photos were the visit's, and there is none: deleted, after the save (a failed save deletes nothing)
      await photos.discard();
    }),
    recordVisit: (spot, visit, onVisit) => run(async () => {
      if (!begun.current) throw new Error("the draft was not begun");
      const id = begun.current;
      const t = now();
      const read = await captureVisit(spot, {
        source: opts.source, weather: opts.weather, feed: opts.feed,
        ...(opts.history ? { history: opts.history } : {}), visitedAt, now: t, id: () => id,
      });
      const made = { ...read, notes: visit.notes, rating: visit.rating, clarity: visit.clarity, photos: [...photos.refs] };
      await onVisit(spot.id, (now) => addVisit(now, made, t));
      photos.committed();
    }),
  };
}
