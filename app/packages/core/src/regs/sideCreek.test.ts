import { describe, expect, it } from "vitest";
import type { ExportRule, RuleFacts, RuleView } from "./inputs";
import { ruleView } from "./rules";
import { sideCreekLabel } from "./sideCreek";
import { BOOK } from "./testing/speciesBook";

/** Babine River's boat rule (p.50), as the release stores it */
const FENCE = { entry_id: "r6:babine_river@6-1", rule_id: "r1", type: "gear_rule", family: "gear", verbatim: "", fields: {},
  label: "No angling (from a boat) — downstream of adult counting fence",
  parts: { what: "No angling (from a boat)", where: "downstream of adult counting fence" }, prov: { rank: 0, entry_name: "Babine River" } };
const rule = (o: object, via: "trib" | "reach"): RuleView =>
  ruleView(0, { ...FENCE, ...o } as unknown as ExportRule, { kind: "gear", title: "", book: [], applies: "" } as unknown as RuleFacts, BOOK, via);

describe("(T1882) a river's rule on its side creek", () => {
  it("names the river before the river's place", () => {
    expect(sideCreekLabel(rule({}, "trib"))).toBe("No angling (from a boat): Babine River’s side creeks, downstream of adult counting fence");
    expect(sideCreekLabel(rule({ label: "Angling closed to some, Sep 1-Oct 31 — between A and B (see map)",
      parts: { what: "Angling closed to some", when: "Sep 1-Oct 31", where: "between A and B" }, entry_id: "r8:twin_lakes@8-1", prov: { rank: 0, entry_name: "Twin Lakes" } }, "trib")))
      .toBe("Angling closed to some, Sep 1-Oct 31: Twin Lakes’ side creeks, between A and B (see map)");
  });
  // MUTATIONS: read any river of the words (the Talchako); take the first of two; leave out "on" -> a wrong river is named
  it("(T2018) where the book's row holds two rivers, the one the rule says it is on; not said, or both: its words stay", () => {
    const said = "No powered boats — downstream of the Goat Creek confluence";      // the Atnarko's rule (p.43)
    const of = (verbatim: string) => sideCreekLabel(rule({ entry_id: "r5:atnarko_bella_coola_rivers@5-1", label: said, verbatim, parts: { what: "No powered boats",
      where: "downstream of the Goat Creek confluence" }, prov: { rank: 0, entry_name: "Bella Coola River" } }, "trib"));
    expect(of("No powered boats on Atnarko River, from Goat Creek to the confluence with Talchako River"))
      .toBe("No powered boats: Atnarko River’s side creeks, downstream of the Goat Creek confluence");
    expect(of("No powered boats on the Bella Coola River")).toBe("No powered boats: Bella Coola River’s side creeks, downstream of the Goat Creek confluence");
    expect(of("No powered boats on Sundays on Atnarko River")).toBe("No powered boats: Atnarko River’s side creeks, downstream of the Goat Creek confluence");
    for (const v of ["", "No powered boats", "No powered boats on Talchako River", "No powered boats on Goat Creek", "No powered boats upstream of Atnarko River",
                     "No powered boats on Atnarko River and on Bella Coola River",
                     "No powered boats on Atnarko River and Bella Coola River", "No powered boats on Bella Coola River upstream of Atnarko River"]) expect([v, of(v)]).toEqual([v, said]);
  });
  it("on the river itself, and for a rule that names no place, the label as it is", () => {
    expect(sideCreekLabel(rule({}, "reach"))).toBe(FENCE.label);
    expect(sideCreekLabel(rule({ label: "No powered boats", parts: { what: "No powered boats" } }, "trib"))).toBe("No powered boats");
  });
});
