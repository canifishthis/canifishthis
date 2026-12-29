/** (T1795) What the bell holds, by the real hook: what each feed is asked with, and what a press on a row does. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { Platform } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UPDATE_WORDS } from "@app/core";
import type { OpenAsk } from "@app/ui";

const h = vi.hoisted(() => ({ season: [] as unknown[][], inbox: [] as unknown[][], dfo: [] as unknown[][], parts: [] as unknown[][] }));
const CHANGE = { id: "is-1" }, NOW = { matched: [{ id: "is-0" }, CHANGE] }, INBOX = { open: false }, STORE = { itemOrd: async (i: string) => (i === "gnis:1" ? 4 : null) };
vi.mock("@app/ui", async (o) => ({ ...(await o<object>()),
  loadRegsStore: async () => STORE, noticeParts: async (...a: unknown[]) => { h.parts.push(a); return [2]; },
  useInSeason: (...a: unknown[]) => { h.season.push(a); return NOW; }, useInSeasonInbox: (...a: unknown[]) => { h.inbox.push(a); return INBOX; },
  useDfoNotice: (...a: unknown[]) => { h.dfo.push(a); return "notice"; }, useDfoCheckedAt: (...a: unknown[]) => { h.dfo.push(a); return "checked"; } }));
vi.mock("@app/data/regs/place", () => ({ openLineReads: () => "lines" }));
vi.mock("../corridors/useCorridorDownloads", () => ({ useCorridorDownloads: () => "downloads" }));
const { useBell } = await import("./useBell");

const LOADER = { manifest: { data_release: "r2", published: "2026-12-20", changed_waters: 7, changed_waters_from: "r1" } } as never;
type Args = Parameters<typeof useBell>[0];
const setup = (o: Partial<Args> = {}) => {
  const calls: unknown[][] = [], say = (n: string) => (...a: unknown[]) => { calls.push([n, ...a]); };
  const args = { loader: LOADER, syncState: { inSeasonEpoch: 3, updates: { release: { phase: "ready" } }, allowMetered: say("metered") }, inSeason: "source", inbox: "store",
                 seen: "seen", salmonFeed: "dfo", appVersion: "1.1.0", onApplyUpdate: say("apply"), searching: false, go: say("go"), nav: { toTab: say("tab") }, menu: { show: say("page") }, ...o } as unknown as Args;
  const t = renderHook((a: Partial<Args>) => useBell({ ...args, ...a }), { initialProps: {} });
  act(() => t.result.current.setOpen(true));
  return { ...t, calls };
};
afterEach(() => { cleanup(); vi.restoreAllMocks(); Object.assign(h, { season: [], inbox: [], dfo: [], parts: [] }); });

describe("what is read", () => {
  it("the Province's changes against the release in use, with a check that the release holds the water", async () => {
    const { result } = setup();
    const [source, epoch, release, holds] = h.season.at(-1)! as [string, number, string, (i: string) => Promise<boolean>];
    expect([source, epoch, release, await holds("gnis:1"), await holds("gnis:9")]).toEqual(["source", 3, "r2", true, false]);
    expect([result.current.inSeason, result.current.inbox, result.current.downloads]).toEqual([NOW, INBOX, "downloads"]);
  });
  it("(T2125) the web asks the release for the waters only once a page or the bell is opened, and keeps the answer; a phone at once", () => {
    const asks = () => typeof h.season.at(-1)![3];
    const args = (o: Partial<Args>) => ({ loader: LOADER, syncState: {}, nav: {}, menu: {}, searching: false, ...o } as unknown as Args);
    const t = renderHook((o: Partial<Args>) => useBell(args({ onDemand: true, ...o })), { initialProps: { waterOpen: false } });
    expect(h.season.at(-1)![3]).toBeNull();
    t.rerender({ waterOpen: true });
    expect(asks()).toBe("function");
    t.rerender({ waterOpen: false });
    expect(asks()).toBe("function");
    const bell = renderHook(() => useBell(args({ onDemand: true, waterOpen: false })));
    expect(h.season.at(-1)![3]).toBeNull();
    act(() => bell.result.current.setOpen(true));
    expect(asks()).toBe("function");
    renderHook(() => useBell(args({ onDemand: false, waterOpen: false })));
    expect(asks()).toBe("function");
  });
  it("the inbox's own stores, and what the app did: its release (T1030) and its version", () => {
    setup();
    const [now, store, seen, , track] = h.inbox.at(-1)!;
    expect([now, store, seen, track]).toEqual([NOW, "store", "seen", { release: { id: "r2", day: "2026-12-20", changed: 7, changedFrom: "r1" }, app: "1.1.0" }]);
  });
  it("no release: nothing is claimed of it; one that does not say what changed: null (rule 32)", () => {
    setup({ loader: null, inSeason: undefined, inbox: undefined, seen: undefined, appVersion: null });
    expect([h.season.at(-1), h.inbox.at(-1)!.slice(1, 3), h.inbox.at(-1)![4]]).toEqual([[null, 3, null, null], [null, null], { release: null, app: null }]);
    setup({ loader: { manifest: { data_release: "r3" } } as never });
    expect(h.inbox.at(-1)![4]).toEqual({ release: { id: "r3", day: null, changed: null, changedFrom: null }, app: "1.1.0" });
  });
  it("DFO's notices and when DFO was last checked", () => {
    const { result } = setup();
    expect([result.current.dfoNotice, result.current.dfoCheckedAt, h.dfo.slice(-2)]).toEqual(["notice", "checked", [["dfo"], ["dfo", LOADER]]]);
  });
});

describe("a press on a row", () => {
  const press = (i: 3 | 5, ...a: unknown[]) => act(() => (h.inbox.at(-1)![i] as (...x: unknown[]) => void)(...a));
  it("(T1698) a notice: the bell shuts and the one reader is asked for its water, at the parts it covers", async () => {
    const { result } = setup(), asked: OpenAsk[] = [];
    result.current.openNow.current = (a) => { asked.push(a); };
    press(3, "gnis:1", "is-1");
    expect([result.current.open, asked.length]).toEqual([false, 1]);
    const { water } = asked[0] as unknown as { water: { item: string; view: string; covers: () => Promise<unknown> } };
    expect([water.item, water.view, await water.covers(), h.parts]).toEqual(["gnis:1", "regs", [2], [[STORE, "lines", CHANGE, "gnis:1"]]]);
  });
  it("an app update opens What's new, a data update the More tab; an open search is shut first", () => {
    const { result, calls, rerender } = setup();
    press(5, "app");
    expect([result.current.open, calls]).toEqual([false, [["page", "changelog"]]]);
    rerender({ searching: true });
    act(() => result.current.setOpen(true));
    press(5, "data");
    expect([result.current.open, calls.slice(1)]).toEqual([false, [["go", { type: "search", open: false }], ["tab", "more"]]]);
  });
  it("(T263) Download now allows mobile data, Apply now restarts the app; nothing waiting is no row", () => {
    const { result, calls } = setup();
    result.current.onReleaseAction("download"); result.current.onReleaseAction("apply");
    expect([calls, result.current.releaseVM?.phase]).toEqual([[["metered", true], ["apply"]], "ready"]);
    expect(setup({ syncState: { inSeasonEpoch: 0, updates: null } as never }).result.current.releaseVM).toBeNull();
  });
  it("an iPhone is told its own words for a download held for Wi-Fi", () => {
    const held = { syncState: { inSeasonEpoch: 0, updates: { release: { phase: "waiting-wifi", queued: true, progress: { bytes: 0, of: 5e6 } } } } as never };
    const B = UPDATE_WORDS.bell.release, size = "5.0 MB";
    expect(setup(held).result.current.releaseVM?.text).toBe(B.waiting(size));
    vi.spyOn(Platform, "select").mockImplementation(((o: { ios?: unknown }) => o.ios) as never);
    expect(setup(held).result.current.releaseVM?.text).toBe(B.waitingIos(size));
  });
});
