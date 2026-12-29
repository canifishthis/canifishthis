/**
 * T42 (C) through the water screen itself: outside B.C. (no key) WaterScreen hands RegsScreen no Gear, Methods or
 * Licence slot — not a "not in the app yet" placeholder. The store hooks are replaced by the inputs T09
 * `loadRegsInputs` gives for a handle outside B.C.; the page is built by the real `useRegsPage` (core buildRegsPage).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import type { RegsInputs } from "@app/core";
import { InSeasonContext } from "@app/ui";
import { WaterScreen } from "./WaterScreen";
import { LIGHT } from "./theme";

const OUTSIDE = {
  target: { kind: "section", handle: 2_000_000_000 }, day: { month: 10, day: 10 }, weekday: "Saturday", calendarYear: 2026,
  item: null, partIx: 0, place: null, key: null, s: null, cell: null, frames: null, year: null, ruleset: null,
  // as `loadRegsInputs` builds it outside B.C. (`ruleIndex` over the store, no ruleset): every real index carries byKey
  rules: { get: (rix: number) => ({ rix, missing: true }), has: () => false, size: 0, byKey: () => null }, lics: new Map(), mergedParts: null,
  statics: { exportSpecies: { fish: {}, groups: {} }, fish: [], glossary: { terms: [] } },
} as unknown as RegsInputs;

vi.mock("@app/ui", async (orig) => {
  const ui = await orig<typeof import("@app/ui")>();
  const ready = <T,>(value: T) => ({ state: "ready", value, error: null });
  return {
    ...ui,
    useRegsStore: () => ready({}),
    useRegsTarget: () => ready(OUTSIDE.target),
    useRegulations: () => ready(OUTSIDE),
  };
});

afterEach(cleanup);

describe("<WaterScreen> outside B.C. (T42)", () => {
  it("only the Keep tab: no Gear, Methods or Licence section", async () => {
    const loader = { release: "r-x", manifest: {}, accessTags: async () => null } as unknown as ReleaseLoader;
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={loader}
                        day={new Date(2026, 9, 10, 12)} />);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy());
    expect(screen.getByTestId("keep-outside").textContent).toBe("This part of the water is outside B.C. B.C. rules do not apply here.");
    expect([...screen.getByTestId("regs-content").children].map((e) => e.getAttribute("data-testid"))).toEqual(["keep-tab", "regs-legal", "regs-all-sources"]);
    expect(within(screen.getByRole("tablist", { name: "Section" })).getAllByRole("tab").map((t) => t.textContent))
      .toEqual(["Keep"]);
  });
  it("(T2095) old in-season changes are not said here: they are B.C.'s", async () => {
    const loader = { release: "r-x", manifest: {}, accessTags: async () => null } as unknown as ReleaseLoader;
    const data = { feed: { fetchedAt: "2026-09-01T12:00:00Z", source: "u", rows: [], removed: [] }, links: null } as never;
    render(<InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], release: null, data, pending: false }}>
             <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={loader} day={new Date(2026, 9, 10, 12)} />
           </InSeasonContext.Provider>);
    await waitFor(() => expect(screen.getByTestId("keep-outside")).toBeTruthy());
    expect(screen.queryByTestId("inseason-old")).toBeNull();
  });
  // MUTATION: ask salmon on it -> "Salmon DFO Closed" above "B.C. rules do not apply here" (Moyie River)
  it("(T1671) asks no salmon: no card, no bar, no pending face", async () => {
    const asked: string[] = [];
    const loader = { release: "r-x", manifest: { files: { salmon: { url: "salmon.bin.gz" } } },
                     salmon: async () => { asked.push("salmon"); return null; }, accessTags: async () => null } as unknown as ReleaseLoader;
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={loader}
                        day={new Date(2026, 9, 10, 12)} glance />);
    await waitFor(() => expect(screen.getByTestId("keep-outside")).toBeTruthy());
    expect(["salmon-block", "salmon-card", "salmon-pending", "glance:salmon"].map((t) => screen.queryByTestId(t))).toEqual([null, null, null, null]);
    expect(asked).toEqual([]);
  });
});
