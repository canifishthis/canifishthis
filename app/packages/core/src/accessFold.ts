/**
 * (T1489, owner 2026-12-09/10) THE LAND TAGS AT LARGE TEXT: two or more gentle land tags ("Crosses Indigenous land", "Crosses
 * private land") say as ONE tag, "Crosses 2 kinds of land", that opens to the list. The warning tag ("No public access") is never
 * folded: a reader must see it. The view folds at large text only (the owner's pick B). Each tag also wears the map's own colour
 * for its kind (`accessKindTone`; owner: "make sure the colors match the colors in map"). Pure: no component decides which tags
 * fold, what the folded tag says or which colour a kind wears. Words live here (rule 33).
 */
import type { AccessTag } from "./accessTags";

export const ACCESS_FOLD_WORDS = {
  /** the folded tag's words: the tags' own verb, then how many kinds of land */
  count: (verb: string, n: number): string => `${verb ? `${verb} ` : ""}${n} kinds of land`,
} as const;

/** The text scale from which the land tags fold (the OS "large text" steps start near 1.15). */
export const ACCESS_FOLD_FROM_SCALE = 1.15;

export interface FoldedTags {
  /** the tags still drawn one by one (the warning tag, or all of them when nothing folds) */
  readonly loose: readonly AccessTag[];
  /** the one tag that stands for the folded ones, and the tags it holds; null: nothing folded */
  readonly folded: { readonly text: string; readonly tags: readonly AccessTag[] } | null;
}

const VERB = /^(Crosses|On) /;

export function foldAccessTags(tags: readonly AccessTag[]): FoldedTags {
  const gentle = tags.filter((t) => !t.warn);
  if (gentle.length < 2) return { loose: tags, folded: null };
  const verbs = new Set(gentle.map((t) => VERB.exec(t.tag)?.[1] ?? ""));
  const verb = verbs.size === 1 ? [...verbs][0]! : "";
  return { loose: tags.filter((t) => t.warn), folded: { tags: gentle, text: ACCESS_FOLD_WORDS.count(verb, gentle.length) } };
}

/** The map's own colour token for each land kind (a tag's `tier`); null: a kind the map has no colour for. */
export type AccessKindTone = "closed" | "restricted" | "indigenous" | "private";
export const accessKindTone = (tier: string): AccessKindTone | null =>
  tier === "no_access" ? "closed" : tier === "permit" ? "restricted" : tier === "reserve" ? "indigenous" : tier === "private" ? "private" : null;
