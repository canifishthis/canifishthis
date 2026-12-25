/**
 * (T1358, T1357) THE ACCESS TAGS, DRAWN AS GIVEN. Pins:
 *   - THE SHARED VECTORS (`app/fixtures/access/`, AGENTS 40): the `access-tags/1` bytes Python writes decode, through core's
 *     `decodeAccessTags`, to every case's whole frame — tags, words, order, warn, areas and the whole tap sentence
 *     (AGENTS 33: whole strings, never a fragment).
 *   - THE PAGE'S ROW (`regsAccessDraw`): a part with no join reads its part row; a part inside a joined entry reads the
 *     JOINED ENTRY'S row (the Cowichan parts 1-2 vector), by the map's own pieces (`mergeNav` over the live salmon reading);
 *     a feed that joins two pieces and parts them again changes the tags with no new release; an unnamed section reads its
 *     section row.
 *   - A file with no row for a part, or one that cannot be read: REPORTED, nothing drawn, never the banner; a release with no
 *     file keeps the 0.10 banner.
 *
 * Mutations each test kills: a lookup by the tapped piece, not the entry's pieces; a fallback to the part's own row on a
 * miss; a miss swallowed unreported; the banner drawn for a release that has tags; the decoder reading a frame's words wrong.
 */
import { describe, expect, it } from "vitest";
import { accessOf, decodeAccessTags, entryPieces, mergeNav, setFailureSink, waterGroup, AccessTagsError, type AccessDraw, type ItemNavRows,
         type Paint } from "@app/core";
import { accessTagsFixture } from "@app/data/release/node";
import { regsAccessDraw, type PageSubject } from "./regs";

const FIX = accessTagsFixture();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const EXPECT = { handles: hex(FIX.bin.subarray(5, 13)), items: hex(FIX.bin.subarray(13, 21)) };
const file = decodeAccessTags(FIX.bin, EXPECT);
const caseIx = (name: string) => FIX.input.cases.findIndex((c) => c.name === name);
const frameOf = (name: string) => FIX.expected.cases[caseIx(name)]!.frame;

describe("the shared access tags vectors (T1357 / T1358)", () => {
  it("every case decodes to its whole frame: tags in order, words, warn, areas and the tap sentence", () => {
    for (const [i, c] of FIX.input.cases.entries()) {
      const got = c.subject === "section" ? file.section(1000 + i) : file.part(i, c.pieces!);
      expect([c.name, got]).toEqual([c.name, FIX.expected.cases[i]!.frame]);
    }
  });

  it("the sheet's waters and the joined span: the vectors' words, tag by tag, as Python wrote them", () => {
    for (const name of ["cowichan-part-1", "tlell-part-2", "coquitlam-part-4", "celistown", "blaney-part-5", "cowichan-parts-1-2-joined"]) {
      const want = frameOf(name) as { tags: { tag: string; warn: boolean }[]; text: string };
      const got = file.part(caseIx(name), FIX.input.cases[caseIx(name)]!.pieces!);
      expect([name, got.tags.map((t) => [t.tag, t.warn]), got.text]).toEqual([name, want.tags.map((t) => [t.tag, t.warn]), want.text]);
    }
    // only the no-access chip is the warning
    expect(file.part(caseIx("coquitlam-part-4"), [3]).tags.map((t) => t.warn)).toEqual([true]);
  });

  it("a file for another release is refused, and so is a part with no row (a miss, never empty tags)", () => {
    expect(() => decodeAccessTags(FIX.bin, { ...EXPECT, items: "0".repeat(16) })).toThrow(AccessTagsError);
    expect(() => decodeAccessTags(FIX.bin, { ...EXPECT, handles: "1".repeat(16) })).toThrow(AccessTagsError);
    expect(() => decodeAccessTags(FIX.bin.subarray(0, 40), EXPECT)).toThrow(AccessTagsError);
    expect(() => file.part(0, [0, 1])).toThrow("access-tags: no row for item ord 0, pieces 0,1");
    expect(file.section(7)).toEqual({ tags: [], text: "" });
  });
});

// One river of two pieces (parts 0 and 1: one run of one rule set the salmon chain cuts), as the map's entries see it.
const ENDS = { mouth: ["Mouth"], mid: ["Mid"], top: ["Top"] };
const RIVER: ItemNavRows = {
  ord: 0, item: "gnis:12227", name: "Cowichan River", kind: "stream", tidal: [],
  parts: [{ partIx: 0, label: "Mouth → Mid", grp: 0, run: 0, lo: "mouth", hi: "mid" },
          { partIx: 1, label: "Mid → Top", grp: 0, run: 0, lo: "mid", hi: "top" }],
  geo: [{ partIx: 0, box: [0, 0, 1, 1], mid: [0.5, 0.5] }, { partIx: 1, box: [1, 0, 2, 1], mid: [1.5, 0.5] }],
  marks: [{ lon: 1, lat: 0.5, token: "mid", down: 0, up: [1] }],
  sections: [{ sid: 1, partIx: 0 }, { sid: 2, partIx: 1 }],
  exit: null,
};
/** the map's pieces of every part of the river, under a salmon reading (`useMapEntries`: `entryPieces` over `mergeNav`) */
const entriesUnder = (reading: ((sid: number) => string) | null) => entryPieces(mergeNav(waterGroup([RIVER], ENDS), reading), RIVER.item);
/** the fixture keys the single part at ord 0 and the joined span at ord 5; the page asks one ord, so the test's file reads
 *  the vectors by the pieces it is asked for (the lookup by (ord, pieces) itself is pinned above) */
const cowichan = { ...file, part: (_ord: number, pieces: readonly number[]) =>
  file.part(caseIx(pieces.length > 1 ? "cowichan-parts-1-2-joined" : "cowichan-part-1"), pieces) };
const never = async () => { throw new Error("the tags path reads no paint"); };
const loader = (tags: unknown, gentle: unknown = null) => ({
  accessTags: async () => { if (tags instanceof Error) throw tags; return tags; },
  paint: gentle === null ? never : async () => ({ access: accessOf([], [], [], []) }) as unknown as Paint,
  access: async () => null,
}) as never;
const store = { navRows: async () => ({ sections: [{ sid: 1, partIx: 0 }, { sid: 2, partIx: 1 }] }) as never, partLengths: async () => new Map<number, number | null>() };
const part = (partIx: number): PageSubject => ({ kind: "part", item: RIVER.item, ord: 0, partIx, parts: 2 });
const tags = async (subject: PageSubject, pieces: readonly number[] | null, l = loader(cowichan)) => {
  const d = await regsAccessDraw(l, store, subject, pieces);
  expect(d.kind).toBe("tags");
  return d.kind === "tags" ? d.frame : null;
};

describe("a page's row: the part's own, or the joined entry's (T1358)", () => {
  it("a part with no join reads its part row", async () => {
    const apart = entriesUnder(feedOf([2]));        // salmon reads the pieces differently: not joined
    expect(apart.get(0)).toEqual([0]);
    expect(await tags(part(0), apart.get(0)!)).toEqual(frameOf("cowichan-part-1"));
    // entries not read yet: the part's own piece, as the names say it
    expect(await tags(part(0), null)).toEqual(frameOf("cowichan-part-1"));
  });

  it("a part inside a joined entry reads the JOINED row, tapped on either piece (the Cowichan parts 1-2 vector)", async () => {
    const joined = entriesUnder(feedOf([]));
    expect([joined.get(0), joined.get(1)]).toEqual([[0, 1], [0, 1]]);
    for (const tapped of [0, 1]) expect(await tags(part(tapped), joined.get(tapped)!)).toEqual(frameOf("cowichan-parts-1-2-joined"));
    expect(frameOf("cowichan-parts-1-2-joined")).not.toEqual(frameOf("cowichan-part-1"));
  });

  it("a feed that joins two pieces, then parts them again, changes the tags with no new release", async () => {
    const l = loader(cowichan);                      // ONE loaded release throughout
    const states = [feedOf([]), feedOf([2]), feedOf([])];   // joined → the feed opens salmon on piece 2 → closed again
    const got = [];
    for (const reading of states) got.push((await tags(part(0), entriesUnder(reading).get(0)!, l))!.text);
    const joined = (frameOf("cowichan-parts-1-2-joined") as { text: string }).text;
    const own = (frameOf("cowichan-part-1") as { text: string }).text;
    expect(got).toEqual([joined, own, joined]);
  });

  it("an unnamed section reads its section row", async () => {
    const d = await regsAccessDraw(loader(file), store, { kind: "section", sid: 1000 + caseIx("hand-unnamed-section") }, null);
    expect(d).toEqual({ kind: "tags", frame: frameOf("hand-unnamed-section") });
  });
});

function feedOf(open: number[]): (sid: number) => string { return (sid) => (open.includes(sid) ? "open" : "closed"); }

describe("a missing row, an unreadable file, and a release with no file (T1358)", () => {
  const sink = async (run: () => Promise<AccessDraw>) => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try { return { draw: await run(), got: got.map((e) => (e as Error).message) }; } finally { undo(); }
  };

  it("a release WITH the file but no row for the part: reported and the failure line drawn — never the banner, never the part's own row", async () => {
    const { draw, got } = await sink(() => regsAccessDraw(loader(file), store, part(1), [1]));
    expect(draw).toEqual({ kind: "failed" });
    expect(got).toEqual(["access-tags: no row for item ord 0, pieces 1"]);
  });

  it("a file that is there and cannot be read: reported, the failure line drawn", async () => {
    const { draw, got } = await sink(() => regsAccessDraw(loader(new Error("access-tags: bad header")), store, part(0), [0]));
    expect(draw).toEqual({ kind: "failed", lost: true });   // (T1976) it can be asked for again
    expect(got).toEqual(["access-tags: bad header"]);
  });

  it("a release with NO access-tags file (an older cached release): the 0.10 banner path, for it only", async () => {
    const l = { accessTags: async () => null, paint: async () => ({ access: accessOf([{ tier: "no_access", name: "Coquitlam Watershed" }], [1, 2], [0, 0], [1000, 1000]) }) as unknown as Paint,
                access: async () => null } as never;
    const d = await regsAccessDraw(l, store, part(0), [0]);
    expect(d.kind === "banner" && d.notices.map((n) => n.text)).toEqual([
      "All of this part of the water is in Coquitlam Watershed. That land is closed to the public. The fishing rules below do not give you the right to enter that land."]);
  });
});

/*
 * (T1358, T1357 review) THE APP'S JOINS ARE PYTHON'S SPAN LIST, from the SHARED vectors (`app/fixtures/access/`: `chains` in
 * input.json, the spans Python lists for them in expected.json: every water of the bundle that can join, plus the hand
 * cases — a fork, a gap, a tidal piece and another rule set, two chains of 9, one of 17 refused). For each chain this runs
 * `mergeNav` under every way a feed could read the pieces alike or not and asserts (a) every joined entry's (item, sorted
 * pieces) is a span Python wrote a row for, and (b) the joinable spans are EXACTLY Python's list.
 *
 * "Every way": a set C of pieces is one entry under some reading iff its pieces can all read alike (one key) while every
 * other piece reads differently, so each subset of a (grp, run) class is tried as that one-key set, the rest each their own key
 * (pieces of another `grp` / `run` never join, so each class is tried on its own). A class over 16 pieces is Python's refusal
 * (`refused`): the release does not build, there is no list to hold.
 */
describe("every entry mergeNav can join has a row in Python's span list (T1358)", () => {
  type Chain = { name: string; item?: string; parts: [number, number, number, number][]; marks: [number, number[]][] };
  const chains = (FIX.input as unknown as { chains: Chain[] }).chains;
  const spans = (FIX.expected as unknown as { chains: { name: string; spans?: number[][]; refused?: string }[] }).chains;
  const group = (c: Chain) => waterGroup([{
    ord: 0, item: "gnis:1", name: "R", kind: "stream",
    tidal: c.parts.filter((p) => p[3]).map((p) => p[0]),
    parts: c.parts.filter((p) => !p[3]).map(([partIx, grp, run]) => ({ partIx, label: `p${partIx}`, grp, run, lo: `t${partIx}`, hi: `t${partIx + 1}` })),
    geo: c.parts.filter((p) => !p[3]).map(([partIx]) => ({ partIx, box: [partIx, 0, partIx + 1, 1], mid: [partIx + 0.5, 0.5] })),
    marks: c.marks.map(([down, up], i) => ({ lon: i + 1, lat: 0.5, token: `t${i}`, down, up })),
    sections: c.parts.filter((p) => !p[3]).map(([partIx]) => ({ sid: partIx + 1, partIx })), exit: null,
  } as ItemNavRows], Object.fromEntries(c.parts.map(([i]) => [`t${i}`, [`T${i}`]])) as never);

  it("the vectors cover every chain of the bundle and the hand cases", () => {
    expect(chains.length).toBe(spans.length);
    expect(chains.length).toBeGreaterThanOrEqual(58);
    expect(chains.filter((c) => (c as { hand?: boolean }).hand).map((c) => c.name)).toEqual(expect.arrayContaining(
      ["hand-chain-fork", "hand-chain-tidal-and-other-grp", "hand-chain-two-chains-of-9", "hand-chain-over-the-cap"]));
  });

  it("per chain: the joins mergeNav can make are exactly Python's spans", () => {
    let matched = 0;
    for (const [i, c] of chains.entries()) {
      const want = spans[i]!;
      expect(want.name).toBe(c.name);
      const live = c.parts.filter((p) => !p[3]);
      const classes = new Map<string, number[]>();
      for (const [ix, grp, run] of live) classes.set(`${grp}:${run}`, [...(classes.get(`${grp}:${run}`) ?? []), ix]);
      if ([...classes.values()].some((m) => m.length > 16)) { expect([c.name, want.refused]).toEqual([c.name, expect.stringContaining("over 16")]); continue; }
      const g = group(c), reachable = new Set<string>();
      for (const members of classes.values()) {
        for (let mask = 1; mask < 2 ** members.length; mask++) {
          const same = new Set(members.filter((_, k) => (mask >> k) & 1));
          // the chosen set reads alike; every other piece reads its own way
          for (const p of mergeNav(g, (sid) => (same.has(sid - 1) ? "same" : `own${sid}`)).parts)
            if (p.pieces.length > 1) reachable.add([...p.pieces].sort((a, b) => a - b).join(","));
        }
      }
      expect([c.name, [...reachable].sort()]).toEqual([c.name, (want.spans ?? []).map((s) => s.join(",")).sort()]);
      matched += reachable.size;
    }
    expect(matched).toBeGreaterThanOrEqual(123);   // the bundle's 123 real spans, and more from the hand chains
  });
});
