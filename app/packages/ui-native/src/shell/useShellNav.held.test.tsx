/**
 * (T1682) THE MOVES AFTER A HELD CLOSE. On a phone a water's Facts map holds the water's close until the browse map is drawn (T1629). A
 * button that closes the water and then goes somewhere ("Show on map", a tapped link) asked for the second move while the water was
 * still open, where a tab or a gauge page is no move at all: only the close was left. Here the hold is a gate the test opens.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, StationId } from "@app/data";
import { HOME, openGauge, openWater, reduce, type Route } from "@app/ui";
import { useShellNav } from "./useShellNav";

afterEach(cleanup);
const WATER = reduce(HOME, openWater({ item: "gnis:1" as ItemId, view: "info" }));
const nav = (gated: boolean) => {
  const held: (() => void)[] = [], source = makeFixtureSource();
  const leaveGate = { current: gated ? (fire: () => void) => { held.push(fire); return true; } : null };
  const { result } = renderHook(() => useShellNav({ source, loader: null, initialRoute: WATER, leaveGate } as never) as { route: Route; go: (a: unknown) => void });
  return { result, open: () => act(() => held.splice(0).forEach((f) => f())), held };
};

describe("(T1682) a close held by the Facts map", () => {
  it.each([false, true])("ends where it ends with no hold (held: %s): Runs for Show on map, the gauge's page for its link", (gated) => {
    const a = nav(gated);
    act(() => { a.result.current.go({ type: "close" }); a.result.current.go({ type: "tab", tab: "runs" }); });
    if (gated) { expect(a.result.current.route).toEqual(WATER); a.open(); }
    expect(a.result.current.route).toEqual({ ...HOME, tab: "runs" });
    const b = nav(gated);
    act(() => { b.result.current.go({ type: "close" }); b.result.current.go({ type: "tab", tab: "conditions" }); b.result.current.go(openGauge("08MH024" as StationId)); });
    if (gated) b.open();
    expect(b.result.current.route).toEqual({ mode: "gauge", station: "08MH024", from: { ...HOME, tab: "conditions" } });
  });
  it("Back pressed again while the close is held is that same close, not a second step back", () => {
    const a = nav(true);
    act(() => { a.result.current.go({ type: "back" }); a.result.current.go({ type: "back" }); });
    expect(a.held.length).toBe(1);
    a.open();
    expect(a.result.current.route).toEqual(HOME);
    act(() => a.result.current.go({ type: "tab", tab: "spots" }));
    expect(a.result.current.route).toEqual({ ...HOME, tab: "spots" });
  });
});
