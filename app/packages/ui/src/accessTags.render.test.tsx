/**
 * (T1358, AGENTS 32) A JOIN NOT YET KNOWN DRAWS NOTHING. `useAccessNotices` for a part: while the map's entries are unread, or
 * the live salmon reading is still being read (`joinSettled` false) on a water whose pieces could join, it answers NO tags;
 * once settled it answers the ONE row — the joined entry's (Cowichan parts 1-2). The tapped piece's row is never drawn first.
 * A water with no joinable pieces (settled at once) draws its part row at once.
 *
 * Mutations killed: pieces defaulting to the tapped piece while unsettled (the piece row flashes first); no re-ask when the
 * join settles.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { decodeAccessTags } from "@app/core";
import { accessTagsFixture } from "@app/data/release/node";
import { useAccessNotices } from "./regs";
import type { PageSubject } from "./regs";

afterEach(cleanup);

const FIX = accessTagsFixture();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const file = decodeAccessTags(FIX.bin, { handles: hex(FIX.bin.subarray(5, 13)), items: hex(FIX.bin.subarray(13, 21)) });
const ix = (name: string) => FIX.input.cases.findIndex((c) => c.name === name);
// the fixture keys the single part at ord 0 and the joined span at ord 5: read by the pieces asked for
const cowichan = { ...file, part: (_o: number, p: readonly number[]) => file.part(ix(p.length > 1 ? "cowichan-parts-1-2-joined" : "cowichan-part-1"), p) };
const loader = { accessTags: async () => cowichan, paint: async () => { throw new Error("no paint"); }, access: async () => null } as never;
const store = { navRows: async () => ({ sections: [] }) as never, partLengths: async () => new Map() };
const subject: PageSubject = { kind: "part", item: "gnis:12227", ord: 0, partIx: 0, parts: 2 };
const text = (name: string) => (FIX.expected.cases[ix(name)]!.frame as { text: string }).text;
const drawn = (v: unknown) => (v as { kind: string; frame?: { text: string } } | null)?.frame?.text ?? "";

describe("the join not yet known: nothing drawn, then the one row", () => {
  it("a joinable part: nothing while the entries / live salmon load, then the joined row — never the piece's row", async () => {
    const seen: string[] = [];
    const joined = { pieces: new Map([[0, [0, 1]], [1, [0, 1]]]), joinSettled: true };
    const alone = { pieces: new Map([[0, [0]], [1, [1]]]), joinSettled: false };   // salmon still being read: pieces are a guess
    const { result, rerender } = renderHook(({ e }) => { const r = useAccessNotices(loader, store, subject, e); seen.push(drawn(r.value)); return r; },
      { initialProps: { e: null as Parameters<typeof useAccessNotices>[3] } });
    await new Promise((r) => setTimeout(r, 30));            // entries unread
    rerender({ e: alone });
    await new Promise((r) => setTimeout(r, 30));            // entries read, salmon not
    expect(seen.every((t) => t === "")).toBe(true);
    rerender({ e: joined });
    await waitFor(() => expect(drawn(result.current.value)).toBe(text("cowichan-parts-1-2-joined")));
    expect(seen).not.toContain(text("cowichan-part-1"));
  });

  it("no joinable pieces (settled at once): the part's own row at once", async () => {
    const { result } = renderHook(() => useAccessNotices(loader, store, subject, { pieces: new Map([[0, [0]]]), joinSettled: true }));
    await waitFor(() => expect(drawn(result.current.value)).toBe(text("cowichan-part-1")));
  });
});
