/**
 * (T1386, owner 2026-12-11) THE PHONE MAP'S USAGE GUARD, headless. Mapbox bills a monthly active user for VIEWING a map on
 * the phone (free: 25,000 a month), has no spending cap and no usage API, so the feeds worker counts the installs that
 * start a map (`POST /map/start`, app/workers/feeds src/mapguard.ts) and the owner can pull a three-step switch with no
 * release. THE STEPS: 0 everything on; 1 satellite and offline satellite saves off; 2 as 1, and an install the worker had
 * not seen gets no map (the installs it had keep theirs); 3 every phone map paused. Rules, lists and water pages work at
 * every step. The phone keeps the last answer it got (an offline phone asks nobody), and an answer it never had changes
 * nothing: no answer = step 0, so a worker that is down never switches a map off. There is no MapLibre fallback.
 * (The web's map is MapLibre, not Mapbox: it is never held by this.)
 */

export type GuardStep = 0 | 1 | 2 | 3;

/** what the worker answered (`{ok, step, admitted}`), and when this phone got it */
export interface GuardAnswer { readonly step: GuardStep; readonly admitted: boolean; readonly at: number }

/** a worker answer's body → the answer, or null when it is not one (never guessed) */
export function parseGuardAnswer(body: unknown, at: number): GuardAnswer | null {
  const b = body as { ok?: unknown; step?: unknown; admitted?: unknown } | null;
  if (!b || b.ok !== true || typeof b.admitted !== "boolean") return null;
  return b.step === 0 || b.step === 1 || b.step === 2 || b.step === 3 ? { step: b.step, admitted: b.admitted, at } : null;
}

/** why a map is not drawn: "paused" (step 3) or "closed" (step 2, an install the worker had not seen) */
export type MapHeld = "paused" | "closed";

export interface MapGuardView {
  /** the phone map is drawn */
  readonly map: boolean;
  /** why it is not (null while it is) */
  readonly held: MapHeld | null;
  /** the satellite ground may be asked for (step 0 only) */
  readonly satellite: boolean;
  /** satellite areas may be saved for offline use (step 0 only) */
  readonly saves: boolean;
}

export const GUARD_OPEN: MapGuardView = { map: true, held: null, satellite: true, saves: true };

/** THE ONE PLACE the steps become behaviour: every phone map, the Layers sheet's satellite and the offline saves read this */
export function mapGuardView(a: Pick<GuardAnswer, "step" | "admitted"> | null): MapGuardView {
  if (!a || a.step === 0) return GUARD_OPEN;
  if (a.step === 3) return { map: false, held: "paused", satellite: false, saves: false };
  if (a.step === 2 && !a.admitted) return { map: false, held: "closed", satellite: false, saves: false };
  return { map: true, held: null, satellite: false, saves: false };
}

/**
 * The placeholder's words (T1386): plain and short on purpose. The look of the "Map is paused" notice is another
 * ticket's (a proposal built in the app first, AGENTS 34d); these are only what the seam says until it lands.
 */
export const MAP_GUARD_WORDS = {
  paused: { title: "Map is paused", body: "The map is off for now. Rules, lists and water pages still work." },
  closed: { title: "Map is not open", body: "The map is not open for new installs now. Rules, lists and water pages still work." },
  /** the Layers sheet's reason while the satellite is off (step 1 up) */
  satelliteOff: "Satellite is off for now.",
  /** the offline satellite save's reason while saves are off (step 1 up) */
  savesOff: "Saving satellite for offline use is off for now.",
} as const;

/** the placeholder's words for a held map */
export const heldWords = (h: MapHeld): { title: string; body: string } => MAP_GUARD_WORDS[h];
