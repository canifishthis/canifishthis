/**
 * (T1540, T1545) A PHONE'S PICK OF A WATER TO SAVE (`./usePickSave.native.tsx`, imported by its own name, its phone halves too:
 * the tests run as the web). The row closes the sheet and the map waits for a tap; the map's own press finds the stream
 * (`pickWait`, as a plain tap does: named water or unnamed section) and NO card opens; its save window opens at once (owner
 * 2026-12-13). A named water's window is asked for on its Map tab (or opens at once on its own Map view); an unnamed section's
 * opens on the browse map, keyed by its place. Cancel, Back, another place or the background stops; a late answer is dropped.
 */
import { PICK_SAVE_WORDS } from "@app/core/corridor-save";
import { HOME, placeKey, type Route } from "@app/ui";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AppState } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LIGHT } from "../theme";
import { PICK_SAVE } from "./pickWait";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import { usePickSave } from "./usePickSave.native";

vi.mock("./PickSave", () => import("./PickSave.native"));
vi.mock("./pickWait", () => import("./pickWait.native"));

const NAMES: Record<number, string> = { 2: "Cheekye River", 3: "Mashiter Creek", 13: "Kettle River" };
const frame = (item: string | null, tapSid: number | null, view: "map" | "regs" = "regs", at = { lat: 49.7, lon: -123.1 }) =>
  ({ mode: "water", from: HOME, stack: [{ item, part: null, tapSid, at, view }] }) as unknown as Route;
const AT = { lat: 49.7, lon: -123.1 };
/** the map's own press, as the browse map and a water's Map tab hand it over (`pickWait`) */
const tap = (sid: number, at: { lat: number; lon: number } | null = AT) => act(async () => { PICK_SAVE.tap(sid, at); await new Promise((r) => setTimeout(r, 0)); });

function setup({ opened = true as boolean | "throws", held = false } = {}) {
  const log: string[] = [];
  const pending: (() => void)[] = [];
  const source = {
    waterFor: (sid: number) => new Promise<{ item: string; name: string; kind: string } | null>((res) => {
      const go = () => res(NAMES[sid] ? { item: `gnis:${sid}`, name: NAMES[sid]!, kind: "stream" } : null);
      if (held) pending.push(go); else go();
    }),
    water: async (item: string) => ({ item, name: NAMES[Number(item.split(":")[1])] ?? "?", kind: "stream", sections: [] }),
  } as never;
  const opener = {
    // (T1794) a named water opens at once: it opens, or it throws
    item: (item: string, view?: string) => {
      log.push(`open ${item} ${view}`);
      if (opened === "throws") throw new Error("open failed");
    },
    // (T1922) section 13 is outside B.C.
    outside: async (_item: string | null, sid: number) => sid === 13,
    // the plain tap's own opener (an unnamed section: its page, on the Map)
    tap: async (sid: number, at: unknown, view: string) => { log.push(`tap ${sid} ${view} ${JSON.stringify(at)}`); return opened === "throws" ? Promise.reject(new Error("open failed")) : opened; },
  } as never;
  function Harness({ route }: { route: Route }) {
    const p = usePickSave({ source, opener, closeSheet: () => log.push("sheet closed"), palette: LIGHT, bottom: 0,
                            route,
                            reachOf: async (sid) => (sid === 9 ? { place: { blk: 777, m: 1500 }, spanM: 3000 } : null) });
    return <>{p.onPick && <button onClick={p.onPick}>row</button>}{p.card}</>;
  }
  const r = render(<Harness route={HOME} />);
  return { log, release: () => { for (const f of pending.splice(0)) f(); }, at: (route: Route) => r.rerender(<Harness route={route} />) };
}
const words = () => screen.queryByTestId("pick-save-words")?.textContent ?? null;
const pick = () => fireEvent.click(screen.getByText("row"));

afterEach(() => { cleanup(); SATELLITE_HOME.set(null); SATELLITE_ASK.set(null); vi.restoreAllMocks(); });

describe("(T1545) pick on the map: the map's own tap finds the stream, its save window opens at once, no card", () => {
  it("the row closes the sheet and the card says to tap; nothing opens until a stream is tapped", () => {
    const { log } = setup();
    expect(words()).toBeNull();
    pick();
    expect([log, words(), PICK_SAVE.waiting()]).toEqual([["sheet closed"], PICK_SAVE_WORDS.hint, true]);
  });
  it("not picking: the map's tap is not taken (a plain tap opens its card as before)", () => {
    setup();
    expect([PICK_SAVE.waiting(), PICK_SAVE.tap(2, AT)]).toEqual([false, false]);
  });
  it("a named water's tap: its window is asked for on the Map tab; the route is untouched (no card)", async () => {
    const { log } = setup();
    pick();
    await tap(2);
    expect([log, words(), PICK_SAVE.waiting(), SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed", "open gnis:2 map"], null, false, true]);
  });
  it("(T1922) a stream outside B.C., named or not: nothing opens and the wait goes on", async () => {
    const { log } = setup();
    pick();
    await tap(13);
    expect([log, PICK_SAVE.waiting()]).toEqual([["sheet closed"], true]);
    await tap(2);
    expect(log).toEqual(["sheet closed", "open gnis:2 map"]);
  });
  it("an unnamed stream's tap: its own page opens on the Map by the same tap, and the window is asked for under its place", async () => {
    const { log } = setup();
    pick();
    await tap(9);
    // no card of the tap's own is opened here: the one opener opens the page on its Map; the ask is the durable place, never a section id
    expect([log, words(), SATELLITE_ASK.take("place:777:1500")]).toEqual([["sheet closed", `tap 9 map ${JSON.stringify(AT)}`], null, true]);
  });
  it("an unnamed stream's page that did not open: the ask goes", async () => {
    setup({ opened: false });
    pick();
    await tap(9);
    expect(SATELLITE_ASK.take("place:777:1500")).toBe(false);
  });
  it("an unnamed stream the release has no place for: nothing opens, the wait is over", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { log } = setup();
    pick();
    await tap(5);
    expect([words(), log.filter((l) => l.startsWith("tap"))]).toEqual([null, []]);
  });
  it("a tap with no point (the map gave none): the wait goes on, nothing opens", async () => {
    setup();
    pick();
    await tap(9, null);
    expect(words()).toBe(PICK_SAVE_WORDS.hint);
    await tap(2);
    expect(SATELLITE_ASK.take("gnis:2")).toBe(true);
  });
  it("a double tap saves once", async () => {
    const { log } = setup();
    pick();
    await act(async () => { PICK_SAVE.tap(2, AT); PICK_SAVE.tap(2, AT); await new Promise((r) => setTimeout(r, 0)); });
    expect(log).toEqual(["sheet closed", "open gnis:2 map"]);
  });
  it("another water tapped while on a water's Map view is that water's window; the first one is not saved", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    at(frame("gnis:3", 3, "map"));
    pick();
    await tap(2);
    expect([log, went, SATELLITE_ASK.take("gnis:2"), SATELLITE_ASK.take("gnis:3")]).toEqual([["sheet closed", "open gnis:2 map"], [], true, false]);
  });
  it("a tap on the water whose own Map view is in front opens its window at once, with no open", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    at(frame("gnis:2", 2, "map"));
    SATELLITE_HOME.set({ name: "Cheekye River", item: "gnis:2", open: () => went.push("place"), window: () => went.push("window") });
    pick();
    await tap(2);
    expect([log, went, SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed"], ["window"], false]);
  });
  it("an unnamed reach whose own Map view is in front: a tap on its own line opens its window at once, with no open", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    at(frame(null, 9, "map"));
    SATELLITE_HOME.set({ name: "Unnamed stream · Region 2", item: "place:777:1500", open: () => went.push("place"), window: () => went.push("window") });
    pick();
    await tap(9);
    expect([log, went, SATELLITE_ASK.take("place:777:1500")]).toEqual([["sheet closed"], ["window"], false]);
  });
  it("another unnamed reach in front: a tap on this reach asks and opens its page (never the other's window)", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    at(frame(null, 8, "map"));
    SATELLITE_HOME.set({ name: "Unnamed stream · Region 2", item: "place:777:9999", open: () => went.push("place"), window: () => went.push("window") });
    pick();
    await tap(9);
    expect([log, went, SATELLITE_ASK.take("place:777:1500")]).toEqual([["sheet closed", `tap 9 map ${JSON.stringify(AT)}`], [], true]);
  });
  it("Cancel stops the wait: a later tap is not taken", async () => {
    setup();
    pick();
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect([words(), PICK_SAVE.waiting(), PICK_SAVE.tap(2, AT)]).toEqual([null, false, false]);
    expect(SATELLITE_ASK.take("gnis:2")).toBe(false);
  });
  it("an answer that comes back after Cancel is dropped: no window", async () => {
    const { release } = setup({ held: true });
    pick();
    act(() => { PICK_SAVE.tap(9, AT); });
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect([words(), SATELLITE_ASK.take("place:777:1500")]).toEqual([null, false]);
  });
  it("the ask never outlives an open that did not happen or failed, and goes on Cancel and on a new pick", async () => {
    const a = setup({ opened: false });
    pick(); await tap(9);   // an unnamed reach's open waits on a lookup: it can be overtaken
    expect([a.log.at(-1), SATELLITE_ASK.take("place:777:1500")]).toEqual([`tap 9 map ${JSON.stringify(AT)}`, false]);
    cleanup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ opened: "throws" });
    pick(); await tap(2);
    expect(SATELLITE_ASK.take("gnis:2")).toBe(false);
    SATELLITE_ASK.set("gnis:9");
    pick();
    expect(SATELLITE_ASK.take("gnis:9")).toBe(false);
    SATELLITE_ASK.set("gnis:9");
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect(SATELLITE_ASK.take("gnis:9")).toBe(false);
  });
  it("another place (a tab) or the app going to the background stops the wait", () => {
    const { at } = setup();
    pick();
    at({ ...HOME, tab: "conditions" } as Route);
    expect(words()).toBeNull();
    at(HOME);
    let said: ((s: string) => void) | null = null;
    vi.spyOn(AppState, "addEventListener").mockImplementation(((_e: string, f: (s: string) => void) => {
      said = f; return { remove: () => {} };
    }) as never);
    pick();
    expect(words()).toBe(PICK_SAVE_WORDS.hint);
    act(() => { said!("background"); });
    expect(words()).toBeNull();
  });
  it("the place: a browse tab, or the water frame in front and its view", () => {
    expect([placeKey(HOME), placeKey({ ...HOME, tab: "conditions" } as Route), placeKey(frame("gnis:3", 3, "map")), placeKey(frame("gnis:3", 3, "regs"))])
      .toEqual([`browse:${HOME.tab}::`, "browse:conditions::", "water:gnis:3:map:", "water:gnis:3:regs:"]);
  });
});
