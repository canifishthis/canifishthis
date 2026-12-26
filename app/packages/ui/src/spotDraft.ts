/**
 * (T2039) AN UNFINISHED SPOT, KEPT. An iPhone ends the app when its camera switch is changed in Settings, and "Open Settings"
 * under the camera sends the reader there from the middle of a spot. What the add page holds lives in memory alone, so it is
 * written to the phone when that button is pressed (`useAddSpot`'s `keep`), and the next start offers it (`useSpotDraft`).
 *
 * The page lets it go when it closes: saved or discarded, there is nothing left to offer. An app that was ended never ran that.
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
  visitedAt: number;
  photos: readonly string[];
}

const V = 1;
export const draftText = (d: SpotDraft): string => JSON.stringify({ v: V, ...d });

const isText = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const orNull = (is: (x: unknown) => boolean) => (x: unknown) => x === null || is(x);
const isPoint = (x: unknown): boolean => typeof x === "object" && x !== null && isNum((x as LatLon).lat) && isNum((x as LatLon).lon);
const isWater = (x: unknown): boolean => {
  const w = x as PickedWater;
  return typeof x === "object" && x !== null && isNum(w.section) && (w.item === null || isText(w.item) || isNum(w.item))
    && (w.name === null || isText(w.name)) && Array.isArray(w.lit) && w.lit.every(isNum);
};
const SHAPE: { [K in keyof SpotDraft]: (x: unknown) => boolean } = {
  id: (x) => isText(x) && x !== "", step: (x) => x === 1 || x === 2 || x === 3, visitOf: orNull(isText), picked: (x) => typeof x === "boolean",
  point: orNull(isPoint), water: orNull(isWater), title: isText, about: isText, parking: orNull(isPoint), folder: orNull(isText),
  notes: isText, rating: orNull(isNum), clarity: orNull(isNum), visitedAt: isNum, photos: (x) => Array.isArray(x) && x.every(isText),
};

/** The kept text as a draft; null: nothing kept. Text that is not one throws. */
export function readDraft(text: string | null): SpotDraft | null {
  if (!text) return null;
  const { v, ...d } = JSON.parse(text) as { v?: unknown } & Record<keyof SpotDraft, unknown>;
  const bad = v !== V ? "v" : (Object.keys(SHAPE) as (keyof SpotDraft)[]).find((k) => !SHAPE[k](d[k]));
  if (bad) throw new Error(`the kept spot cannot be read: ${bad}`);
  return d as unknown as SpotDraft;
}

/**
 * The draft as the page can open it. A section's number is this release's own, and the start can be on newer data: the water is
 * kept only where the section still belongs to it. Else (or with no id to tell by) it is picked again, on step 1.
 */
export async function draftHere(source: Pick<WaterSource, "waterFor">, d: SpotDraft): Promise<SpotDraft> {
  if (d.visitOf !== null || d.water === null) return d;
  const same = d.water.item !== null && (await source.waterFor(d.water.section))?.item === d.water.item;
  return same ? d : { ...d, water: null, step: 1 };
}

export interface SpotDraftOffer {
  /** the draft to offer now; null: none */
  offered: SpotDraft | null;
  /** the one the add page opens with; null: an empty page */
  resume: SpotDraft | null;
  /** Keep adding: `open` once the draft is ready */
  keepAdding(open: (d: SpotDraft) => void): Promise<void>;
  /** Not now: it is offered at the next start */
  later(): void;
  /** its photos and what was typed are deleted */
  discard(): Promise<void>;
}

export function useSpotDraft(store: DraftStore | null, source: Pick<WaterSource, "waterFor">, photos: Pick<PhotoStore, "remove"> | undefined,
                             spots: readonly Spot[], held: boolean, adding: boolean): SpotDraftOffer {
  const clear = () => { try { store?.write(""); } catch (e) { reportFailure(e); } };
  // read once, at the start: what is kept later is this run's own page
  const [found, setFound] = useState<SpotDraft | null>(() => {
    try { return readDraft(store?.read() ?? null); } catch (e) { reportFailure(e); clear(); return null; }
  });
  const [resume, setResume] = useState<SpotDraft | null>(null);
  // the page it opened has closed: the next one opens empty
  const was = useRef(false);
  useEffect(() => { if (was.current && !adding) setResume(null); was.current = adding; }, [adding]);
  // the app was ended between the save and the page's close: it is saved already
  const saved = useMemo(() => found !== null && spots.some((s) => s.id === found.id || spotVisits(s).some((v) => v.id === found.id)), [found, spots]);
  return {
    offered: held || saved ? null : found, resume,
    keepAdding: async (open) => {
      if (!found) return;
      let d = found;
      try { d = await draftHere(source, found); }
      catch (e) { reportFailure(e); d = found.visitOf !== null ? found : { ...found, water: null, step: 1 }; }
      setResume(d);
      setFound(null);
      open(d);
    },
    later: () => setFound(null),
    discard: async () => {
      const refs = found?.photos ?? [];
      setFound(null);
      clear();
      for (const r of refs) { try { await photos?.remove(r); } catch (e) { reportFailure(e); } }
    },
  };
}
