/** (T2195) The Conditions map's dots: the line's colour says the reading, so none is written beside them; a gauge with no flow comes later. */
import { describe, expect, it } from "vitest";
import { plainDots } from "./gaugePoints";

const dot = (station: string, over: object = {}) => ({ type: "Feature", geometry: { type: "Point", coordinates: [-122, 49] }, properties: { station, minz: 5, ramp: 40, label: "normal", ...over } });
const raw = JSON.stringify({ type: "FeatureCollection", features: [dot("A"), dot("B", { muted: true, label: undefined }), dot("C", { muted: true, minz: 11 })] });
const seen = (only: ReadonlySet<string> | null) => {
  const s = plainDots(raw, only);
  return s && (JSON.parse(s) as { features: { properties: Record<string, unknown> }[] }).features.map(({ properties: p }) => [p.station, p.minz, "label" in p]);
};

describe("(T2195) plainDots", () => {
  it("no reading beside a dot; a level-only gauge waits until zoom 9.5, or its own later one", () => {
    expect(seen(null)).toEqual([["A", 5, false], ["B", 9.5, false], ["C", 11, false]]);
  });
  it("with only some gauges asked for, those alone; none left is no dots", () => {
    expect([seen(new Set(["A"])), seen(new Set(["Z"])), plainDots(null, null)]).toEqual([[["A", 5, false]], null, null]);
  });
});
