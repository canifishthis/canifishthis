/** (T1545) The group of an unnamed reach: one part, its one section, the box round the tap, the durable place's key. */
import { describe, expect, it } from "vitest";
import { reachBox, reachGroup, reachKey } from "./reachMap";

describe("(T1545) the map group of an unnamed reach", () => {
  it("one part holding the one section, boxed from the tap and the section's own length, keyed by its place", () => {
    const box = reachBox({ lat: 49.7, lon: -123.1 }, 3000);
    expect([Math.round((box[3] - box[1]) * 110540 / 2), Math.round((box[2] - box[0]) * 111320 * Math.cos(49.7 * Math.PI / 180) / 2)]).toEqual([3000, 3000]);
    const key = reachKey({ blk: 777, m: 1500 });
    expect(key).toBe("place:777:1500");
    const g = reachGroup({ key, name: "Unnamed stream · Region 2", sid: 9, box, ends: { } as never });
    expect(g.parts).toHaveLength(1);
    expect([g.parts[0]!.item, g.parts[0]!.itemName, g.parts[0]!.sids, g.parts[0]!.box, g.exit, g.next, g.prev, g.marks]).toEqual([
      key, "Unnamed stream · Region 2", [9], box, null, null, null, []]);
  });
  it("an open section (no length shipped) is looked for 25 km round the tap", () => {
    const box = reachBox({ lat: 50, lon: -120 }, null);
    expect(Math.round((box[3] - box[1]) * 110540 / 2)).toBe(25_000);
  });
});
