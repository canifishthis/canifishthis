import { describe, expect, it } from "vitest";
import type { PanelRoute, SectionId } from "@app/data";
import { memberMap } from "./memberMap";

const r = (station: string, lat: number | null, path: number[]): PanelRoute =>
  ({ station, name: station, lat, lon: lat === null ? null : -122, role: "up", path: path as SectionId[] }) as unknown as PanelRoute;
const size = { width: 360, height: 260 };

describe("memberMap (T1560)", () => {
  it("draws every located member with a pin, a route for each with a chain, and the spot on top", () => {
    const vm = memberMap([r("A", 49, [1, 2]), r("B", 50, [1, 3]), r("C", 51, [])], { from: { lat: 49.5, lon: -122 }, size })!;
    expect(vm.pins.filter((p) => p.kind === "gauge").map((p) => p.label)).toEqual(["A", "B", "C"]);
    expect(vm.pins.at(-1)).toMatchObject({ kind: "here", row: null });
    expect(vm.routes.map((x) => x.row)).toEqual([0, 1]);
  });
  it("a member with no place is left off; none located: no map", () => {
    expect(memberMap([r("A", null, [1])], { size })).toBeNull();
    expect(memberMap(null, { size })).toBeNull();
  });
  it("the water's box stands for the spot when no tap says where it is", () => {
    const vm = memberMap([r("A", 49, [1])], { place: [-123, 49, -121, 51], size })!;
    expect(vm.pins.at(-1)).toMatchObject({ kind: "here", lat: 50, lon: -122 });
  });
});
