import { describe, expect, it } from "vitest";
import { clarityAnswer, measureOf } from "./clarityAnswer";

describe("a clarity answer (T2171)", () => {
  const i = { id: "0123456789abcdef", created: "2027-01-10T20:00:00.000Z", water: "gnis:25671", section: 7, release: "r-1", clarity: 2, app: "1.1.0 (70)" };
  it("holds the water, the stretch, the time, the answer and the versions, and nothing else", () => {
    expect(clarityAnswer({ ...i, measured: null })).toEqual({ format: "clarity/1", ...i });
    expect(clarityAnswer({ ...i, section: null, measured: { by: "meter", ntu: 4.2 } })).toEqual({ format: "clarity/1", ...i, section: null, measured: { by: "meter", ntu: 4.2 } });
  });
  it("refuses an answer that is none of the five drops", () => {
    for (const clarity of [0, 6, 2.5]) expect(() => clarityAnswer({ ...i, clarity })).toThrow("is no answer");
  });
  it("reads a typed number: a comma as a point, nothing typed as no measure, anything else as bad", () => {
    expect(measureOf("card", " 45 ")).toEqual({ by: "card", cm: 45 });
    expect(measureOf("card", "90", true)).toEqual({ by: "card", cm: 90, over: true });
    expect(measureOf("meter", "4,2", true)).toEqual({ by: "meter", ntu: 4.2 });
    expect(measureOf("meter", "0")).toEqual({ by: "meter", ntu: 0 });
    expect(measureOf("card", "  ")).toBeNull();
    for (const t of ["0", "1001", "-3", "1.2.3", "deep", "4e2"]) expect([t, measureOf("card", t)]).toEqual([t, "bad"]);
    expect([measureOf("card", "1000"), measureOf("card", "1"), measureOf("meter", "4001")]).toEqual([{ by: "card", cm: 1000 }, { by: "card", cm: 1 }, "bad"]);
  });
});
