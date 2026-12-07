/**
 * (T1449) THE RINGS' TOUCH: `StretchRings` over a recording map and a real river. A ring is dragged by the responder the
 * component makes (the finger's place = the ring's place when taken + the finger's travel); what is read is the km the
 * caller ends up with, through the caller's own steps (`useCorridorSave`: `snapKm` near the ring's km, then `moveRing`).
 * Also: while the camera moves the squares are gone, and they come back at the map's new places (the squares never part
 * from the rings drawn).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { moveRing, pointAtKm, riverLine, snapKm, stretchDraw, type Stretch } from "@app/core/corridor-save";
import type { MapStretch } from "../map-props";
import type { MapViewHandle } from "./mapbox/types";

type Cfg = { onPanResponderGrant: () => void; onPanResponderMove: (e: unknown, g: { dx: number; dy: number }) => void;
             onPanResponderTerminationRequest: () => boolean };
const configs: Cfg[] = [];
vi.mock("react-native", async (orig) => ({
  ...(await orig<typeof import("react-native")>()),
  PanResponder: { create: (c: Cfg) => { configs.push(c); return { panHandlers: {} }; } },
}));
const { StretchRings } = await import("./StretchRings");

/** a 20 km river due east along lat 49: one degree of longitude is `KM_PER_DEG` km there */
const river = riverLine([[[-123.0, 49.0], [-122.7, 49.0]]], [-123.0, 49.0])!;
const PX_PER_KM = 10;
/** the map: the river's km 0 at x = 100, ten px a km, y = 300 (a camera at `pan` px away from where it rests) */
const view = (pan: { x: number }) => ({
  project: async (c: readonly number[]) => [100 + snapKm(river, [c[0]!, c[1]!]) * PX_PER_KM + pan.x, 300],
  unproject: async (p: readonly number[]) => pointAtKm(river, (p[0]! - pan.x - 100) / PX_PER_KM),
}) as unknown as MapViewHandle;

/** the caller's side, as `useCorridorSave` does it */
function harness(start: Stretch) {
  const out = { s: start, drags: 0 };
  const stretch = (): MapStretch => ({
    draw: stretchDraw(river, out.s), labels: ["a", "b"], values: ["a", "b"],
    drag: (i, p) => { out.drags++; out.s = moveRing(out.s, i, snapKm(river, p, out.s[i]), river.km); },
    step: () => {},
  });
  return { out, stretch };
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function mount(start: Stretch, pan = { x: 0 }) {
  configs.length = 0;
  const h = harness(start);
  const map = { current: view(pan) };
  const ui = (s: MapStretch, rest: unknown, moving = false) => <StretchRings map={map} stretch={s} rest={rest} moving={moving} />;
  const r = render(ui(h.stretch(), 0));
  await flush();
  const again = async (rest: unknown, moving = false) => { r.rerender(ui(h.stretch(), rest, moving)); await flush(); };
  return { ...h, r, again, pan };
}
/** finger down on ring `i`, moved by `dx` px, up */
async function drag(i: 0 | 1, dx: number) {
  const c = configs[i]!;
  expect(c.onPanResponderTerminationRequest()).toBe(false);
  await act(async () => { c.onPanResponderGrant(); c.onPanResponderMove({}, { dx, dy: 0 }); });
  await flush();
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("(T1449) a ring dragged", () => {
  it("snaps to a whole km", async () => {
    const m = await mount([5, 15]);
    await drag(1, 2.4 * PX_PER_KM);                       // 17.4 km
    expect(m.out.s).toEqual([5, 17]);
    await drag(0, -1.7 * PX_PER_KM);                      // grasped where it was drawn at 5: 3.3 km
    expect(m.out.s).toEqual([3, 17]);
  });

  it("the lower ring never goes past the upper, nor the upper past the lower (a km apart at most)", async () => {
    const m = await mount([5, 8]);
    await drag(0, 2.9 * PX_PER_KM);                       // to 7.9: within three steps, the lower stops a km under the upper
    expect(m.out.s).toEqual([7, 8]);
    const n = await mount([5, 8]);
    await drag(1, -2.9 * PX_PER_KM);                      // to 5.1
    expect(n.out.s).toEqual([5, 6]);
  });

  it("a finger far from the ring's km (round a bend) does not take it: only within three steps", async () => {
    const m = await mount([5, 15]);
    await drag(1, 6 * PX_PER_KM);                         // the finger is at 21 km: six steps off the ring's 15
    expect(m.out.s[1]).toBe(18);                          // three steps, the window's edge, not the finger's 20
    await drag(0, -9 * PX_PER_KM);                        // from 5: the window's edge is 2
    expect(m.out.s[0]).toBe(2);
  });

  it("asks for the finger's latest place, one ask of the map at a time", async () => {
    const m = await mount([5, 15]);
    const c = configs[1]!;
    await act(async () => { c.onPanResponderGrant(); for (const dx of [10, 20, 30]) c.onPanResponderMove({}, { dx, dy: 0 }); });
    await flush();
    expect(m.out.s[1]).toBe(18);
    expect(m.out.drags).toBeLessThanOrEqual(3);
  });
});

describe("(T1449) the squares follow the map", () => {
  const sq = (r: { container: HTMLElement }, i: number) => r.container.querySelector(`[data-testid="corridor-ring-${i}"]`) as HTMLElement | null;
  const left = (e: HTMLElement | null) => e ? Math.round(parseFloat(e.style.left) + 22) : NaN;

  it("a camera move takes them away; at rest they are where the map draws the rings now", async () => {
    const m = await mount([5, 15]);
    expect([left(sq(m.r, 0)), left(sq(m.r, 1))]).toEqual([150, 250]);
    await m.again(0, true);                                // the pan begins
    expect(sq(m.r, 0)).toBeNull();
    expect(sq(m.r, 1)).toBeNull();
    m.pan.x = 70;                                          // …and ends 70 px along
    await m.again(1, false);
    expect([left(sq(m.r, 0)), left(sq(m.r, 1))]).toEqual([220, 320]);
    await drag(1, PX_PER_KM);                              // grasped where it is drawn: 15 km + 1
    expect(m.out.s).toEqual([5, 16]);
  });
});
