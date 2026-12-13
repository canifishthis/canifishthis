/** (T1545) An unnamed reach's own line: drawn in the highlight's tokens, no literal colour or width. */
import { describe, expect, it } from "vitest";
import { litLayers, litShape } from "./litLine";
import { resolveTheme } from "../style";

describe("(T1545) litLine", () => {
  it("the shape keeps each line of two points or more, and only those", () => {
    const f = litShape([[[0, 0], [1, 1]], [[2, 2]]]).features;
    expect(f).toHaveLength(1);
    expect(f[0]!.geometry.coordinates).toEqual([[0, 0], [1, 1]]);
  });
  it.each(["light", "dark"])("the layers use the highlight's colour and width tokens (%s)", (theme) => {
    const t = resolveTheme(theme);
    const [casing, line] = litLayers(theme) as { paint: Record<string, unknown> }[];
    expect(line!.paint["line-color"]).toEqual(["case", ["boolean", ["feature-state", "inseason"], false], t["color.ui.attention"], t["color.highlight"]]);
    expect(line!.paint["line-width"]).toBe(Number(t["width.stream.highlight"]));
    expect(casing!.paint["line-color"]).toBe(t["color.ui.card"]);
  });
});
