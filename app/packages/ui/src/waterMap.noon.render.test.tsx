/**
 * (T2125, the owner's words "Open today until noon") The row of a part the book closes from noon: of today, and (T2144) of another picked day, only where every piece of the
 * row is so, and never where an answer is not known. The Little Slocan's own rule on the fixture (noon to midnight, July 15 to August 31).
 * MUTATION: `isToday` dropped or always true; `every` -> some; the noon flag not handed to `partAnswers`; `partOpenBut` never asking for a noon rule.
 */
import { createElement as h, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { pickSalmon, type SalmonFacts, type StatusIndex } from "@app/core";
import { openRegsFixture } from "@app/data/release/node";
import { InSeasonContext, type InSeasonNow } from "./inseason";
import { loadRegsStore } from "./regs";
import { partOpenBut, usePartAnswers, type WaterMapVM } from "./waterMap";

const SLOCAN = "gnis:10895", FRASER = "gnis:39325";
const loader = openRegsFixture(), AUG = new Date(2027, 7, 7, 12);
const salmon = () => pickSalmon({ handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: { "2": { asof: "2027-08-07" } }, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }], chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts,
  { at: "2020-01-01T00:00:00Z" } as never);
const SEASON = { matched: [], unmatched: [], ended: [], release: null, data: { feed: { rows: [], removed: [], fetchedAt: AUG.toISOString() }, links: { notices: {} } } } as unknown as InSeasonNow;

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: AUG }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("what the book says of a part: closed from noon in August, not in June; a closure by the clock at other hours is not noon", async () => {
  const store = await loadRegsStore(loader), noon = async (item: string, p: number, d: Date) => (await partOpenBut(store, item, p, d)).noon;
  expect([await noon(SLOCAN, 0, AUG), await noon(SLOCAN, 0, new Date(2027, 5, 7, 12)), await noon(FRASER, 2, AUG)]).toEqual([true, false, false]);
});

it("the row says it today, and (T2144) on another picked day without \"today\", and not where one of its pieces stays open", async () => {
  const store = await loadRegsStore(loader), index = { profiles: 0, codeOn: () => "base", profileOf: () => null, access: null } as unknown as StatusIndex;   // every stretch open all year
  const nav = await store.navRows((await store.itemOrd(SLOCAN))!), sids = nav.sections.filter((s) => s.partIx === 0).map((s) => s.sid);
  const app = { salmon: async () => salmon(), regionsOf: async () => [] } as never;
  const word = async (day: Date, pieces: number[]) => {
    const vm = { list: { open: true, rows: [{ item: SLOCAN, ix: 0 }] }, partPieces: [pieces], partSids: [sids] } as unknown as WaterMapVM;
    const status = { index, day };
    const { result } = renderHook(() => usePartAnswers(app, store, vm, status, SLOCAN, []),
      { wrapper: ({ children }: { children: ReactNode }) => h(InSeasonContext.Provider, { value: SEASON }, children) });
    await waitFor(() => expect(result.current).not.toBeNull());
    return result.current![0]![0]?.word;
  };
  expect([await word(AUG, [0]), await word(new Date(2027, 7, 8, 12), [0]), await word(AUG, [0, 1])]).toEqual(["Open today until noon", "Open until noon", "Open"]);
});
