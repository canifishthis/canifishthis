/**
 * (T1878, r41-eyes-1, owner 2026-12-24: yes) A FISH ITS AREA CLOSES ALL YEAR AND ITS RIVER OPENS LATER. DFO's Region 6 page closes
 * coho in the whole area B(ii), "Apr 1 to Mar 31", and opens it in the Kitsumkalum River "Sep 1 to Oct 31". On every other
 * day the area's row answers, and its words said the whole year. Rows as DFO printed them on 2026-09-02.
 */
import { describe, expect, it } from "vitest";
import { salmonCard, salmonTable, type SalmonFacts } from "./salmon";
import { salmonSourcesSheet } from "./salmonSheets";

const SEP1 = 244, NOV1 = 305;                                    // the file's day indices (Feb 29 is 59)
const AREA = "No fishing for coho (Apr 1–Mar 31)";
type Coho = { readonly open?: string; readonly notice?: string; readonly closed?: string; readonly closedNotice?: string };

/** The Kitsumkalum above the CN bridge, abridged: coho by the river's own row, everything else closed by the area. */
function facts(o: Coho = {}): SalmonFacts {
  return {
    handles: "0".repeat(16), chains: 2, chainOf: () => 1,
    payload: {
      format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO), freshwater salmon sport fishing regulations", default: 0,
      regions: { "6": { name: "Skeena", asof: "2026-09-02", url: "https://example/6", shared: [], sizes: [], notes: [] } },
      scopes: {},
      verdicts: [
        { s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 },
        { s: "closed", t: o.closed ?? AREA, ...(o.closedNotice ? { n: o.closedNotice } : {}) },
        { s: "open", t: o.open ?? "4 per day, only 1 over 50 cm (Sep 1–Oct 31)", ...(o.notice ? { n: o.notice } : {}) },
        { s: "closed", t: "No fishing for chinook (Apr 1–Mar 31)" }, { s: "closed", t: "No fishing for sockeye (Apr 1–Mar 31)" }],
      gears: [], unmapped: [],
      chains: [
        { r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] },
        { r: ["6"], w: "Kitsumkalum River", l: ["6:kitsumkalum-river:above", "6:b(ii):section"],
          sp: [[0, 3], [0, 1, SEP1, 2, NOV1, 1], [0, 4], [0, 4], [0, 4]], g: [0, -1], m: [0, 3, SEP1, 1, NOV1, 3],
          a: [[0, 1], [0, 1, SEP1, 0, NOV1, 1], [0, 1], [0, 1], [0, 1]] }],
      p: { "6:kitsumkalum-river:above": { r: "6", water: "Kitsumkalum River", sec: "B(ii)" }, "6:b(ii):section": { r: "6", sec: "B(ii)" } },
      pr: { "6:kitsumkalum-river:above": ["Coho | Sep 1 to Oct 31 | 4 per day, only 1 over 50 cm"],
            "6:b(ii):section": ["Chinook | Apr 1 to Mar 31 | No fishing for chinook", "Coho | Apr 1 to Mar 31 | No fishing for coho"] },
    } as unknown as SalmonFacts["payload"],
  };
}
const card = (on: Date, o: Coho = {}, today = on) => salmonCard(facts(o), { sids: [1], item: "gnis:17826" }, on, today);
const cohoNotes = (c: ReturnType<typeof card>) => c.rows.flatMap((r) => r.notes).filter((n) => /coho/i.test(n));
const MAR20 = new Date(2026, 2, 20), SEP15 = new Date(2026, 8, 15), DEC24 = new Date(2026, 11, 24);

describe("(T1878) a fish closed today that its water opens later", () => {
  it("says when it opens, in place of its area's whole year; a fish that never opens keeps DFO's words", () => {
    expect(card(MAR20).rows.map((r) => r.notes)).toEqual([["No fishing for chinook (Apr 1–Mar 31)",
      "Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)", "No fishing for sockeye (Apr 1–Mar 31)"]]);
    expect(cohoNotes(card(DEC24))).toEqual(["Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)"]);
  });
  it("another day than today is named", () => {
    expect(cohoNotes(card(MAR20, {}, DEC24))).toEqual(["Coho: closed on Mar 20. Opens Sep 1 (Sep 1–Oct 31)"]);
  });
  it("the same beside a fish that is open: the closed row alone changes", () => {
    const f = facts(), P = f.payload as unknown as { chains: { sp: number[][] }[]; verdicts: object[] };
    P.verdicts.push({ s: "open", t: "2 per day (all year)" });
    P.chains[1]!.sp[3] = [0, 5];
    const c = salmonCard(f, { sids: [1], item: null }, MAR20);
    expect(c.rows.map((r) => [r.label, r.status, r.notes])).toEqual([
      ["Chinook", "closed", ["No fishing for chinook (Apr 1–Mar 31)"]], ["Coho", "closed", ["Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)"]],
      ["Sockeye · chum", "closed", ["No fishing for sockeye (Apr 1–Mar 31)"]], ["Pink", "open", ["2 per day (all year)"]]]);
  });
  it("one DFO sentence for several fish, one of which opens later (Nass River): each fish says its own, the sentence is gone", () => {
    const f = facts(), P = f.payload as unknown as { chains: { sp: number[][] }[]; verdicts: { s: string; t: string }[] };
    P.verdicts[1]!.t = "No fishing for coho, sockeye or chum salmon, unless otherwise stated below (Apr 1–Mar 31)";
    P.chains[1]!.sp[2] = [0, 1];
    P.chains[1]!.sp[4] = [0, 1];
    expect(salmonCard(f, { sids: [1], item: null }, MAR20).rows.map((r) => r.notes)).toEqual([["No fishing for chinook (Apr 1–Mar 31)",
      "Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)", "Sockeye: closed today", "No fishing for sockeye (Apr 1–Mar 31)", "Chum: closed today"]]);
  });
  it("on the open days nothing changes", () => {
    expect(card(SEP15).rows.find((r) => r.species.includes("CO"))!.notes).toEqual(["4 per day, only 1 over 50 cm (Sep 1–Oct 31)"]);
  });
  it("words that do not say the whole year, a closure by a notice, and an opening only a one-year notice gave stay DFO's", () => {
    expect(cohoNotes(card(MAR20, { closed: "No fishing for coho (Nov 1–Aug 31)" }))).toEqual(["No fishing for coho (Nov 1–Aug 31)"]);
    expect(cohoNotes(card(MAR20, { closed: "No fishing for coho — FN0919 (Apr 1–Mar 31)", closedNotice: "FN0919" })))
      .toEqual(["No fishing for coho — FN0919 (Apr 1–Mar 31)"]);
    expect(cohoNotes(card(MAR20, { open: "2 per day — FN0951 (Sep 1–Oct 31)", notice: "FN0951" }))).toEqual([AREA]);
  });
  it("the coho sheet's sources show the river's own row first, then the area's that closes it today; chinook's only the area's", () => {
    const c = card(MAR20), of = (code: "CO" | "CH") => salmonSourcesSheet(`sp:${code}|src`, code, c, () => null)!.blocks
      .flatMap((b) => (b.k === "sources" ? b.groups.flatMap((g) => g.rows.map((r) => [r.title, r.quote])) : []));
    expect(salmonTable(c).species.map((s) => s.code)).toContain("CO");
    expect(of("CO")).toEqual([["Region 6 · Kitsumkalum River · B(ii)", "Coho · Sep 1 to Oct 31 · 4 per day, only 1 over 50 cm"],
      ["Region 6 · B(ii)", "Coho · Apr 1 to Mar 31 · No fishing for coho"]]);
    expect(of("CH")).toEqual([["Region 6 · B(ii)", "Chinook · Apr 1 to Mar 31 · No fishing for chinook"]]);
  });
});
