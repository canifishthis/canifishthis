/**
 * (T1031 per-row pages) A trout row sheet's Source line over hand-built rules: the pages of every rule of `TRow.src` in
 * one line, each with its own highlight boxes, then "All sources ›"; a cited index the page's rules lack is REPORTED and
 * names no page (W46), never a silent gap.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setFailureSink } from "../../failure";
import { lineSourcesOf, sourcesText } from "../../tabSources";
import type { RuleIndex } from "../inputs";
import type { SheetKey } from "../sheetKey";
import type { TroutVM } from "../model";
import { TROUT_SHEET } from "../words";
import { TROUT_SOURCES_KEY, TroutRowRuleMissing, troutFishSheet, troutIdSheet, troutRowOf } from "./trout";

const rule = (ix: number, book: [number, number][], box: unknown[] = []) =>
  ({ key: `r::${ix}`, missing: false, kind: "quota", f: {}, export: { verbatim: `words ${ix}` }, facts: { title: `Rule ${ix}`, book, book_box: box } });
const BOX = { pdf: 26, box: [1, 2, 3, 4] };
const RULES: Record<number, unknown> = {
  1: rule(1, [[21, 23]]),
  2: rule(2, [[24, 26]], [BOX]),
  3: rule(3, [[21, 23]]),
};
const STAND_IN = { key: "", missing: true, kind: "quota", f: {}, export: { verbatim: "" }, facts: null };
const INDEX = { get: (ix: number) => RULES[ix] ?? STAND_IN } as unknown as Pick<RuleIndex, "get">;

const table = (src: number[]): TroutVM => ({ boxes: [{ label: null, rows: [{ key: "DV", fish: "DV", name: "Dolly Varden/bull trout", origin: null,
  label: null, src, coming: [], sheet: { head: "Keep", here: [], src: src.slice(0, 1) } }] }] }) as unknown as TroutVM;
const lineOf = (src: number[]) => {
  const vm = troutFishSheet("tf:DV" as SheetKey, table(src), "DV", INDEX)!, last = vm.blocks.at(-1)!;
  if (last.k !== "source") throw new Error("the sheet's last block is not its Source line");
  return lineSourcesOf(last.line, vm.title);
};

/** Dodd Lake's cutthroat: a hatchery row and a wild one, beside a fish of one row */
const twins = (): TroutVM => {
  const row = (key: string, origin: string | null, head: string) => ({ key, fish: key.slice(0, 2), name: key.startsWith("CT") ? "Cutthroat trout" : "Dolly Varden/bull trout",
    origin, label: null, split: false, src: [], coming: [], sheet: { head, here: [], src: [] } });
  return { boxes: [{ label: null, rows: [row("CT/hatchery", "hatchery", "Any size"), row("DV", null, "Release")] },
                   { label: null, rows: [row("CT/wild", "wild", "40 cm (16 in) or less")] }] } as unknown as TroutVM;
};

let reports: unknown[] = [], undo: () => void = () => {};
beforeEach(() => { reports = []; undo = setFailureSink((e) => reports.push(e)); });
afterEach(() => undo());

describe("(T1679, r9-agree-2) a fish whose hatchery and wild ones have different limits", () => {
  const said = (rowKey: string) => {
    const vm = troutFishSheet(`tf:${rowKey}` as SheetKey, twins(), rowKey, INDEX);
    return vm && [vm.title, vm.sub, vm.blocks.flatMap((b) => (b.k === "head" ? [b.text] : b.k === "value" ? [b.text.map((r) => (r.t === "text" ? r.s : "")).join("")] : []))];
  };
  it("a line that names only the fish opens both, each under its own word; a row's own key opens that row", () => {
    expect([troutRowOf(twins(), "CT"), troutRowOf(twins(), "DV"), troutRowOf(twins(), "RB")]).toEqual(["CT", "DV", null]);
    expect(said("CT")).toEqual(["Cutthroat trout", null, ["Hatchery", "Any size", TROUT_SHEET.HERE, "Wild", "40 cm (16 in) or less", TROUT_SHEET.HERE, "Hatchery", "Wild"]]);
    expect(troutFishSheet("tf:CT", twins(), "CT", INDEX)!.blocks.slice(-4).map((b) => b.k)).toEqual(["head", "source", "head", "source"]);
    expect(said("CT/wild")).toEqual(["Cutthroat trout", "wild", ["40 cm (16 in) or less", TROUT_SHEET.HERE]]);
    expect(said("RB")).toBeNull();
  });
  it("its Identification tab is the fish's, neither row's origin", () => {
    const id = (rowKey: string) => troutIdSheet(`tf:${rowKey}|id` as SheetKey, twins(), rowKey);
    expect([id("CT")!.title, id("CT")!.sub, id("CT/wild")!.sub, id("RB")]).toEqual(["Cutthroat trout", null, "wild", null]);
    expect(id("CT")!.blocks).toEqual(id("CT/hatchery")!.blocks);
  });
});

describe("a trout row sheet's Source line (T1031 per-row pages)", () => {
  it("names every page of every rule behind the row, once each, ascending, each with its rules' boxes, then All sources", () => {
    const line = lineOf([2, 1, 3]);
    expect(sourcesText(line)).toBe(`Source B.C. Synopsis p.21 ↗ p.24 ↗ ${TROUT_SHEET.ALL_SOURCES}`);
    expect(line.links.map((l) => (l.k === "book" ? [l.printed, l.box ?? []] : l.k === "sheet" ? l.open : null)))
      .toEqual([[21, []], [24, [BOX]], TROUT_SOURCES_KEY]);
    expect(reports).toEqual([]);
  });

  it("reports a cited index the page's rules lack, and names no page for it", () => {
    const line = lineOf([1, 9]);
    expect(sourcesText(line)).toBe(`Source B.C. Synopsis p.21 ↗ ${TROUT_SHEET.ALL_SOURCES}`);
    expect(reports.map((e) => [(e as Error).name, (e as TroutRowRuleMissing).row, (e as TroutRowRuleMissing).ix])).toEqual([["TroutRowRuleMissing", "DV", 9]]);
  });
});
