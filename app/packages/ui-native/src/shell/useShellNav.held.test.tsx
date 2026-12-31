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
import { TABS } from "../TabBar";
import { useShellNav } from "./useShellNav";

afterEach(cleanup);
const WATER = reduce(HOME, openWater({ item: "gnis:1" as ItemId, view: "info" }));
const nav = (gated: boolean, initialRoute: Route = WATER) => {
  const held: (() => void)[] = [], source = makeFixtureSource();
  const leaveGate = { current: gated ? (fire: () => void) => { held.push(fire); return true; } : null };
  const { result } = renderHook(() => useShellNav({ source, loader: null, initialRoute, leaveGate } as never) as { route: Route; go: (a: unknown) => void; afterClose: (f: () => void) => void });
  return { result, open: () => act(() => held.splice(0).forEach((f) => f())), held };
};

describe("(T2098) a water opened from a spot's page", () => {
  const spots: Route = { ...HOME, tab: "spots", spot: "s1" };
  const exits = (initialRoute: Route, spotName: (id: string) => string | null = (id) => (id === "s1" ? "Bridge pool" : null)) => {
    const { result } = renderHook(() => useShellNav({ source: makeFixtureSource(), loader: null, initialRoute, spotName } as never) as { waterViews: { backLabel: string; closeLabel: string } });
    return [result.current.waterViews.backLabel, result.current.waterViews.closeLabel];
  };
  it("its × names the spot it goes back to; with no spot under it, the tab; ‹ says Back (T2101)", () => {
    const open = openWater({ item: "gnis:1" as ItemId, fromSpot: true });
    expect(exits(reduce(spots, open))).toEqual(["Back", "Close, back to Bridge pool"]);
    expect(exits(reduce({ ...spots, spot: "gone" }, open))).toEqual(["Back", "Close, back to Spots"]);
    expect(exits(reduce(HOME, open))).toEqual(["Back", "Close, back to Map"].map((w) => w.replace("Map", TABS.find((t) => t.k === "map")!.t)));
  });
});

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
  it.each([false, true])("frames the map after the close, never before it: the window's own restore would win over the box (held: %s)", (gated) => {
    const a = nav(gated), modes: string[] = [];
    act(() => { a.result.current.go({ type: "close" }); a.result.current.afterClose(() => modes.push("framed")); });
    expect(modes).toEqual(gated ? [] : ["framed"]);
    if (gated) a.open();
    expect(modes).toEqual(["framed"]);
  });
  it("Back during a held × takes no step of its own, with waters under this one too", () => {
    const from = reduce(reduce({ ...HOME, tab: "conditions" }, openWater({ item: "gnis:1" as ItemId, view: "info" })), { type: "tab", tab: "conditions" });
    const two = reduce(from, openWater({ item: "gnis:2" as ItemId, view: "info" }));
    const a = nav(true, two);
    act(() => { a.result.current.go({ type: "close" }); a.result.current.go({ type: "back" }); });
    a.open();
    expect(a.result.current.route).toEqual({ ...HOME, tab: "conditions" });
  });
  it("(T2168) back to the view before does not leave the water, so nothing is held; the page's own ‹ from the same place does leave, and is", () => {
    const seen = reduce(reduce(HOME, openWater({ item: "gnis:1" as ItemId })), { type: "view", view: "info" });
    const a = nav(true, seen);
    act(() => a.result.current.go({ type: "back" }));
    expect([a.held.length, a.result.current.route]).toEqual([0, reduce(HOME, openWater({ item: "gnis:1" as ItemId }))]);
    const b = nav(true, seen);
    act(() => b.result.current.go({ type: "back", leave: true }));
    expect([b.held.length, b.result.current.route]).toEqual([1, seen]);
    b.open();
    expect(b.result.current.route).toEqual(HOME);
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
