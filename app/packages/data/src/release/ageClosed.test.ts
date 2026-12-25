/** T2008 — the waters closed to anglers of an age ride on the paint's status: with the file, without it, and when it is lost. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ageClosedLabels, profileLabel, type SectionKey } from "@app/core";
import { openMiniRelease } from "../sql/drivers/releaseDir";

/** the shared fixture's bytes, cut for the mini release's own atlas; section 0, its only one, is closed to an age on days 122 to 167 */
const fixture = (handles: string) => {
  const b = new Uint8Array(readFileSync(join(__dirname, "../../../../fixtures/age-closed/age-closed.bin")));
  for (let i = 0; i < 8; i++) b[5 + i] = parseInt(handles.slice(i * 2, i * 2 + 2), 16);
  return b;
};
const MAY = new Date(2026, 4, 10), JULY = new Date(2026, 6, 10), FIRST = 0 as unknown as SectionKey;
const filled = (cut = 0) => {
  const handles = openMiniRelease().handles;
  return openMiniRelease({ bytes: (n, b) => (n === "age-closed" ? fixture(handles).subarray(0, 41 - cut) : b) });
};

describe("the paint with the age closures (T2008)", () => {
  it("a release with the file: the water is marked on its days, and keeps the class it had", async () => {
    const plain = (await openMiniRelease({ manifest: without }).paint()).status, { status } = await filled().paint();
    expect(ageClosedLabels(status, MAY)).toContain(profileLabel(status, FIRST));
    expect(ageClosedLabels(status, JULY)).not.toContain(profileLabel(status, FIRST));
    expect([status.codeOn(FIRST, MAY), status.codeOn(FIRST, JULY)]).toEqual([plain.codeOn(FIRST, MAY), plain.codeOn(FIRST, JULY)]);
  });
  it("a release cut before the file: nothing is fetched for it and nothing is marked", async () => {
    const loader = openMiniRelease({ manifest: without }), { status } = await loader.paint();
    expect([status.age, ageClosedLabels(status, MAY), loader.opened().includes("age-closed")]).toEqual([undefined, [], false]);
  });
  it("a broken file: no paint (never a lake drawn as open to all)", async () => {
    await expect(filled(1).paint()).rejects.toThrow(/age-closed: truncated/);
  });
});

function without<M extends { files: Record<string, unknown> }>(m: M): M {
  return { ...m, files: Object.fromEntries(Object.entries(m.files).filter(([k]) => k !== "age-closed")) };
}
