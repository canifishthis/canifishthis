/**
 * (T2090) A LINK OR AN ALERT TAPPED WHILE AN UPDATE IS READY: the return it makes to the app does not restart it, or the restart came back to
 * the water that was open before and the link was lost. By the real `useLinks`, `useUpdates` and the phone's link reader; only the phone is faked.
 */
import { act, cleanup, renderHook } from "@testing-library/react";
import { AppState, Linking } from "react-native";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { createNet } from "@app/data";
import type { BootState } from "@app/ui";
import type { UpdatesArgs } from "./useUpdates";

const h = vi.hoisted(() => ({ app: null as ((s: string) => void) | null, url: null as ((e: { url: string }) => void) | null, tap: null as ((d: unknown) => void) | null, restarts: 0 }));
vi.mock("@app/data", async (o) => { const release = { phase: "ready", newest: false }, snap = { release };
  return { ...(await o<object>()), createUpdateService: () => ({ subscribe: () => () => {}, snapshot: () => snap, seedRelease: () => {}, start: () => {}, stop: () => {} }) }; });
vi.mock("@app/data/spots", async (o) => ({ ...(await o<object>()), openUpdateStore: () => ({}), openUpdateLogStore: () => ({}) }));
vi.mock("@app/ui-native", () => ({ connectivity: { online: () => true }, platformLine: () => "test", setLinkFailedSink: () => () => {} }));
vi.mock("./envStore", () => ({ restart: () => { h.restarts++; return true; } }));
vi.mock("./notify", () => ({ setWakeUpdates: () => {}, onTap: (f: typeof h.tap) => { h.tap = f; return () => {}; } }));
vi.mock("./resumeNote", () => ({ RESUME_OPENS: true, resumePlace: async () => null, resumeStore: { put: () => {}, take: () => null } }));
vi.mock("./startLink", () => ({ resolveStart: async () => null }));
vi.mock("./systemBack", () => ({ routeLinks: () => {} }));
vi.mock("expo", () => ({ requireOptionalNativeModule: () => null }));
vi.mock("./appLink", async () => await import("./appLink.native"));
const { useUpdates } = await import("./useUpdates");
const { useLinks } = await import("./useLinks");

/** the site's answer to the page a link names, given when the test says so */
let answer: (r: Response | Error) => void = () => {};
const PAGE = '<meta name="cift:item" content="gnis:5">';
const LINK = "https://canifishthis.ca/water/river-b";
const boot = { state: "ready", booted: { manifest: { data_release: "r2" }, held: { release: "r2" }, loader: null, latest: null, rolledBack: null, applied: null } } as unknown as BootState;
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
/** longer than a return waits for a late link */
const SETTLED = 600;

beforeEach(() => {
  h.restarts = 0;
  vi.spyOn(AppState, "addEventListener").mockImplementation(((_: string, on: (s: string) => void) => { h.app = on; return { remove: () => {} }; }) as never);
  vi.spyOn(Linking, "getInitialURL").mockResolvedValue(null as never);
  vi.spyOn(Linking, "addEventListener").mockImplementation(((_: string, on: typeof h.url) => { h.url = on; return { remove: () => {} }; }) as never);
  vi.stubGlobal("fetch", () => new Promise((ok, no) => { answer = (r) => (r instanceof Error ? no(r) : ok(r)); }));
  setFailureSink(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); setFailureSink(null); });

function app() {
  const place = { route: null, address: null }, feed = {};
  const args = { web: false, boot, feed, salmonFeed: feed, inSeason: feed, reportOutbox: null, net: createNet({ online: { online: () => true, subscribe: () => () => {} } }), feedGate: undefined as never,
                 checkFetch: fetch, dataFetch: fetch, place, takeRestarted: () => null, devOffline: { on: false }, appUpdater: null, updatesRef: { current: null } } as UpdatesArgs;
  return renderHook(() => { useUpdates(args); return useLinks({ startLink: null, data: null, setTheme: () => {}, resumed: false, takeResume: () => null, onRoute: () => {}, onStockingAlert: () => {} }); }).result;
}
const away = () => act(() => { h.app!("background"); });
const back = () => act(() => { h.app!("active"); });
const tapLink = (url = LINK) => act(() => { h.url!({ url }); });
const tapAlert = (d: object) => act(() => { h.tap!(d); });

it.each([["before", [tapLink, back]], ["after", [back, tapLink]]] as const)("(T2090) a link told %s the return: its water opens with no restart; the next return restarts", async (_, steps) => {
  const r = app();
  away(); steps[0](); steps[1]();
  await wait(SETTLED);
  expect([h.restarts, r.current.ask]).toEqual([0, null]);         // still being read
  await act(async () => { answer(new Response(PAGE)); });
  await wait(0);
  expect([h.restarts, r.current.ask]).toMatchObject([0, { to: "water", water: { item: "gnis:5" } }]);
  away(); back();
  await wait(SETTLED);
  expect(h.restarts).toBe(1);
});
it.each([["before", 0], ["after", 1]] as const)("(T2090) an alert told %s the return, and a link that names its water itself, are not restarted over", async (_, late) => {
  const r = app();
  for (const tap of [() => tapAlert({ kind: "gauge", rule: "r", item: "gnis:5", station: "08NK016" }), () => tapLink("https://canifishthis.ca/?regs=gnis:5")]) {
    away();
    if (late) { back(); tap(); } else { tap(); back(); }
    await wait(SETTLED);
    expect([h.restarts, r.current.ask]).toMatchObject([0, { to: "water", water: { item: "gnis:5" } }]);
  }
});
it("(T2090) a link still being read, or that waits for Try again, holds the restart on later returns too; let go, it does not", async () => {
  const r = app();
  tapLink(); away(); back();
  await wait(SETTLED);
  await act(async () => { answer(new Error("Network request failed")); });
  await wait(0);
  expect(r.current.fail?.again).toBeTruthy();
  away(); back();
  await wait(SETTLED);
  expect(h.restarts).toBe(0);
  act(() => { r.current.fail!.drop(); });
  away(); back();
  await wait(SETTLED);
  expect(h.restarts).toBe(1);
});
it("(T2090) the \"new data\" notification opens nothing, so its return restarts; so does one after a link the app cannot read", async () => {
  app();
  away(); tapAlert({ kind: "update" }); back();
  await wait(SETTLED);
  expect(h.restarts).toBe(1);
  tapLink("https://canifishthis.ca/?show=gnis:5");
  await wait(0);
  away(); back();
  await wait(SETTLED);
  expect(h.restarts).toBe(2);
});
