/**
 * OVERZOOM (owner 2026-10-21): the camera goes past the tiles, the tiles do not.
 *
 * "We should allow over zooming (more than the pmtile) where it just keeps the resolution of the lower zoom." The
 * camera's ceiling and each source's deepest zoom are DIFFERENT numbers for different questions, and the one mistake
 * this pins is collapsing them: a source asked for its tiles at the camera's zoom fetches tiles that do not exist and
 * draws nothing, which looks exactly like water with no rules on it.
 */
import { describe, expect, it } from "vitest";
import {
  ATLAS_MAX_ZOOM, BASEMAP_MAX_ZOOM, CAMERA_MAX_ZOOM, FIT_MAX_ZOOM, LADDER_LAST_ZOOM, MAGNITUDE_LADDER, MIN_ZOOM, coverRoom, fitAtMost, fitCameraIn, uncovered,
  zoomForMagnitude,
} from "./ladder";
import * as core from "./index";

/** The zoom MapLibre would fit `b` at in a `w` x `h` map with `pad` on every side (512 px world tiles). */
function fitZoom(b: readonly [number, number, number, number], w: number, h: number, pad: number): number {
  const toY = (lat: number) => {
    const p = (lat * Math.PI) / 180;
    return (1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2;
  };
  const sx = (b[2] - b[0]) / 360, sy = toY(b[1]) - toY(b[3]);
  return Math.min(Math.log2((w - 2 * pad) / (512 * sx)), Math.log2((h - 2 * pad) / (512 * sy)));
}

describe("the zoom ceilings", () => {
  it("the camera goes six zooms past the tiles; the sources stop where their archives stop", () => {
    expect({ min: MIN_ZOOM, atlas: ATLAS_MAX_ZOOM, basemap: BASEMAP_MAX_ZOOM, camera: CAMERA_MAX_ZOOM,
             fit: FIT_MAX_ZOOM })
      .toEqual({ min: 4, atlas: 12, basemap: 12, camera: 18, fit: 14 });
  });

  it("no source's deepest zoom is the camera's — a source raised to it fetches tiles that do not exist", () => {
    expect([ATLAS_MAX_ZOOM, BASEMAP_MAX_ZOOM].map((z) => z < CAMERA_MAX_ZOOM)).toEqual([true, true]);
  });

  it("the ladder's bottom rung is z13, one past the atlas's deepest zoom (T1438), and not the camera's", () => {
    // every reach has its rung at z13 (T85); the tile holds it from z12, marked `lt`, and the style shows it from z13: a
    // gauge on an unnumbered creek appears with it, not five zooms later
    expect([MAGNITUDE_LADDER[MAGNITUDE_LADDER.length - 1], zoomForMagnitude(0), zoomForMagnitude(null),
            zoomForMagnitude(0) - ATLAS_MAX_ZOOM, LADDER_LAST_ZOOM])
      .toEqual([[0, 13], 13, 13, 1, 13]);
  });

  it("there is no bare MAX_ZOOM to reach for: every caller names which ceiling it means", () => {
    expect("MAX_ZOOM" in core).toBe(false);
  });
});

describe("fitAtMost: a fit frames the subject in its country, never past the tiles", () => {
  const W = 400, H = 800, PAD = 48;

  it("a pond 40 m across would fit near z19; widened, it fits at exactly the fit ceiling", () => {
    const pond: [number, number, number, number] = [-121.9502, 49.1999, -121.9498, 49.2001];
    expect(fitZoom(pond, W, H, PAD)).toBeGreaterThan(FIT_MAX_ZOOM + 3);
    const b = fitAtMost(pond, FIT_MAX_ZOOM, W, H, PAD);
    expect(Math.round(fitZoom(b, W, H, PAD) * 1e6) / 1e6).toBe(FIT_MAX_ZOOM);
    // about the same centre: widened symmetrically in Mercator, not slid
    expect([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2].map((v) => Math.round(v * 1e4) / 1e4))
      .toEqual([-121.95, 49.2]);
  });

  it("a box that already fits at or below the ceiling is returned as it is", () => {
    const valley: [number, number, number, number] = [-122.3, 49.0, -121.6, 49.4];
    expect(fitAtMost(valley, FIT_MAX_ZOOM, W, H, PAD)).toEqual(valley);
  });

  it("a hair-wide creek that is tall enough is left alone — the fit is the larger axis's", () => {
    // MapLibre fits the tighter axis, so one axis at or below the ceiling already holds the camera there
    const creek: [number, number, number, number] = [-121.95, 49.1, -121.9499, 49.3];
    expect(fitAtMost(creek, FIT_MAX_ZOOM, W, H, PAD)).toEqual(creek);
  });

  it("an unmeasured map (0 x 0) is treated as a phone, never as a point that fits at every zoom", () => {
    const pond: [number, number, number, number] = [-121.9502, 49.1999, -121.9498, 49.2001];
    const b = fitAtMost(pond, FIT_MAX_ZOOM, 0, 0, 8);
    expect(fitZoom(b, 400, 800, 8)).toBeLessThanOrEqual(FIT_MAX_ZOOM + 1e-9);
  });
});

describe("(T929) fitCamera: a fit as a centre and a zoom, the same in any frame", () => {
  const W = 390, H = 259, PAD = 31;
  it("lands where fitBounds of the widened box would: its Mercator centre, at the zoom that frames it", () => {
    const part: [number, number, number, number] = [-121.75, 49.03, -121.55, 49.12];
    const c = core.fitCamera(part, 14, W, H, PAD);
    expect(Math.abs(c.zoom - fitZoom(part, W, H, PAD))).toBeLessThan(1e-9);
    expect(c.lon).toBeCloseTo(-121.65, 9);
    // Mercator's middle sits a little north of the degrees' middle
    expect(c.lat).toBeGreaterThan(49.075);
    expect(c.lat).toBeLessThan(49.0751);
  });
  it("no closer than the ceiling: a pond is framed at it, centred on the pond, as `fitAtMost` widens it to", () => {
    const pond: [number, number, number, number] = [-121.9502, 49.1999, -121.9498, 49.2001];
    const c = core.fitCamera(pond, FIT_MAX_ZOOM, W, H, PAD);
    const wide = fitAtMost(pond, FIT_MAX_ZOOM, W, H, PAD);
    expect(c.zoom).toBe(FIT_MAX_ZOOM);
    expect(Math.abs(fitZoom(wide, W, H, PAD) - c.zoom)).toBeLessThan(1e-6);
    expect([c.lon, c.lat].map((v) => Math.round(v * 1e4) / 1e4)).toEqual([-121.95, 49.2]);
  });
  it("the zoom is the map's laid-out size's: the 48 pt strip a pick leaves for one render frames the part far out", () => {
    const part: [number, number, number, number] = [-121.75, 49.03, -121.55, 49.12];
    expect(core.fitCamera(part, 14, W, 48, 8).zoom).toBeLessThan(core.fitCamera(part, 14, W, H, PAD).zoom - 1.5);
  });
});

describe("(T443) a water's part in its country; a step does not lunge", () => {
  it("caps at the fit's maxZoom", () => {
    const f = { maxZoom: core.PART_FIT_MAX_ZOOM };
    expect([core.fitZoomLimit(f), core.fitZoomLimit({}), core.fitZoomLimit({ maxZoom: 16 })]).toEqual([12, 14, 14]);
  });

  it("(owner 2026-11-06) never leaves a part under half the screen: a tiny part is framed past z12, up to z14", () => {
    const f = { maxZoom: core.PART_FIT_MAX_ZOOM };
    // fit zoom 13.6 (a small Fraser part): not z12, but 12.6 (one level out from its frame)
    expect([core.fitZoomLimit(f, 13.6), core.fitZoomLimit(f, 17), core.fitZoomLimit(f, 10), core.fitZoomLimit({}, 17)])
      .toEqual([12.6, 14, 12, 14]);
    const b: [number, number, number, number] = [-122, 49, -121.9, 49.05];
    expect(Math.abs(core.fitZoomOf(b, 400, 800, 8) - fitZoom(b, 400, 800, 8))).toBeLessThan(1e-9);
  });
});

describe("(T1735) a subject framed on a map that search stands over", () => {
  const cover = { top: 80, sheet: 0.55 }, W = 390, H = 780, PAD = 47;
  const toY = (lat: number) => { const p = (lat * Math.PI) / 180; return (1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2; };
  const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

  // MUTATION: leave the list out of the room -> Parksville's pin lands at the middle of the map, on the list's edge
  it("its box lies under the field and above the list, and what is measured next is that part of the map", () => {
    const box = [-124.36, 49.27, -124.27, 49.36] as const, room = coverRoom(cover, H, PAD);
    expect(room).toEqual({ top: 127, right: 47, bottom: 432, left: 47 });
    const cam = fitCameraIn(box, 14, W, H, room), px = 512 * 2 ** cam.zoom;
    const at = (lat: number) => H / 2 + (toY(lat) - toY(cam.lat)) * px;
    expect([at(box[3]) >= room.top - 1e-6, at(box[1]) <= H - room.bottom + 1e-6]).toEqual([true, true]);
    const edge = (y: number) => toLat(toY(cam.lat) + (y - H / 2) / px);
    const seen = uncovered([-125, edge(H), -124, edge(0)], cover, W, H);
    expect([at(seen[3]), at(seen[1])].map((y) => Math.round(y))).toEqual([80, H - 385]);
  });

  // MUTATION: leave the panel out of the room -> the river's middle lands at the middle of the map, a part of it under the list
  it("(T2031) a panel at the left: its box lies right of it, and what is measured next is that part of the map", () => {
    const side = { top: 0, sheet: 0, left: 454 }, WIDE = 1024, box = [-129, 54.4, -127.5, 54.8] as const, room = coverRoom(side, H, PAD);
    expect(room).toEqual({ top: 47, right: 47, bottom: 47, left: 501 });
    const cam = fitCameraIn(box, 14, WIDE, H, room), px = 512 * 2 ** cam.zoom;
    const at = (lon: number) => WIDE / 2 + ((lon - cam.lon) / 360) * px, lonAt = (x: number) => cam.lon + ((x - WIDE / 2) / px) * 360;
    expect([Math.round(at(box[0])), Math.round(at(box[2]))]).toEqual([501, WIDE - 47]);
    const seen = uncovered([lonAt(0), 54, lonAt(WIDE), 55], side, WIDE, H);
    expect([Math.round(at(seen[0])), Math.round(at(seen[2]))]).toEqual([454, WIDE]);
    expect([seen[1], seen[3]].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([54, 55]);
  });

  it("nothing over the map: the padding alone, and the whole of its bounds", () => {
    expect(coverRoom(null, H, PAD)).toEqual({ top: 47, right: 47, bottom: 47, left: 47 });
    const all = uncovered([-125, 49, -124, 50], null, W, H);
    expect(all.map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-125, 49, -124, 50]);
  });
});
