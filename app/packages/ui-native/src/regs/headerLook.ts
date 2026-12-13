/**
 * (T1554, PROPOSAL, AGENTS 34d: the owner picks one; the others and this switch are deleted then) how the Rules page's pinned
 * header stands apart from the page scrolling under it. Four whole looks, palette tokens only:
 *   A  the header (water head + land chips) on the `wash` shade, and a `line2` rule under it once the page is scrolled  (default; the ticket's recommendation)
 *   B  the `wash` shade always, the hairline it has today, no scrolled rule
 *   C  the same `card` ground, only the `line2` rule once the page is scrolled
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
export function headerGround(look: HeaderLook, scrolled: boolean, p: Pick<Palette, "card" | "wash" | "line" | "line2">):
  { ground: string; rule: string; ruleWidth: number } {
  const shade = look === "A" || look === "B";
  const ruled = scrolled && (look === "A" || look === "C");
  return { ground: shade ? p.wash : p.card, rule: ruled ? p.line2 : p.line, ruleWidth: 1 };
}
