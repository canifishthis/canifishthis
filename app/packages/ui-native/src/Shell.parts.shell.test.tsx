/**
 * (T1795) THE SHELL'S OWN PARTS ARE HANDED THE RIGHT THINGS, and what they give back goes where it belongs: the real hooks, each watched. What
 * a hook does with it is its own test's (`shell/useReadAhead`, `useMapRoom`, `useBell`, `usePopups`).
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { HOME, LayoutWidthContext, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

type Any = Record<string, any>;
const h = vi.hoisted(() => ({ in: {} as Record<string, any>, out: {} as Record<string, any>, drawn: {} as Record<string, any>, back: [] as [boolean, unknown][], shown: 0 }));
const watch = (name: string) => async (o: () => Promise<unknown>) => {
  const real = (await o()) as Record<string, (...a: unknown[]) => unknown>;
  return { ...real, [name]: (...a: unknown[]) => { h.in[name] = a[0]; return (h.out[name] = real[name]!(...a)); } };
};
const draw = (name: string) => (p: unknown) => { h.drawn[name] = p; return null; };
vi.mock("./useSay", async (o) => ({ ...(await o<object>()), useGiveBack: (open: boolean, other?: unknown) => { h.back.push([open, other]); } }));
vi.mock("./shell/useReadAhead", (o) => watch("useReadAhead")(o));
vi.mock("./shell/useMapRoom", (o) => watch("useMapRoom")(o));
vi.mock("./shell/useBell", async (o) => {
  const real = (await watch("useBell")(o)) as unknown as { useBell: (a: unknown) => { onShown: () => void } }, onShown = () => { h.shown++; };
  return { ...real, useBell: (a: unknown) => ({ ...real.useBell(a), onShown }) };
});
vi.mock("./shell/usePopups", (o) => watch("usePopups")(o));
vi.mock("./shell/useMapColouring", (o) => watch("useMapColouring")(o));
vi.mock("./shell/BrowseHost", () => ({ BrowseHost: draw("map") }));
vi.mock("./shell/WaterModeHost", () => ({ WaterModeHost: draw("water") }));
vi.mock("./shell/MapFoot", () => ({ MapFoot: draw("foot") }));
vi.mock("./shell/MapNotices", async (o) => ({ ...(await o<object>()), MapNotices: draw("notices") }));
vi.mock("./InSeasonNotice", async (o) => ({ ...(await o<object>()), InSeasonNotice: draw("bell") }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
afterEach(() => { cleanup(); h.in = {}; h.out = {}; h.drawn = {}; h.back = []; });

const GIVEN = { onApplyUpdate: () => {}, prefetchLog: () => {}, salmonFeed: null, inSeason: null, inSeasonInbox: { read: () => null, write: () => {} },
                inSeasonSeen: { read: () => null, write: () => {} }, menuInfo: { appVersion: "1.1.0" }, spotsReady: true, spots: [] };
const mount = async (route: Route = HOME, o: Any = {}) => {
  const p = { ...GIVEN, ...o } as Any;
  render(<LayoutWidthContext.Provider value={390}><GestureHandlerRootView>
    <Shell {...(p as object)} source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={null}
           tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={route} />
  </GestureHandlerRootView></LayoutWidthContext.Provider>);
  await act(async () => {});
  return p;
};
const WATER = reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: null, view: "map" }));

it("what is fetched ahead: the open water, the log and the web's flag go in; its two answers and the map's reports come out", async () => {
  const p = await mount(WATER, { prefetch: true });
  expect(h.in.useReadAhead).toEqual({ loader: null, prefetch: true, log: p.prefetchLog, web: true, openItem: "gnis:8634" });
  expect([h.in.useMapColouring.settled, h.in.useMapColouring.gearSettled]).toEqual([h.out.useReadAhead.mapSettled, h.out.useReadAhead.gearSettled]);
  expect(h.drawn.water.onMapDrawn).toBe(h.out.useReadAhead.onOwnMapDrawn);
  cleanup();
  await mount();
  expect([h.in.useReadAhead.openItem, h.in.useReadAhead.prefetch]).toEqual([null, false]);
});

it("the map's room: each height is told by its own part, and the map and its foot are given what comes of it", async () => {
  await mount();
  const { out: { useMapRoom: room }, drawn } = h;
  expect([drawn.foot.onLine === room.onLine, drawn.notices.onHeight === room.onNotices]).toEqual([true, true]);
  act(() => { room.onArea({ width: 390, height: 600 }); room.onFoot({ width: 390, height: 120 }); });
  expect([h.drawn.map.insetBottom, h.drawn.map.creditsBottom, h.drawn.foot.bottom]).toEqual([120, 120, 120]);
  expect(h.in.useMapColouring.cover).toMatchObject({ bottom: 120, width: 390, height: 600 });
  expect(h.in.useMapRoom).toMatchObject({ tabsRail: false, tab: "map", side: false, pageOpen: false });
  cleanup();
  await mount(WATER);
  expect(h.in.useMapRoom.pageOpen).toBe(true);
});

it("the bell: each feed and store in its own place, and its sheet draws what it holds", async () => {
  const p = await mount();
  expect(h.in.useBell).toMatchObject({ inbox: p.inSeasonInbox, seen: p.inSeasonSeen, salmonFeed: null, appVersion: "1.1.0", searching: false });
  expect(h.in.useBell.onApplyUpdate).toBe(p.onApplyUpdate);
  const bell = h.out.useBell;
  expect([h.drawn.bell.dfo, h.drawn.bell.inbox, h.drawn.bell.downloads]).toEqual([bell.dfoNotice, bell.inbox, bell.downloads]);
  expect(h.drawn.map.dfoCheckedAt).toBe(bell.dfoCheckedAt);
  h.shown = 0;
  act(() => h.out.useBell.setOpen(true));
  expect(h.shown).toBe(1);   // (T2125) told once it is on screen, however it opened
  expect([h.in.usePopups.bellOpen, h.drawn.bell.open]).toEqual([true, true]);
  act(() => h.drawn.bell.onClose());
  expect([h.in.usePopups.bellOpen, h.drawn.bell.open]).toEqual([false, false]);
});

it("(T2125) an open page gives the keyboard back when it closes, to the search field if what opened it is gone", async () => {
  await mount();
  const kept = () => h.back.filter(([, other]) => typeof other === "function").map(([open]) => open);
  expect([kept().length > 0, kept().some(Boolean)]).toEqual([true, false]);
  cleanup();
  h.back = [];
  await mount(WATER);
  expect(kept().at(-1)).toBe(true);
});

it("what opens by itself is told of everything else that is up", async () => {
  await mount();
  const { noticeOpen, onMapTab, sheetUp, spotAsked, adding, offline, p } = h.in.usePopups;
  expect({ noticeOpen, onMapTab, sheetUp, spotAsked, adding, offline, ready: p.spotsReady }).toEqual(
    { noticeOpen: false, onMapTab: true, sheetUp: false, spotAsked: false, adding: false, offline: false, ready: true });
  act(() => h.drawn.map.onLayers());
  expect(h.in.usePopups.sheetUp).toBe(true);
  cleanup();
  await mount(WATER);
  expect([h.in.usePopups.sheetUp, h.in.usePopups.onMapTab]).toEqual([true, false]);
  cleanup();
  await mount(HOME, { ask: { to: "spot", spot: null, n: 1 } });
  expect(h.in.usePopups.spotAsked).toBe(true);
  cleanup();
  await mount(reduce(HOME, { type: "addSpot", at: null } as never), { onSaveSpot: () => {} });
  expect(h.in.usePopups.adding).toBe(true);
});
