/**
 * (T1540, owner 2026-12-12 "B: pick on the map") A PHONE'S PICK OF A WATER TO SAVE (`./usePickSave.native.tsx`, imported by its
 * own name, its phone halves too: the tests run as the web). The row closes the sheet and the map waits; a tap on a stream with
 * no name says so and the wait goes on; a tap on a named water opens its save window (the open water's at once, another's Map
 * tab with the window asked for); Cancel stops; nothing waits after.
 */
import { PICK_SAVE_WORDS } from "@app/core/corridor-save";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LIGHT } from "../theme";
import { PICK_SAVE } from "./pickWait.native";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import { usePickSave } from "./usePickSave.native";

vi.mock("./pickWait", () => import("./pickWait.native"));
vi.mock("./PickSave", () => import("./PickSave.native"));

const WATERS: Record<number, { item: string; name: string; kind: string } | null> = {
  1: null, 2: { item: "gnis:2", name: "Cheekye River", kind: "stream" }, 3: { item: "gnis:3", name: "Mashiter Creek", kind: "stream" },
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function setup() {
  const log: string[] = [];
  const source = { waterFor: async (sid: number) => WATERS[sid] ?? null } as never;
  const opener = { item: async (item: string, view?: string) => { log.push(`open ${item} ${view}`); return true; } } as never;
  function Harness() {
    const p = usePickSave({ source, opener, closeSheet: () => log.push("sheet closed"), palette: LIGHT, bottom: 0 });
    return <>{p.onPick && <button onClick={p.onPick}>row</button>}{p.card}</>;
  }
  render(<Harness />);
  return log;
}
const words = () => screen.queryByTestId("pick-save-words")?.textContent ?? null;

afterEach(() => { cleanup(); SATELLITE_HOME.set(null); SATELLITE_ASK.set(null); });

describe("(T1540) pick a water on the map to save it", () => {
  it("the row closes the sheet and the map waits; an unnamed stream says so; a named water's Map tab opens with its window asked", async () => {
    const log = setup();
    expect([PICK_SAVE.waiting(), words()]).toEqual([false, null]);
    fireEvent.click(screen.getByText("row"));
    expect([log, PICK_SAVE.waiting(), words()]).toEqual([["sheet closed"], true, PICK_SAVE_WORDS.hint]);
    act(() => { PICK_SAVE.tap(1); });
    await settle();
    expect([PICK_SAVE.waiting(), words()]).toEqual([true, PICK_SAVE_WORDS.noName]);
    act(() => { PICK_SAVE.tap(2); });
    await settle();
    expect([log, PICK_SAVE.waiting(), words(), SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed", "open gnis:2 map"], false, null, true]);
  });
  it("the open water picked: its window opens at once, nothing else opens", async () => {
    const log = setup();
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    fireEvent.click(screen.getByText("row"));
    act(() => { PICK_SAVE.tap(3); });
    await settle();
    expect([log, went, SATELLITE_ASK.take("gnis:3")]).toEqual([["sheet closed"], ["window"], false]);
  });
  it("Cancel stops the wait: a tap after it is not taken", () => {
    setup();
    fireEvent.click(screen.getByText("row"));
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect([PICK_SAVE.waiting(), words(), PICK_SAVE.tap(2)]).toEqual([false, null, false]);
  });
});
