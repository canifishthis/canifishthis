/**
 * T529: /changes compares WHAT APPLIES WHERE (rule content + metres along the stream), never how a water is cut into parts
 * or what the parts are called. Mutation-style: each "same" case is paired with the one change that must show.
 */
import { describe, expect, it } from "vitest";
import type { RegsStore } from "@app/data/regs";
import { everywhereRules, mergeSpans, rulesKey } from "./model";
import { everywhereChanges, everywhereHtml, everywhereSnapshot } from "./site";

type Part = { partIx: number; ruleset: number; grp?: number; label?: string };
type Line = { partIx: number; blk: number; m0: number; m1: number };

/** a one-water store: parts (each keyed to a rule set), their stream lines, and rule sets of rule ids with a field value */
function store(parts: Part[], lines: Line[], sets: Record<number, { rule: string; value: number; entry?: string; fields?: Record<string, unknown> }[]>): RegsStore {
  const rules = new Map<number, unknown>();
  const rix = new Map<string, number>();
  for (const s of Object.values(sets)) for (const r of s) {
    const key = `${r.rule}|${r.value}`;
    if (rix.has(key)) continue;
    const ix = rix.size; rix.set(key, ix);
    rules.set(ix, { rix: ix, facts: { plain: `rule ${r.value}`, book: [[9, 11]] }, export: { entry_id: r.entry ?? "e1", rule_id: r.rule, type: "quota", family: "trout", fields: { n: r.value, ...r.fields },
                                                   prov: { rank: 1 } } });
  }
  const fake = {
    parts: async () => parts.map((p) => ({ itemOrd: 1, partIx: p.partIx, akey: p.ruleset, facts: { label: p.label ?? "" }, sections: 1,
                                           grp: p.grp ?? p.partIx, run: 0, tidal: false })),
    rules: async () => rules,
    partLines: async () => lines,
    akey: async (a: number) => ({ ruleset: a, kind: "k", tidal: false, steelhead: null, steelheadWater: null, steelheadRules: null }),
    ruleset: async (s: number) => ({ sections: 1, reach: sets[s]!.map((r) => rix.get(`${r.rule}|${r.value}`)!), trib: [] }),
  };
  return fake as unknown as RegsStore;
}

const A = [{ rule: "r1", value: 2 }], B = [{ rule: "r2", value: 0 }];

describe("rulesKey (T529): what applies where, however the water is cut", () => {
  // two rule sets on one stream: A on [0, 5000), B on [5000, 9000)
  const base = store([{ partIx: 0, ruleset: 1 }, { partIx: 1, ruleset: 2 }],
    [{ partIx: 0, blk: 7, m0: 0, m1: 5000 }, { partIx: 1, blk: 7, m0: 5000, m1: 9000 }], { 1: A, 2: B });

  it("a water re-cut into different parts with the same rules is not a change", async () => {
    // A split into two parts at 2000 m (a length cut / connected-run re-cut), reindexed, groups renumbered
    const recut = store([{ partIx: 0, ruleset: 1, grp: 9 }, { partIx: 1, ruleset: 2, grp: 3 }, { partIx: 2, ruleset: 1, grp: 4 }],
      [{ partIx: 0, blk: 7, m0: 0, m1: 2000 }, { partIx: 2, blk: 7, m0: 2000, m1: 5000 }, { partIx: 1, blk: 7, m0: 5000, m1: 9000 }],
      { 1: A, 2: B });
    expect(await rulesKey(recut, 1)).toBe(await rulesKey(base, 1));
    // mutation: the same re-cut, but the second A piece ends 500 m short — where A applies moved
    const short = store([{ partIx: 0, ruleset: 1 }, { partIx: 1, ruleset: 2 }, { partIx: 2, ruleset: 1 }],
      [{ partIx: 0, blk: 7, m0: 0, m1: 2000 }, { partIx: 2, blk: 7, m0: 2000, m1: 4500 }, { partIx: 1, blk: 7, m0: 4500, m1: 9000 }],
      { 1: A, 2: B });
    expect(await rulesKey(short, 1)).not.toBe(await rulesKey(base, 1));
  });

  it("a renamed part with the same rules is not a change", async () => {
    const renamed = store([{ partIx: 0, ruleset: 1, label: "Mouth to Slesse Creek" }, { partIx: 1, ruleset: 2, label: "above the falls" }],
      [{ partIx: 0, blk: 7, m0: 0, m1: 5000 }, { partIx: 1, blk: 7, m0: 5000, m1: 9000 }], { 1: A, 2: B });
    expect(await rulesKey(renamed, 1)).toBe(await rulesKey(base, 1));
  });

  it("a changed rule on one stretch is a change", async () => {
    const changed = store([{ partIx: 0, ruleset: 1 }, { partIx: 1, ruleset: 2 }],
      [{ partIx: 0, blk: 7, m0: 0, m1: 5000 }, { partIx: 1, blk: 7, m0: 5000, m1: 9000 }],
      { 1: A, 2: [{ rule: "r2", value: 1 }] });
    expect(await rulesKey(changed, 1)).not.toBe(await rulesKey(base, 1));
    // and a stretch that moves to the other rule set
    const swapped = store([{ partIx: 0, ruleset: 1 }, { partIx: 1, ruleset: 2 }],
      [{ partIx: 0, blk: 7, m0: 0, m1: 6000 }, { partIx: 1, blk: 7, m0: 6000, m1: 9000 }], { 1: A, 2: B });
    expect(await rulesKey(swapped, 1)).not.toBe(await rulesKey(base, 1));
  });

  describe("(T1606) our words for where a rule applies (`extent_text`)", () => {
    const key = (fields: Record<string, unknown>, value = 0) =>
      rulesKey(store([{ partIx: 0, ruleset: 1 }], [], { 1: [{ rule: "r1", value, fields }] }), 1);
    const province = [{ op: "within", area_kind: "region" }];

    it("reworded, with the same extents, is not a change; another value or other extents are", async () => {
      const was = await key({ extents: province, extent_text: "every non-tidal water of the province" });
      expect(await key({ extents: province, extent_text: "every non-tidal water outside the watershed" })).toBe(was);
      expect(await key({ extents: province, extent_text: "every non-tidal water of the province" }, 1)).not.toBe(was);
      expect(await key({ extents: [{ op: "whole" }], extent_text: "every non-tidal water of the province" })).not.toBe(was);
    });

    it("a standing rule's words are the only place its distance is said: 23 m to 50 m is a change", async () => {
      const at = (m: number) => key({ standing: true, extents: province, extent_text: `within ${m} m downstream of any fishway` });
      expect(await at(50)).not.toBe(await at(23));
    });

    it("a rule on a whole water may be about one spot on it: its words count", async () => {
      const on = (words: string) => key({ extents: [{ op: "whole" }], extent_text: words });
      expect(await on("the fenced area surrounding the aerator")).not.toBe(await on("the bay with the aerator"));
    });

    it("a rule with no extents keeps its words", async () => {
      expect(await key({ extent_text: "below the dam" })).not.toBe(await key({ extent_text: "below the bridge" }));
      expect(await key({ extents: [], extent_text: "below the dam" })).not.toBe(await key({ extents: [], extent_text: "below the bridge" }));
    });
  });

  describe("(T2159) a rule for all of B.C. is compared once, never on every water", () => {
    const all = [{ op: "within", area_kind: "region" }];
    const of = (fields: Record<string, unknown>, value = 0, entry = "zp:buffers") =>
      store([{ partIx: 0, ruleset: 1 }], [], { 1: [{ rule: "r1", value, entry, fields }, { rule: "r9", value: 1 }] });
    const wide = async (a: RegsStore, b: RegsStore) => everywhereChanges(await everywhereSnapshot(a), await everywhereSnapshot(b));

    it("its new words or value move no water and are said once, with what it said before", async () => {
      const was = of({ standing: true, extents: all, extent_text: "within 100 m" });
      for (const now of [of({ standing: true, extents: all, extent_text: "within 100 m, unless otherwise designated" }), of({ standing: true, extents: all, extent_text: "within 100 m" }, 1)]) {
        expect(await rulesKey(now, 1)).toBe(await rulesKey(was, 1));
        expect(await wide(was, now)).toHaveLength(1);
      }
      expect(await wide(was, of({ standing: true, extents: all, extent_text: "within 100 m" }, 1))).toEqual([{ says: "rule 1", was: "rule 0", page: 9 }]);
      expect(await wide(was, was)).toEqual([]);
    });

    it("a rule for some regions, for streams, or of a region is still compared on each water", async () => {
      for (const [extents, entry] of [[[{ op: "within", area_id: "area:region:6" }], "zp:x"], [[{ ...all[0], feature_types: ["stream"] }], "zp:x"],
        [[...all, { op: "whole" }], "zp:x"], [all, "z6:x"]] as const) {
        expect((await everywhereRules(of({ extents }, 0, entry))).size).toBe(0);
        expect(await rulesKey(of({ extents }, 1, entry), 1)).not.toBe(await rulesKey(of({ extents }, 0, entry), 1));
      }
    });

    it("a name two rules share is compared on each water, whichever of them is for all of B.C.", async () => {
      const two = (value: number) => store([{ partIx: 0, ruleset: 1 }], [], { 1: [{ rule: "r1", value: 5, entry: "zp:x", fields: { extents: all } },
        { rule: "r1", value, entry: "zp:x", fields: { extents: [{ op: "whole" }] } }] });
      expect((await everywhereRules(two(0))).size).toBe(0);
      expect(await rulesKey(two(1), 1)).not.toBe(await rulesKey(two(0), 1));
    });

    it("a change its sentence does not show is said so, never as two equal sentences", () => {
      expect(everywhereHtml([{ says: "One line.", was: "One line.", page: null }])).toContain("<p>Now: One line.</p><p>This sentence is the same as before. A detail of the rule changed.</p>");
      expect(everywhereHtml([])).toBe("");
    });

    it("one that starts, stops or narrows is a change on the water itself", async () => {
      const has = of({ extents: all }), none = store([{ partIx: 0, ruleset: 1 }], [], { 1: [{ rule: "r9", value: 1 }] });
      expect(await rulesKey(none, 1)).not.toBe(await rulesKey(has, 1));
      expect(await rulesKey(of({ extents: [{ op: "within", area_id: "area:region:6" }] }), 1)).not.toBe(await rulesKey(has, 1));
      expect(await wide(none, has)).toEqual([]); expect(await wide(has, none)).toEqual([]);
    });
  });

  it("a one-part water (no stream lines) is its rule content", async () => {
    const one = store([{ partIx: 0, ruleset: 1 }], [], { 1: A });
    expect(await rulesKey(one, 1)).toBe(await rulesKey(store([{ partIx: 0, ruleset: 1, label: "x" }], [], { 1: A }), 1));
    expect(await rulesKey(one, 1)).not.toBe(await rulesKey(store([{ partIx: 0, ruleset: 1 }], [], { 1: [{ rule: "r1", value: 3 }] }), 1));
  });
});

describe("mergeSpans (T529)", () => {
  it("joins touching and overlapping stretches of one stream, never across streams or gaps", () => {
    expect(mergeSpans([[7, 2000, 5000], [7, 0, 2000], [8, 0, 10], [7, 5100, 6000], [7, 5500, 5800]]))
      .toEqual([[7, 0, 5000], [7, 5100, 6000], [8, 0, 10]]);
  });
});
