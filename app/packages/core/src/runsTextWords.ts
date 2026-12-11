/**
 * (T1508 PROPOSAL round 2, 0.12.1 lane P3; owner 2026-12-10: "SOOOOO much text in the bit above ... we can just have it in a collapsed
 * menu and instead be brief; where it is from is something no one cares about") THE FISH-RUNS SECTION'S TEXT, brief first and the
 * rest folded. Web dev build only: `?p=t1508t:a|b|c`. The key, the day line and the dams line (round 1's pick) stay in view.
 *   a  one short line on top; one closed fold "Where this comes from": the river line, the counts note, the credit
 *   b  no line on top; one closed fold "About these runs": the whole caption, the river line, the counts note, the credit
 *   c  one short line on top; two closed folds: "How to read this" (the caption, the counts note), "Where it is from" (river line, credit)
 */
export type RunsTextLook = "a" | "b" | "c";

export const RUNS_TEXT_WORDS = {
  top: "Tap a fish to see its runs.",
  a: { fold: "Where this comes from" },
  b: { fold: "About these runs" },
  c: { read: "How to read this", from: "Where it is from" },
} as const;
