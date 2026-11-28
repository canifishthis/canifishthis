/**
 * (T1270) The depth permission record: three states and no default, the words that follow from each, a url that may be
 * absent (a letter has no link) and is then plain text, and the check that refuses a release with the record open.
 * Its wording is pinned whole (AGENTS 33) so turning it over is a visible diff.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LICENCE_ROWS, LICENCES, DEPTH_PERMISSION, licencesVM, permissionTerms, readPermission } from "@app/core";
import { creditLines, depthCreditParts, lineText, partsHtml, partsText } from "../packages/map/src/credits";
import { check, openRecord } from "./check-open-records.mjs";

const WORDS = "Contains information licensed under the Open Government Licence – British Columbia.";
const INTERIM = { state: "owner-accepted-interim", owner: "ship it as it is, I will find it later", date: "2026-11-28" } as const;
const WITH_URL = { state: "recorded", licence: "Open Government Licence – British Columbia", wording: WORDS, url: "https://example.invalid/record" } as const;
const LETTER = { state: "recorded", licence: "Written permission from the Province (letter of 2026-11-26)", wording: WORDS } as const;

/** every record the two readers (the app's, the check's) must judge the same way */
const CASES: [string, unknown, boolean][] = [
  ["not recorded", { state: "not-recorded" }, true],
  ["interim", INTERIM, true],
  ["recorded with a url", WITH_URL, true],
  ["recorded without a url (a letter)", LETTER, true],
  ["no state", {}, false],
  ["an unknown state", { state: "granted" }, false],
  ["interim without the owner's words", { state: "owner-accepted-interim", date: "2026-11-28" }, false],
  ["interim with a bad date", { ...INTERIM, date: "28 Nov" }, false],
  ["recorded without wording", { state: "recorded", licence: "x" }, false],
  ["recorded with an empty url", { ...LETTER, url: "" }, false],
  ["recorded with a plain-http url", { ...LETTER, url: "http://example.invalid" }, false],
  ["a stray field", { state: "not-recorded", licence: "x" }, false],
];

describe("(T1270) the permission for the vector lake depth maps", () => {
  it("is NOT RECORDED today: the owner's word stands and no licence is invented", () => {
    expect(DEPTH_PERMISSION).toEqual({ state: "not-recorded" });
    expect(permissionTerms(DEPTH_PERMISSION)).toEqual({ licence: "permissionUncited", wording: null, url: null });
    const row = licencesVM().rows.find((r) => r.k === "depth")!;
    expect([row.name, row.from, row.shows, row.licenceLabel, row.licenceUrl, row.wording, row.url]).toEqual([
      "Lake depth maps (vector)", "Province of British Columbia", "Depth lines, and their numbers in metres, on the lakes that have a chart.",
      "Used with the publisher's permission (the written record is not cited here yet)", null, null, null]);
  });

  it("the app's reader and the check judge every record alike, and a malformed one throws, never defaults", () => {
    for (const [what, rec, ok] of CASES) {
      let appOk = true; try { readPermission(rec); } catch { appOk = false; }
      let checkOk = true; try { openRecord(rec); } catch { checkOk = false; }
      expect([what, appOk, checkOk]).toEqual([what, ok, ok]);
    }
  });

  it("the credit: interim words for not-recorded and interim; the licence's name for recorded, linked only with an address", () => {
    for (const r of [{ state: "not-recorded" } as const, INTERIM]) {
      expect(partsText(depthCreditParts(r))).toBe("Province of British Columbia (used with permission)");
      expect(depthCreditParts(r).every((p) => typeof p === "string")).toBe(true);
    }
    const linked = depthCreditParts(WITH_URL);
    expect(partsText(linked)).toBe("Province of British Columbia (Open Government Licence – British Columbia)");
    expect(linked[1]).toEqual({ text: WITH_URL.licence, href: "https://example.invalid/record" });
    // a letter has no link: plain text, never an empty href
    const plain = depthCreditParts(LETTER);
    expect(partsText(plain)).toBe("Province of British Columbia (Written permission from the Province (letter of 2026-11-26))");
    expect(plain.every((p) => typeof p === "string")).toBe(true);
    expect(partsHtml(plain)).not.toContain("href");
    expect(partsHtml(plain)).not.toContain('href=""');
  });

  it("the row of a cited permission: its licence name, its words, its address or none", () => {
    expect(permissionTerms(WITH_URL)).toEqual({ licence: "permission", licenceName: WITH_URL.licence, wording: WORDS, url: WITH_URL.url });
    expect(permissionTerms(LETTER)).toEqual({ licence: "permission", licenceName: LETTER.licence, wording: WORDS, url: null });
    expect(LICENCES.permission.label).toBe("Used with the publisher's written permission");
  });

  it("is credited whenever depth lines or the Depth colouring are drawn, and only then", () => {
    const text = (look: Parameters<typeof creditLines>[0]) => creditLines(look).map(lineText);
    const want = "Lake depth: Province of British Columbia (used with permission)";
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
    for (const w of ["depth-permission", "BLOCKS a final release", "app/packages/core/src/menu/depthPermission.json", "owner-accepted-interim", "records --release: refused"])
      expect(rel.text).toContain(w);
  });

  it("owner-accepted interim passes `--release` and is still listed, with his words and the date; recorded is not listed", () => {
    const i = check(file(INTERIM), true);
    expect(i.code).toBe(0);
    expect(i.text).toContain('accepted by the owner on 2026-11-28: "ship it as it is, I will find it later"');
    expect(check(file(WITH_URL), true)).toEqual({ code: 0, text: "records: none open" });
    expect(check(file(LETTER), true)).toEqual({ code: 0, text: "records: none open" });
  });

  it("a missing or malformed record file is exit 2, never a pass", () => {
    expect(check(file({ state: "granted" }), false).code).toBe(2);
    expect(check(join(tmpdir(), "no-such-record.json"), true).code).toBe(2);
  });
});
