/**
 * (PROPOSAL T1536, branch proposal/0121-r2) THE FACTS SMALL MAP'S OPTIONS, one table: the key's form on the map, the marks' size, the zoom
 * from which "Along the river" numbers are named on the map, and whether the "Along the river" list moves up beside the map.
 *   a: Key button on the map, marks 1.5x, names from zoom 13, the list under the map (recommended)
 *   b: the key always shown on the map, marks 1.5x, names from zoom 13, the list under the map
 *   c: Key button on the map, marks 1.5x, names from zoom 12, the page order as today
 */
import type { SmallKeyLook } from "./SmallMapKey";

export interface T1536Look {
  readonly option: string;
  readonly key: SmallKeyLook;
  readonly marks: { readonly scale: number; readonly labelsFrom: number | null };
  readonly alongFirst: boolean;
}
const OPTIONS: Readonly<Record<string, T1536Look>> = {
  a: { option: "a", key: "chip", marks: { scale: 1.5, labelsFrom: 13 }, alongFirst: true },
  b: { option: "b", key: "card", marks: { scale: 1.5, labelsFrom: 13 }, alongFirst: true },
  c: { option: "c", key: "chip", marks: { scale: 1.5, labelsFrom: 12 }, alongFirst: false },
};
export const t1536Look = (pick: string | null): T1536Look | null => (pick ? OPTIONS[pick] ?? null : null);
