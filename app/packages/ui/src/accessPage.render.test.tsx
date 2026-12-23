/**
 * (T1358, owner 2026-12-01; review) THE PAGE SHOWS THE ROW OF THE ENTRY THE MAP IS DRAWING RIGHT NOW. `useMapEntries` (the
 * map's own hook: `mergeNav` over the live salmon reading) feeds `useAccessNotices`:
 *   - no reading yet (loading, stuck): nothing joins, so the part's own row — never blank (a no-access part must show its tag);
 *   - the reading lands and joins: the joined entry's row, at the moment the map flips;
 *   - the reading fails: nothing joins, the part's row;
 *   - the water's group cannot be read: no join is knowable, the part's row.
 * The stand-in file checks the ORD (not the part index): a lookup by the wrong ord fails the test. On the regs fixture
 * release's Chilliwack (gnis:8634): parts that one run's salmon reading calls alike are one map entry.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { openRegsStore, type RegsStore } from "@app/data/regs";
import { openRegsFixtureWithLines } from "@app/data/release/node";
import type { ItemId } from "@app/data";
import type { AccessTagsFile } from "@app/core";

const reading: { mode: "pending" | "joins" | "fails" } = { mode: "pending" };
vi.mock("./salmonKey", () => ({
  salmonKeyOf: async () => {
    if (reading.mode === "pending") return new Promise(() => {});
    if (reading.mode === "fails") throw new Error("salmon: not loaded");
    return () => "run";
  },
}));
const { useMapEntries } = await import("./waterMap");
const { useAccessNotices } = await import("./regs");

afterEach(cleanup);

const C = "gnis:8634" as ItemId;
const st: RegsStore = await openRegsStore(openRegsFixtureWithLines());
const ORD = (await st.itemOrd(C))!;
const loader = (file: AccessTagsFile) => ({ accessTags: async () => file, paint: async () => { throw new Error("no paint"); },
  access: async () => null, salmon: async () => null, regionsOf: async () => [] }) as never;
/** rows by (ord, pieces): the part's "P<piece>", a joined span's "J<pieces>"; any other ord is a defect */
const file: AccessTagsFile = {
  handles: "", items: "",
  part(ord, pieces) {
    if (ord !== ORD) throw new Error(`stand-in: asked ord ${ord}, not ${ORD}`);
    const t = pieces.length > 1 ? `J${pieces.join(",")}` : `P${pieces[0]}`;
    return { tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: [] }], text: t };
  },
  section: () => ({ tags: [], text: "" }),
};
const subject = (partIx: number) => ({ kind: "part", item: C, ord: ORD, partIx, parts: 4 }) as never;
const drawn = (v: unknown) => (v as { frame?: { text: string } } | null)?.frame?.text ?? "";

// one store stand-in and one loader per test: a hook keys on their identity
const pageStore = { navRows: async () => ({ sections: [] }) as never, partLengths: async () => new Map() };
/** the page of one part as a screen asks it: the map's entries, then the tags */
function page(l: unknown, s: RegsStore | null, partIx: number, seen: string[] = []) {
  const subj = subject(partIx);
  return renderHook(() => {
    const { entries } = useMapEntries(l as never, s, C);
    const a = useAccessNotices(l as never, pageStore, subj, entries);
    seen.push(drawn(a.value));
    return a;
  });
}
const L = loader(file);

describe("the access tags follow what the map joins, and never blank", () => {
  it("the fixture water has a part the salmon can join (the test's premise)", async () => {
    reading.mode = "joins";
    const r = renderHook(() => useMapEntries(L, st, C));
    await waitFor(() => expect([...(r.result.current.entries?.pieces.values() ?? [])].some((p) => p.length > 1)).toBe(true), { timeout: 20_000 });
  });

  it("no reading: the part's own row; the reading lands and joins: the joined row; it fails: the part's row", async () => {
    const l = L;
    reading.mode = "joins";
    const joined = renderHook(() => useMapEntries(l, st, C));
    await waitFor(() => expect(joined.result.current.entries).toBeTruthy(), { timeout: 20_000 });
    const [part, span] = [...joined.result.current.entries!.pieces].find(([, p]) => p.length > 1)!;
    const spanText = `J${span.join(",")}`;
    cleanup();

    // (1) the reading never arrives: the part's own row, and it is there (not blank)
    reading.mode = "pending";
    const stuck = page(l, st, part);
    await waitFor(() => expect(drawn(stuck.result.current.value)).toBe(`P${part}`), { timeout: 20_000 });
    expect(drawn(stuck.result.current.value)).not.toBe("");
    cleanup();
    // (2) it fails: the part's row
    reading.mode = "fails";
    const failed = page(l, st, part);
    await waitFor(() => expect(drawn(failed.result.current.value)).toBe(`P${part}`), { timeout: 20_000 });
    await new Promise((r) => setTimeout(r, 100));
    expect(drawn(failed.result.current.value)).toBe(`P${part}`);
    cleanup();
    // (3) it lands and joins: the joined row, and the row on screen never goes blank on the way
    reading.mode = "joins";
    const seen: string[] = [];
    const lands = page(l, st, part, seen);
    await waitFor(() => expect(drawn(lands.result.current.value)).toBe(spanText), { timeout: 20_000 });
    // once a row was drawn it was never blank again: a join is a refresh of the row, not a gap
    const first = seen.findIndex((t) => t !== "");
    expect(seen.slice(first).every((t) => t !== "")).toBe(true);
  });

  // MUTATION: ask for the file with the subject alone -> 0 asks here, and the tag comes seconds after "Open"
  it("(T1816) the file is asked for before the page knows its part, and its failure is left to the page's own read", async () => {
    const asked: string[] = [];
    const l = { accessTags: async () => { asked.push("access-tags"); throw new Error("offline"); } } as never;
    const r = renderHook(() => useAccessNotices(l, pageStore, null));
    await waitFor(() => expect(asked).toEqual(["access-tags"]));
    expect(r.result.current).toMatchObject({ state: "loading" });
  });

  it("the water's group cannot be read: no join is knowable, the part's row", async () => {
    reading.mode = "joins";
    const broken = { ...st, itemOrd: async () => { throw new Error("regs: group unreadable"); } } as unknown as RegsStore;
    const r = page(L, broken, 1);
    await waitFor(() => expect(drawn(r.result.current.value)).toBe("P1"), { timeout: 20_000 });
  });
});
