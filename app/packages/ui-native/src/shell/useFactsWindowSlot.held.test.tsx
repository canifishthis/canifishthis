/**
 * (T1565, found in the T1386 phone proof) A HELD MAP IS NEVER A WINDOW. On a water's Facts tab the map slot is a hole onto the kept
 * browse map (T1506); with the map paused that browse map would show the FULL paused card, cut by the Facts content over it (only the
 * title and the first line showed). A held slot asks for no window, so the card draws its own small map, whose paused card is the
 * compact one (title only, T1537) that fits it. Not held: the slot asks as before.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { mapGuardView } from "@app/core";
import { MapGuardContext } from "@app/map";
import { factsWindowStore, type FactsWindowStore } from "./factsWindow";
import { useFactsWindowSlot, type FactsWindowAsk } from "./useFactsWindowSlot";

afterEach(cleanup);
const ASK = { key: "k", box: [0, 0, 1, 1], maxZoom: 12, room: null, info: null } as unknown as FactsWindowAsk;
const seen: { on: boolean | null } = { on: null };
function Slot({ store }: { store: FactsWindowStore }) { seen.on = useFactsWindowSlot(store, ASK, 200).on; return null; }
const at = (a: Parameters<typeof mapGuardView>[0]) => {
  const store = factsWindowStore();
  render(<MapGuardContext.Provider value={{ view: mapGuardView(a), settled: true, drew: () => {} }}><Slot store={store} /></MapGuardContext.Provider>);
  return seen.on;
};

describe("(T1565) the Facts map slot and a held map", () => {
  it("step 3 and step 2 (no map here): no window", () => {
    expect(at({ step: 3, admitted: true })).toBe(false);
    cleanup();
    expect(at({ step: 2, admitted: false })).toBe(false);
  });
  it("not held: the window is asked for", () => {
    for (const a of [null, { step: 0 as const, admitted: true }, { step: 2 as const, admitted: true }]) {
      expect(at(a)).toBe(true);
      cleanup();
    }
  });
});
