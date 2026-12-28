/**
 * T216: "How this was decided" for an angler — the rules that applied, in layers (this water → base → exceptions), what
 * each did today and why, each step with its printed page. Pinned on real cases: on the committed regs fixture release
 * the Fraser's two-region part, a sub-cap (the Bella Coola) and a spring closure lifted by a listed water's row (Glenn
 * Creek, Region 4); on the live release (skipped by name without one) a listed Region 5 stream whose row lifts the
 * spring closure (Williams Lake River) and a closed water (Chimney Creek above Brunson Lake in the spring closure).
 */
import { describe, expect, it } from "vitest";
import { buildModel, FISH, makePlace, plain, plainRowOf, plainRowSeams, settle, type DecidedStoryVM, type PlainRowVM } from "@app/core";
import { loadRegsInputs, openRegsStore, type RegsStore } from "@app/data/regs";
import { openRegsFixture, sectionNames } from "@app/data/release/node";
import { liveRelease, openReleaseDir } from "../fixtureRelease";

async function rowsOf(st: RegsStore, item: string, partIx: number, month: number, day: number): Promise<PlainRowVM[]> {
  const inp = await loadRegsInputs(st, { kind: "part", item, partIx }, { month, day }, "Saturday", 2026);
  const place = makePlace(inp), settled = settle(inp, place), card = buildModel(inp, place, settled), seams = plainRowSeams(inp, FISH);
  return card.rows.map((_, i) => plainRowOf(i, { inp, card, settled, seams }));
}
const storyOf = (rows: PlainRowVM[], title: RegExp): DecidedStoryVM => rows.find((r) => title.test(r.title))!.ladder.story!;
/** The layer heads, in order. */
const heads = (s: DecidedStoryVM) => s.layers.map((l) => l.head);
/** Every step as "<says> <pages> | <verdict> | <why>". */
const steps = (s: DecidedStoryVM, head?: RegExp) => s.layers.filter((l) => !head || head.test(l.head))
  .flatMap((l) => l.steps.map((t) => `${plain(t.says)} ${plain(t.book)} | ${t.verdict} | ${t.why}`));
const byOf = (s: DecidedStoryVM, says: RegExp) => plain(s.layers.flatMap((l) => l.steps).find((t) => says.test(plain(t.says)))!.by);

/** The Fraser's Regions 3 and 5 part: Region 5's line up to Region 3's (T1474: the Region 3 line meets the river more
 *  than once there, so its end is named by its km). */
const fraserPart = () => sectionNames(openRegsFixture()).part("gnis:39325", "region_line:5", "region_line:3@km452.8");
/** The Bella Coola's part from its mouth up to the Talchako's confluence (the Atnarko/Bella Coola row's extent). */
const bellaCoolaPart = () => sectionNames(openRegsFixture()).part("gnis:11611", "mouth",
  "atnarko_bella_coola_rivers_includes_tributaries_exce__talchako_river_into_bella_coola_river");

describe("T216 on the fixture release", () => {
  // (T278, regs fixture on r-62e2f3a8c81e) the Fraser's tidal cut at the CPR Bridge at Mission took its old part 3: the Regions 3 and 5 part is 13 now (was 14)
  // (T517, regs fixture r-fc17c4373686) part_ix is river order: "Region 5 boundary → Region 3 boundary" is part 14
  it("the Fraser, part 14 (Regions 3 and 5), Oct 10: both regions' bases, the river's own closure decides, each region's limit overridden by it", async () => {
    // (T667) the part by its ENDS, never its number (it was 14, 13, 14 over three releases): Region 5's line up to Region 3's
    const part = await fraserPart();
    const rows = await rowsOf(await openRegsStore(openRegsFixture()), "gnis:39325", part, 10, 10);
    const tc = storyOf(rows, /^Brook trout/);
    expect(tc.notes).toEqual(["This stretch is in Region 3 and Region 5, so both regions’ rules apply here."]);
    // (T1343 review, owner 2026-12-04 "B: flip the list") the rule closest to this water first, the province's last
    expect(heads(tc)).toEqual(["This water’s own rules: Fraser River (Region 3 table)", "This water’s own rules: Fraser River (Region 5 table)",
      "Base rules for the region: Region 3", "Base rules for the region: Region 5", "Base rules for all of B.C."]);
    expect(steps(tc, /Region 3 table/)).toEqual(["No fishing for trout and char, Oct 1–31. B.C. Synopsis p.30 ↗ | Sets the answer | "
      + "A closure wins over any limit that lets you keep fish."]);
    expect(steps(tc, /Region 5 table/)).toEqual(["No fishing for trout and char, Oct 1–31. B.C. Synopsis p.45 ↗ | Says the same | "
      + "Fraser River’s own rule says the same. Nothing changes."]);
    expect(steps(tc, /region: Region 5$/)[1]).toBe("Keep up to 5 trout and char a day, all kinds together. B.C. Synopsis p.42 ↗ | Replaced | "
      + "Fraser River’s own rule is a closure. A closure wins over an opening.");
    expect(byOf(tc, /^Keep up to 5 trout and char/)).toBe("The rule used instead: No fishing for trout and char, Oct 1–31. B.C. Synopsis p.30 ↗");
    expect(tc.answer).toBe("The answer {day}: Closed here.");
    // two regions, same rank: the stricter limit wins (Region 3's 2 burbot over Region 5's 5)
    const bb = storyOf(rows, /^Burbot/);
    expect(steps(bb, /^Base rules for the region/)).toEqual([
      "Keep up to 2 burbot a day. B.C. Synopsis p.28 ↗ | Sets the answer | No rule on this water changes the base rule. The base rule is used.",
      "Possession: 2 days’ quota. Fish at home don’t count. B.C. Synopsis p.28 ↗ | Also applies | How many you may have at once, counting fish kept on earlier days.",
      "Possession: 2 days’ quota. Fish at home don’t count. B.C. Synopsis p.42 ↗ | Also applies | How many you may have at once, counting fish kept on earlier days.",
      "Keep up to 5 burbot a day. B.C. Synopsis p.42 ↗ | Replaced | The Region 3 rule is stricter. The stricter rule wins."]);
  });

  // (T794 item 3, r-c7c6b2422c65) Atnarko r12 ends at its mouth, so the side-channel part merged into this one: the
  // Bella Coola has ONE part now (it was part 1 of 2); found by its ends, so the number never mattered here
  it("a sub-cap: the Bella Coola, mouth to the Talchako, May 1 — the region's 5 lowered to 2 in streams, smaller caps inside it, the river's own row decides", async () => {
    const part = await bellaCoolaPart();
    const s = storyOf(await rowsOf(await openRegsStore(openRegsFixture()), "gnis:11611", part, 5, 1), /^Trout and char/);
    expect(heads(s)).toEqual(["This water’s own rules: Bella Coola River", "Base rules for the region: Region 5", "Base rules for all of B.C."]);
    expect(steps(s, /region: Region 5$/).slice(0, 4).map((x) => x.split(" | ").slice(1).join(" | "))).toEqual([
      "Also applies | The overall daily limit: these fish count toward it.",
      "Lowers the limit | A lower limit for this kind of water. When two limits apply, the stricter one wins.",
      "Limits some fish | A smaller cap inside the daily limit: these fish count toward the total, but no more than this.",
      "Limits some fish | A smaller cap inside the daily limit: these fish count toward the total, but no more than this."]);
    expect(steps(s, /region: Region 5$/)[3]).toMatch(/^Keep up to 1 Dolly Varden\/bull trout a day\. B.C. Synopsis p\.42 ↗/);
    expect(steps(s, /: Bella Coola/)[0]).toBe("Keep up to 2 cutthroat trout, Dolly Varden/bull trout, brook trout, brown trout, lake trout and rainbow "
      + "trout a day, all kinds together, 25 cm (9.8 in) or longer, Apr 1–May 31. B.C. Synopsis p.43 ↗ | Sets the answer | "
      + "This water’s own rule wins over the region’s rule.");
    expect(s.answer).toBe("The answer {day}: 2 a day here.");
  });

  it("a spring closure lifted by a listed water's row: Glenn Creek (Region 4), May 1", async () => {
    const s = storyOf(await rowsOf(await openRegsStore(openRegsFixture()), "gnis:10457", 0, 5, 1), /^Rainbow trout/);
    const lift = s.layers.flatMap((l) => l.steps).find((t) => /no fishing, Apr 1–Jun 14/.test(plain(t.says)))!;
    expect([lift.verdict, lift.why, plain(lift.book)]).toEqual(["Lifted here",
      "Duncan River’s own rule lifts this rule here. A water’s own rule wins over the region’s rule.", "B.C. Synopsis p.34 ↗"]);
    expect(plain(lift.by)).toBe("The rule that lifts it: Spring stream closure lifted — downstream of Duncan Lake B.C. Synopsis p.36 ↗");
  });

  it("every step of every row of every fixture case cites a printed page; every layer has a step", async () => {
    const st = await openRegsStore(openRegsFixture());
    // (T794 item 3, r-c7c6b2422c65) the cases above by their ENDS, never a typed part number: the Bella Coola's typed
    // part 1 vanished when its side-channel part merged into part 0, and the Fraser's typed 13 had already drifted to 14
    const cases = [["gnis:39325", await fraserPart(), 10, 10], ["gnis:11611", await bellaCoolaPart(), 5, 1],
      ["gnis:10457", 0, 5, 1], ["gnis:3062", 0, 5, 15]] as const;
    for (const [item, partIx, m, d] of cases) {
      for (const r of await rowsOf(st, item, partIx, m, d)) {
        const s = r.ladder.story!;
        for (const l of s.layers) {
          expect(l.steps.length, `${item} ${r.title} ${l.head}`).toBeGreaterThan(0);
          for (const t of l.steps) expect(t.book.some((x) => x.t === "book"), `${item} ${r.title} ${plain(t.says)}`).toBe(true);
        }
      }
    }
  });
});

const LIVE = liveRelease();
describe.skipIf(!LIVE)(`T216 on the live release (${LIVE ?? "absent"})`, () => {
  it("a listed Region 5 stream: Williams Lake River, May 15 — its own row lifts the spring closure", async () => {
    const s = storyOf(await rowsOf(await openRegsStore(openReleaseDir(LIVE!)), "gnis:27764", 0, 5, 15), /^Trout and char/);
    expect(heads(s)).toEqual(["Rules for this area of the region: Fraser and Thompson watersheds in Region 5",
      "Base rules for the region: Region 5", "Base rules for all of B.C."]);
    const [lift] = s.layers[0]!.steps;
    expect([plain(lift!.says), lift!.verdict, lift!.why, plain(lift!.book), plain(lift!.by)]).toEqual([
      "No fishing in streams, Apr 1-Jun 30: Fraser and Thompson watersheds in Region 5, except the Fraser mainstem", "Lifted here",
      "Williams Lake River’s own rule lifts this rule here. A water’s own rule wins over the region’s rule.", "B.C. Synopsis p.42 ↗",
      "The rule that lifts it: Spring stream closure lifted B.C. Synopsis p.47 ↗"]);
    expect(s.answer).toBe("The answer {day}: 2 a day here, and they count toward 5 a day in Region 5.");
  });

  it("a closed water: Chimney Creek above Brunson Lake, May 15 — the spring closure decides; the region's limits lose to it", async () => {
    // (T517) part_ix is river order: "Brunson Lake → Source" is part 1 ("Mouth → Brunson Lake outlet" is 0)
    // (T667) the part by its ENDS: Brunson Lake's inlet up to the source
    const part = await sectionNames(openReleaseDir(LIVE!)).part("gnis:39269", "lake_inlet:wbk:329370951", "source");
    const s = storyOf(await rowsOf(await openRegsStore(openReleaseDir(LIVE!)), "gnis:39269", part, 5, 15), /^Brook trout/);
    expect(steps(s, /: Fraser and Thompson/)).toEqual(["No fishing in streams, Apr 1-Jun 30: Fraser and Thompson watersheds in Region 5, "
      + "except the Fraser mainstem B.C. Synopsis p.42 ↗ | Sets the answer | A closure wins over any limit that lets you keep fish."]);
    expect(steps(s, /region: Region 5$/)).toContain("Keep up to 5 burbot a day. B.C. Synopsis p.42 ↗ | Replaced | "
      + "The rule for Fraser and Thompson watersheds in Region 5 is a closure. A closure wins over an opening.");
    expect(s.answer).toBe("The answer {day}: Closed here.");
  });
});
