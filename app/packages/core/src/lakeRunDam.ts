/**
 * (T1508 PROPOSAL, 0.12.1 lane P3; owner 2026-12-09: "runs in lake should say the runs do not consider dams on the lake. like
 * stave lake shows runs but the dam clearly stops runs now.") THE LAKE'S DAM LINE: one plain line wherever a lake shows fish
 * runs. The runs come from a source that does not model dams. Four wordings and a place (the owner picks; the others are deleted);
 * the web dev switch is `?p=t1508:a|b|c|d`. A river already says its own line (core `INFO_REACH_WORDS.dam`: "There is a dam on
 * this river. Fish may not get past the dam. The app's fish map does not include dams.") twice on one page; with the switch on it
 * says it once. Words live here (rule 33).
 */
export type LakeRunDamLook = "a" | "b" | "c" | "d";

export const LAKE_RUN_DAM_WORDS: Record<LakeRunDamLook, { readonly words: string; readonly place: "above" | "below" }> = {
  a: { words: "These runs do not take dams into account.", place: "below" },
  b: { words: "Fish may not get past a dam. The app's fish map does not include dams.", place: "below" },
  c: { words: "These runs do not take dams into account.", place: "above" },
  d: { words: "Dams are not counted in these runs. A dam may stop the fish.", place: "below" },
};

/** The river's dam sentence, as `INFO_REACH_WORDS.dam` writes it, for the "say it once" test of the proposal. */
export const DAM_SENTENCE = /There is a dam on this \w+\. Fish may not get past the dam\. The app's fish map does not include dams\.\s*/;
