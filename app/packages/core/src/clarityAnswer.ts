/**
 * (T2171, owner 2027-01-01: "add our clarity model to 1.1 too with option for people to leave observations") A CLARITY
 * ANSWER: how clear a reader at the river says the water is, one of the five drops a visit already has (`CLARITY`), and
 * what they measured, if they did. Sent to the feeds worker's `POST /clarity` through an outbox of its own.
 *
 * WHAT IT HOLDS is the whole of this type: the water, the stretch tapped, the time, the answer, the app's version. No name,
 * no install id, no coordinates: it can't be connected to a person, so it can't be found again for one either.
 */
import { CLARITY } from "./spotVisits";

export const CLARITY_FORMAT = "clarity/1";

/** a white card lowered until it is gone (cm), or a turbidity meter (NTU); `over`: the card was still seen at that depth */
export type ClarityMeasure = { readonly by: "card"; readonly cm: number; readonly over?: true } | { readonly by: "meter"; readonly ntu: number };

export interface ClarityAnswer {
  readonly format: typeof CLARITY_FORMAT;
  readonly id: string;
  /** when Send was pressed (ISO) */
  readonly created: string;
  /** the water's durable item id; null: a stream with none */
  readonly water: string | null;
  /** the stretch tapped: meaningful only beside `release` (AGENTS 5); null: the water was opened by its name */
  readonly section: number | null;
  readonly release: string;
  /** 1 (blown out) to 5 (gin clear) */
  readonly clarity: number;
  readonly measured?: ClarityMeasure;
  readonly app: string | null;
  /** a tool's build: the staging worker stores it apart */
  readonly test?: true;
}

/** the worker enforces the same */
export const CLARITY_LIMITS = { cm: [1, 1000], ntu: [0, 4000], field: 200 } as const;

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
  id: string; created: string; water: string | null; section: number | null; release: string; clarity: number;
  measured?: ClarityMeasure | null; app: string | null;
}): ClarityAnswer {
  if (!Number.isInteger(i.clarity) || i.clarity < 1 || i.clarity > CLARITY.max) throw new Error(`clarity ${i.clarity} is no answer`);
  const { measured, ...rest } = i;
  return { format: CLARITY_FORMAT, ...rest, ...(measured ? { measured } : {}) };
}

/** What the question offers, clear to dirty: the five answers of a visit (`CLARITY`), each with how full its drop is. Told without colour: no two are
 *  closer than a sixth, and Stained is half full, as the forecast's own is. */
export const CLARITY_ASKED = [{ clarity: 5, fill: 0 }, { clarity: 4, fill: 0.25 }, { clarity: 3, fill: 0.5 }, { clarity: 2, fill: 0.67 }, { clarity: 1, fill: 1 }] as const;

/** The question on a river's Conditions page (rule 33: words are the owner's; the test holds them whole). */
export const CLARITY_ASK_WORDS = {
  title: "Are you there now? How clear is it?",
  noName: "Sent without your name.",
  depth: "Add depth", by: "How did you measure?", card: "White card", meter: "Meter",
  cardHow: "How deep can you see a white card?", meterHow: "What does the meter say?",
  cm: "cm", ntu: "NTU", bad: { card: "1 to 1000 cm", meter: "0 to 4000 NTU" },
  send: "Send", sending: "Sending…",
  sent: "Thank you.", queued: "Thank you. Sent when you are online.",
  memory: "Keep the app open until you are online.", refused: "Could not be sent.",
} as const;
