/**
 * (T1671) A page that asks nothing shows nothing of the water before it: Back from a river to a tidal water drew that river's
 * Salmon card for good, and Back to an unnamed creek kept the last river's place line under its title.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ItemId, WaterSource } from "@app/data";
import type { SalmonFacts } from "@app/core";
import { useSameNameLine } from "./hooks/water";
import { useSalmonCard, type SalmonPage } from "./regs";

afterEach(cleanup);

const FACTS = {
  handles: "", chains: 1, chainOf: () => 0,
  payload: { format: "salmon/1", credit: "DFO", default: 0, regions: {}, verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }], gears: [],
             chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] }], unmapped: [] },
} as unknown as SalmonFacts;

it("from a river to a page that asks no salmon (tidal, outside B.C.): no card in the very next render, nor after", async () => {
  const loader = { salmon: async () => FACTS } as never, store = { navRows: async () => ({ sections: [] }) } as never;
  const river: SalmonPage = { subject: { kind: "part", item: "gnis:1", ord: 1, partIx: 0 } as never };
  const seen: unknown[] = [];
  const h = renderHook((p: { page: SalmonPage | null }) => { const a = useSalmonCard(loader, store, p.page, new Date(2026, 11, 22, 12)); seen.push(a.value); return a; },
                       { initialProps: { page: river as SalmonPage | null } });
  await waitFor(() => expect(h.result.current.value?.headlineStatus).toBe("closed"));
  seen.length = 0;
  h.rerender({ page: null });
  await new Promise((r) => setTimeout(r, 20));
  expect([h.result.current.state, seen.every((v) => v === null)]).toEqual(["loading", true]);
});

it("from a named river to an unnamed creek: no place line", async () => {
  const waters = ["gnis:1", "gnis:2"].map((item, i) => ({ item, name: "Fish Creek", kind: "stream", size: 1, areaHa: 1, pieces: 1, regions: [String(4 + i)], mus: [], near: null }));
  const searchIndex = vi.fn();
  const sameNames = vi.fn(async () => ({ waters, places: [], points: new Map([["gnis:1", [-116, 50]], ["gnis:2", [-120, 51]]]) }));
  const source = { searchIndex, sameNames } as unknown as WaterSource;
  const h = renderHook((p: { item: string | null }) => useSameNameLine(source, p.item as ItemId | null), { initialProps: { item: "gnis:1" as string | null } });
  await waitFor(() => expect(h.result.current.value).toBe("Kootenay"));
  expect(searchIndex).not.toHaveBeenCalled();   // a page that opens never reads search's whole list
  h.rerender({ item: null });
  expect(h.result.current).toEqual({ state: "loading", value: null, error: null });
  h.rerender({ item: "gnis:1" });
  expect([h.result.current.value, sameNames.mock.calls.length]).toEqual(["Kootenay", 1]);   // opened again: at once, nothing read
});
