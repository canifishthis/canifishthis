/**
 * (T1540, owner 2026-12-12 "B: pick on the map") A PHONE'S PICK OF A WATER TO SAVE (`./usePickSave.native.tsx`, imported by its
 * own name, its phone halves too: the tests run as the web). The row closes the sheet and the map waits; a tap on a stream with
 * no name says so and the wait goes on; a tap on a named water opens its save window (the open water's at once on its Map view,
 * else its Map tab with the window asked for); Cancel, Back, another place or the background stops; (#854 review) a double tap
 * opens once, a late answer is dropped, and the ask never outlives an open that did not happen.
 */
import { PICK_SAVE_WORDS } from "@app/core/corridor-save";
import { HOME, type Route } from "@app/ui";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AppState } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LIGHT } from "../theme";
import { PICK_SAVE } from "./pickWait.native";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import { pickPlace, usePickSave } from "./usePickSave.native";

vi.mock("./pickWait", () => import("./pickWait.native"));
vi.mock("./PickSave", () => import("./PickSave.native"));

type W = { item: string; name: string; kind: string } | null;
const WATERS: Record<number, W> = {
  1: null, 2: { item: "gnis:2", name: "Cheekye River", kind: "stream" }, 3: { item: "gnis:3", name: "Mashiter Creek", kind: "stream" },
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const waterRoute = (item: string, view: "map" | "regs"): Route =>
  ({ mode: "water", from: HOME, stack: [{ item, part: null, tapSid: null, at: null, view }] }) as unknown as Route;

/** `held`: answers that wait for the test to let them go (`release`), to tap again while one is being read */
function setup({ opened = true as boolean | "throws", held = false } = {}) {
  const log: string[] = [];
  const pending: (() => void)[] = [];
  const source = { waterFor: (sid: number) => new Promise<W>((res) => {
    const go = () => res(WATERS[sid] ?? null);
    if (held) pending.push(go); else go();
  }) } as never;
  const opener = { item: async (item: string, view?: string) => {
    log.push(`open ${item} ${view}`);
    if (opened === "throws") throw new Error("open failed");
    return opened;
  } } as never;
  function Harness({ route }: { route: Route }) {
    const p = usePickSave({ source, opener, closeSheet: () => log.push("sheet closed"), palette: LIGHT, bottom: 0, route });
    return <>{p.onPick && <button onClick={p.onPick}>row</button>}{p.card}</>;
  }
  const r = render(<Harness route={HOME} />);
  return { log, release: () => { for (const f of pending.splice(0)) f(); }, at: (route: Route) => r.rerender(<Harness route={route} />) };
}
const words = () => screen.queryByTestId("pick-save-words")?.textContent ?? null;
const pick = () => fireEvent.click(screen.getByText("row"));
const tap = (sid: number) => act(() => { PICK_SAVE.tap(sid); });

afterEach(() => { cleanup(); SATELLITE_HOME.set(null); SATELLITE_ASK.set(null); vi.restoreAllMocks(); });

describe("(T1540) pick a water on the map to save it", () => {
  it("the row closes the sheet and the map waits; an unnamed stream says so; a named water's Map tab opens with its window asked", async () => {
    const { log } = setup();
    expect([PICK_SAVE.waiting(), words()]).toEqual([false, null]);
    pick();
    expect([log, PICK_SAVE.waiting(), words()]).toEqual([["sheet closed"], true, PICK_SAVE_WORDS.hint]);
    tap(1); await settle();
    expect([PICK_SAVE.waiting(), words()]).toEqual([true, PICK_SAVE_WORDS.noName]);
    tap(2); await settle();
    expect([log, PICK_SAVE.waiting(), words(), SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed", "open gnis:2 map"], false, null, true]);
  });
  it("the open water picked on its own Map view: its window opens at once, nothing else opens", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    at(waterRoute("gnis:3", "map"));
    pick(); tap(3); await settle();
    expect([log, went, SATELLITE_ASK.take("gnis:3")]).toEqual([["sheet closed"], ["window"], false]);
  });
  it("(review 5) the open water's map not in front (the browse map over it, or its Rules view): its Map tab opens, no window on a hidden map", async () => {
    const { log } = setup();
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    pick(); tap(3); await settle();
    expect([log, went, SATELLITE_ASK.take("gnis:3")]).toEqual([["sheet closed", "open gnis:3 map"], [], true]);
  });
  it("Cancel stops the wait: a tap after it is not taken", () => {
    setup();
    pick();
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect([PICK_SAVE.waiting(), words(), PICK_SAVE.tap(2)]).toEqual([false, null, false]);
  });
  it("(review 1) a double tap opens once; a tap on no name after a named one never brings the card back", async () => {
    const { log, release } = setup({ held: true });
    pick();
    tap(2); tap(2); tap(1);
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect([log, PICK_SAVE.waiting(), words()]).toEqual([["sheet closed", "open gnis:2 map"], false, null]);
  });
  it("(review 1) an answer that comes back after Cancel is dropped: nothing opens", async () => {
    const { log, release } = setup({ held: true });
    pick(); tap(2);
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect([log, words(), SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed"], null, false]);
  });
  it("(review 3) the ask goes when the open did not happen or failed, on Cancel, and on a new pick", async () => {
    setup({ opened: false });
    pick(); tap(2); await settle();
    expect(SATELLITE_ASK.take("gnis:2")).toBe(false);
    cleanup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ opened: "throws" });
    pick(); tap(2); await settle();
    expect(SATELLITE_ASK.take("gnis:2")).toBe(false);
    SATELLITE_ASK.set("gnis:9");
    pick();
    expect(SATELLITE_ASK.take("gnis:9")).toBe(false);
    SATELLITE_ASK.set("gnis:9");
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect(SATELLITE_ASK.take("gnis:9")).toBe(false);
  });
  it("(review 4) another place (a tab, a water) or the app going to the background stops the wait", () => {
    const { at } = setup();
    pick();
    at({ ...HOME, tab: "conditions" } as Route);
    expect([PICK_SAVE.waiting(), words()]).toEqual([false, null]);
    at(HOME);
    let said: ((s: string) => void) | null = null;
    vi.spyOn(AppState, "addEventListener").mockImplementation(((_e: string, f: (s: string) => void) => {
      said = f; return { remove: () => {} };
    }) as never);
    pick();
    expect(PICK_SAVE.waiting()).toBe(true);
    act(() => { said!("background"); });
    expect([PICK_SAVE.waiting(), words()]).toEqual([false, null]);
  });
  it("(review 4) the place: a browse tab, or the water frame in front and its view", () => {
    expect([pickPlace(HOME), pickPlace({ ...HOME, tab: "conditions" } as Route), pickPlace(waterRoute("gnis:3", "map")),
            pickPlace(waterRoute("gnis:3", "regs"))])
      .toEqual([`browse:${HOME.tab}::`, "browse:conditions::", "water:gnis:3:map:", "water:gnis:3:regs:"]);
  });
});
