/**
 * T1407 (owner 2026-12-07 "A: three lines", and on a two-region total "A: Talk about this lake") and T797 item 5 E5
 * (owner 2026-12-07 "A: line under name") on the LIVE release. The "Fishing more than one water today" sheet: Kinbasket
 * Lake's kokanee total is drawn from Region 4's and Region 7A's tables (RULINGS Z4), so it says the lake's own number
 * only; the Vedder's whitefish total is Region 2's and keeps the three picked lines. Williston Lake Zone B's pike and
 * walleye rows say their stored size limits under the name; (T1873) so do Charlie Lake's and Tagish Lake's fish, the
 * lengths that must go back first. Skipped, by name, when this machine has no release.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { buildRegsPage, sheetLines, type RegsInputs, type RegsPage, type SheetKey } from "@app/core";
import { loadRegsInputs, openRegsStore, type RegsStore } from "@app/data/regs";
import { liveReleaseAt, openReleaseDir } from "../fixtureRelease";

const at = liveReleaseAt();

it(`T1407 runs against the live release${at.dir ? "" : ` — SKIPPED: ${at.reason}`}`, () => {
  if (!at.dir) console.warn(`T1407 skipped: ${at.reason}`);
});

describe.skipIf(!at.dir)(`T1407 / T797 E5 on the live release (${at.dir ?? at.reason})`, () => {
  let st: RegsStore;
  beforeAll(async () => { st = await openRegsStore(openReleaseDir(at.dir!)); });
  const page = async (item: string, partIx: number, month: number, day: number, weekday: RegsInputs["weekday"]): Promise<RegsPage> => {
    const inp = await loadRegsInputs(st, { kind: "part", item, partIx }, { month, day }, weekday, 2026);
    return buildRegsPage(inp, { today: { month, day }, who: { age: "adult", residency: "resident" } });
  };
  /** every "Fishing more than one water today" sheet the page links, its lines in order */
  const multi = (p: RegsPage): string[][] => {
    // the link sits under the total: on a group's card, or in an Other fish row's sheet
    const others = (p.keep.otherFish ?? []).map((o) => JSON.stringify(p.sheet(o.open)));
    const keys = [...new Set([JSON.stringify(p.keep), ...others].join(" ").match(/multi:r\d+/g) ?? [])];
    return keys.map((k) => sheetLines(p.sheet(k as SheetKey)!).lines);
  };

  it("Kinbasket Lake (Regions 4 and 7A): the lake's own 10 kokanee, nothing about other waters", async () => {
    expect(multi(await page("wbk:328961767", 0, 7, 15, "Wednesday")).filter((l) => /kokanee/.test(l[0]!)).map((l) => l.slice(0, 3)))
      .toEqual([["On this lake: up to 10 kokanee a day.", "At each water, also keep to that water’s own daily limit.",
        "Possession limits are a different rule."]]);
  });

  it("Kinbasket Lake's kokanee \"How this was decided\" ends on the lake's own 10, never a total across both regions", async () => {
    // (T1407 follow-up, Android proof 2026-12-08) the fish sheet's answer line said "10 a day here, for all of Regions 4
    // and 7A together.": the same false claim the multi sheet had, on another screen
    const p = await page("wbk:328961767", 0, 7, 15, "Wednesday");
    const keys = [...new Set([...JSON.stringify(p).matchAll(/"open":"([^"]+)"/g)].map((m) => m[1]!))];
    const sheets = keys.map((k) => JSON.stringify(p.sheet(k as SheetKey) ?? null));
    expect(sheets.filter((t) => /kokanee/i.test(t) && /10 a day here/.test(t)).length).toBeGreaterThan(0);
    expect(sheets.filter((t) => /Regions 4 and 7A together/.test(t))).toEqual([]);
  });

  it("the Vedder (Region 2 only): the whitefish total over every Region 2 water, the three picked lines", async () => {
    expect(multi(await page("gnis:3062", 0, 7, 15, "Wednesday")).filter((l) => /whitefish/.test(l[0]!)).map((l) => l.slice(0, 3)))
      .toEqual([["In one day, you may keep up to 15 whitefish from all waters in Region 2 together.",
        "At each water, also keep to that water’s own daily limit.", "Possession limits are a different rule."]]);
  });

  it("Williston Lake Zone B: the pike and walleye rows say their stored size limit under the name", async () => {
    const rows = (await page("wbk:-19", 0, 12, 7, "Monday")).keep.otherFish ?? [];
    expect(rows.filter((o) => o.sizes).map((o) => [o.name, o.value, o.sizes, o.sizeHint])).toEqual([
      ["Northern pike", "3 a day", ["Only 1 over 90 cm."], null], ["Walleye", "3 a day", ["Only 1 over 70 cm."], null]]);
  });

  it("(T1873) Charlie Lake and Tagish Lake: the lengths that must go back stand before the limit on big fish", async () => {
    const said = async (item: string) => ((await page(item, 0, 7, 10, "Friday")).keep.otherFish ?? [])
      .filter((o) => o.sizes || o.sizeHint).map((o) => [o.name, o.value, o.sizes ?? null, o.sizeHint]);
    expect(await said("wbk:329264876")).toEqual([
      ["Arctic grayling", "2 a day", ["30 cm or longer. Only 1 over 45 cm."], null],
      ["Walleye", "3 a day", ["Only 1 over 70 cm."], null], ["Northern pike", "3 a day", ["Only 1 over 90 cm."], null]]);
    expect(await said("wbk:328961751")).toEqual([
      ["Arctic grayling", "4 a day", ["None from 36 to 44 cm. Only 1 over 44 cm."], null],
      ["Northern pike", "4 a day", ["None from 70 to 100 cm. Only 1 over 100 cm."], null]]);
  });
});
