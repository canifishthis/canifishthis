import { describe, expect, it } from "vitest";
import { bigChange } from "./bigChange";

describe("a big change coming", () => {
  it("normal to very high on twice the water is one, on the day of the highest", () => {
    expect(bigChange(0.5, [0.5, 0.8, 0.97, 0.6], 3)).toEqual({ dir: "up", day: 3, percentile: 0.97 });
  });
  it("a fall counts the same way", () => {
    expect(bigChange(0.97, [0.8, 0.5], 0.3)).toMatchObject({ dir: "down", day: 2 });
  });
  it("not without the size of the move, and not within one step", () => {
    expect(bigChange(0.5, [0.97], 1.2)).toBeNull();
    expect(bigChange(0.5, [0.6], 3)).toBeNull();
  });
  it("says nothing where today or the move is not known", () => {
    expect(bigChange(null, [0.97], 3)).toBeNull();
    expect(bigChange(0.5, [0.97], null)).toBeNull();
    expect(bigChange(0.5, [null, null], 3)).toBeNull();
  });
});
