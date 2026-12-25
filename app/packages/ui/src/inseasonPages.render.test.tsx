/**
 * WHICH IN-SEASON NOTICES A REGULATIONS PAGE SHOWS: every one on the whole water, and of the others only those that touch
 * the page's own part, also when both kinds stand on one water.
 * MUTATION: `useInSeasonPage` `partIx === null` -> `true` (no notice on any Regulations page); `useCoversState`
 * `here.some(…)` -> `here.every(…)` (a whole-water notice stops the other's sections being read: another stretch's closure
 * shows here).
 */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { INSEASON_LINKS_FORMAT } from "@app/core";
import { InSeasonContext, noticeParts, useInSeasonCovers, useInSeasonPage, type InSeasonOnPage } from "./inseason";

afterEach(cleanup);

// an invented water of two parts, sections 1-2 and 3-4, on stream 7; a notice on section 1 alone and one on all of it
const WATER = { id: "test:water", ord: 5 };
const store = { navRows: async () => ({ sections: [1, 2, 3, 4].map((sid) => ({ sid, partIx: sid < 3 ? 0 : 1 })) }),
                statics: async () => ({ ends: { a: ["A"], b: ["B"] } }) } as never;
const lines = { hasLines: async () => true, sectionLine: async (sid: number) => ({ blk: 7, from: (sid - 1) * 100, to: sid * 100 }) };
const row = (id: string) => ({ id, region: "2", water: "W", effective: "", from: null, to: null, change: `No fishing (${id})` });
const data = {
  feed: { format: "inseason-feed/1" as const, fetchedAt: "x", source: "s", removed: [], rows: [row("section 1"), row("whole water")] },
  links: { format: INSEASON_LINKS_FORMAT, notices: {
    "section 1": { waters: { [WATER.id]: { runs: [[7, 0, 90]] as const, ends: [["a", "b"]] as const } } },
    "whole water": { waters: { [WATER.id]: { all: true as const } } } } },
};
function Page({ part, out }: { part: number; out: { notices?: readonly InSeasonOnPage[] } }) {
  out.notices = useInSeasonCovers(store, lines, useInSeasonPage(WATER, part, null), null);
  return null;
}

it.each([[0, ["section 1", "whole water"]], [1, ["whole water"]]] as const)("part %i's page shows %j", async (part, want) => {
  const out: { notices?: readonly InSeasonOnPage[] } = {};
  render(<InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], release: "r", data }}><Page part={part} out={out} /></InSeasonContext.Provider>);
  await waitFor(() => expect(out.notices!.map((n) => n.change.id)).toEqual(want));
  expect(out.notices!.map((n) => n.cover.failure)).toEqual(want.map(() => null));
});

it("(T1698) the parts a notice covers: its own; null for the whole water, for ranges on every part and for one it cannot place", async () => {
  const own = { ...(store as object), itemOrd: async () => WATER.ord,
                parts: async () => [0, 1].map((partIx) => ({ partIx, akey: 1, tidal: false })) } as never;
  const at = (runs: readonly (readonly [number, number, number])[]) => ({ ...row("x"), waters: { [WATER.id]: { runs } } }) as never;
  const whole = { ...row("x"), waters: { [WATER.id]: { all: true } } } as never;
  expect(await Promise.all([at([[7, 0, 90]]), at([[7, 210, 390]]), whole, at([[7, 50, 350]]), at([[9, 0, 90]]), undefined]
    .map((c) => noticeParts(own, lines, c, WATER.id)))).toEqual([[0], [1], null, null, null, null]);
  // (T1922) part 0 outside B.C.: a notice over both parts covers the whole of the water here
  const border = { ...(own as object), parts: async () => [{ partIx: 0, akey: null, tidal: false }, { partIx: 1, akey: 1, tidal: false }] } as never;
  expect(await noticeParts(border, lines, at([[7, 0, 90]]), WATER.id)).toEqual([]);
  expect(await noticeParts(border, lines, at([[7, 210, 390]]), WATER.id)).toBeNull();
});

it("(T1768) a tidal piece the notice also covers is not the part to open, unless it covers nothing else", async () => {
  // three parts, the lowest one tidal: section 1, section 2, sections 3-4
  const river = { ...(store as object), itemOrd: async () => WATER.ord,
                  navRows: async () => ({ sections: [1, 2, 3, 4].map((sid) => ({ sid, partIx: Math.min(sid - 1, 2) })) }),
                  parts: async () => [0, 1, 2].map((partIx) => ({ partIx, akey: partIx ? 1 : null, tidal: partIx === 0 })) } as never;
  const on = (from: number, to: number) => noticeParts(river, lines, { ...row("x"), waters: { [WATER.id]: { runs: [[7, from, to]] } } } as never, WATER.id);
  expect(await Promise.all([on(0, 190), on(0, 90), on(110, 390)])).toEqual([[1], [0], [1, 2]]);
});
