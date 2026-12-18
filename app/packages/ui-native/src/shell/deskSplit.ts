/**
 * (T1630) THE DESK SPLIT'S SHAPE: at the desktop class a named water's card is a column and its Map is the pane beside it (owner
 * 2026-12-18: "when you click on a stream the card opens but we get the map tab open split screen with the other rules, conditions and
 * facts tab"). Which side the card is on and how wide come from here; only a desktop window splits, and only a water with a Map (an unnamed
 * reach has none). Pure, so it is tested without a screen.
 */
import type { WaterView } from "@app/core";
import type { LayoutClass } from "@app/ui";

/** left: the card a column at the left, the map beside it; half: the two halves; right: the map left, the card at the right */
export type DeskSplitShape = "left" | "half" | "right";

/** The card column's width at "left" and "right": a phone's reading width with room for the year bars. */
export const DESK_CARD = { width: 520 } as const;

/** (T1630, owner 2026-12-18 "A: card column left, map beside") the shape built */
export const DESK_SPLIT: DeskSplitShape = "left";

/** `shape` null: no split where this is drawn (not a browser: WaterModeHost's `DESK_SPLIT_HERE`) */
export function deskSplitShape(layout: LayoutClass, views: readonly WaterView[], shape: DeskSplitShape | null = DESK_SPLIT): DeskSplitShape | null {
  return layout === "desktop" && views.includes("map") ? shape : null;
}

/** The card column's width in a window this wide. */
export function deskCardWidth(window: number, shape: DeskSplitShape): number {
  return shape === "half" ? Math.round(window / 2) : DESK_CARD.width;
}
