/**
 * (T1540, T1545) A PHONE'S PICK OF A WATER TO SAVE (`./usePickSave.native.tsx`, imported by its own name, its phone halves too:
 * the tests run as the web). The row closes the sheet and the map waits for a tap; the tap is the PLAIN tap (nothing is diverted:
 * the route is what opens the card, named water or unnamed section); the card in front then offers its save. A named water's
 * window is asked for on its Map tab (or opens at once on its own Map view); an unnamed section's opens on the browse map, keyed
 * by the section. Cancel, Back, another card or place, or the background stops; a late answer is dropped.
 */
import { PICK_SAVE_WORDS, SATELLITE_HOME_WORDS } from "@app/core/corridor-save";
import { HOME, placeKey, type Route } from "@app/ui";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AppState } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LIGHT } from "../theme";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import { usePickSave } from "./usePickSave.native";

vi.mock("./PickSave", () => import("./PickSave.native"));
const given: (unknown | null)[] = [];
vi.mock("./useCorridorSave", () => ({
  useCorridorSave: (w: unknown) => { given.push(w); return { rail: null, panel: w ? <i>WINDOW</i> : null, stretch: null, frame: null, lit: null, tap: () => false }; },
}));

const NAMES: Record<number, string> = { 2: "Cheekye River", 3: "Mashiter Creek" };
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const frame = (item: string | null, tapSid: number | null, view: "map" | "regs" = "regs", at = { lat: 49.7, lon: -123.1 }) =>
  ({ mode: "water", from: HOME, stack: [{ item, part: null, tapSid, at, view }] }) as unknown as Route;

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
  const opener = { item: async (item: string, view?: string) => {
    log.push(`open ${item} ${view}`);
    if (opened === "throws") throw new Error("open failed");
    return opened;
  } } as never;
  function Harness({ route }: { route: Route }) {
    const p = usePickSave({ source, opener, back: () => log.push("back"), closeSheet: () => log.push("sheet closed"), palette: LIGHT, bottom: 0,
                            route, tiles: { atlas: "a", basemap: "b" } as never, unnamedName: async (sid) => (sid === 9 ? "Unnamed stream · Region 2" : null),
                            reachOf: async (sid) => (sid === 9 ? { place: { blk: 777, m: 1500 }, spanM: 3000 } : null) });
    return <>{p.onPick && <button onClick={p.onPick}>row</button>}{p.card}{p.panel}<i data-testid="map">{p.map ? p.map.key : ""}</i></>;
  }
  const r = render(<Harness route={HOME} />);
  return { log, release: () => { for (const f of pending.splice(0)) f(); }, at: (route: Route) => r.rerender(<Harness route={route} />) };
}
const words = () => screen.queryByTestId("pick-save-words")?.textContent ?? null;
const offer = () => screen.queryByTestId("pick-save-offer");
const pick = () => fireEvent.click(screen.getByText("row"));

afterEach(() => { cleanup(); given.length = 0; SATELLITE_HOME.set(null); SATELLITE_ASK.set(null); vi.restoreAllMocks(); });

describe("(T1545) pick on the map: the plain tap opens the card, the card offers the save", () => {
  it("the row closes the sheet and the card says to tap; nothing is offered until a card opens", () => {
    const { log } = setup();
    expect(words()).toBeNull();
    pick();
    expect([log, words(), offer()]).toEqual([["sheet closed"], PICK_SAVE_WORDS.hint, null]);
  });
  it("a named water's card opens (the plain tap's route): its name is offered; Save asks for its window on the Map tab", async () => {
    const { log, at } = setup();
    pick();
    at(frame("gnis:2", 2)); await settle();
    expect([words(), offer()?.textContent]).toEqual([null, expect.stringContaining(SATELLITE_HOME_WORDS.layers("Cheekye River"))]);
    fireEvent.click(offer()!); await settle();
    expect([log, offer(), SATELLITE_ASK.take("gnis:2")]).toEqual([["sheet closed", "open gnis:2 map"], null, true]);
  });
  it("an unnamed stream's card opens: the place's name is offered, and Save starts a window keyed to the section", async () => {
    const { log, at } = setup();
    pick();
    at(frame(null, 9)); await settle();
    expect(offer()?.textContent).toContain(SATELLITE_HOME_WORDS.layers("Unnamed stream · Region 2"));
    fireEvent.click(offer()!); await settle();
    // the card closes (Back), then the window is asked for under the section's key, over the browse map
    expect([log, offer(), SATELLITE_ASK.take("place:777:1500")]).toEqual([["sheet closed", "back"], null, true]);
    expect(given.at(-1)).toMatchObject({ item: "place:777:1500", name: "Unnamed stream · Region 2", kind: "stream", sections: [9], selected: [9], partSids: [[9]], tight: true });
    // the stored item is the durable place, never a section id (AGENTS rule 5)
    expect(JSON.stringify((given.at(-1) as { item: string }).item)).not.toMatch(/\b9\b|reach/);
    // the box reads the section's own length (3 km) round the tap, not a fixed hand box
    const [w, s, e, n] = (given.at(-1) as { box: number[] }).box as [number, number, number, number];
    expect([Math.round((n - s) * 110540 / 2), Math.round((e - w) * 111320 * Math.cos(49.7 * Math.PI / 180) / 2)]).toEqual([3000, 3000]);
    expect(screen.getByTestId("map").textContent).toBe("place:777:1500");
    expect(screen.getByText("WINDOW")).toBeTruthy();
  });
  it("an unnamed stream with no place name is offered under the plain word", async () => {
    const { at } = setup();
    pick();
    at(frame(null, 5)); await settle();
    expect(offer()?.textContent).toContain(SATELLITE_HOME_WORDS.layers(PICK_SAVE_WORDS.unnamed));
  });
  it("another water's card opened while on a water's Map view is that water's offer; the first one is not offered back", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    at(frame("gnis:3", 3, "map"));
    pick();
    at(frame("gnis:2", 2, "regs")); await settle();
    // another water's card opened over it: the offer is that water's
    expect(offer()?.textContent).toContain("Cheekye River");
    at(frame("gnis:3", 3, "map")); await settle();   // back on the first: its card is not the one offered
    expect([log, went]).toEqual([["sheet closed"], []]);
  });
  it("Save on a card whose water's Map view is in front opens the window at once", async () => {
    const { log, at } = setup();
    const went: string[] = [];
    pick();
    at(frame("gnis:3", 3, "regs")); await settle();
    SATELLITE_HOME.set({ name: "Mashiter Creek", item: "gnis:3", open: () => went.push("place"), window: () => went.push("window") });
    at(frame("gnis:3", 3, "map"));   // the same water: a view change keeps the offer
    fireEvent.click(offer()!); await settle();
    expect([log, went, SATELLITE_ASK.take("gnis:3")]).toEqual([["sheet closed"], ["window"], false]);
  });
  it("Cancel stops the wait and the offer", async () => {
    const { at } = setup();
    pick();
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect(words()).toBeNull();
    pick();
    at(frame("gnis:2", 2)); await settle();
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    expect([offer(), words(), SATELLITE_ASK.take("gnis:2")]).toEqual([null, null, false]);
  });
  it("an answer that comes back after Cancel is dropped: no offer", async () => {
    const { at, release } = setup({ held: true });
    pick();
    at(frame("gnis:2", 2));
    fireEvent.click(screen.getByTestId("pick-save-cancel"));
    await act(async () => { release(); await new Promise((r) => setTimeout(r, 0)); });
    expect([offer(), words()]).toEqual([null, null]);
  });
  it("the offer is the card's: another card, or leaving the water, stops it", async () => {
    const { at } = setup();
    pick();
    at(frame("gnis:2", 2)); await settle();
    expect(offer()).not.toBeNull();
    at(frame("gnis:3", 3)); await settle();
    expect(offer()).toBeNull();
    pick();
    at(frame(null, 9)); await settle();
    expect(offer()).not.toBeNull();
    at(HOME); await settle();   // Back to the map
    expect([offer(), words()]).toEqual([null, null]);
  });
  it("the ask never outlives an open that did not happen or failed, and goes on Cancel and on a new pick", async () => {
    const a = setup({ opened: false });
    pick(); a.at(frame("gnis:2", 2)); await settle(); fireEvent.click(offer()!); await settle();
    expect(SATELLITE_ASK.take("gnis:2")).toBe(false);
    cleanup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const b = setup({ opened: "throws" });
    pick(); b.at(frame("gnis:2", 2)); await settle(); fireEvent.click(offer()!); await settle();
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
