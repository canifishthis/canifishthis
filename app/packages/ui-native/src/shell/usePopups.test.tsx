/** (T1795) What opens by itself, by the real hook: each thing waits for everything before it, and for whatever the reader opened. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ guide: { open: false, pending: false }, guideAsked: [] as unknown[][], app: [] as unknown[][], data: [] as unknown[][], draft: [] as unknown[][],
  appPopup: null as object | null, noApp: false, dataPopup: null as object | null }));
vi.mock("@app/ui", async (o) => ({ ...(await o<object>()),
  useAppUpdate: (...a: unknown[]) => { h.app.push(a); return h.noApp ? null : { popup: h.appPopup }; },
  useDataUpdatePopup: (...a: unknown[]) => { h.data.push(a); return { popup: h.dataPopup }; },
  useSpotDraft: (...a: unknown[]) => { h.draft.push(a); return "unfinished"; } }));
vi.mock("../Walkthrough", () => ({ useGuide: (...a: unknown[]) => { h.guideAsked.push(a); return h.guide; } }));
vi.mock("../spotParts", () => ({ SPOTS_HERE: true }));
vi.mock("@app/data/spots", async (o) => ({ ...(await o<object>()), openSpotDraftStore: () => ({ store: "drafts" }) }));
const { usePopups } = await import("./usePopups");

type Args = Parameters<typeof usePopups>[0];
const setup = (o: Record<string, unknown> = {}) => {
  const shown = vi.fn(), started = () => {};
  const args = { p: { walkthrough: "walk", appUpdater: "port", appUpdateStore: "kept", onAppUpdateStarted: started, photos: { store: "photos" }, spotsReady: true, spots: ["s"] },
                 source: "source", noticeOpen: false, onMapTab: true, bellOpen: false, inbox: { open: false, shown }, sheetUp: false,
                 updates: { release: { phase: "ready" } }, offline: false, resumed: 2, updateAsk: 5, spotAsked: false, adding: false, ...o } as unknown as Args;
  const t = renderHook((a: Record<string, unknown>) => usePopups({ ...args, ...a } as Args), { initialProps: {} });
  return { ...t, shown, started, inbox: args.inbox };
};
/** held back: the app update, the data update, the unfinished spot */
const held = () => [(h.app.at(-1)![2] as { held: boolean }).held, h.data.at(-1)![1], h.draft.at(-1)![4]];
afterEach(() => { cleanup(); Object.assign(h, { guide: { open: false, pending: false }, guideAsked: [], app: [], data: [], draft: [], appPopup: null, noApp: false, dataPopup: null }); });

describe("each waits for what comes before it", () => {
  it("nothing up: nothing is held", () => { setup(); expect(held()).toEqual([false, false, false]); });
  it.each([["the first-run notice", { noticeOpen: true }], ["the bell opened by hand", { bellOpen: true }], ["the bell opening by itself", { inbox: { open: true, shown: () => {} } }],
           ["a page or sheet", { sheetUp: true }]])("%s holds all three", (_n, o) => { setup(o); expect(held()).toEqual([true, true, true]); });
  it.each(["open", "pending"])("the walkthrough, %s, holds all three", (k) => { h.guide = { open: false, pending: false, [k]: true }; setup(); expect(held()).toEqual([true, true, true]); });
  it("the app update's popup holds the data's and the spot; the data's holds the spot; a shared spot's question holds the spot alone", () => {
    h.appPopup = {}; setup(); expect(held()).toEqual([false, true, true]);
    h.appPopup = null; h.dataPopup = {}; setup(); expect(held()).toEqual([false, false, true]);
    h.dataPopup = null; setup({ spotAsked: true }); expect(held()).toEqual([false, false, true]);
    h.noApp = true; setup(); expect(held()).toEqual([false, false, false]);
  });
  it("the walkthrough waits for the first-run notice and starts on the Map tab alone", () => {
    setup(); setup({ noticeOpen: true }); setup({ onMapTab: false }); setup({ p: {} });
    expect(h.guideAsked).toEqual([["walk", false], ["walk", true], ["walk", true], [null, false]]);
  });
});

describe("(T700) the bell's sheet", () => {
  const up = (o: Record<string, unknown>, g: object = {}) => { h.guide = { open: false, pending: false, ...g }; const t = setup(o); return [t.result.current.bellUp, (h.app.at(-1)![2] as { bell: boolean }).bell]; };
  const NOTICE = { inbox: { open: true, shown: () => {} } };
  it("opens by itself for a notice, not over the first-run notice or the walkthrough; by hand always", () => {
    expect([up({}), up(NOTICE), up({ ...NOTICE, noticeOpen: true }), up(NOTICE, { open: true }), up(NOTICE, { pending: true })])
      .toEqual([[false, false], [true, true], [false, false], [false, false], [false, false]]);
    expect([up({ bellOpen: true }), up({ bellOpen: true, noticeOpen: true }, { open: true })]).toEqual([[true, true], [true, true]]);
  });
  it("(T867) what it shows is read once it is in front, not while the walkthrough is about to open", () => {
    const { shown, rerender } = setup();
    rerender({ bellOpen: true }); rerender({ bellOpen: true });
    expect(shown.mock.calls).toEqual([[false], [true]]);
    h.guide = { open: false, pending: true }; rerender({ bellOpen: true });
    expect(shown.mock.calls.at(-1)).toEqual([false]);
  });
});

describe("(T2120) the phone's location question, first use", () => {
  /** the platform's answer comes when the test says so; `tell` is the reader's answer to the question itself */
  const place = (may: "prompt" | "granted") => {
    let tell = () => {};
    const open = vi.fn(() => new Promise<void>((r) => { tell = r; })), kept = { v: null as string | null, read: () => kept.v, write: (t: string) => { kept.v = t; } };
    return { open, tell: () => act(async () => tell()), args: { me: { open, offer: () => {} }, opensHere: true, inbox: { open: true, shown: () => {} },
      p: { locate: { permission: async () => may, here: async () => ({ lat: 49, lon: -122 }) }, locationAsk: kept } } };
  };
  const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  it("the tour skipped with a notice waiting: the question stands alone, and the sheet comes once it is answered", async () => {
    h.guide = { open: true, pending: false };
    const q = place("prompt"), t = setup(q.args), seen: unknown[] = [];
    const say = () => seen.push([q.open.mock.calls.length, t.result.current.bellUp, held()[0]]);
    await settle(); say();
    h.guide = { open: false, pending: false }; t.rerender({}); say();
    await settle(); say();
    await q.tell(); say();
    expect(seen).toEqual([[0, false, true], [0, false, true], [1, false, true], [1, true, true]]);
  });
  it("location given already: nothing is asked, so the sheet does not wait for the place", async () => {
    const q = place("granted"), t = setup(q.args);
    await settle();
    expect([q.open.mock.calls.length, t.result.current.bellUp]).toEqual([1, true]);
  });
  it("the bell opened by hand: the question waits until it is shut", async () => {
    const q = place("prompt"), t = setup({ ...q.args, bellOpen: true, inbox: { open: false, shown: () => {} } });
    await settle();
    expect(q.open).not.toHaveBeenCalled();
    t.rerender({ bellOpen: false }); await settle();
    expect(q.open).toHaveBeenCalledTimes(1);
  });
});

describe("what each is asked with", () => {
  it("the app update: its port and store, the line, the last ask and the last return to the app", () => {
    const { started } = setup();
    expect(h.app.at(-1)).toEqual(["port", "kept", { offline: false, tooOld: false, needs: null, ask: 5, resume: 2, held: false, bell: false, onStarted: started }]);
    setup({ p: {}, offline: true, updates: { release: { phase: "app-too-old", needsApp: "1.2.0" } } });
    expect(h.app.at(-1)!.slice(0, 2)).toEqual([null, null]);
    expect(h.app.at(-1)![2]).toMatchObject({ offline: true, tooOld: true, needs: "1.2.0" });
  });
  it("the data update: the release waiting, or none", () => {
    setup(); setup({ updates: null });
    expect(h.data.map((a) => a[0])).toEqual([{ phase: "ready" }, null]);
  });
  it("the unfinished spot: the one draft store, and the spots only once they are read", () => {
    const { result, rerender } = setup();
    expect(h.draft.at(-1)).toEqual([{ store: "drafts" }, "source", "photos", ["s"], false, false]);
    const { draftStore } = result.current;
    rerender({ adding: true });
    expect([result.current.draftStore === draftStore, h.draft.at(-1)![5], result.current.unfinished]).toEqual([true, true, "unfinished"]);
    setup({ p: { spots: ["s"] } });
    expect(h.draft.at(-1)!.slice(2, 4)).toEqual([undefined, null]);
  });
});
