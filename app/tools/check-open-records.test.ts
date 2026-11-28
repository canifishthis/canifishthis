/**
 * (T1270) The depth permission record (the owner: "An email or letter"): two states and no default, `recorded` only with
 * its kind, its sender AND its date, the words that follow from each state, and the check that refuses a release with the
 * record open or incomplete. Wording is pinned whole (AGENTS 33) so turning it over is a visible diff.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LICENCE_ROWS, DEPTH_PERMISSION, licencesVM, permissionTerms, readPermission } from "@app/core";
import { creditLines, DEPTH_CREDIT_PARTS, lineText, partsHtml, partsText } from "../packages/map/src/credits";
import { check, openRecord } from "./check-open-records.mjs";

const EMAIL = { state: "recorded", kind: "email", from: "the Province's Fish and Wildlife Branch", date: "2026-11-20" } as const;
const LETTER = { ...EMAIL, kind: "letter" } as const;

/** every record the two readers (the app's, the check's) must judge the same way: [what, record, valid] */
const CASES: [string, unknown, boolean][] = [
  ["not recorded", { state: "not-recorded" }, true],
  ["an email", EMAIL, true],
  ["a letter", LETTER, true],
  ["no state", {}, false],
  ["the retired interim state", { state: "owner-accepted-interim", owner: "x", date: "2026-11-28" }, false],
  ["recorded without a date", { state: "recorded", kind: "email", from: "x" }, false],
  ["recorded with an empty date", { ...EMAIL, date: "" }, false],
  ["recorded with a blank date", { ...EMAIL, date: "  " }, false],
  ["recorded with a date that is not a day", { ...EMAIL, date: "2026-13-45" }, false],
  ["recorded without a sender", { state: "recorded", kind: "email", date: "2026-11-20" }, false],
  ["recorded with an empty sender", { ...EMAIL, from: "" }, false],
  ["recorded without a kind", { state: "recorded", from: "x", date: "2026-11-20" }, false],
  ["recorded with another kind", { ...EMAIL, kind: "phone call" }, false],
  ["recorded with a link", { ...EMAIL, url: "https://example.invalid" }, false],
  ["a stray field", { state: "not-recorded", from: "x" }, false],
];

describe("(T1270) the permission for the vector lake depth maps", () => {
  it("is NOT RECORDED today: the sender and the date are not invented", () => {
    expect(DEPTH_PERMISSION).toEqual({ state: "not-recorded" });
    expect(permissionTerms(DEPTH_PERMISSION)).toEqual({ licence: "permissionUncited", wording: null, url: null });
    const row = licencesVM().rows.find((r) => r.k === "depth")!;
    expect([row.name, row.from, row.shows, row.licenceLabel, row.licenceUrl, row.wording, row.url]).toEqual([
      "Lake depth maps (vector)", "Province of British Columbia", "Depth lines, and their numbers in metres, on the lakes that have a chart.",
      "Used with the publisher's permission (the written record is not cited here yet)", null, null, null]);
  });

  it("the app's reader and the check judge every record alike; a recorded one missing its date, sender or kind is REFUSED", () => {
    for (const [what, rec, ok] of CASES) {
      let appOk = true; try { readPermission(rec); } catch { appOk = false; }
      let checkOk = true; try { openRecord(rec); } catch { checkOk = false; }
      expect([what, appOk, checkOk]).toEqual([what, ok, ok]);
    }
    expect(() => readPermission({ state: "recorded", kind: "email", from: "x" })).toThrow('depthPermission.json: "date" is required: a non-empty string');
    expect(() => readPermission({ state: "recorded", kind: "email", date: "2026-11-20" })).toThrow('depthPermission.json: "from" is required: a non-empty string');
  });

  it("the credit says the written permission, in whole, in every state: no licence name, no link", () => {
    expect(partsText(DEPTH_CREDIT_PARTS)).toBe("Province of British Columbia (used with the Province's written permission)");
    expect(partsHtml(DEPTH_CREDIT_PARTS)).not.toContain("href");
  });

  it("a cited permission's Sources row says who, how and when", () => {
    expect(permissionTerms(EMAIL)).toEqual({ licence: "permission", wording: "Written permission from the Province's Fish and Wildlife Branch (email, 2026-11-20).", url: null });
    expect(permissionTerms(LETTER).wording).toBe("Written permission from the Province's Fish and Wildlife Branch (letter, 2026-11-20).");
  });

  it("is credited whenever depth lines or the Depth colouring are drawn, and only then", () => {
    const text = (look: Parameters<typeof creditLines>[0]) => creditLines(look).map(lineText);
    const want = "Lake depth: Province of British Columbia (used with the Province's written permission)";
    expect(text({ view: "default", modes: {}, groups: { depth: true }, basemap: "map" })).toContain(want);
    expect(text({ view: "default", modes: { lake: "surveyed" }, groups: {}, basemap: "map" })).toContain(want);
    expect(text({ view: "default", modes: {}, groups: {}, basemap: "map" })).not.toContain(want);
  });

  it("the Sources page lists it once; the stocking row names and says only stocking", () => {
    expect(LICENCE_ROWS.filter((r) => r.k === "depth")).toHaveLength(1);
    const s = LICENCE_ROWS.find((r) => r.k === "stocking")!;
    expect([s.name, s.shows]).toEqual(["Fish stocking records", "Stocked lakes."]);
  });
});

describe("(T1270) the open-records check", () => {
  const file = (rec: unknown) => { const f = join(mkdtempSync(join(tmpdir(), "rec-")), "r.json"); writeFileSync(f, JSON.stringify(rec)); return f; };

  it("not recorded: listed loudly (exit 0), and `--release` REFUSES (exit 1) naming the record, the file and what to set", () => {
    const plain = check(file({ state: "not-recorded" }), false), rel = check(file({ state: "not-recorded" }), true);
    expect(plain.code).toBe(0);
    expect(plain.text).toContain("OPEN RECORDS (1)");
    expect(rel.code).toBe(1);
    for (const w of ["depth-permission", "BLOCKS a final release", "app/packages/core/src/menu/depthPermission.json", '"kind": "email" or "letter"', "never guess them", "records --release: refused"])
      expect(rel.text).toContain(w);
  });

  it("a complete record (email or letter) passes `--release` and is not listed", () => {
    expect(check(file(EMAIL), true)).toEqual({ code: 0, text: "records: none open" });
    expect(check(file(LETTER), true)).toEqual({ code: 0, text: "records: none open" });
  });

  it("a recorded record missing its date or its sender is exit 2 under --release and without: never a pass", () => {
    for (const rec of [{ state: "recorded", kind: "email", from: "x" }, { state: "recorded", kind: "email", date: "2026-11-20" }, { ...EMAIL, date: "" }]) {
      expect(check(file(rec), true).code).toBe(2);
      expect(check(file(rec), false).code).toBe(2);
    }
    expect(check(join(tmpdir(), "no-such-record.json"), true).code).toBe(2);
  });
});
