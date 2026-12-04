/**
 * (T1399, UI-SPEC 6.2) THE CHEVRON: one glyph per meaning, and a chevron means nothing else.
 *
 *   next      goes to another screen (right)
 *   fold      opens in place: down while closed, up while `open`
 *   up-key    opens ABOVE its anchor (the floating `MapKeyChip` only): up while closed, down while `open`
 *   external  jumps out or to the map (arrow-up-right)
 *   back      back (left)
 *
 * Sizes are the Icon sizes (16, 20, 24); the colour is a palette token, `sub` by default (never accent).
 */
import { Icon, type IconName } from "./icons";

export type ChevronKind = "next" | "fold" | "up-key" | "external" | "back";
export type ChevronSize = 16 | 20 | 24;

/** which icon a kind draws, given whether its thing is open */
export function chevronIcon(kind: ChevronKind, open = false): IconName {
  switch (kind) {
    case "next": return "next";
    case "back": return "back";
    case "external": return "external";
    case "fold": return open ? "collapse" : "expand";
    case "up-key": return open ? "expand" : "collapse";
  }
}

export function Chevron({ kind, open = false, colour, size = 20 }: { kind: ChevronKind; open?: boolean; colour: string; size?: ChevronSize }) {
  return <Icon name={chevronIcon(kind, open)} colour={colour} size={size} />;
}
