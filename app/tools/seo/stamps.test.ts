/**
 * (T1563, AGENTS 20a) THE SITE SAYS THE STAMP LINES THE APP DRAWS. The 0.12.0-rc.3 rehearsal stopped at the page-vs-app
 * check (`verifyAgainstApp`): #900 put "You need <stamp ›> <when>" under trout rows (`TroutRowVM.stamps`) and under the
 * Salmon head (`KeepVM.salmonStamps`), and the page model said neither. The check also read a row's stamp Line run by run
 * (its run types "text" / "link" as words). Release-free: a fixture page with both lines planted.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { Line, RegsPage, TroutVM } from "@app/core";
import { openFixture, TODAY } from "./fixture";
import { appPage, listWaterOrds, partModel, waterModel, type WaterModel } from "./model";
import { sentenceTopics } from "./topics";
import { verifyAgainstApp } from "./verify";

const stamp = (name: string, when: string): Line =>
  [{ t: "text", s: "You need " }, { t: "link", s: `${name} ›`, open: { tab: "licence" } }, { t: "text", s: ` ${when}` }];
const STEELHEAD = stamp("Steelhead Conservation Surcharge Stamp", "only if you fish for steelhead, even to release them");
const SALMON = stamp("Conservation Surcharge Stamp for salmon", "only if you keep salmon (not kokanee)");

let page: RegsPage, water: WaterModel;
beforeAll(async () => {
  const { store } = await openFixture();
  for (const ord of await listWaterOrds(store)) {
    const m = await waterModel(store, null, ord, TODAY);
    if (!m) continue;
    for (const p of m.parts) {
      const pg = await appPage(store, null, m.id, p.partIx, TODAY);
      if (pg.keep.trout?.kind === "table" && pg.keep.trout.boxes.some((b) => b.rows.length)) { page = pg; water = { ...m, parts: [m.parts.find((x) => x.partIx === p.partIx)!] }; return; }
    }
  }
});

/** the page with no stamp line (a fixture re-cut from a release with stamps carries its own), then, `plant`: the steelhead
 *  line under its first trout row and the salmon line under the Salmon head */
function planted(p: RegsPage, plant = true): RegsPage {
  const t = p.keep.trout as TroutVM;
  const boxes = t.boxes.map((b, i) => ({ ...b, rows: b.rows.map((r, j) => ({ ...r, stamps: plant && i === 0 && j === 0 ? [STEELHEAD] : [] })) }));
  const { salmonStamps: _s, ...keep } = p.keep;
  return { ...p, keep: { ...keep, trout: { ...t, boxes }, ...(plant ? { salmonStamps: [SALMON] } : {}) } };
}
/** the fixture water's model, its one part drawn from `p` */
const modelOf = (p: RegsPage): WaterModel => ({ ...water, parts: [{ ...water.parts[0]!, ...partModel(p) }] });

describe("(T1563) the stamp lines on the site", () => {
  it("a fixture page with a trout table was found", () => { expect(page).toBeDefined(); });

  it("the page holds both lines (its words, the in-app link left out), and agrees with the app", () => {
    const p = planted(page), m = modelOf(p);
    const sec = m.parts[0]!.sections.find((s) => s.title === "Licence stamps");
    expect(sec?.items.map((i) => i.text)).toEqual([
      "You need only if you fish for steelhead, even to release them", "You need only if you keep salmon (not kokanee)"]);
    expect(verifyAgainstApp(m, [p])).toEqual([]);
  });

  it("(T1837) a class that may not apply here says why, under its line", () => {
    const WHY = "Stellako River’s Class II covers its tributaries. Endako River has its own line in the B.C. Synopsis without Classified Waters, so it may not apply here. Check with a CO.";
    const NEED = { name: "Classified Waters Licence", terms: [], when: "", price: null, book: ["The book's words."], why: WHY };
    const p = { ...planted(page), licence: { question: null, questionTerms: [], axes: [], label: "", blocks: [
      { cls: "classbox", head: "Classified (Class II)", terms: [], body: "whenever this water is open", why: WHY },
      { cls: "needs", label: "You need", items: [NEED], onlyIf: null, priceNote: null }] } } as RegsPage;
    const m = modelOf(p);
    expect(m.parts[0]!.sections.find((s) => s.title === "Licence")?.items.map((i) => i.text)).toEqual(
      ["Classified (Class II)", "whenever this water is open", WHY, WHY, "The book's words."]);
    expect(verifyAgainstApp(m, [p])).toEqual([]);
  });

  it("the check catches a page that drops them (mutation: the model of the page without the lines)", () => {
    const p = planted(page), m = modelOf(planted(page, false));   // the model of the page without them, held to the planted page
    const bad = verifyAgainstApp(m, [p]);
    expect(bad.some((b) => b.includes(`trout table says "You need only if you fish for steelhead`))).toBe(true);
    expect(bad.some((b) => b.includes(`the app says "You need only if you keep salmon`))).toBe(true);
    expect(bad.filter((b) => /says "(text|link)"/.test(b))).toEqual([]);   // run types are never words
  });

  it("a stamp line puts no water on a topic list (it is about the licence, not the water's rules)", () => {
    const licence = modelOf(planted(page)).parts[0]!.sections.filter((s) => s.title === "Licence stamps");
    expect(licence.map((s) => s.items.length)).toEqual([2]);
    expect([...sentenceTopics(licence)]).toEqual([]);
  });
});
