import { describe, expect, it } from "vitest";
import { riverLine, stretchDraw } from "@app/core/corridor-save";
import { resolveTheme } from "../style";
import { stretchLayers, stretchShape } from "./corridorStretch";

const river = riverLine([[[-123.0, 49.0], [-122.95, 49.0], [-122.9, 49.0]]], [-123.0, 49.0])!;

describe("(T1411, pick A) the stretch drawn on a phone's map", () => {
  it("the river outside the stretch, the stretch, and the two rings, as one collection", () => {
    const fc = stretchShape(stretchDraw(river, [2, 5]));
    expect(fc.features.map((f) => [f.properties.kind, f.geometry.type])).toEqual([
      ["outside", "LineString"], ["outside", "LineString"], ["inside", "LineString"], ["ring", "Point"], ["ring", "Point"]]);
    // the whole river: nothing outside it
    expect(stretchShape(stretchDraw(river, [0, river.km])).features.filter((f) => f.properties.kind === "outside")).toEqual([]);
  });

  it("grey outside, the accent inside, each on the card's casing; the rings in the card with an ink edge; by token, per theme", () => {
    for (const theme of ["light", "dark"]) {
      const t = resolveTheme(theme);
      const paint = Object.fromEntries(stretchLayers(theme).map((l) => [l.id, l.paint as Record<string, unknown>]));
      expect([paint["corridor-stretch-outside"]!["line-color"], paint["corridor-stretch-inside"]!["line-color"],
              paint["corridor-stretch-inside-case"]!["line-color"], paint["corridor-stretch-ring"]!["circle-stroke-color"]])
        .toEqual([t["color.ui.sub"], t["color.ui.accent"], t["color.ui.card"], t["color.ui.ink"]]);
    }
    expect(stretchLayers("light").map((l) => l.id)).toEqual(["corridor-stretch-outside-case", "corridor-stretch-outside",
      "corridor-stretch-inside-case", "corridor-stretch-inside", "corridor-stretch-ring", "corridor-stretch-ring-dot"]);
  });
});
