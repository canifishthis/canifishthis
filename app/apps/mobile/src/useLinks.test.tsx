/** (T1795) The app's links, by the real hook: what each way in hands the Shell, and the one line said over the app. */
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppLinkOpen, StartLink } from "@app/ui";
import type { NotifyData } from "@app/data";

const h = vi.hoisted(() => ({ link: null as ((o: unknown) => void) | null, resumed: null as unknown, fail: null as ((f: unknown) => void) | null, tap: null as ((d: unknown) => void) | null, stops: [] as string[],
                              routed: 0, resolve: null as null | (() => Promise<unknown>), failed: [] as string[] }));
vi.mock("./appLink", () => ({ onAppLink: (f: (o: unknown) => void, o: { resumed: boolean; onFail: (f: unknown) => void }) => { h.link = f; h.resumed = o.resumed; h.fail = o.onFail; return () => { h.stops.push("link"); }; } }));
vi.mock("./notify", () => ({ onTap: (f: (d: unknown) => void) => { h.tap = f; return () => { h.stops.push("tap"); }; } }));
vi.mock("./startLink", () => ({ resolveStart: () => h.resolve!() }));
vi.mock("./systemBack", () => ({ routeLinks: () => { h.routed++; } }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<Record<string, unknown>>()), loadRegsStore: async () => ({}), reportFailure: (e: Error) => { h.failed.push(e.message); } }));
const { parseStartLink, START_NOTICE_WORDS } = await import("@app/ui");
const { useLinks } = await import("./useLinks");
afterEach(() => { cleanup(); h.stops.length = 0; h.failed.length = 0; h.routed = 0; h.resolve = null; });

const DATA = { loader: {}, source: {} } as never;
const link = (o: object = {}): AppLinkOpen => ({ item: "gnis:7", view: "map", part: null, theme: null, day: null, past: false, horizon: null, regs: null, who: null, whole: false, ...o }) as AppLinkOpen;
const mount = (o: { startLink?: StartLink | null; data?: typeof DATA | null; resume?: AppLinkOpen | null } = {}) => {
  const setTheme = vi.fn(), onRoute = vi.fn(), onStockingAlert = vi.fn(); let note = o.resume ?? null;
  const takeResume = () => { const n = note; note = null; return n; };
  const startLink = o.startLink ?? null;   // one object, as the page's own
  const use = () => renderHook((p: { data: typeof DATA | null }) => useLinks({ startLink, data: p.data, setTheme, resumed: !!o.resume, takeResume, onRoute, onStockingAlert }), { initialProps: { data: o.data ?? null } });
  return { setTheme, onRoute, onStockingAlert, use, ...use() };
};

describe("(T1795) what opens the app, handed to the Shell", () => {
  it("(T200) a stocking alert opens its lake's Facts and has the list looked at again, also when it names several lakes; no other alert does", () => {
    const { result, onStockingAlert } = mount();
    act(() => h.tap!({ kind: "update" } as NotifyData));
    expect(onStockingAlert).not.toHaveBeenCalled();
    act(() => h.tap!({ kind: "stocking", item: "wbk:1" } as NotifyData));
    expect(result.current.ask).toMatchObject({ to: "water", water: { item: "wbk:1", view: "info" } });
    act(() => h.tap!({ kind: "stocking", item: null } as NotifyData));
    expect(onStockingAlert).toHaveBeenCalledTimes(2);
  });

  it("a tapped link: its water, its theme; the same link again is a new ask; a \"new data\" notification asks nothing", () => {
    const { result, setTheme, unmount } = mount();
    expect([result.current.ask, result.current.notice, h.resumed]).toEqual([null, null, false]);
    act(() => h.link!(link({ theme: "dark" })));
    const first = result.current.ask!;
    expect([first, setTheme.mock.calls]).toMatchObject([{ to: "water", water: { item: "gnis:7", view: "map" } }, [["dark"]]]);
    act(() => h.link!(link()));
    expect(result.current.ask!.n).toBeGreaterThan(first.n);
    const n = result.current.ask!.n;
    act(() => h.tap!({ kind: "update" } as NotifyData));
    expect(result.current.ask!.n).toBe(n);
    act(() => h.tap!({ kind: "gauge", rule: "r", item: null, station: "08MF005" } as NotifyData));
    expect(result.current.ask).toMatchObject({ to: "gauge", station: "08MF005" });
    unmount();
    expect(h.stops.sort()).toEqual(["link", "tap"]);
  });
  it("(T1330) the place a restart left opens once: not again when Android makes the screen again", () => {
    const m = mount({ resume: link({ resumed: true }) });
    expect([m.result.current.ask, h.resumed]).toMatchObject([{ to: "water", quiet: true }, true]);
    m.unmount();
    expect(m.use().result.current.ask).toBeNull();
  });
});

describe("(T1795) the one line over the app", () => {
  it("a link's day gone by; shut, it is gone; the next thing said shows again", () => {
    const { result: r } = mount();
    act(() => h.link!(link({ past: true })));
    expect(r.current.notice).toBe(START_NOTICE_WORDS["day-past"]);
    act(() => r.current.shutNotice());
    expect(r.current.notice).toBeNull();
    act(() => r.current.showPlaceNote(null));
    expect(r.current.notice).toBeNull();                      // a note going away brings nothing back
    act(() => r.current.showPlaceNote("no such dam"));
    expect(r.current.notice).toBe("no such dam");
    act(() => { r.current.shutNotice(); r.current.showPlaceNote(null); });
    act(() => r.current.sayLinkNotice("place gone"));
    expect(r.current.notice).toBe("place gone");
  });
  it("(T1674) a day after the regulations end is said beside it, and a new link clears it", () => {
    const { result: r } = mount();
    act(() => r.current.sayDayOutside());
    expect(r.current.notice).toBe(START_NOTICE_WORDS["day-outside"]);
    act(() => h.link!(link()));
    expect(r.current.notice).toBeNull();
  });
});

describe("(T1925) a link that did not open", () => {
  it("is kept for the bar; every move is still handed on, and the first one after it lets the link go", () => {
    const { result: r, onRoute } = mount();
    const home = { tab: "map" } as never, spots = { tab: "spots" } as never;
    act(() => r.current.onRoute(home));
    const fail = { again: async () => {}, drop: vi.fn(() => h.fail!(null)) };
    act(() => h.fail!(fail));
    expect(r.current.fail).toBe(fail);
    act(() => r.current.onRoute(spots));
    expect([onRoute.mock.calls, fail.drop.mock.calls.length, r.current.fail]).toEqual([[[home], [spots]], 1, null]);
  });
});

describe("(T369, T1795) the web's start link", () => {
  it("one that needs no release is ready at once; a water's waits for the release, then is the resolved one", async () => {
    expect(mount().result.current.start).toBeNull();
    const day = parseStartLink("?date=2099-08-01")!;
    expect(mount({ startLink: day }).result.current.start).toBe(day);
    const water = parseStartLink("?regs=gnis:7&view=map")!, done = { ...water, arrive: null };
    h.resolve = async () => done;
    const m = mount({ startLink: water });
    expect([m.result.current.start, h.routed]).toEqual([undefined, 0]);
    m.rerender({ data: DATA });
    await waitFor(() => expect(m.result.current.start).toBe(done));
    expect(h.routed).toBe(1);
  });
  it("a place that could not be read opens its water and says so, reported; a water with no place says nothing", async () => {
    h.resolve = async () => { throw new Error("offline"); };
    const a = mount({ startLink: parseStartLink("?regs=gnis:7&blk=1&m=2&view=map")!, data: DATA });
    await waitFor(() => expect(a.result.current.start).toMatchObject({ place: null, notice: "place-unread" }));
    expect([a.result.current.notice, h.failed]).toEqual([START_NOTICE_WORDS["place-unread"], ["offline"]]);
    const b = mount({ startLink: parseStartLink("?regs=gnis:7&view=map")!, data: DATA });
    await waitFor(() => expect(b.result.current.start).toBeTruthy());
    expect(b.result.current.notice).toBeNull();
  });
});
