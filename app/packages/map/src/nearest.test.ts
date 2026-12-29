/** (T1984) Which drawn section is nearest a point, and how far, for both maps. */
import { describe, expect, it } from "vitest";
import { kmToShape, nearestSections, pointIn } from "./nearest";

const at = { lat: 49, lon: -122 };
const line = (...c: [number, number][]) => ({ type: "LineString", coordinates: c });
const box = (r: number) => [[-122 - r, 49 - r], [-122 + r, 49 - r], [-122 + r, 49 + r], [-122 - r, 49 + r], [-122 - r, 49 - r]];

describe("kmToShape", () => {
  it("measures to the line between two points, not to the points", () => {
    expect(kmToShape(at, line([-123, 49.01], [-121, 49.01]))).toBeCloseTo(1.106, 3);
    expect(kmToShape(at, line([-121.99, 48], [-121.99, 50]))).toBeCloseTo(0.73, 2);
  });
  it("is 0 inside a lake, and measures to the shore from its island and from outside", () => {
    expect(kmToShape(at, { type: "Polygon", coordinates: [box(0.1)] })).toBe(0);
    expect(kmToShape(at, { type: "MultiPolygon", coordinates: [[box(0.1), box(0.01)]] })).toBeCloseTo(0.73, 2);
    expect(kmToShape({ lat: 49.11, lon: -122 }, { type: "Polygon", coordinates: [box(0.1)] })).toBeCloseTo(1.106, 3);
  });
  it("answers nothing for a point or no shape", () => {
    expect([kmToShape(at, { type: "Point", coordinates: [-122, 49] }), kmToShape(at, undefined)]).toEqual([null, null]);
  });
});

it("nearestSections: nearest first, each section once at its nearest piece, a feature with no id left out", () => {
  const got = nearestSections([
    { id: 1, geometry: line([-123, 49.03], [-121, 49.03]) }, { id: "2", geometry: line([-123, 49.02], [-121, 49.02]) },
    { id: 1, geometry: line([-123, 49.01], [-121, 49.01]) }, { id: "", geometry: line([-122, 49], [-121, 49]) },
  ], at);
  expect(got.map((h) => [h.section, Number(h.km.toFixed(2))])).toEqual([[1, 1.11], [2, 2.21]]);
});

it("pointIn: a point off the screen is not in its box", () => {
  expect([pointIn([-123, 48, -121, 50], at), pointIn([-121, 48, -120, 50], at)]).toEqual([true, false]);
});
