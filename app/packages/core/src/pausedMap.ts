/**
 * (T1386, owner pick A 2026-12-11) THE PAUSED-MAP CARD'S WORDS: said where the map would be when the worker pauses the phone's map
 * (step 3, for everyone) or gives this install none (step 2). Short plain sentences. Words live here (rule 33); a whole-string test
 * pins them.
 */
export type PausedStep = 2 | 3;

export const PAUSED_MAP_WORDS = {
  title: { 2: "This app has no map for now.", 3: "The map is paused." },
  why: "Maps cost us money when many people use them. We paused it to keep this app free.",
  still: "Rules, lists and water pages still work.",
} as const;
