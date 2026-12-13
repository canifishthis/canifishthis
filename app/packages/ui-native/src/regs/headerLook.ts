/**
 * (T1554, PROPOSAL, AGENTS 34d: the owner picks one; the others and this switch are deleted then) how the Rules page's pinned
 * header stands apart from the page scrolling under it. Four whole looks, palette tokens only:
 *   A  the header (water head + land chips) on the `tint` shade, and a `faint` rule under it once the page is scrolled  (default; the ticket's recommendation)
 *   B  the `tint` shade always, the hairline it has today, no scrolled rule
 *   C  the same `card` ground, only the `faint` rule once the page is scrolled
 *   D  Today: the `card` ground and the hairline, nothing else
 * (`tint`, not `wash`: in dark `wash` is only a hair under `card`, so A and B read as D; `tint` steps visibly in light, dark and cvd,
 * and `faint` is the first rule colour that shows at 1x.)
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
export function headerGround(look: HeaderLook, scrolled: boolean, p: Pick<Palette, "card" | "tint" | "line" | "faint">):
  { ground: string; rule: string; ruleWidth: number } {
  const shade = look === "A" || look === "B";
  const ruled = scrolled && (look === "A" || look === "C");
  return { ground: shade ? p.tint : p.card, rule: ruled ? p.faint : p.line, ruleWidth: 1 };
}
