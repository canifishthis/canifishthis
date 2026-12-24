// (T1791) tools/check-pair-types.mjs: a web file and a phone file that no longer fit their shared declaration are named.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error a .mjs tool, no types
import { mismatches, pairs } from "./check-pair-types.mjs";

const root = mkdtempSync(join(tmpdir(), "pair-types-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
let n = 0;
/** one pair in its own folder: the declaration, the web side, the phone side */
const judge = (declared: string | null, web: string, native: string): string[] => {
  const dir = join(root, String(n++));
  mkdirSync(dir);
  if (declared !== null) writeFileSync(join(dir, "send.d.ts"), declared);
  writeFileSync(join(dir, "send.web.ts"), web);
  writeFileSync(join(dir, "send.native.ts"), native);
  return mismatches(pairs([dir]), dir);
};
const DECL = "export declare function send(to: string, times?: number): Promise<boolean>;\n";
const GOOD = "export async function send(to: string, times = 1): Promise<boolean> { return to.length > times; }\n";

describe("a platform pair against its declaration", () => {
  it("both sides fit; a side that needs less than it is given fits too", () => {
    expect(judge(DECL, GOOD, "export const send = async (_to: string): Promise<boolean> => true;\n")).toEqual([]);
  });
  it("a side that takes another argument is named, with both types", () => {
    expect(judge(DECL, GOOD, "export async function send(to: number): Promise<boolean> { return to > 1; }\n")).toEqual([
      "send.native.ts: `send` does not fit its declaration\n    declared: (to: string, times?: number | undefined) => Promise<boolean>\n    here:     (to: number) => Promise<boolean>"]);
  });
  it("a side that answers another shape is named", () => {
    expect(judge(DECL, "export async function send(_to: string): Promise<string> { return \"\"; }\n", GOOD)).toEqual([
      "send.web.ts: `send` does not fit its declaration\n    declared: (to: string, times?: number | undefined) => Promise<boolean>\n    here:     (_to: string) => Promise<string>"]);
  });
  it("a side that needs an argument the callers may leave out is named", () => {
    expect(judge(DECL, GOOD, "export async function send(_to: string, _times: number): Promise<boolean> { return true; }\n").length).toBe(1);
  });
  it("a declared value a side lacks, and a name the declaration lacks", () => {
    expect(judge(DECL, GOOD, "export async function post(): Promise<boolean> { return true; }\n")).toEqual([
      "send.native.ts: exports `post`, which the declaration does not name", "send.native.ts: `send` is declared and not exported"]);
  });
  it("a type may live in the declaration alone; a side's own copy must be the same type both ways", () => {
    const decl = "export interface Sent { at: string }\nexport declare const last: Sent | null;\n";
    const ok = "import type { Sent } from \"./send\";\nexport const last: Sent | null = null;\n";
    expect(judge(decl, ok, ok)).toEqual([]);
    expect(judge(decl, ok, "export interface Sent { at: string; by: string }\nexport const last: Sent | null = null;\n")).toEqual([
      "send.native.ts: `Sent` does not fit its declaration\n    declared: Sent\n    here:     Sent"]);
  });
  it("an import that is not found fails: `any` would fit everything", () => {
    expect(judge(DECL, GOOD, "import { thing } from \"no-such-package\";\nexport const send = thing;\n")).toEqual([
      "send.native.ts: Cannot find module 'no-such-package' or its corresponding type declarations."]);
  });
  it("a declaration whose own import or namespace is not found fails: its callers would get `any`", () => {
    expect(judge("import type { Out } from \"./gone\";\nexport declare function send(to: string): Out;\n", GOOD, GOOD)).toEqual([
      "send.d.ts: Cannot find module './gone' or its corresponding type declarations."]);
    expect(judge("export declare function send(to: string): JSX.Element;\n", GOOD, GOOD)).toEqual(["send.d.ts: Cannot find namespace 'JSX'."]);
  });
  it("a pair with no declaration fails", () => {
    expect(judge(null, GOOD, GOOD)).toEqual(["send: no send.d.ts, so nothing types its callers"]);
  });
});
