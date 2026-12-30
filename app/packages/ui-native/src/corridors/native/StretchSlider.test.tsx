/**
 * (T2158) THE BAR UNDER THE MAP, its two ends slid: the end nearer the finger follows it, and two ends too close to tell apart are told by the way it goes.
 * MUTATION: always end 0 on touch, or `from` read again on each move -> red.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { PanResponder, Platform } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EDGE_BACK } from "@app/core";
import type { Stretch } from "@app/core/corridor-save";
import { LIGHT, SPACE } from "../../theme";
import { endTaken, MARGIN, SIDE, StretchSlider } from "./StretchSlider";

type Config = Parameters<typeof PanResponder.create>[0];
let asked: Config | null = null;
vi.spyOn(PanResponder, "create").mockImplementation((c) => { asked = c; return { panHandlers: {} } as ReturnType<typeof PanResponder.create>; });
// no layout in a test: the bar is 1 px between its ends' middles, so km and px differ by `total` alone
const TOTAL = 100;
const moved: [number, number][] = [], held: boolean[] = [];
const draw = (at: Stretch) => render(<StretchSlider at={at} total={TOTAL} labels={["Start of the part", "End of the part"]} values={["a", "b"]} palette={LIGHT}
  move={(i, km) => { moved.push([i, km]); }} step={() => {}} hold={(on) => { held.push(on); }} />);
const down = (px: number) => asked!.onPanResponderGrant!({ nativeEvent: { pageX: px } } as never, {} as never);
const go = (dx: number) => asked!.onPanResponderMove!({} as never, { dx } as never);
afterEach(() => { cleanup(); asked = null; moved.length = 0; held.length = 0; });

describe("(T2158) the bar", () => {
  it("a finger takes the end nearer to it", () => {
    expect([0, 40, 80, 299].map((px) => endTaken([10, 50], 100, 300, px))).toEqual([0, 0, 0, 1]);
    expect([95, 145].map((px) => endTaken([30, 50], 100, 300, px))).toEqual([0, 1]);
    expect(endTaken([700, 701], 1300, 300, 162)).toBeNull();
  });

  it("its ends too close to tell apart: the way the finger goes tells which, and it stays that one", () => {
    draw([40, 41]);
    down(SIDE + 13);
    go(0);
    expect(moved).toEqual([]);
    go(0.2);
    go(-0.1);
    expect(moved).toEqual([[1, 61], [1, 31]]);
    down(SIDE + 13);
    go(-0.2);
    expect(moved.at(-1)).toEqual([0, 20]);
  });

  it("holds the size back while a finger is down, and lets go when the slide ends or is taken away", () => {
    draw([0, 100]);
    down(SIDE + 13);
    asked!.onPanResponderRelease!({} as never, {} as never);
    down(SIDE + 13);
    asked!.onPanResponderTerminate!({} as never, {} as never);
    expect(held).toEqual([true, false, true, false]);
    // the window's scroll never takes a slide that has begun
    expect(asked!.onPanResponderTerminationRequest!({} as never, {} as never)).toBe(false);
  });

  it("(Mac, Android: the first slide closed the window) at the river's two ends no end lies where a back swipe begins", () => {
    draw([0, 100]);
    const [a, b] = [0, 1].map((i) => screen.getByTestId(`corridor-slider-${i}`).style), bar = SPACE.s3 + MARGIN, left = bar + parseFloat(a!.left);
    expect(bar).toBeGreaterThanOrEqual(EDGE_BACK.zone);   // nor does the bar take a touch there
    expect(left).toBeGreaterThanOrEqual(Math.max(30, EDGE_BACK.zone) + 8);
    expect(left + parseFloat(a!.width) / 2).toBeGreaterThan(50);   // Android's widest
    // the other side alike: the bar is 1 px between its ends here, so the room left over on the right is the same
    expect(parseFloat(b!.left) - parseFloat(a!.left)).toBe(1);
  });

  it("and Android is told that its back swipe does not begin on the bar; an iPhone has no such call", () => {
    const select = vi.spyOn(Platform, "select");
    const on = (os: string) => {
      select.mockImplementation((o) => (o as Record<string, never>)[os] ?? (o as { default: never }).default);
      draw([0, 100]);
      const n = screen.queryAllByTestId("back-exclusion").length;
      cleanup();
      return n;
    };
    try { expect([on("android"), on("ios")]).toEqual([1, 0]); } finally { select.mockRestore(); }
  });

  it("each end is a control of its own to a screen reader", () => {
    draw([0, 100]);
    expect([0, 1].map((i) => screen.getByTestId(`corridor-slider-${i}`).getAttribute("aria-label"))).toEqual(["Start of the part", "End of the part"]);
  });
});
