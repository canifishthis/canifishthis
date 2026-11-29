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
const SAID = "Make this up for now (The date and sender of the depth permission letter. The final release refuses without them.)";
const WORDS = "We want to let it ship then will put info in later.";
/** the interim record as the owner left it before the ship ruling (the final REFUSES it) */
const BARE = { state: "owner-accepted-interim", owner: SAID, date: "2026-11-28" } as const;
/** the interim record today: plus the owner's ship ruling (2026-11-28), which lets the final pass */
const INTERIM = { ...BARE, shipRuling: { words: WORDS, date: "2026-11-28" } } as const;

/** every record the two readers (the app's, the check's) must judge the same way: [what, record, valid] */
const CASES: [string, unknown, boolean][] = [
  ["not recorded", { state: "not-recorded" }, true],
  ["the owner's interim word", INTERIM, true],
  ["interim without his words", { state: "owner-accepted-interim", date: "2026-11-28" }, false],
  ["interim without his day", { state: "owner-accepted-interim", owner: SAID }, false],
  ["interim without a ship ruling (valid; the release check refuses it)", BARE, true],
  ["interim with a ship ruling that has no words", { ...BARE, shipRuling: { date: "2026-11-28" } }, false],
  ["interim with a ship ruling that has no date", { ...BARE, shipRuling: { words: WORDS } }, false],
  ["interim with a ship ruling dated Feb 30", { ...BARE, shipRuling: { words: WORDS, date: "2026-02-30" } }, false],
  ["interim with a ship ruling that is a string", { ...BARE, shipRuling: WORDS }, false],
  ["interim with a stray field in its ship ruling", { ...BARE, shipRuling: { words: WORDS, date: "2026-11-28", by: "x" } }, false],
  ["recorded with a ship ruling", { ...EMAIL, shipRuling: INTERIM.shipRuling }, false],
  ["interim with an invented sender", { ...INTERIM, from: "the Province" }, false],
  ["interim with an invented letter date", { ...INTERIM, kind: "letter" }, false],
  ["an email", EMAIL, true],
  ["a letter", LETTER, true],
  ["no state", {}, false],
  ["recorded without a date", { state: "recorded", kind: "email", from: "x" }, false],
  ["recorded with an empty date", { ...EMAIL, date: "" }, false],
  ["recorded with a blank date", { ...EMAIL, date: "  " }, false],
  ["recorded with a date that is not a day", { ...EMAIL, date: "2026-13-45" }, false],
  ["recorded on Feb 30", { ...EMAIL, date: "2026-02-30" }, false],
  ["recorded on Apr 31", { ...EMAIL, date: "2026-04-31" }, false],
  ["recorded on Feb 29 of a non-leap year", { ...EMAIL, date: "2026-02-29" }, false],
  ["recorded on Feb 29 of a leap year", { ...EMAIL, date: "2028-02-29" }, true],
  ["interim on Feb 30", { ...INTERIM, date: "2026-02-30" }, false],
  ["recorded without a sender", { state: "recorded", kind: "email", date: "2026-11-20" }, false],
  ["recorded with an empty sender", { ...EMAIL, from: "" }, false],
  ["recorded without a kind", { state: "recorded", from: "x", date: "2026-11-20" }, false],
  ["recorded with another kind", { ...EMAIL, kind: "phone call" }, false],
  ["recorded with a link", { ...EMAIL, url: "https://example.invalid" }, false],
  ["a stray field", { state: "not-recorded", from: "x" }, false],
];

describe("(T1270) the permission for the vector lake depth maps", () => {
  it("is the owner's INTERIM word today (his sentence, his day): the letter's sender and date are absent, never invented", () => {
    expect(DEPTH_PERMISSION).toEqual(INTERIM);
    expect(permissionTerms(DEPTH_PERMISSION)).toEqual({ licence: "permissionUncited", wording: null, url: null });
    expect(Object.keys(DEPTH_PERMISSION).sort()).toEqual(["date", "owner", "shipRuling", "state"]);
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

  it("the owner's interim word WITH his ship ruling passes the final too (exit 0) and PRINTS the open item still owed", () => {
    for (const release of [false, true]) {
      const r = check(file(INTERIM), release);
      expect(r.code).toBe(0);
      for (const w of ["OPEN RECORDS (1)", "OPEN ITEM, ship ruled: the final release passes", WORDS, "2026-11-28", "STILL OWED", "the permission letter's DATE and who it is FROM"])
        expect(r.text).toContain(w);
      expect(r.text).not.toContain("refused");
    }
  });

  it("the interim word WITHOUT the exact ship ruling is listed (exit 0) and REFUSES the final, naming the two facts", () => {
    const refusals: [string, unknown][] = [
      ["no ship ruling", BARE],
      ["one changed character", { ...INTERIM, shipRuling: { words: WORDS.replace("let", "lat"), date: "2026-11-28" } }],
      ["a different case", { ...INTERIM, shipRuling: { words: WORDS.replace("We", "we"), date: "2026-11-28" } }],
      ["the full stop dropped", { ...INTERIM, shipRuling: { words: WORDS.slice(0, -1), date: "2026-11-28" } }],
      ["a trailing space", { ...INTERIM, shipRuling: { words: `${WORDS} `, date: "2026-11-28" } }],
      ["another sentence", { ...INTERIM, shipRuling: { words: "Make this up for now", date: "2026-11-28" } }],
      ["the right sentence, another day", { ...INTERIM, shipRuling: { words: WORDS, date: "2026-11-27" } }],
      ["the right sentence, a real but later day", { ...INTERIM, shipRuling: { words: WORDS, date: "2026-11-29" } }],
    ];
    for (const [what, rec] of refusals) {
      const plain = check(file(rec), false), rel = check(file(rec), true);
      expect([what, plain.code]).toEqual([what, 0]);
      expect(plain.text).toContain("only the FINAL release is refused");
      expect([what, rel.code]).toEqual([what, 1]);
      for (const w of ["the letter's DATE and who it is FROM are not filled in", '"from": <who it is from>', "<the letter's date, YYYY-MM-DD>", "records --release: refused"])
        expect(rel.text).toContain(w);
    }
  });

  it("a ship ruling alone never passes the final: only on an interim record; elsewhere it is exit 2", () => {
    for (const rec of [{ state: "not-recorded", shipRuling: INTERIM.shipRuling }, { ...EMAIL, shipRuling: INTERIM.shipRuling }]) {
      expect(check(file(rec), true).code).toBe(2);
    }
    expect(check(file({ state: "not-recorded" }), true).code).toBe(1);
    expect(check(file({ ...BARE, shipRuling: { words: WORDS } }), true).code).toBe(2);   // malformed ruling: unreadable, never a pass
  });

  it("an unreadable record file is exit 2 naming the file, never a pass", () => {
    const f = join(mkdtempSync(join(tmpdir(), "rec-")), "bad.json");
    writeFileSync(f, "{ not json");
    const r = check(f, true);
    expect(r.code).toBe(2);
    expect(r.text).toContain("app/packages/core/src/menu/depthPermission.json is unreadable");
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
