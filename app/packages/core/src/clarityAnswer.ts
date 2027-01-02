/**
 * (T2171, owner 2027-01-01: "add our clarity model to 1.1 too with option for people to leave observations") A CLARITY
 * ANSWER: how clear a reader at the river says the water is, one of the five drops a visit already has (`CLARITY`), and
 * what they measured, if they did. Sent to the feeds worker's `POST /clarity` through an outbox of its own.
 *
 * WHAT IT HOLDS is the whole of this type: the water, the stretch tapped, the place the reader marked on the map (about 100 m), the time, the day it
 * was seen, the answer, a photo if they add one, the app's version. The place is
 * only ever one they saw in the menu: tapped there, or their saved spot's (which is where they stood, if they pinned it there). No name, no install id: it
 * can't be connected to a person, so it can't be found again for one either.
 */
import { bcDayWords, bcMidnight, localDate } from "./day";
import { CLARITY } from "./spotVisits";

export const CLARITY_FORMAT = "clarity/1";

/** a white card lowered until it is gone (cm), or a turbidity meter (NTU); `over`: the card was still seen at that depth */
export type ClarityMeasure = { readonly by: "card"; readonly cm: number; readonly over?: true } | { readonly by: "meter"; readonly ntu: number };

export interface ClarityMark { readonly lat: number; readonly lon: number }

export interface ClarityAnswer {
  readonly format: typeof CLARITY_FORMAT;
  readonly id: string;
  /** when Send was pressed (ISO) */
  readonly created: string;
  /** the B.C. day the reader saw the water ("2027-01-02"), today until they change it: an answer is often typed at home */
  readonly seen: string;
  /** the water's durable item id; null: a stream with none */
  readonly water: string | null;
  /** the place on the river the reader marked on the map, or their saved spot's, to about 100 m (`clarityPlace`); left out: none */
  readonly at?: ClarityMark;
  /** the stretch tapped: meaningful only beside `release` (AGENTS 5); null: the water was opened by its name */
  readonly section: number | null;
  readonly release: string;
  /** 1 (blown out) to 5 (gin clear) */
  readonly clarity: number;
  readonly measured?: ClarityMeasure;
  /** one photo, made small on the phone (WebP, `BACKUP_PHOTO_EDGE` px) and so without its place, time and camera; base64 */
  readonly photo?: string;
  readonly app: string | null;
  /** a tool's build: the staging worker stores it apart */
  readonly test?: true;
}

/** the worker enforces the same. `back`: how many days before Send (by UTC, which is a day ahead of B.C. in the evening) `seen` may lie; `photo`: its bytes, before base64 */
export const CLARITY_LIMITS = { cm: [1, 1000], ntu: [0, 4000], field: 200, lat: [48, 61], lon: [-140, -113], back: 8, photo: 300_000 } as const;

/** The place tapped, as it is sent: three decimals, about 100 m. */
export const clarityPlace = (lat: number, lon: number): ClarityMark => ({ lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 });

/** What was typed as a depth or a reading: a number in its limits, null when nothing was typed, "bad" when it is no such number. */
export function measureOf(by: "card" | "meter", typed: string, over = false): ClarityMeasure | null | "bad" {
  const t = typed.trim().replace(",", ".");
  if (!t) return null;
  const v = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  const [lo, hi] = by === "card" ? CLARITY_LIMITS.cm : CLARITY_LIMITS.ntu;
  if (!(v >= lo && v <= hi)) return "bad";
  return by === "card" ? { by, cm: v, ...(over ? { over: true as const } : {}) } : { by, ntu: v };
}

export function clarityAnswer(i: {
  id: string; created: string; seen: string; water: string | null; section: number | null; release: string; clarity: number;
  measured?: ClarityMeasure | null; photo?: string | null; at?: ClarityMark | null; app: string | null;
}): ClarityAnswer {
  if (!Number.isInteger(i.clarity) || i.clarity < 1 || i.clarity > CLARITY.max) throw new Error(`clarity ${i.clarity} is no answer`);
  const { measured, photo, at, ...rest } = i;
  return { format: CLARITY_FORMAT, ...rest, ...(measured ? { measured } : {}), ...(photo ? { photo } : {}), ...(at ? { at } : {}) };
}

/** An answer with a photo is a big one to send; without it, it is still an answer (the outbox's `big`). */
export const CLARITY_BIG = { is: (a: ClarityAnswer) => a.photo !== undefined, slim: ({ photo: _, ...a }: ClarityAnswer): ClarityAnswer => a };

/** how many days back a reader can say they saw the water */
export const CLARITY_BACK = 7;
/** The day `back` days before B.C.'s today (0 to `CLARITY_BACK`), as it is sent and as it is read: "Today, Jan 2", "Fri, Jan 1". */
export function claritySeen(ms: number, back: number): { readonly day: string; readonly words: string } {
  const t = bcMidnight(localDate(ms)) + 12 * 3_600_000 - back * 86_400_000;
  return { day: localDate(t), words: back ? bcDayWords(t, true) : `${CLARITY_ASK_WORDS.today}, ${bcDayWords(t)}` };
}

/** How many days ago a B.C. day was: what it may still be sent as. Null: too long ago, or not yet. */
export const clarityBack = (day: string, ms: number): number | null =>
  Array.from({ length: CLARITY_BACK + 1 }, (_, n) => n).find((n) => claritySeen(ms, n).day === day) ?? null;

/** What the question offers, clear to dirty: the five answers of a visit (`CLARITY`), each with how full its drop is. Told without colour: no two are
 *  closer than a sixth, and Stained is half full, as the forecast's own is. */
export const CLARITY_ASKED = [{ clarity: 5, fill: 0 }, { clarity: 4, fill: 0.25 }, { clarity: 3, fill: 0.5 }, { clarity: 2, fill: 0.67 }, { clarity: 1, fill: 1 }] as const;

/** The question on a river's Conditions page (rule 33: words are the owner's; the test holds them whole). */
export const CLARITY_ASK_WORDS = {
  back: "Back", tell: "Tell us",
  title: "At the river? Tell us how clear\u00a0it\u00a0is", ask: "How clear is the water?", where: "Tap where you saw it", off: "Remove the place",
  today: "Today", day: "Day",
  photo: "Photo", photoNote: "We remove its location. No faces, please.", added: "Added",
  depth: "See down to", add: "Add", by: "How did you measure?", card: "White card", meter: "Meter",
  cardHow: "How deep can you see a white card?", meterHow: "What does the meter say?",
  cm: "cm", ntu: "NTU", bad: { card: "1 to 1000 cm", meter: "0 to 4000 NTU" },
  done: "Done",
  send: "Send", sending: "Sending…",
  sent: "Thank you.", queued: "Thank you. Sent when you are online.",
  memory: "Keep the app open until you are online.", refused: "Could not be sent.",
} as const;
