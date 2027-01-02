/** (T1795) The map's room by the real hook: what each bar's height moves, and that nothing moves while a page is open over the map. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { creditsRowHeight, scaleFoot } from "@app/map";
import { FOOT_ROW_GAP } from "./FootLine";
import { NOTICES_BELOW_BAR } from "./MapNotices";
import { useMapRoom } from "./useMapRoom";

type Args = Parameters<typeof useMapRoom>[0];
const BAR = 60, EDGE = 16;
const setup = (o: Partial<Args> = {}) => {
  const base: Args = { tabsRail: false, tab: "conditions", side: false, pageOpen: false, barBottom: BAR, ...o };
  const t = renderHook((a: Partial<Args>) => useMapRoom({ ...base, ...a }), { initialProps: {} });
  return { ...t, now: () => { const { footH, areaH, areaW, footInset, insetBottom, creditsBottom } = t.result.current; return { footH, areaH, areaW, footInset, insetBottom, creditsBottom }; } };
};
const measure = (t: ReturnType<typeof setup>, foot = 120.4, line = 44) => act(() => {
  const r = t.result.current;
  r.onArea({ width: 390.4, height: 599.6 }); r.onFoot({ width: 390, height: foot }); r.onLine(line);
});
const CEILING = (foot: number) => 600 - foot - EDGE - creditsRowHeight();
afterEach(cleanup);

describe("where the foot of the map ends", () => {
  it("a phone: the camera, the scale bar and the credits stand over the whole foot, in whole points", () => {
    const t = setup(); measure(t);
    expect(t.now()).toEqual({ footH: 120, areaH: 600, areaW: 390, footInset: 120, insetBottom: 120, creditsBottom: 120 });
  });
  it("a desktop's cards float: over the floating line alone", () => {
    const t = setup({ tabsRail: true }); measure(t);
    expect(t.now()).toMatchObject({ footH: 120, footInset: 0, insetBottom: 44, creditsBottom: 44 });
  });
  it("(T2004) held sideways, the foot is beside the map and takes nothing of it", () => {
    const t = setup({ side: true }); measure(t);
    expect(t.now()).toMatchObject({ footH: 120, footInset: 0, insetBottom: 0, creditsBottom: 0 });
  });
});

it("(T2103) opening the Key does not change what the days are asked for: the cover is the days and the bar, never the open key", () => {
  const t = setup(); measure(t, 164);
  expect(t.result.current.footCover).toBe(164);   // the days not laid out yet: the whole foot
  act(() => t.result.current.keyRoom.onBody(120));
  expect(t.result.current.footCover).toBe(164);
  act(() => { t.result.current.onFoot({ width: 390, height: 464 }); t.result.current.keyRoom.onOver(300); });   // the Key opens
  expect([t.result.current.footInset, t.result.current.footCover]).toEqual([464, 164]);
  act(() => t.result.current.keyRoom.onOver(null));   // shut: its height goes a frame before the foot's
  expect(t.result.current.footCover).toBe(164);
  t.rerender({ tabsRail: true });
  expect(t.result.current.footCover).toBe(0);
});

it("(T2103) the cover keeps the days' tallest height: Change's shorter sentence, or a longer river name and back, never moves it", () => {
  const t = setup(); measure(t, 194);
  const days = (h: number) => { act(() => { t.result.current.keyRoom.onBody(h); t.result.current.onFoot({ width: 390, height: h + 44 }); }); return t.result.current.footCover; };
  expect([days(150), days(60), days(150), days(192), days(150), days(60)]).toEqual([194, 194, 194, 236, 236, 236]);
  act(() => t.result.current.onArea({ width: 800, height: 600 }));   // turned: measured anew
  expect(days(100)).toBe(144);
});

describe("(T2170, owner 2027-01-01) an open key lies over the credits, which stay where they stood", () => {
  const foot = (t: ReturnType<typeof setup>, h: number) => act(() => t.result.current.onFoot({ width: 390, height: h }));
  const over = (t: ReturnType<typeof setup>, h: number | null) => act(() => t.result.current.keyRoom.onOver(h));
  it("over the days; opened and shut, no step on the way moves them", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(120));
    const at = [t.now().creditsBottom];
    for (const step of [() => over(t, 300), () => foot(t, 464), () => over(t, null), () => foot(t, 164)]) { step(); at.push(t.now().creditsBottom); }
    expect(at).toEqual([164, 164, 164, 164, 164]);
    foot(t, 190);
    expect(t.now().creditsBottom).toBe(190);   // and with the key shut they follow the foot again
  });
  it("a key that takes the days' place (T2125): where the days had them", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(120));
    over(t, 200); foot(t, 244);
    expect(t.now().creditsBottom).toBe(164);
  });
  it("the Map tab has no card under the key: over the line alone, also right after the Conditions tab", () => {
    const t = setup(); measure(t, 164);
    act(() => t.result.current.keyRoom.onBody(120));
    t.rerender({ tab: "map" }); foot(t, 44);
    expect(t.now().creditsBottom).toBe(44);
    over(t, 300);
    expect(t.now().creditsBottom).toBe(44);
    foot(t, 344);
    expect(t.now().creditsBottom).toBe(44);
  });
  it("a desktop's key stands beside them, as before", () => {
    const t = setup({ tabsRail: true }); measure(t);
    over(t, 300);
    expect(t.now().creditsBottom).toBe(44);
  });
});

describe("(T1532) the ceiling under the top controls", () => {
  const max = (t: ReturnType<typeof setup>) => { const { max: m, overBar } = t.result.current.keyRoom as { max?: number; overBar?: number }; return [m, overBar]; };
  it("the credits stop at it; an open key is capped to it, a shut one and an unmeasured map are not", () => {
    const t = setup();
    expect(max(t)).toEqual([undefined, undefined]);
    measure(t, 590);
    const top = CEILING(scaleFoot(BAR, undefined, 1));
    expect([t.now().creditsBottom, ...max(t)]).toEqual([top, undefined, top - 44]);
    act(() => t.result.current.keyRoom.onOver(500));
    expect(max(t)).toEqual([top - 90 - FOOT_ROW_GAP, top - 44]);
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
