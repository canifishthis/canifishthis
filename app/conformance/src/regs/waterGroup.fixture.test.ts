/**
 * P15: the water map's group read through the regs store (`navRows`, `siblingOrds`) on THE COMMITTED REGS FIXTURE
 * RELEASE — the Chilliwack, Vedder, Cowichan, Kootenay Lake's three closure areas and the Zymoetz, as the release's
 * `part_geo` / `part_mark` / `part_section` / `water_exit` tables hold them (the same rows `core/src/waterNav.test.ts`
 * copies). The fixture's core holds only its 43 waters, so a mouth into a water it dropped is no exit here.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { crossDown, crossUp, markLabel, navSections, partName, spanName, stepDown, stepUp, type WaterGroup } from "@app/core";
import { loadWaterGroup, openRegsStore, RegsInputsError, siblingItems, type RegsStore } from "@app/data/regs";
import { openRegsFixtureWithLines, sectionNames, type SectionNames } from "@app/data/release/node";

let st: RegsStore, sec: SectionNames;
beforeAll(async () => { const loader = openRegsFixtureWithLines(); st = await openRegsStore(loader); sec = sectionNames(loader); });

const names = (g: WaterGroup) => g.parts.map((_, i) => partName(g, i));
// a mark with no named place (no end token) says no words: "—" here
const marks = (g: WaterGroup) => g.marks.map((m) => `${markLabel(g, m) ?? "—"}: ${m.down} → ${m.up.join(",")}`);
const steps = (g: WaterGroup) =>
  g.parts.map((_, i) => `${stepDown(g, i) ?? "-"}|${stepUp(g, i) ?? "-"}`);
/** (T780, owner 2026-11-20) A name without the review note a cut placed approximately carried in the end words of a
 *  release cut before T780 (this fixture's); a release since ships none, and `plain` changes nothing on it. */
const plain = (s: string) => s.replace(/, approximate location \([a-z]+ confidence\)/g, "");

describe("the water map's group from the fixture release", () => {
  // (T517, regs fixture r-fc17c4373686) a part is one connected run of one rule set AND one DFO salmon chain, part_ix in
  // river order: the Chilliwack's lowest rule set is cut by the chain 200 m above the Vedder Crossing Bridge (two parts,
  // one run), so five parts, every one named by its own ends; with no salmon read nothing joins (one mode)
  it("Chilliwack: five parts in river order, its four boundaries, the mouth into the Vedder's upper part", async () => {
    const g = await loadWaterGroup(st, "gnis:8634");
    const ORANGE = "Orange triangular boundary signs (200 m upstream of Vedder Crossing bridge)";
    expect(names(g)).toEqual([
      `Vedder Crossing Bridge → ${ORANGE}`,
      `${ORANGE} → Tamihi Rapids Bridge`,
      "Tamihi Rapids Bridge → 100 m below the Slesse Creek confluence",
      "100 m below the Slesse Creek confluence → Chilliwack River Eco Reserve boundary",
      // (T1191) the top part lies wholly inside the reserve, whose rule closes it: named by the area
      "Inside Chilliwack River Eco Reserve"]);
    expect(marks(g)).toEqual([
      `${ORANGE}: 0 → 1`, "Tamihi Rapids Bridge: 1 → 2", "100 m below the Slesse Creek confluence: 2 → 3",
      "Chilliwack River Eco Reserve boundary: 3 → 4"]);
    expect(steps(g)).toEqual(["-|1", "0|2", "1|3", "2|4", "3|-"]);
    // the two pieces are one run of one rule set (`grp`, `run`); the whole run's name is the one name function's over
    // the first piece's lower end and the last piece's upper end (T517, owner 2026-11-09)
    expect(g.parts.slice(0, 2).map((p) => [p.grp, p.run])).toEqual([[1, 0], [1, 0]]);
    expect(spanName(g.ends, "Chilliwack River", g.parts[0]!, g.parts[1]!)).toBe("Vedder Crossing Bridge → Tamihi Rapids Bridge");
    // (T985 #2) a release from 0.8.5 also carries the mouth's place (`at`); the exit itself is the same either way
    const { at: _at, ...exit } = g.exit!;
    expect(exit).toEqual({ item: "gnis:3062", name: "Vedder River", part: 1 });
    // (T441) named by stream key + start metre (Vedder 355999181:0, 356363467:0/4738/12723) and its lake's part
    // (T220, r-46be3c135e68) a restored braid piece joined part 0 (9 -> 10 sections; taps.py PART_RECOUNTED chw1_1010)
    // (T441) the sections are named by what they are (stream key + start metre), never by id
    // (T517) those 10 sections are the two pieces now: the mouth piece's one, the rest above the orange signs
    expect([navSections(g, 0).selected, navSections(g, 1).selected]).toEqual([
      await sec.streams([[380887781, 0]]),
      await sec.streams([[355993454, 0], [355993455, 0], [355993456, 0], [355998527, 0], [355999283, 0], [355999620, 0],
                         [356000264, 0], [380887781, 200], [380887817, 0]])]);
    expect(g.parts[0]!.box).toEqual([-121.96469, 49.096026, -121.962945, 49.097385]);
  });

  // (T517) the Vedder's one rule set is one run the salmon chain cuts at the cable car crossing: two parts, by their ends
  it("Vedder: one run in two parts, each named by its own ends", async () => {
    const g = await loadWaterGroup(st, "gnis:3062");
    const CABLE = "Cable car crossing (200 m downstream of Vedder Crossing bridge)";
    // (T441) named by stream key + start metre (Vedder 355999181:0, 356363467:0/4738/12723) and its lake's part
    expect([names(g), steps(g), marks(g), navSections(g, 0).selected, navSections(g, 1).selected]).toEqual([
      [`Mouth → ${CABLE}`, `${CABLE} → Vedder Crossing Bridge`], ["-|1", "0|-"], [`${CABLE}: 0 → 1`], [
        ...await sec.streams([[355999181, 0], [356363467, 0], [356363467, 4738]]), await sec.lake("gnis:3062", 0)],
      await sec.streams([[356363467, 12723]])]);
  });

  // (T517) the Cowichan's lowest rule set is cut by the salmon chain at the Sandy Pool sign (placed approximately)
  // (r-46e4355a7277) and at Skutz Falls, a new part end inside "CNR Mile 66 Trestle → CNR Bridge (mile 70.2)": six parts.
  // (T780) both are placed approximately; a mark says the place's name alone (`plain`: the fixture is older than T780)
  it("Cowichan: six parts in a line", async () => {
    const g = await loadWaterGroup(st, "gnis:12227");
    expect(marks(g).map(plain)).toEqual([
      "White triangle boundary sign located in Sandy Pool Regional Park: 0 → 1",
      "CNR Mile 66 Trestle: 1 → 2", "Skutz Falls: 2 → 3", "CNR Bridge (mile 70.2): 3 → 4", "Greendale Trestle: 4 → 5"]);
    expect([steps(g), g.exit]).toEqual([["-|1", "0|2", "1|3", "2|4", "3|5", "4|-"], null]);
  });

  it("KLWA: opened from any closure area, the lake's three items in the prototype's order", async () => {
    for (const id of ["wbk:-20", "wbk:-21", "wbk:-22"]) {
      const g = await loadWaterGroup(st, id);
      expect(names(g)).toEqual([
        "Kootenay Lake — Lower West Arm", "Kootenay Lake — Upper West Arm", "Kootenay Lake — Main Body"]);
      expect([marks(g), steps(g)]).toEqual([
        ["—: 0 → 1", "—: 1 → 2"], ["-|1", "0|2", "1|-"]]);
    }
  });

  it("Zymoetz: nine parts in a line, the lake part reached by the steps both ways", async () => {
    const g = await loadWaterGroup(st, "gnis:3137");
    // (T67, r-0ed3c2b2a0a7) no "Side channel" part: E15's spurious mark at the canyon is gone and the channel joins
    // the part above the canyon
    expect(names(g).map(plain)).toEqual([
      // (r-46e4355a7277) a new part end at the Hwy 16 bridge, 0.59 km above the mouth (one rule set, cut by the salmon
      // chain; placed approximately, said by its name alone since T780)
      "Mouth → Hwy 16 bridge over the Zymoetz (Copper)",
      // (T1755) the transmission line and the top of the lower gorge are places of their own, below the canyon's lower entrance
      "Hwy 16 bridge over the Zymoetz (Copper) → Transmission line crossing, 6 km up the river",
      "Transmission line crossing, 6 km up the river → Top of the lower gorge, about 8.4 km up the river",
      "Top of the lower gorge, about 8.4 km up the river → Zymoetz Canyon lower entrance",
      "Zymoetz Canyon lower entrance → Zymoetz Canyon upper entrance",
      "Zymoetz Canyon upper entrance → Limonite Creek confluence",
      // (T179) the cut 3000 m below McDonell Lake is an authored lake-offset split: it names its end (it read "A lake")
      // (T517) the run below the lake part and the run above it are two parts, each named by its own ends (they were
      // one part's two stretches, "… (2 stretches) · stretch 2 of 2")
      "Limonite Creek confluence → Bridge below McDonell Lake",
      "Bridge below McDonell Lake → McDonell Lake outlet",
      "McDonell Lake → Source"]);
    expect(steps(g)).toEqual(["-|1", "0|2", "1|3", "2|4", "3|5", "4|6", "5|7", "6|8", "7|-"]);
    expect(names(g).filter((n) => /stretch/.test(n))).toEqual([]);
  });

  // (T517) the Vedder meets the Chilliwack at its upper part (index 1), the Chilliwack the Vedder at its lowest (0)
  it("water_continue: the Vedder goes on from the Chilliwack — ▲ from the Vedder's top part, ▼ from the Chilliwack's lowest part", async () => {
    const [ved, chw] = await Promise.all([loadWaterGroup(st, "gnis:3062"), loadWaterGroup(st, "gnis:8634")]);
    const fromChw = { item: "gnis:8634", name: "Chilliwack River", part: 0, at: 1 };
    expect([ved.prev, ved.next, crossUp(ved, 0), crossUp(ved, 1), crossDown(ved, 0), crossDown(ved, 1)]).toEqual([
      fromChw, null, null, fromChw, null, null]);
    expect([chw.next, chw.prev, chw.parts.map((_, i) => crossDown(chw, i)?.item ?? "-")]).toEqual([
      { item: "gnis:3062", name: "Vedder River", part: 1, at: 0 }, null, ["gnis:3062", "-", "-", "-", "-"]]);
  });

  it("no other fixture water crosses: the Cowichan, the Zymoetz and the KLWA lake", async () => {
    for (const id of ["gnis:12227", "gnis:3137", "wbk:-20"]) {
      const g = await loadWaterGroup(st, id);
      expect([id, g.next, g.prev]).toEqual([id, null, null]);
    }
  });

  it("selected is exactly the part's part_section rows, for every part of every fixture water", async () => {
    const w = await st.water();
    for (const id of ["gnis:8634", "gnis:3062", "gnis:12227", "wbk:-21", "gnis:3137"]) {
      const g = await loadWaterGroup(st, id);
      for (let i = 0; i < g.parts.length; i += 1) {
        const p = g.parts[i]!;
        const ord = await st.itemOrd(p.item);
        const rows = await w.all("SELECT sid FROM part_section WHERE ord = ? AND part_ix = ? ORDER BY sid", ord, p.partIx);
        const { selected, water } = navSections(g, i);
        // (T517) each entry is one part (no salmon read: nothing joined): it lights exactly its part's rows
        const part = g.parts.flatMap((q) => (q.item === p.item && q.partIx === p.partIx ? q.sids : [])).sort((a, b) => a - b);
        expect([id, i, part]).toEqual([id, i, rows.map((r) => Number(r.sid))]);
        expect(selected.every((s) => part.includes(s))).toBe(true);
        expect(selected.length).toBeGreaterThan(0);
        // the rest of the water is every other part's, and never the selected part's
        expect(water.filter((s) => selected.includes(s))).toEqual([]);
        expect(selected.length + water.length).toBe(g.parts.reduce((k, q) => k + q.sids.length, 0));
      }
    }
  });

  it("(T58) siblingItems: a closure area -> its lake's three areas; a river -> itself; a water not held -> none", async () => {
    const all = await Promise.all(["wbk:-20", "wbk:-21", "wbk:-22", "gnis:8634", "gnis:0"].map((id) => siblingItems(st, id)));
    const klwa = ["wbk:-20", "wbk:-21", "wbk:-22"];
    expect(all).toEqual([klwa, klwa, klwa, ["gnis:8634"], []]);
  });

  it("a water the store does not hold is refused, by name", async () => {
    await expect(loadWaterGroup(st, "gnis:0")).rejects.toThrow(new RegsInputsError("water map: no water gnis:0 in the regs store"));
  });
});
