/** (T1482) A typed point in search: a tap selects it and the map opens on it with a mark; nothing is lit or opened. */
import { pointResult } from "@app/core";
import { describe, expect, it } from "vitest";
import { focusFor, NO_PICK, POINT_BOX_KM, searchSheet, searchStep, subjectOf, targetKey } from "./search";

const point = pointResult("49.2390, -121.9480", [{ name: "Harrison Mills", lat: 49.2386, lon: -121.9453 }])!;
const target = { kind: "point", point } as const;

describe("a point in search", () => {
  it("a tap selects it, the sheet lowers, and go never leaves", () => {
    const sel = searchStep(NO_PICK, { t: "select", target });
    expect([sel.pick.selected, sel.leave]).toEqual([target, null]);
    expect(searchStep(sel.pick, { t: "go", target }).leave).toBeNull();
    expect(searchSheet(sel.pick)).toBe("half");
    expect(targetKey(target)).toBe("point:49.2390, -121.9480");
    expect(subjectOf(sel.pick).point).toBe(point);
  });

  it("the map opens on it and marks it, with no water lit", () => {
    const f = focusFor({ town: null, best: null, point })!;
    expect([f.key, f.highlight, f.marker, f.caption]).toEqual(["point:49.2390, -121.9480", [], point.at,
      "Point 49.2390, -121.9480. Near Harrison Mills, 1 km"]);
    const [w, s, e, n] = f.bbox!;
    expect((n - s) * 111).toBeCloseTo(2 * POINT_BOX_KM, 0);
    expect(e).toBeGreaterThan(w);
  });
});
