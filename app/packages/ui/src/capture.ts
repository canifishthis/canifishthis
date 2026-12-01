/**
 * Adding a spot, as a hook (P12b): the visit's day and hour, the capture and the save.
 *
 * This was inside `SpotCapture`: the never-ahead-of-now clamp, the call to `captureSpot`, and the save of the draft
 * with what was typed. The component keeps only which step it is on and draws what this returns. The day arithmetic
 * itself is `core/day.ts`.
 */
import { useRef, useState } from "react";
import { reportFailure, setVisitHour, shiftVisitDay, visitSteps, type VisitSteps } from "@app/core";
import type { ItemId, WaterSource, SectionId } from "@app/data";
import { captureSpot, spotOf, type HydatDaily, type Spot, type VisitSpot, type WeatherSource } from "@app/data/spots";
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
}

/** The water picked on the map. `section` is used to look things up while capturing and is never stored. */
export interface CaptureWater { section: SectionId; item: ItemId | null; name: string | null }

/**
 * (T1317) A water picked on the map: the tapped section's water, and EVERY section of it to light. The tile's feature
 * is one section; lighting only that left a long stream looking like a short one, and the reader could not tell which
 * water they had chosen (owner 2026-11-29). A tap that belongs to no water lights just what was tapped.
 */
export interface PickedWater extends CaptureWater { lit: readonly SectionId[] }

export async function pickedWater(source: Pick<WaterSource, "waterFor" | "water">, section: SectionId): Promise<PickedWater> {
  const found = await source.waterFor(section);
  const whole = found ? await source.water(found.item) : null;
  const lit = whole && whole.sections.length > 0 ? whole.sections : [section];
  return { section, item: found?.item ?? null, name: found?.name ?? null, lit };
}

export interface CaptureSpotApi {
  /** When they were there. Starts at now: the common case, and a default nobody has to touch. */
  visitedAt: number;
  steps: VisitSteps;
  /** Move the visit by days; a step into the future is refused. */
  shiftDay(n: number): void;
  /** Go to a day by its offset from today (a quick chip). */
  toDay(offset: number): void;
  /** Set the hour; one later than now becomes now. */
  setHour(h: number): void;
  /** The spot as captured, before it is saved: read as its one visit. */
  draft: VisitSpot | null;
  /** A capture or save that failed, said whole (P01). */
  error: string | null;
  clearError(): void;
  /** Read the water for the visit. True when a draft is ready; false with `error` set. */
  capture(water: CaptureWater, at: { lat: number; lon: number }, title: string): Promise<boolean>;
  /**
   * Save the draft with what was typed and the photos added. A failure sets `error` and the sheet stays open. (T1317) The
   * text typed is the SPOT's description (`about`; owner: "first time addign a spot it has spot info then adds the
   * visit"); the photos are its first visit's.
   */
  save(title: string, notes: string, onSaved: (spot: Spot) => void | Promise<void>): Promise<void>;
  /** S1: the draft's photographs. Begun with the first draft; kept if the visit is changed and read again. */
  photos: PhotoEdit;
  /** Leave without saving: the photos the draft added are deleted. */
  cancel(): Promise<void>;
}

export function useCaptureSpot(opts: CaptureOptions): CaptureSpotApi {
  const now = opts.now ?? Date.now;
  const [visitedAt, setVisitedAt] = useState(() => now());
  const [draft, setDraft] = useState<VisitSpot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const steps = visitSteps(visitedAt, now());
  const photos = usePhotoEdit(opts.photos);
  // The draft's id once captured: a draft read again (the visit changed) is the same spot, so its photos, already
  // named after this id, stay named after the spot they are saved on (T80 1).
  const begun = useRef<string | null>(null);

  return {
    visitedAt, steps, draft, error, photos,
    cancel: async () => { begun.current = null; await photos.discard(); },
    clearError: () => setError(null),
    shiftDay: (n) => setVisitedAt((v) => shiftVisitDay(v, n, now())),
    toDay: (offset) => setVisitedAt((v) => shiftVisitDay(v, offset - visitSteps(v, now()).dayOffset, now())),
    setHour: (h) => setVisitedAt((v) => setVisitHour(v, h, now())),
    capture: async (water, at, title) => {
      setError(null);
      try {
        const spot = await captureSpot({
          feed: opts.feed, source: opts.source, weather: opts.weather, at, visitedAt, now: now(),
          ...(opts.history ? { history: opts.history } : {}),
          item: water.item, section: water.section, waterName: water.name,
          title: title || water.name || "",
          ...(begun.current ? { id: () => begun.current! } : {}),
        });
        // The photos belong to the draft, not to one reading of it: going back to change the hour keeps them.
        if (!begun.current) { photos.begin(spot.id, []); begun.current = spot.id; }
        setDraft(spot);
        return true;
      } catch (e) {
        reportFailure(e);
        setError(spotSaveFailed(e));
        return false;
      }
    },
    save: async (title, notes, onSaved) => {
      if (!draft) return;
      setError(null);
      try {
        await onSaved(spotOf({ ...draft, title: title || draft.title, about: notes, photos: [...photos.refs], updatedAt: now() }));
        photos.committed();
      } catch (e) {
        reportFailure(e);
        setError(spotSaveFailed(e));
      }
    },
  };
}
