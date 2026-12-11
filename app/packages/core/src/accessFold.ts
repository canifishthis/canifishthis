/**
 * (T1489 PROPOSAL, 0.12.1 lane P3; owner 2026-12-09: "maybe they could collapse into a combined tage that a user could click to
 * see when bigger") THE FOLDED LAND TAG: two or more gentle land tags ("Crosses Indigenous land", "Crosses private land") said as
 * one tag that opens to the list. The warning tag ("No public access") is never folded: a reader must see it. Pure: no
 * component decides which tags fold or what the folded tag says.
 *
 * Options (the owner picks one; the others are deleted): `count` "Crosses 2 kinds of land" · `names` "Crosses Indigenous and
 * private land". Words live here (rule 33).
 */
import type { AccessTag } from "./accessTags";

export type AccessFoldLook = "count" | "names";

export const ACCESS_FOLD_WORDS = {
  /** the folded tag's words when it says how many */
  count: (verb: string, n: number): string => `${verb ? `${verb} ` : ""}${n} kinds of land`,
  /** the folded tag's words when it names the kinds: "Indigenous and private" */
  names: (verb: string, kinds: readonly string[]): string => `${verb ? `${verb} ` : ""}${kinds.join(" and ")} land`,
} as const;

export interface FoldedTags {
  /** the tags still drawn one by one (the warning tag, or all of them when nothing folds) */
  readonly loose: readonly AccessTag[];
  /** the one tag that stands for the folded ones, and the tags it holds; null: nothing folded */
  readonly folded: { readonly text: string; readonly tags: readonly AccessTag[] } | null;
}

const VERB = /^(Crosses|On) /;
const KIND = /^(?:Crosses |On )?(.*?)(?: land)?$/;

export function foldAccessTags(tags: readonly AccessTag[], look: AccessFoldLook): FoldedTags {
  const gentle = tags.filter((t) => !t.warn);
  if (gentle.length < 2) return { loose: tags, folded: null };
  const verbs = new Set(gentle.map((t) => VERB.exec(t.tag)?.[1] ?? ""));
  const verb = verbs.size === 1 ? [...verbs][0]! : "";
  const kinds = gentle.map((t) => (KIND.exec(t.tag)?.[1] ?? t.tag));
  return {
    loose: tags.filter((t) => t.warn),
    folded: { tags: gentle, text: look === "count" ? ACCESS_FOLD_WORDS.count(verb, gentle.length) : ACCESS_FOLD_WORDS.names(verb, kinds) },
  };
}
