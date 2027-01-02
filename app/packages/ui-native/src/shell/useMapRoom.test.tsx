/** (T1795) The map's room by the real hook: what each bar's height moves, and that nothing moves while a page is open over the map. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { creditsRowHeight, scaleFoot } from "@app/map";
import { NOTICES_BELOW_BAR } from "./MapNotices";
import { useMapRoom } from "./useMapRoom";

type Args = Parameters<typeof useMapRoom>[0];
const BAR = 60, EDGE = 16;
const setup = (o: Partial<Args> = {}) => {
  const base: Args = { tabsRail: false, tab: "conditions", side: false, pageOpen: false, barBottom: BAR, ...o };
  const t = renderHook((a: Partial<Args>) => useMapRoom({ ...base, ...a }), { initialProps: {} });
  return { ...t, now: () => { const { footH, areaH, areaW, footInset, insetBottom, creditsBottom } = t.result.current; return { footH, areaH, areaW, footInset, insetBottom, creditsBottom }; } };
};
const measure = (t: ReturnType<typeof setup>, foot = 120.4) => act(() => {
  const r = t.result.current;
  r.onArea({ width: 390.4, height: 599.6 }); r.onFoot({ width: 390, height: foot });
});
const CEILING = (foot: number) => 600 - foot - EDGE - creditsRowHeight();
afterEach(cleanup);

describe("where the foot of the map ends", () => {
  it("a phone: the camera, the scale bar and the credits stand over the whole foot, in whole points", () => {
    const t = setup(); measure(t);
    expect(t.now()).toEqual({ footH: 120, areaH: 600, areaW: 390, footInset: 120, insetBottom: 120, creditsBottom: 120 });
  });
  it("a desktop's card floats over the credits row: nothing is lifted", () => {
    const t = setup({ tabsRail: true }); measure(t);
    expect(t.now()).toMatchObject({ footH: 120, footInset: 0, insetBottom: 0, creditsBottom: 0 });
  });
  it("(T2004) held sideways, the foot is beside the map and takes nothing of it", () => {
    const t = setup({ side: true }); measure(t);
    expect(t.now()).toMatchObject({ footH: 120, footInset: 0, insetBottom: 0, creditsBottom: 0 });
  });
});

it("(T2103) opening the Key does not change what the days are asked for: the cover is the days and the bar, never the open key", () => {
  const t = setup(); measure(t, 164);
  expect(t.result.current.footCover).toBe(164);   // the days not laid out yet: the whole foot
  act(() => t.result.current.keyRoom.onBody(164));
  expect(t.result.current.footCover).toBe(164);
  act(() => { t.result.current.onFoot({ width: 390, height: 464 }); t.result.current.keyRoom.onOver(300); });   // the Key opens
  expect([t.result.current.footInset, t.result.current.footCover]).toEqual([464, 164]);
  act(() => t.result.current.keyRoom.onOver(null));   // shut: its height goes a frame before the foot's
  expect(t.result.current.footCover).toBe(164);
  t.rerender({ tabsRail: true });
  expect(t.result.current.footCover).toBe(0);
});

it("(T2103) the cover keeps the days' tallest height: Change's shorter sentence, or a longer river name and back, never moves it", () => {
  const t = setup(); measure(t, 150);
  const days = (h: number) => { act(() => { t.result.current.keyRoom.onBody(h); t.result.current.onFoot({ width: 390, height: h }); }); return t.result.current.footCover; };
  expect([days(150), days(60), days(150), days(192), days(150), days(60)]).toEqual([150, 150, 150, 192, 192, 192]);
  act(() => t.result.current.onArea({ width: 800, height: 600 }));   // turned: measured anew
  expect(days(100)).toBe(100);
});

describe("(T2170, owner 2027-01-01) an open key lies over the credits, which stay where they stood", () => {
  const foot = (t: ReturnType<typeof setup>, h: number) => act(() => t.result.current.onFoot({ width: 390, height: h }));
  const over = (t: ReturnType<typeof setup>, h: number | null) => act(() => t.result.current.keyRoom.onOver(h));
  it("over the days; opened and shut, no step on the way moves them", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(164));
    const at = [t.now().creditsBottom];
    for (const step of [() => over(t, 300), () => foot(t, 464), () => over(t, null), () => foot(t, 164)]) { step(); at.push(t.now().creditsBottom); }
    expect(at).toEqual([164, 164, 164, 164, 164]);
    foot(t, 190);
    expect(t.now().creditsBottom).toBe(190);   // and with the key shut they follow the foot again
  });
  it("a key that takes the days' place (T2125): where the days had them", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(164));
    over(t, 200); foot(t, 244);
    expect(t.now().creditsBottom).toBe(164);
  });
  it("another tab's card: over that card, also right after the Conditions tab", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(164));
    t.rerender({ tab: "map" }); foot(t, 44);
    act(() => t.result.current.keyRoom.onBody(44));
    expect(t.now().creditsBottom).toBe(44);
    over(t, 300);
    expect(t.now().creditsBottom).toBe(44);
    foot(t, 344);
    expect(t.now().creditsBottom).toBe(44);
  });
  it("a desktop's key never moves them", () => {
    const t = setup({ tabsRail: true }); measure(t);
    over(t, 300);
    expect(t.now().creditsBottom).toBe(0);
  });
});

describe("(T1532) the ceiling under the top controls", () => {
  const room = (t: ReturnType<typeof setup>) => { const { overBar, overKey } = t.result.current.keyRoom as { overBar?: number; overKey?: number }; return [overBar, overKey]; };
  it("the credits stop at it; what opens over the card is told it, and an open key changes nothing of it", () => {
    const t = setup();
    expect(room(t)).toEqual([undefined, undefined]);
    measure(t, 590);
    const top = CEILING(scaleFoot(BAR, undefined, 1));
    expect([t.now().creditsBottom, ...room(t)]).toEqual([top, top, top]);
    act(() => t.result.current.keyRoom.onOver(500));
    expect(room(t)).toEqual([top, top]);
  });
  it("(T2197) where the map is wide the key's popup, at the right, may rise past the day chip and the scale at the left; never past the rail", () => {
    const t = setup(); measure(t);
    act(() => { t.result.current.onArea({ width: 780, height: 600 }); t.result.current.onTop("corner", 44); });
    expect(room(t)).toEqual([CEILING(scaleFoot(BAR, 44, 1)), CEILING(BAR)]);
    act(() => t.result.current.onTop("rail", 300));
    expect(room(t)).toEqual([CEILING(300), CEILING(300)]);
  });
  it("(T2122) a phone's open key is told, so the location offer gives it its room; a desktop's, open from the start, is not", () => {
    const said = [false, true].map((tabsRail) => {
      const t = setup({ tabsRail }); measure(t);
      const was = t.result.current.keyOpen;
      act(() => t.result.current.keyRoom.onOver(200));
      return [was, t.result.current.keyOpen];
    });
    expect(said).toEqual([[false, true], [false, false]]);
  });
  it("the lowest of the corner, the rail and the notices sets it", () => {
    const t = setup(); measure(t, 590);
    act(() => t.result.current.onTop("rail", 300));
    expect(t.now().creditsBottom).toBe(CEILING(300));
    act(() => t.result.current.onNotices(290));
    expect(t.now().creditsBottom).toBe(CEILING(BAR + NOTICES_BELOW_BAR + 290));
    act(() => t.result.current.onTop("corner", 400));
    expect(t.now().creditsBottom).toBe(CEILING(scaleFoot(BAR, 400, 1)));
  });
});

it("(T717) a page open over the map: nothing is measured and the credits stay; closed, they are read again", () => {
  const t = setup(); measure(t);
  t.rerender({ pageOpen: true });
  act(() => { const r = t.result.current; r.onArea({ width: 1, height: 1 }); r.onFoot({ width: 1, height: 0 }); r.onTop("rail", 599); r.onTop("corner", 599); r.onNotices(530); });
  expect(t.now()).toMatchObject({ footH: 120, areaH: 600, areaW: 390, creditsBottom: 120 });
  t.rerender({ pageOpen: false });
  expect(t.now().creditsBottom).toBe(Math.max(0, CEILING(BAR + NOTICES_BELOW_BAR + 530)));
  act(() => t.result.current.onNotices(0));
  expect(t.now().creditsBottom).toBe(120);
});

it("(T2197) a start on a water's page: the map's size and its buttons' end, told once behind the page, count; not once the map has been in front", () => {
  const t = setup({ pageOpen: true });
  const tell = (h: number, rail: number) => act(() => { t.result.current.onArea({ width: 390, height: h }); t.result.current.onTop("rail", rail); });
  const now = () => [t.result.current.areaH, t.result.current.railFoot];
  tell(700, 170); expect(now()).toEqual([700, 170]);   // MUTATION: dropped, and nothing tells them again: the location message had no place after Back
  tell(640, 0); expect(now()).toEqual([640, 170]);   // the window made smaller there
  t.rerender({ pageOpen: false });
  tell(650, 180); expect(now()).toEqual([650, 180]);
  t.rerender({ pageOpen: true });
  tell(600, 190); expect(now()).toEqual([650, 180]);
});
