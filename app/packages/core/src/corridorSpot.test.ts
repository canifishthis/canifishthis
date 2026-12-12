/** (T1531 proposal) where the save window's pictures look on a wide river: today, the nearest bank, or both banks fitted. */
import { describe, expect, it } from "vitest";
import { CORRIDOR_PICTURE_ZOOM, FIT_MIN_ZOOM, pictureAim, type WaterAround } from "./corridorSave";
import type { LonLat } from "./corridors";

const spot: LonLat = [-121.9, 50.7];
const dLon = (m: number) => m / (111_320 * Math.cos((50.7 * Math.PI) / 180));
// a river running north, 60 m to its west bank, 140 m to its east bank
const river: WaterAround = { inside: true, banks: [
  [[spot[0] - dLon(60), 50.6], [spot[0] - dLon(60), 50.8]],
  [[spot[0] + dLon(140), 50.6], [spot[0] + dLon(140), 50.8]],
] };

describe("(T1531 proposal) pictureAim", () => {
  it("today, a spot in no polygon, or no banks: the spot at the pictures' zoom", () => {
    const today = { at: spot, zoom: CORRIDOR_PICTURE_ZOOM };
    expect(pictureAim("today", spot, river)).toEqual(today);
    expect(pictureAim("bank", spot, { ...river, inside: false })).toEqual(today);
    expect(pictureAim("fit", spot, null)).toEqual(today);
  });
  it("bank: the nearest bank, at the same zoom", () => {
    const a = pictureAim("bank", spot, river);
    expect(a.zoom).toBe(CORRIDOR_PICTURE_ZOOM);
    expect(a.at[0]).toBeCloseTo(spot[0] - dLon(60), 6);
    expect(a.at[1]).toBeCloseTo(50.7, 6);
  });
  it("fit: the same spot, zoomed out until the far bank (140 m) is in, never past the floor", () => {
    const a = pictureAim("fit", spot, river);
    expect(a.at).toEqual(spot);
    expect(a.zoom).toBeLessThan(CORRIDOR_PICTURE_ZOOM);
    const span = 150 * 78_271.517 * Math.cos((50.7 * Math.PI) / 180) / 2 ** a.zoom;
    expect(span).toBeGreaterThanOrEqual(2 * 140);
    const wide: WaterAround = { inside: true, banks: [[[spot[0] + dLon(5000), 50], [spot[0] + dLon(5000), 51]]] };
    expect(pictureAim("fit", spot, wide).zoom).toBe(FIT_MIN_ZOOM);
  });
});
