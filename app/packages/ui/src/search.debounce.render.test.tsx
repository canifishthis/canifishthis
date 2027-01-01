/**
 * (T247, T368: these stubs answer an empty search index, and each search then asks the source for its pointers — which is
 * what is counted. There is no fallback search any more: an index that cannot be read fails the search.)
 * OWNER DECISION 2026-10-20: search's substring scan (~5 ms p95 on the laptop, A5 in tools/release-perf.test.ts) is
 * accepted PROVIDED the box is debounced so it does not query on every keystroke. This pins that: a burst of typing
 * issues ONE search, after the pause.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, waitFor } from "@testing-library/react";
import type { WaterSource } from "@app/data";
import { SEARCH_DEBOUNCE_MS, useSearch } from "./hooks";
import { NO_PICK, resultGroups, useSearchSession } from "./search";

const stub = () => {
  const searchNames = vi.fn(async (_q: string, _limit: number) => []);
  const searchIndex = vi.fn(async () => ({ waters: [], aliases: [], places: [] }));
  return { source: { searchIndex, searchPointers: searchNames } as unknown as WaterSource, searchNames, searchIndex };
};

function Probe({ source, q }: { source: WaterSource; q: string }) {
  const r = useSearch(source, q);
  return <p>{r.state}</p>;
}

/** Type `word` a letter at a time, `gapMs` apart — every gap shorter than the debounce. */
async function type(rerender: (ui: React.ReactElement) => void, source: WaterSource, word: string, gapMs: number) {
  for (let i = 1; i <= word.length; i++) {
    await act(async () => { rerender(<Probe source={source} q={word.slice(0, i)} />); });
    await act(async () => { vi.advanceTimersByTime(gapMs); });
  }
}
const pause = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); for (let i = 0; i < 8; i++) await Promise.resolve(); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("useSearch is debounced (owner decisions 2026-10-20, 2026-12-31)", () => {
  it("the delay is 100 ms", () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(100);
  });

  it("eight rapid keystrokes issue exactly one search, for the whole word, after the pause", async () => {
    const { source, searchNames, searchIndex } = stub();
    const { rerender } = render(<Probe source={source} q="" />);
    await type(rerender, source, "chilliwa", 80);
    expect(searchNames).toHaveBeenCalledTimes(0);
    await pause(SEARCH_DEBOUNCE_MS);
    expect(searchNames.mock.calls).toEqual([["chilliwa", 3]]);    // the pointers, POINTER_LIMIT
    expect(searchIndex).toHaveBeenCalledTimes(1);
  });

  it("a pause just short of the delay sends nothing; the full delay sends one; a second burst sends one more", async () => {
    const { source, searchNames } = stub();
    const { rerender } = render(<Probe source={source} q="" />);
    await type(rerender, source, "fra", 0);
    await pause(SEARCH_DEBOUNCE_MS - 1);
    expect(searchNames).toHaveBeenCalledTimes(0);
    await pause(1);
    expect(searchNames.mock.calls).toEqual([["fra", 3]]);
    await type(rerender, source, "fraser", 50);
    await pause(SEARCH_DEBOUNCE_MS);
    expect(searchNames.mock.calls).toEqual([["fra", 3], ["fraser", 3]]);
  });
});

describe("letters typed while the index is still built", () => {
  it("only the newest search is worked out once it is there", async () => {
    const { source, searchNames } = stub();
    let ready = () => {};
    (source as { searchIndex: unknown }).searchIndex = () => new Promise((f) => { ready = () => f({ waters: [], aliases: [], places: [] }); });
    const { rerender } = render(<Probe source={source} q="" />);
    await type(rerender, source, "chilli", 150);
    await pause(SEARCH_DEBOUNCE_MS);
    expect(searchNames).toHaveBeenCalledTimes(0);
    vi.useRealTimers();
    await act(async () => { ready(); });
    await waitFor(() => expect(searchNames.mock.calls).toEqual([["chilli", 3]]));
  });
});

describe("(T1981) every water found is listed", () => {
  it("118 waters in one unit are 118 rows, and the number over them says so", async () => {
    const waters = Array.from({ length: 118 }, (_, i) => (
      { item: `gnis:${i}`, name: `Lake ${i}`, kind: "lake", pieces: 1, size: 1, areaHa: 1, near: null, nearKm: null, regions: ["8"], mus: ["8-10"] }));
    const source = { searchIndex: async () => ({ waters, aliases: [], places: [] }), searchPointers: async () => [] } as unknown as WaterSource;
    let heads: unknown = null;
    function Heads() {
      const r = useSearch(source, "8-10", undefined, 0);
      heads = r.value ? resultGroups(r.value).map((g) => (g.kind === "waters" ? [g.title, g.waters.length] : g.kind)) : null;
      return null;
    }
    vi.useRealTimers();
    render(<Heads />);
    await waitFor(() => expect(heads).toEqual([["118 waters in MU 8-10", 118]]));
  });
});

describe("search opened", () => {
  it("reads the release's names once, for the index, the shared names and the towns of a typed point; a letter typed changes nothing drawn", async () => {
    vi.useRealTimers();
    const searchIndex = vi.fn(async () => ({ waters: [], aliases: [], places: [] }));
    const source = { searchIndex, itemPoints: async () => new Map(), searchPointers: async () => [] } as unknown as WaterSource;
    const h = renderHook((p: { q: string }) => useSearchSession(source, { q: p.q, pick: NO_PICK }, true), { initialProps: { q: "elk" } });
    await waitFor(() => expect(h.result.current.none).toBe(true));
    expect(searchIndex).toHaveBeenCalledTimes(1);
    h.rerender({ q: "elk r" });
    const typing = h.result.current;
    h.rerender({ q: "elk ri" });
    expect(h.result.current).toBe(typing);
  });
});
