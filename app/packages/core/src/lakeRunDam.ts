/**
 * (T1508, owner 2026-12-09/10: "runs in lake should say the runs do not consider dams on the lake") THE LAKE'S DAM LINE: one plain
 * line below the runs wherever a lake shows fish runs. The runs come from a source that does not model dams. The facts caption can
 * carry the long river-style sentence (core `INFO_CARD_WORDS.reach.dam`); on a lake the short line stands for it, so
 * `withoutDamSentence` takes that sentence out and the page says it once. A river keeps its sentence. Words live here (rule 33).
 */
export const LAKE_RUN_DAM_WORDS = { line: "These runs do not take dams into account." } as const;

/** The river's dam sentence, as `INFO_CARD_WORDS.reach.dam` writes it. */
export const DAM_SENTENCE = /There is a dam on this \w+\. Fish may not get past the dam\. The app's fish map does not include dams\.\s*/;

/** The caption with the river's dam sentence taken out (null when nothing else is left). */
export const withoutDamSentence = (caption: string | null | undefined): string | null => (caption ? caption.replace(DAM_SENTENCE, "").trim() || null : null);
