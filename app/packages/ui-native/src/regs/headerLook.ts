/**
 * (T1554, PROPOSAL, AGENTS 34d: the owner picks one; the others and this switch are deleted then) how the Rules page's WHOLE pinned
 * header (one surface: the back row, the view strip, the water's name and day, the Keep / Gear / Methods / Licence tabs and the land
 * chips) stands apart from the page scrolling under it. Owner 2026-12-13: "Only part of header got coloured" - so every look
 * grounds all of it, never a part. Palette tokens only:
 *   A  the `tint` shade over the whole block, always, with the hairline it has today                         (default)
 *   B  the whole block turns `tint` only once the page has scrolled under it (stuck), with a `faint` rule
 *   C  the whole block on the `page` ground (darker than the cards in both themes), always, `faint` rule once scrolled
 *   D  Today: the `card` ground and the hairline, nothing else
 * Switched by `?hdr=A|B|C|D` in the address (web) or the build's `EXPO_PUBLIC_HEADER_LOOK` (phone).
 */
import type { Palette } from "../theme";

export type HeaderLook = "A" | "B" | "C" | "D";
const LOOKS: readonly string[] = ["A", "B", "C", "D"];

export function headerLook(): HeaderLook {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? "";
  const asked = new URLSearchParams(search).get("hdr") ?? process.env.EXPO_PUBLIC_HEADER_LOOK ?? "A";
  const up = asked.toUpperCase();
  return (LOOKS.includes(up) ? up : "A") as HeaderLook;
}

/** The header's ground and the rule under its last row, for a look and for whether the page has scrolled under it. */
export function headerGround(look: HeaderLook, scrolled: boolean, p: Pick<Palette, "card" | "tint" | "page" | "line" | "faint">):
  { ground: string; rule: string; ruleWidth: number } {
  const ground = look === "A" ? p.tint : look === "B" ? (scrolled ? p.tint : p.card) : look === "C" ? p.page : p.card;
  const ruled = scrolled && (look === "B" || look === "C");
  return { ground, rule: ruled ? p.faint : p.line, ruleWidth: 1 };
}

/**
 * Whether the Rules page is scrolled under its header. The page (RegsScreen) writes it; the water frame, the header's parent
 * (back row and view strip), reads it, so the one block takes one ground.
 */
let scrolledUnder = false;
const listeners = new Set<() => void>();
export const headerScrolled = {
  get: () => scrolledUnder,
  set(v: boolean) { if (v !== scrolledUnder) { scrolledUnder = v; listeners.forEach((l) => l()); } },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};
