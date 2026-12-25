/**
 * (T1973, r81-twin-2 and r81-twin-3, owner 2026-12-25: yes) DATES A SALMON LINE PRINTS THAT THE WATER DOES NOT KEEP. DFO's
 * Region 6 page opens coho in a whole area "Apr 1 to Mar 31" and closes them there from November 1 in another row; it
 * closes coho in the Kitimat "Jan 1 to Oct 31" and opens them there on April 1.
 */
import { describe, expect, it } from "vitest";
import { salmonCard, salmonTable, type SalmonFacts } from "./salmon";

const APR1 = 91, JUL1 = 182, NOV1 = 305;                         // the file's day indices (Feb 29 is 59)
type V = { readonly s: string; readonly t: string; readonly n?: string; readonly tree?: object };
/** `coho` and `chum`: runs of [start, verdict], into `verdicts` after the two of every water; the other fish closed all year */
function facts(verdicts: readonly V[], coho: readonly number[], chum: readonly number[] = [0, 1], second?: readonly number[]): SalmonFacts {
  const chain = (co: readonly number[]) => ({ r: ["6"], w: "South Unuk River", l: ["6:e:section"], sp: [[0, 1], co, [0, 1], [0, 1], chum],
                                              g: [0, -1], m: [0, 1], a: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]] });
  return {
    handles: "0".repeat(16), chains: second ? 3 : 2, chainOf: (sid: number) => sid,
    payload: {
      format: "salmon/4", credit: "DFO", default: 0,
      regions: { "6": { name: "Skeena", asof: "2026-09-02", url: "https://example/6", shared: [], sizes: [], notes: [] } }, scopes: {},
      verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "closed", t: "No fishing for salmon (Apr 1–Mar 31)" }, ...verdicts],
      gears: [], unmapped: [],
      chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] }, chain(coho), ...(second ? [chain(second)] : [])],
      p: { "6:e:section": { r: "6", sec: "E" } }, pr: {},
    } as unknown as SalmonFacts["payload"],
  };
}
const OPEN: V = { s: "open", t: "4 per day, only 1 over 50 cm (Apr 1–Mar 31)" };
const SHUT: V = { s: "closed", t: "No fishing for coho (Nov 1–Mar 31)" };
const TREE = { node: "tier", tier: "total", n: 4, period: "daily", says: "4 a day", children: [] };
const OCT20 = new Date(2026, 9, 20), JAN5 = new Date(2026, 0, 5);
const notes = (f: SalmonFacts, on = OCT20, sids = [1]) =>
  salmonCard(f, { sids, item: null }, on, on).rows.filter((r) => r.species.includes("CO")).flatMap((r) => [r.species.join(), ...r.notes]);

describe("(T1973) an open salmon that closes before its printed end", () => {
  it("says its last open day in place of the printed dates", () => {
    expect(notes(facts([OPEN, SHUT], [0, 3, APR1, 2, NOV1, 3]))).toEqual(["CO", "4 per day, only 1 over 50 cm (until Oct 31, then closed)"]);
  });
  it("the table's date line says it, and the words are not said twice", () => {
    const f = facts([{ ...OPEN, tree: TREE }, SHUT], [0, 3, APR1, 2, NOV1, 3]);
    const t = salmonTable(salmonCard(f, { sids: [1], item: null }, OCT20, OCT20));
    expect(t.species.find((r) => r.code === "CO")!.window).toBe("until Oct 31, then closed");
    expect(t.says.flatMap((x) => x.lines).filter((l) => l.includes("per day"))).toEqual([]);
  });
  it("words that print the dates twice say the last day twice; over the year's end it is next year's; a release says release", () => {
    expect(notes(facts([{ s: "open", t: "2 per day (Apr 1–Mar 31); 1 per day over 50 cm (Apr 1–Mar 31)" }, SHUT], [0, 3, APR1, 2, NOV1, 3])))
      .toEqual(["CO", "2 per day (until Oct 31, then closed); 1 per day over 50 cm (until Oct 31, then closed)"]);
    expect(notes(facts([OPEN, SHUT], [0, 2, 31, 3, JUL1, 2]))).toEqual(["CO", "4 per day, only 1 over 50 cm (until Jan 31 next year, then closed)"]);
    expect(notes(facts([OPEN, { s: "release", t: "Non-retention (Nov 1–Mar 31)" }], [0, 3, APR1, 2, NOV1, 3])))
      .toEqual(["CO", "4 per day, only 1 over 50 cm (until Oct 31, then release)"]);
  });
  it("two fish with one limit and two last days are two rows", () => {
    const c = salmonCard(facts([OPEN, SHUT], [0, 3, APR1, 2, NOV1, 3], [0, 2]), { sids: [1], item: null }, OCT20, OCT20);
    expect(c.rows.filter((r) => r.status === "open").map((r) => [r.label, r.notes])).toEqual([
      ["Coho", ["4 per day, only 1 over 50 cm (until Oct 31, then closed)"]], ["Chum", ["4 per day, only 1 over 50 cm (Apr 1–Mar 31)"]]]);
  });
  it("DFO's dates stay where they are right, where another limit follows, where a one-year notice ends it, and where the parts end on two days", () => {
    const same = ["CO", OPEN.t];
    expect(notes(facts([OPEN, SHUT], [0, 2]))).toEqual(same);
    expect(notes(facts([{ s: "open", t: "4 per day (Apr 1–Oct 31)" }, SHUT], [0, 3, APR1, 2, NOV1, 3]))).toEqual(["CO", "4 per day (Apr 1–Oct 31)"]);
    expect(notes(facts([OPEN, { s: "open", t: "2 per day (Nov 1–Mar 31)" }], [0, 3, APR1, 2, NOV1, 3]))).toEqual(same);
    expect(notes(facts([OPEN, { ...SHUT, n: "FN1100" }], [0, 3, APR1, 2, NOV1, 3]))).toEqual(same);
    expect(notes(facts([OPEN, SHUT], [0, 3, APR1, 2, NOV1, 3], [0, 1], [0, 2]), OCT20, [1, 2])).toEqual(same);
  });
});

describe("(T1973) a salmon closed today whose printed dates run past its opening", () => {
  const KITIMAT = facts([{ s: "closed", t: "No retention of coho (Jan 1–Oct 31)" }, { s: "open", t: "4 per day (Apr 1–Oct 31)" }], [0, 2, APR1, 3, NOV1, 2]);
  it("says when it opens (Kitimat, January 5)", () => {
    expect(notes(KITIMAT, JAN5)).toContain("Coho: closed today. Opens Apr 1 (Apr 1–Oct 31)");
    expect(notes(KITIMAT, JAN5).join()).not.toContain("Jan 1–Oct 31");
  });
  it("dates that end before the opening are true, and stay", () => {
    const f = facts([{ s: "closed", t: "No retention of coho (Jan 1–Mar 31)" }, { s: "open", t: "4 per day (Apr 1–Oct 31)" }], [0, 2, APR1, 3, NOV1, 2]);
    expect(notes(f, JAN5)).toContain("No retention of coho (Jan 1–Mar 31)");
  });
});
