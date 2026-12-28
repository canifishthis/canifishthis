/** (T1672) a page for an angler who needs fewer documents: the stored stamp lines go, every other word stays. */
import { describe, expect, it } from "vitest";
import { licenceLineWithout, withDocuments } from "./documents";
import type { RegsInputs } from "./inputs";

const STEEL = { doc: "steelhead_stamp", act: "targeting", name: "Steelhead Conservation Surcharge Stamp", when: "only if you fish for steelhead" };
const WSG = { doc: "white_sturgeon_licence", act: "targeting", name: "White Sturgeon Conservation Licence", when: "only if you fish for white sturgeon" };
const LINE = "Licence: 10 a year · record each on your licence right away · Steelhead Conservation Surcharge Stamp, only if you fish for steelhead, even to release them.";
const ONLY = "Licence: Steelhead Conservation Surcharge Stamp, only if you fish for steelhead, even to release them.";
const ROWS = { rows: [{ kind: "keep", stamps: [STEEL] }, { kind: "closed", stamps: [WSG], win: null }] };
const inputs = () => ({
  statics: { exportLicences: { steelhead_stamp: { name: "Steelhead Conservation Surcharge Stamp" }, white_sturgeon_licence: { name: "White Sturgeon Conservation Licence" } } },
  year: { segStarts: [0], rowsBySeg: [ROWS, null], displayBySeg: [{ salmon_stamps: [STEEL] }], displayByDay: [null] },
  frames: { rows: ROWS, display: { salmon_stamps: null }, licence: { kept: true } },
  trout: { sheet: { here: [{ t: "Any size.", bold: false }, { t: LINE, bold: false }, { t: ONLY, bold: false }] } },
}) as unknown as RegsInputs;

describe("licenceLineWithout", () => {
  it("drops the named documents, keeps the limits, and says nothing when nothing is left", () => {
    const names = ["Steelhead Conservation Surcharge Stamp"];
    expect([LINE, ONLY, "Any size.", "Licence: 10 a year."].map((t) => licenceLineWithout(t, names)))
      .toEqual(["Licence: 10 a year · record each on your licence right away.", null, "Any size.", "Licence: 10 a year."]);
  });
});

describe("withDocuments", () => {
  it("none needed: every stamp line goes from the rows, the Salmon head and the trout sheet; the given inputs are untouched", () => {
    const inp = inputs(), out = withDocuments(inp, new Set());
    const bare = { rows: [{ kind: "keep", stamps: [] }, { kind: "closed", stamps: [], win: null }] };
    expect([out.year, out.frames, out.trout]).toEqual([
      { segStarts: [0], rowsBySeg: [bare, null], displayBySeg: [{ salmon_stamps: [] }], displayByDay: [null] },
      { rows: bare, display: { salmon_stamps: null }, licence: { kept: true } },
      { sheet: { here: [{ t: "Any size.", bold: false }, { t: "Licence: 10 a year · record each on your licence right away.", bold: false }] } }]);
    expect(inp).toEqual(inputs());
    expect(out.frames!.rows).toBe(out.year!.rowsBySeg[0]);     // a frame two places share stays one
    expect(withDocuments(inp, new Set())).toBe(out);
  });
  it("a document that is needed keeps its line", () => {
    const out = withDocuments(inputs(), new Set(["steelhead_stamp"]));
    expect(out.frames!.rows.rows.map((r) => r.stamps)).toEqual([[STEEL], []]);
  });
});
