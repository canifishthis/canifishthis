/**
 * (T1270) The depth permission record: two states and no default, the words that follow from each, and the check that
 * lists an open record. Its wording is pinned whole (AGENTS 33) so turning it over is a visible diff.
 */
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { LICENCE_ROWS, LICENCES, DEPTH_PERMISSION, permissionTerms, licencesVM } from "@app/core";
import { creditLines, depthCreditParts, lineText, partsText } from "../packages/map/src/credits";
import { openRecords, report } from "./open-records";

const RECORDED = { state: "recorded", licence: "oglBc", wording: "Contains information licensed under the Open Government Licence – British Columbia.",
                   url: "https://example.invalid/record" } as const;

describe("(T1270) the permission for the vector lake depth maps", () => {
  it("is NOT RECORDED today: the owner's word stands and no licence is invented", () => {
    expect(DEPTH_PERMISSION).toEqual({ state: "not-recorded" });
    expect(permissionTerms(DEPTH_PERMISSION)).toEqual({ licence: "permissionUncited", wording: null, url: null });
    const row = licencesVM().rows.find((r) => r.k === "depth")!;
    expect([row.name, row.from, row.shows, row.licenceLabel, row.licenceUrl, row.wording, row.url]).toEqual([
      "Lake depth maps (vector)", "Province of British Columbia", "Depth lines, and their numbers in metres, on the lakes that have a chart.",
      "Used with the publisher's permission (the written record is not cited here yet)", null, null, null]);
  });

  it("the credit names the source and the permission, with no licence and no link, while not recorded", () => {
    expect(partsText(depthCreditParts(DEPTH_PERMISSION))).toBe("Province of British Columbia (used with permission)");
    expect(depthCreditParts(DEPTH_PERMISSION).every((p) => typeof p === "string")).toBe(true);
  });

  it("recorded: the licence's own name, linked to the record, and the row carries its words and address", () => {
    const parts = depthCreditParts(RECORDED);
    expect(partsText(parts)).toBe("Province of British Columbia (Open Government Licence – British Columbia)");
    expect(parts[1]).toEqual({ text: LICENCES.oglBc.label, href: "https://example.invalid/record" });
    expect(permissionTerms(RECORDED)).toEqual({ licence: "oglBc", wording: RECORDED.wording, url: RECORDED.url });
  });

  it("is credited whenever depth lines or the Depth colouring are drawn, and only then", () => {
    const text = (look: Parameters<typeof creditLines>[0]) => creditLines(look).map(lineText);
    const want = "Lake depth: Province of British Columbia (used with permission)";
    expect(text({ view: "default", modes: {}, groups: { depth: true }, basemap: "map" })).toContain(want);
    expect(text({ view: "default", modes: { lake: "surveyed" }, groups: {}, basemap: "map" })).toContain(want);
    expect(text({ view: "default", modes: {}, groups: {}, basemap: "map" })).not.toContain(want);
  });

  it("the Sources page lists it once, and says nothing of depth on the stocking row", () => {
    expect(LICENCE_ROWS.filter((r) => r.k === "depth")).toHaveLength(1);
    expect(LICENCE_ROWS.find((r) => r.k === "stocking")!.shows).toBe("Stocked lakes.");
  });
});

describe("(T1270) the open-records check", () => {
  it("lists the unfilled depth permission loudly, and nothing once it is recorded", () => {
    const open = openRecords(DEPTH_PERMISSION);
    expect(open.map((r) => r.id)).toEqual(["depth-permission"]);
    expect(report(open)).toContain("OPEN RECORDS (1)");
    expect(openRecords(RECORDED)).toEqual([]);
    expect(report([])).toBe("records: none open");
  });

  it("`records` exits 0 and lists it; `records --release` REFUSES (exit 1) while it is open", () => {
    const run = (...a: string[]) => spawnSync("pnpm", ["exec", "vite-node", "tools/check-open-records.ts", ...a], { encoding: "utf8", cwd: new URL("..", import.meta.url).pathname });
    const plain = run(), release = run("--release");
    expect([plain.status, plain.stdout]).toEqual([0, expect.stringContaining("OPEN RECORDS (1)")]);
    expect([release.status, release.stderr]).toEqual([1, expect.stringContaining("records --release: refused")]);
  });
});
