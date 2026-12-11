/**
 * (T1489 PROPOSAL round 2, 0.12.1 lane P3; owner 2026-12-10: "make the chips look better, colour code them maybe and make them look
 * a little more modern so they dont just blend in") THE LAND TAG'S KIND, and which of the palette's own colours it wears. Pure:
 * the view maps a kind to a palette token; nothing here is a colour value. Kinds are the tags' tiers (accessTags `tier`).
 *
 *   no_access -> the map's closed red   permit -> the map's permit amber   reserve (Indigenous) -> the map's Indigenous brown   private -> the map's private-land taupe
 *
 * The identity tones are the palette's categorical set (`Palette.donor`, held ΔE-clear of each other by `theme.test.ts`); the
 * words stay on the chip, so colour is only a second channel. Options (the owner picks one; the rest are deleted):
 *   a  tint and bar: the kind laid light over the card, a 4 px bar of it down the left (as the strips)
 *   b  outline and mark: the card ground, a 1.5 px frame in the kind, a small square mark of it before the words
 *   c  solid: the kind as the ground, the words in whichever of ink / card reads better on it
 */
/** the map's own colour for each land kind (round 3, owner: "make sure the colors match the colors in map"): no access = the closed red
 *  (`status.closed`), permit = the permit amber (`status.restricted`), Indigenous = `indigenous.fill`, private = `parcel.private` */
export type AccessKindTone = "closed" | "restricted" | "indigenous" | "private";
export type AccessTagLook = "a" | "b" | "c";

export const accessKindTone = (tier: string): AccessKindTone | null =>
  tier === "no_access" ? "closed" : tier === "permit" ? "restricted" : tier === "reserve" ? "indigenous" : tier === "private" ? "private" : null;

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
