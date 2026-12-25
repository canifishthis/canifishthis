/**
 * (T1947, owner 2026-12-24, q-words-114: "Yes, with the federal law as the source") THE FEDERAL LAW'S STEELHEAD DUTY on a stream
 * the book prints no such line for: said on the steelhead's sheet with the law's link, listed under "Federal law" among all
 * sources, and never drawn as a place's own rules.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, type RegsPage } from "@app/core";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { openMiniRelease } from "@app/data/release/node";

const DAY = { month: 9, day: 15 };
const LINE = "Once you have kept 1 steelhead here, stop fishing this river for the rest of the day: the whole river, not only this stretch.";

const LAW = "z1:steelhead_stop_law::steelhead_stop_law.r1";
const LINK = { t: "web", s: "example.org", url: "https://example.org/mini-law/page-3.html" };

/** every object under `v` that is a step of "How this was decided" (a kicker and its rule) */
function steps(v: unknown, out: { kicker: string; rule: string }[] = []): { kicker: string; rule: string }[] {
  if (Array.isArray(v)) v.forEach((x) => steps(x, out));
  else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.kicker === "string" && typeof o.rule === "string") out.push({ kicker: o.kicker, rule: o.rule });
    Object.values(o).forEach((x) => steps(x, out));
  }
  return out;
}

/** every string under `v` */
function words(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => words(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => words(x, out));
  return out;
}

async function pages(): Promise<RegsPage[]> {
  const store = await openRegsStore(openMiniRelease()), water = await store.water();
  const parts = await water.all("SELECT s.text item, p.part_ix ix FROM part p JOIN item i USING (item_ord) JOIN str s ON s.id = i.item_id WHERE p.akey IS NOT NULL ORDER BY 1, 2");
  const out: RegsPage[] = [];
  for (const p of parts) {
    const inp = await loadRegsInputs(store, { kind: "part", item: String(p.item), partIx: Number(p.ix) }, DAY, "Wednesday", 2027);
    out.push(buildRegsPage(inp, { today: DAY, who: { age: "adult", residency: "resident" } }));
  }
  return out;
}

describe("the federal law's steelhead duty", () => {
  it("is on the steelhead's sheet with the law's link, and under its own name among all sources", async () => {
    const page = (await pages()).find((p) => p.header.name === "Fixture River")!;
    const sheet = page.sheet("tf:ST")!, all = page.sheet("src:all")!;
    expect(words(sheet).filter((w) => w.startsWith("Once you have kept"))).toEqual([LINE]);
    const groups = (vm: typeof all) => vm.blocks.flatMap((b) => (b.k === "sources" ? b.groups : [])).filter((g) => g.where === "Federal law");
    for (const vm of [sheet, all]) expect(groups(vm).flatMap((g) => g.rows).map((r) => [r.key, r.book])).toEqual([[LAW, [LINK]]]);
    const step = sheet.blocks.flatMap((b) => steps(b)).filter((x) => x.rule === LAW);
    expect(step.map((x) => x.kicker)).toEqual(["Federal law"]);
  });
  it("is never drawn as a place's own rules, and its own sheet names the law", async () => {
    const all = await pages();
    expect(all.flatMap((p) => p.keep.caveats).filter((c) => c.items.some((i) => i.rule === LAW))).toEqual([]);
    expect(all.find((p) => p.header.name === "Fixture River")!.sheet(`rule:${LAW}`)?.sub).toBe("Federal law");
  });
});
