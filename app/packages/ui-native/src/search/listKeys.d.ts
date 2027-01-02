/**
 * (T858) The keyboard in search's list on the web (listKeys.web.ts): ↓ / ↑ move a highlight from the field through the
 * list's stops (`keyStops`) and back, Enter presses the highlighted one. A phone has none of it (listKeys.native.ts).
 */
import type { RefObject } from "react";

import type { ListKeys } from "./keys";
export type { FieldA11y, ListKeys } from "./keys";

export declare function useListKeys(o: {
  open: boolean; stops: readonly string[]; query: string;
  /** (T2105) what Enter presses with nothing highlighted (`enterStop`); null: nothing yet; undefined: Enter is the field's */
  enter?: string | null; field: RefObject<{ focus(): void } | null>;
}): ListKeys;
/** A stop's element id (web), so the field can name it and Enter can press it; nothing on a phone. */
export declare function stopProps(stop: string): { nativeID?: string };
/** The results panel's id (web), the one the field's `aria-controls` names; nothing on a phone. */
export declare function resultsProps(): { nativeID?: string };
/** Scroll a stop into view (web): false when it is not drawn (the list has not rendered that far yet). */
export declare function revealStop(stop: string): boolean;
/** (T2200) Where a drawn row stands in the list now, px from its top (web, whose list keeps where a row WAS); null: ask the list. */
export declare function stopTop(stop: string): number | null;
/** Does this platform move through the list by keys? A phone does not, and then its stops are never listed. */
export declare const LIST_KEYS: boolean;
