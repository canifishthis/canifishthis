/** (T2129) A satellite stretch saved on one part of a river, after a data release that numbers the sections anew.
 *  MUTATION: `corridorIsHere` with the key before the name, or without the outline -> part 2 shows part 7's tick.
 *  Section numbers are the real ones of Stamp River (gnis:14533) in r-82fc4a03690c (old) and r-a3380d2263b8 (new). Part names: made up. */
import { describe, expect, it } from "vitest";
import { corridorBlockVM, corridorSavedVM, corridorFromRecord, corridorRecord, corridorScope, wholeStart, type CorridorHere } from "./corridorSave";
import { corridorShape, type Corridor, type Bbox } from "./corridors";

const OLD = [[606, 607, 58590], [58591], [58592], [58593], [58594], [58595], [58596], [58597]];
const NEW = [[605, 606, 58595], [58596], [58597], [58598], [58599], [58600], [58601], [58602]];
const at = (ix: number) => -125 + ix * 0.1;                             // each part 0.1 degree further east
const box = (ix: number): Bbox => [at(ix), 49.3, at(ix) + 0.05, 49.33];
const here = (parts: number[][], ix: number): CorridorHere => {
  const s = corridorScope({ sections: parts.flat(), box: [-125, 49.3, -124, 49.4], partSids: parts, selected: parts[ix]!, partBox: box(ix) });
  return { ...s, name: `Part ${ix}` };
};
const saved = (ix: number, v: "1.0.0" | "1.1.0"): Corridor => {
  const key = here(OLD, ix).key;
  const c = { id: "s", item: "gnis:14533", name: "Stamp River", detail: "closeup", noun: "river", part: "middle", km: 1, of: 9e7, state: "kept", bytes: 9e7, progress: 1,
              ...corridorShape([[[at(ix) + 0.01, 49.31], [at(ix) + 0.02, 49.315]]])!, stretch: { from: 0.2, to: 1.1, total: 1.4, of: key }, replaces: null,
              area: v === "1.1.0" ? { key, name: `Part ${ix}` } : null } as unknown as Corridor;
  const { area, ...rec } = corridorRecord(c);
  return corridorFromRecord("s", v === "1.1.0" ? { ...rec, area } : rec, { state: "kept", bytes: 9e7, progress: 1 } as never);
};
describe("a stretch saved on part 7 of the Stamp", () => {
  const state = (c: Corridor, parts: number[][], ix: number) => corridorBlockVM([c], c.item, "river", here(parts, ix)).state;

  it.each(["1.0.0", "1.1.0"] as const)("app %s, same release: its own part has it, no other", (v) => {
    const c = saved(7, v);
    expect(OLD.map((_, ix) => state(c, OLD, ix))).toEqual(OLD.map((_, ix) => (ix === 7 ? "saved" : "none")));
  });

  it("app 1.1.0, next release: found by its name; the window opens on the whole river (its km were the part's own)", () => {
    const c = saved(7, "1.1.0"), h = here(NEW, 7);
    expect(NEW.map((_, ix) => state(c, NEW, ix))).toEqual(NEW.map((_, ix) => (ix === 7 ? "saved" : "none")));
    expect(corridorSavedVM([c], c.item, h)!.id).toBe(c.id);
    expect(wholeStart(corridorSavedVM([c], c.item, h)!.start)).toBeNull();
  });

  it("app 1.0.0 (no name kept), next release: never the tick on another part", () => {
    const c = saved(7, "1.0.0");
    expect(here(NEW, 2).key).toBe(here(OLD, 7).key);       // the old numbers are another part's now
    expect(NEW.map((_, ix) => state(c, NEW, ix))).toEqual(NEW.map(() => "none"));
  });
});
