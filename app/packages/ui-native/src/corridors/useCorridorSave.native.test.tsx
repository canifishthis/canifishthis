/**
 * (T1411, owner's pick A 2026-12-06: "I like A drag the rings") A PHONE'S SAVE WINDOW (`./useCorridorSave.native.tsx`,
 * imported by its own name: the tests run as the web). It opens on the whole river; a ring dragged (as the map hands it:
 * a [lon, lat] beside the river) snaps to the river and the words follow; a screen reader's step moves a ring a km; the
 * size is worked out for the stretch. The map's tile reader is a stub that hands a straight river back.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MapStretch } from "@app/map";
import { LIGHT } from "../theme";

// a straight river 20 km long running east along 49° N, its mouth at the west end
const KM = 0.01 / 0.7303;
const at = (km: number): [number, number] => [-123 + km * KM, 49];
vi.mock("@app/map/corridors", () => ({
  corridorLines: async () => [Array.from({ length: 21 }, (_, k) => at(k))],
}));
vi.mock("@app/map/corridor-picture", () => ({ CorridorPicture: () => null }));
import { useCorridorSave } from "./useCorridorSave.native";
import type { CorridorWater } from "./useCorridorSave";

const water: CorridorWater = { item: "item-a", name: "River A", kind: "stream", sections: [1, 2], partSids: [[1, 2]],
                               box: [-123.01, 48.99, -122.7, 49.01], mouth: at(-0.5), at: {} as never };

let map: MapStretch | null = null;
function Harness() {
  const s = useCorridorSave(water, LIGHT);
  map = s.stretch;
  return <>{s.bar}{s.panel}</>;
}
const text = (id: string) => screen.getByTestId(id).textContent;

afterEach(() => { cleanup(); map = null; });

describe("(T1411, pick A) the save window under the map", () => {
  it("opens on the whole river, its rings at the two ends, named for a screen reader", async () => {
    render(<Harness />);
    expect(map).toBeNull();
    fireEvent.click(screen.getByTestId("corridor-save-open"));
    await waitFor(() => expect(text("corridor-stretch-range")).toBe("Whole river: 0 km to 20 km"));
    expect(text("corridor-stretch-length")).toBe("20 km of 20 km");
    expect(map!.labels).toEqual(["Start of the part, 0 km from the mouth", "End of the part, 20 km from the mouth"]);
    expect(map!.draw.rings[0][0]).toBeCloseTo(at(0)[0], 4);
  });

  it("a ring dragged beside the river snaps to it: from x km to y km; the size is found for the stretch", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("corridor-save-open"));
    await waitFor(() => expect(map).not.toBeNull());
    act(() => map!.drag(0, [at(6.3)[0], 49.004]));
    act(() => map!.drag(1, [at(14.6)[0], 48.997]));
    expect([text("corridor-stretch-range"), text("corridor-stretch-length")]).toEqual(["From 6 km to 15 km", "9 km of 20 km"]);
    expect(map!.draw.outside).toHaveLength(2);
    await waitFor(() => expect(text("corridor-save-size")).toMatch(/^About .* on this device/));
    // a screen reader's step: the start ring a km down the river
    act(() => map!.step(0, -1));
    expect(text("corridor-stretch-range")).toBe("From 5 km to 15 km");
  });

  it("Cancel closes it: no stretch on the map", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("corridor-save-open"));
    await waitFor(() => expect(map).not.toBeNull());
    fireEvent.click(screen.getByTestId("corridor-save-cancel"));
    expect([map, screen.queryByTestId("corridor-save")]).toEqual([null, null]);
  });
});
