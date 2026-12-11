/**
 * (T1489 PROPOSAL round 2, 0.12.1 lane P3; owner 2026-12-10: "make the chips look better, colour code them maybe and make them look
 * a little more modern so they dont just blend in") THE LAND TAG'S KIND, and which of the palette's own colours it wears. Pure:
 * the view maps a kind to a palette token; nothing here is a colour value. Kinds are the tags' tiers (accessTags `tier`).
 *
 *   no_access -> the warning amber (as now)   permit -> identity tone 1   reserve (Indigenous) -> tone 3   private -> tone 4
 *
 * The identity tones are the palette's categorical set (`Palette.donor`, held ΔE-clear of each other by `theme.test.ts`); the
 * words stay on the chip, so colour is only a second channel. Options (the owner picks one; the rest are deleted):
 *   a  tint and bar: the kind laid light over the card, a 4 px bar of it down the left (as the strips)
 *   b  outline and mark: the card ground, a 1.5 px frame in the kind, a small square mark of it before the words
 *   c  solid: the kind as the ground, the words in whichever of ink / card reads better on it
 */
export type AccessKindTone = "warning" | 0 | 1 | 2 | 3;
export type AccessTagLook = "a" | "b" | "c";

export const accessKindTone = (tier: string): AccessKindTone | null =>
  tier === "no_access" ? "warning" : tier === "permit" ? 0 : tier === "reserve" ? 2 : tier === "private" ? 3 : null;

const channel = (h: string, i: number): number => {
  const v = parseInt(h.slice(i, i + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (h: string): number => 0.2126 * channel(h, 1) + 0.7152 * channel(h, 3) + 0.0722 * channel(h, 5);
const ratio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
/** whichever of the two reads better on `ground` (WCAG ratio) */
export const readableOn = (ground: string, one: string, other: string): string => (ratio(ground, one) >= ratio(ground, other) ? one : other);
