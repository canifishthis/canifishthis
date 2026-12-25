/** T2008 — the waters closed to anglers of an age: the file, read from the very bytes the pipeline writes, and its place beside the day's status. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AGE_CLOSED_WORDS, AgeClosedError, ageClosedLabels, decodeAgeClosed, withAgeClosed } from "./ageClosed";
import { dayProfiles, profileLabel } from "./status";
import type { StatusIndex } from "./statusIndex";
import type { SectionKey } from "./section";

const DIR = join(__dirname, "../../../fixtures/age-closed");
const BIN = new Uint8Array(readFileSync(join(DIR, "age-closed.bin")));
const WANT = JSON.parse(readFileSync(join(DIR, "expected.json"), "utf8")) as
  { handles: string; profiles: [number, number][][]; sections: Record<string, number> };
const file = decodeAgeClosed(BIN, WANT.handles);
const key = (s: number) => s as SectionKey;

describe("the age-closed file (T2008)", () => {
  it("reads what the pipeline wrote: every section, on every day", () => {
    expect(file.sections).toEqual(Object.keys(WANT.sections).map(Number));
    for (const [s, p] of Object.entries(WANT.sections)) for (let d = 1; d <= 366; d++)
      expect([s, d, file.closedOn(Number(s), d)]).toEqual([s, d, WANT.profiles[p]!.some(([a, z]) => d >= a && d <= z)]);
    expect([file.closedOn(1, 100), file.yearOf(1)]).toEqual([false, null]);
  });
  it("refuses another atlas's file, another format, a cut one and one too long", () => {
    const said = (b: Uint8Array, h = WANT.handles) => { try { decodeAgeClosed(b, h); return "read"; } catch (e) { return e instanceof AgeClosedError ? e.message : String(e); } };
    expect([said(BIN, "f".repeat(16)), said(BIN.with(4, 2)), said(BIN.subarray(0, BIN.length - 1)), said(new Uint8Array([...BIN, 0]))]).toEqual([
      `age-closed: built for handles ${WANT.handles}, not ${"f".repeat(16)}`, "age-closed: not an age-closed/1 file",
      "age-closed: truncated", "age-closed: 1 trailing bytes"]);
  });
});

/** sections 0 and 4 have their own rules (4 is closed to everyone in May), 5 is not listed (base), 300 is 4's twin with other days */
const CODES = [() => "own", (on: Date) => (on.getMonth() === 4 ? "closed" : "own")] as const;
const OF: Record<number, number> = { 0: 0, 4: 1, 300: 1, 7: 1 };
const INDEX = {
  handles: WANT.handles, reachDigest: "0".repeat(16), sections: 4, waters: 1, profiles: 2,
  profileOf: (s: SectionKey) => OF[Number(s)] ?? null, profileCodeOn: (p: number, on: Date) => CODES[p]!(on),
  codeOn: (s: SectionKey, on: Date) => (OF[Number(s)] === undefined ? "base" : CODES[OF[Number(s)]!]!(on)), waterCodeOn: () => "own",
} as unknown as StatusIndex;

describe("beside the day's status (T2008)", () => {
  const joined = withAgeClosed(INDEX, file);
  const MAY = new Date(2026, 4, 10), JUL = new Date(2026, 6, 1), DEC = new Date(2026, 11, 25);
  it("no water's colour changes: every section has the class it had, on every day", () => {
    for (const day of [MAY, JUL, DEC]) for (const s of [0, 4, 5, 7, 8, 300, 900000]) {
      const cls = (ix: StatusIndex) => Object.entries(dayProfiles(ix, day)).find(([, l]) => l.includes(profileLabel(ix, key(s))))?.[0];
      expect([s, day.getMonth(), cls(joined)]).toEqual([s, day.getMonth(), cls(INDEX)]);
    }
    expect([joined.codeOn(key(4), MAY), joined.waterCodeOn("w", MAY)]).toEqual(["closed", "own"]);
  });
  it("the labels of the day are those waters' and no other's", () => {
    const marked = (on: Date) => [0, 4, 5, 7, 8, 300, 900000].filter((s) => ageClosedLabels(joined, on).includes(profileLabel(joined, key(s))));
    expect([marked(MAY), marked(JUL), marked(DEC)]).toEqual([[0, 4, 5, 900000], [4, 5], [4, 5, 300]]);
    expect(ageClosedLabels(INDEX, MAY)).toEqual([]);
  });
  it("a file of another atlas is refused", () => {
    expect(() => withAgeClosed({ ...INDEX, handles: "f".repeat(16) }, file)).toThrow(AgeClosedError);
  });
  it("the words of the key", () => { expect(AGE_CLOSED_WORDS.key).toBe("Closed to most anglers 16 and over"); });
});
