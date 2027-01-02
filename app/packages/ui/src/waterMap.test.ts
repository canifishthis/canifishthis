/**
 * P15: the water map's state and view model over A RELEASE'S OWN TABLES (`part_geo`, `part_mark`, `part_section`,
 * `water_exit`), on two releases (T667 slice 8):
 *   the mini release      what the map does with ANY water: the steps, the marks, the list, the frame, the mouth. Invented
 *                         waters the real pipeline cut (Fixture River, Mock Creek, Stub Creek), so every sentence is typed
 *                         whole and no re-cut moves one
 *   the regs fixture      the real-water walks, for what the mini world does not hold: a river that goes on as another
 *                         (Chilliwack / Vedder), a split lake (Kootenay Lake), a mouth on tidal water (the Coquitlam), a
 *                         tidal piece on a river with boundary marks, side channels and forks (the Skeena), a zone inside a
 *                         stretch (the Fraser)
 */
import { beforeAll, describe, expect, it } from "vitest";
import { markLabel, partBounds, partName, partWhere, type WaterGroup } from "@app/core";
import { loadWaterGroup, openRegsStore, outsideBc, type RegsStore } from "@app/data/regs";
import { openMiniRelease, openRegsFixtureWithLines, sectionNames, type SectionNames } from "@app/data/release/node";
import type { ItemId, SectionId } from "@app/data";
import { outsideTap } from "./frameView";
import { carryFrame } from "./carry";
import { HOME, reduce, type Route } from "./route";
import {
  crossAction, exitAction, markTap, partAction, showRegsActions, waterMapStart, waterMapStartIx, waterMapStep, waterMapView, withLabelRoom,
  type WaterMapAction,
  type WaterMapState,
} from "./waterMap";

let st: RegsStore;
let sec: SectionNames;
/** the mini release's store and names: Fixture River gnis:990001 (stream key 900000001), Mock Creek gnis:990002
 *  (900000002), Stub Creek gnis:990004 (900000004) */
let mini: RegsStore, miniSec: SectionNames;
// (T667) parts are named by their ENDS or by a place on them, never typed as numbers (`part_ix` is river order: one more
// cut renumbers the ones above it). (T768) Nor is a water's whole list of parts typed here: that is the content pin's
// (conformance/src/regs/waterGroup.fixture.test.ts); `tools/part-end-proof.mjs` proves a new end fails only there.
const SKEENA_HOST_CHANNEL = 360216952;   // the Exchamsiks host channel's FWA stream key (a key is a name; its part number is not)
let SK_RESERVE: number, SK_RESERVE_UP: number, SK_EXCHAMSIKS_UP: number, SK_SIDE: number;
beforeAll(async () => {
  const loader = openRegsFixtureWithLines(); st = await openRegsStore(loader); sec = sectionNames(loader);
  const invented = openMiniRelease(); mini = await openRegsStore(invented); miniSec = sectionNames(invented);
  // (T678 junctions, r-adc4e248a163) the main stem just above the Reserve is a part of its own: the false junction that
  // joined it to the stretch below the Reserve is gone (same rule key as that stretch)
  SK_RESERVE = await sec.part("gnis:2936", "area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5",
    "area:SKEENA RIVER ECOLOGICAL RESERVE@near:skeena_river__exchamsiks_river_into_skeena_river");
  SK_RESERVE_UP = await sec.part("gnis:2936", "area:SKEENA RIVER ECOLOGICAL RESERVE@near:skeena_river__exchamsiks_river_into_skeena_river",
    "skeena_river__exchamsiks_river_into_skeena_river");
  // (r-46e4355a7277) the run above the Exchamsiks ends at the Lakelse confluence now (a new part end; it ran to the Zymagotitz)
  SK_EXCHAMSIKS_UP = await sec.part("gnis:2936", "skeena_river__exchamsiks_river_into_skeena_river",
    "skeena_river__lakelse_river_into_skeena_river");
  SK_SIDE = await sec.partAt("gnis:2936", SKEENA_HOST_CHANNEL, 1017);   // the Exchamsiks host channel above the cut: a part with no ends
});

const run = (g: WaterGroup, s: WaterMapState, ...as: WaterMapAction[]) => as.reduce((x, a) => waterMapStep(g, x, a), s);
const view = (g: WaterGroup, s: WaterMapState) => waterMapView(g, s)!;
/** What the bar says, whole. */
const bar = (g: WaterGroup, s: WaterMapState) => {
  const v = view(g, s);
  return `${v.where} | ${v.current.name} | ${v.down.label}${v.down.disabled ? " (off)" : ""} | ${v.up.label}`
    + `${v.up.disabled ? " (off)" : ""}${v.exit ? ` | ${v.exit.label}` : ""}`;
};
/** (T768) A bar's lead as the group says it ("Part k of N · Water | name"): counts and names come from the water's group
 *  (the one content pin is conformance waterGroup.fixture.test.ts), never typed here. */
const lead = (g: WaterGroup, i: number) => `${partWhere(g, i)} | ${partName(g, i)}`;
// (T517) the Chilliwack's lowest rule set is cut in two by the DFO salmon chain 200 m above the Vedder Crossing bridge:
// five parts in river order (part_ix = the order), the lowest two one run of one rule set
describe("the Chilliwack: ▼ / ▲ through its five parts, the ends disabled, the mouth's exit", () => {
  it("from the mouth part to the top and back", async () => {
    const g = await loadWaterGroup(st, "gnis:8634");
    let s = waterMapStart(waterMapStartIx(g, "gnis:8634", 0));     // part_ix 0 is the mouth part (river order)
    expect(s.at).toBe(0);
    expect(bar(g, s)).toBe(lead(g, 0)
      // ▼ at the mouth part goes on into the Vedder (`water_continue`); "Flows into" stays
      + " | Downstream into Vedder River | Upstream | Flows into Vedder River");
    // (T517) the mouth meets the Vedder's upper part (the Vedder is two parts of one run too)
    expect(view(g, s).exit).toEqual({ label: "Flows into Vedder River", name: "Vedder River", item: "gnis:3062", part: 1 });
    const seen = [bar(g, s)];
    const top = g.parts.length - 1;
    for (let k = 0; k < top + 1; k += 1) { s = run(g, s, { type: "up" }); seen.push(bar(g, s)); }
    // one ▲ per part above the mouth part, then the top again: ▲ at the top changes nothing
    expect(seen.slice(1)).toEqual([
      ...Array.from({ length: top }, (_, i) => i + 1).map((i) =>
        `${lead(g, i)} | Downstream | ${i === top ? "Highest part (off)" : "Upstream"}`),
      `${lead(g, top)} | Downstream | Highest part (off)`,
    ]);
    s = run(g, s, ...Array.from({ length: top }, () => ({ type: "down" }) as const));
    expect(s).toEqual(waterMapStart(0));
  });
  // where the map's index is not the part's (the Skeena: its tidal part 0 is no entry), the part's own part_ix
  it("Show regulations for this part, on a water whose tidal piece is no entry: the part's own part_ix", async () => {
    const sk = await loadWaterGroup(st, "gnis:2936");
    expect(view(sk, waterMapStart(SK_EXCHAMSIKS_UP - 1)).regs).toEqual({ item: "gnis:2936", partIx: SK_EXCHAMSIKS_UP });
  });
});

describe("(T150) the parts of a split lake, listed under the map", () => {
  it("a split lake: its closure areas are the list (each its own water, named beside), the area shown marked", async () => {
    const g = await loadWaterGroup(st, "wbk:-20");
    const at = waterMapStartIx(g, "wbk:-20", 0);
    const l = view(g, waterMapStart(at)).list!;
    expect([l.rows.length > 1, l.rows.filter((r) => r.here).map((r) => r.item), l.toggle])
      .toEqual([true, ["wbk:-20"], `Show all ${g.parts.length} parts`]);
    // (T1140) each row by its name and its own water (several waters in one list), never a number
    expect(l.rows.every((r) => r.aria === (r.note && r.note !== r.name ? `${r.name}, ${r.note}` : r.name))).toBe(true);
  });

  it("(T1347) a lake with nowhere to step hides the Highest / Lowest part buttons; a river keeps them, a split lake steps", async () => {
    const lake = await loadWaterGroup(st, "wbk:-20");
    const river = await loadWaterGroup(st, "gnis:8634");
    const oneLake = { ...lake, parts: lake.parts.slice(0, 1) } as WaterGroup;
    const oneRiver = { ...river, parts: river.parts.slice(0, 1) } as WaterGroup;
    expect([view(oneLake, waterMapStart(0)).steps, view(oneRiver, waterMapStart(0)).steps, view(river, waterMapStart(0)).steps])
      .toEqual([false, true, true]);
    expect(view(lake, waterMapStart(waterMapStartIx(lake, "wbk:-20", 0))).steps).toBe(true);   // areas of one lake: ▲ ▼ go between them
  });

});

// (T750, owner 2026-11-14 on staging, the Skeena's part 2 of 18: "navigating up the skeena it gives a branching option. we
// should only have up or downastream that access all components. we just need to choose the most sensible next item. for
// example here which ever has a lower downstream item maybe.") The Reserve's part forks upstream in the marks (the main
// stem above it, and the km-less side channel that leaves it further up and rejoins at the Exchamsiks): ▲ takes the
// next part in the water's one line (the release's river order, the parts list's order), the main stem, whose
// downstream end is the lower; the next ▲ the side channel; the next the Exchamsiks stretch. No chooser, ever.
describe("(T750) no fork: the Skeena's Ecological Reserve steps up one line", () => {
  it("▲ from the Reserve: the main stem above it, then the side channel, then above the Exchamsiks; ▼ the same way back", async () => {
    const g = await loadWaterGroup(st, "gnis:2936");
    const ix = (partIx: number) => waterMapStartIx(g, "gnis:2936", partIx);
    const reserve = waterMapStart(ix(SK_RESERVE));
    // (T1191) a part wholly inside an area whose rule binds it is named by the area; its two ends keep their words
    expect([view(g, reserve).current.name, view(g, reserve).up]).toEqual([
      "Inside Skeena River Eco Reserve",
      { label: "Upstream", aria: "Upstream", disabled: false, cross: null }]);
    const ups = [run(g, reserve, { type: "up" }), run(g, reserve, { type: "up" }, { type: "up" }),
                 run(g, reserve, { type: "up" }, { type: "up" }, { type: "up" })];
    expect(ups).toEqual([waterMapStart(ix(SK_RESERVE_UP)), waterMapStart(ix(SK_SIDE)), waterMapStart(ix(SK_EXCHAMSIKS_UP))]);
    expect(ups.map((s) => view(g, s).current.name)).toEqual([
      "Skeena River Eco Reserve boundary near the Exchamsiks River confluence → Exchamsiks River confluence",
      // (T1140, owner 2026-11-25 17:31: "The data's own label") the side channel, which has no ends of its own, by the
      // release's own words for it — since T1199 (PR 391, the 0.10.0 cut) the cut puts it inside the Reserve, so it is named
      // by the area it lies inside (T1191: as a side channel, apart from the main stem's "Inside …" part); (T768) the
      // third is the run above the Exchamsiks, whatever part end it runs up to
      "Side channel inside Skeena River Eco Reserve",
      partName(g, ix(SK_EXCHAMSIKS_UP))]);
    expect(partName(g, ix(SK_EXCHAMSIKS_UP))).toMatch(/^Exchamsiks River confluence → /);
    // and back down the same line
    expect(run(g, ups[2]!, { type: "down" }, { type: "down" }, { type: "down" })).toEqual(reserve);
    // the line IS the parts list's order (one order, every screen)
    expect(view(g, reserve).list!.rows.map((r) => r.ix)).toEqual(g.parts.map((_, i) => i));
  });
});

// (T1922, owner 2026-12-24: "should have no outside bc lines or cards for them or way to select them .. only thing allowed would
// be a connector line on map") the Columbia ends at the border, the Kootenay crosses it twice
// MUTATION: list the piece again, or drop the border's mark, or let a tap on it through
describe("(T1922) water outside B.C. is never a part", () => {
  it("the list, the step and the names hold the parts in B.C. alone; a tap there moves nothing; the border's mark says its one side", async () => {
    const seen: string[] = [];
    for (const id of ["gnis:37414", "gnis:14097"]) {
      const ord = (await st.itemOrd(id))!, out = (await st.parts(ord)).filter(outsideBc).map((p) => p.partIx);
      expect(out).toHaveLength(1);
      const g = await loadWaterGroup(st, id), s = waterMapStart(1);
      expect(g.parts.some((p) => p.pieces.includes(out[0]!))).toBe(false);
      expect(view(g, s).list!.rows.map((r) => r.name).filter((n) => /outside B\.C\./.test(n))).toEqual([]);
      const sid = (await st.navRows(ord)).sections.find((x) => x.partIx === out[0])!.sid;
      expect(run(g, s, { type: "section", sid })).toBe(s);
      expect([await outsideTap(st, id as ItemId, sid as SectionId), await outsideTap(st, id as ItemId, g.parts[0]!.sids[0] as SectionId)])
        .toEqual([true, false]);
      g.marks.forEach((m, ix) => {
        if (m.down !== null && m.up.length) return;
        const pop = view(g, run(g, s, { type: "mark", ix })).pop!;
        expect(pop.up.length + pop.down.length).toBe(1);
        seen.push(`${id} ${pop.title}`);
      });
    }
    expect(seen.length).toBeGreaterThan(1);
    // a data update never leaves the reader on such a piece: a tap at the border comes back on the side in B.C.
    for (const id of ["gnis:37414", "gnis:14097"]) {
      const ord = (await st.itemOrd(id))!, nav = await st.navRows(ord), out = new Set((await st.parts(ord)).filter(outsideBc).map((p) => p.partIx));
      for (const m of nav.marks.filter((x) => out.has(x.down) || x.up.some((u) => out.has(u)))) {
        const f = await carryFrame({ item: id as ItemId, part: null, tapSid: null, at: null, view: "map" }, st, st);
        expect(f!.part).toBeNull();
        const on = [m.down, ...m.up].filter((ix) => !out.has(ix));
        const got = (await carryFrame({ item: id as ItemId, part: [...out][0]!, tapSid: null, at: { lon: m.lon, lat: m.lat }, view: "map" }, st, st))!.part!;
        expect(on).toContain(got);
      }
    }
    // the Columbia leaves B.C. below its lowest part here: no "Flows into" from it
    expect((await loadWaterGroup(st, "gnis:37414")).exit).toBeNull();
  });
});

// (T750) ONE LINE THROUGH EVERY PART, on waters cut from the real release (the committed regs fixture): the Skeena (its
// side channel), the Fraser (the Landstrom Bar sign zone inside a stretch), the Columbia and the Thompson (lakes in the
// line), the West Road (Blackwater) (a braid beside a stretch: a fork in the marks both ways), the Kootenay (border
// crossings). ▲ pressed from the lowest part n-1 times visits every part exactly once, in the release's river order
// (`part_ix` ascending, the parts list's order), stopping at the top; ▼ from there walks the same line back.
describe("(T750) ▲ from the lowest part walks every part once; ▼ walks it back", () => {
  const WATERS = { Skeena: "gnis:2936", Fraser: "gnis:39325", Columbia: "gnis:37414", Thompson: "gnis:39492",
                   "West Road (Blackwater)": "gnis:26104", Kootenay: "gnis:14097" } as const;
  for (const [name, id] of Object.entries(WATERS)) {
    it(`${name}`, async () => {
      const g = await loadWaterGroup(st, id);
      const n = g.parts.length;
      expect(n).toBeGreaterThan(2);
      const up: number[] = [];
      let s = waterMapStart(0);
      for (let k = 0; k < n; k += 1) { up.push(s.at); s = run(g, s, { type: "up" }); }
      // the top: ▲ stops there ("Highest part"), every part seen once
      expect([s.at, view(g, s).up.disabled, view(g, s).up.label]).toEqual([n - 1, true, "Highest part"]);
      expect(up).toEqual(g.parts.map((_, i) => i));
      expect(new Set(up).size).toBe(n);
      // the order is the release's river order, and the parts list's
      const ord = (await st.itemOrd(id))!;
      const listed = (await st.parts(ord)).filter((p) => !p.tidal && !outsideBc(p)).map((p) => p.partIx).sort((a, b) => a - b);
      expect(up.map((i) => g.parts[i]!.partIx)).toEqual(listed);
      expect(view(g, s).list!.rows.map((r) => r.ix)).toEqual(up);
      const down: number[] = [];
      for (let k = 0; k < n; k += 1) { down.push(s.at); s = run(g, s, { type: "down" }); }
      expect(down).toEqual([...up].reverse());
      expect([s.at, view(g, s).down.disabled]).toEqual([0, true]);
    });
  }
});

// (T278, owner T166 2026-10-28: no parts on tidal water) the release keeps each tidal cut's piece as an unkeyed part
// (the Skeena's part 0 in river order since T517, below `split:skeena_river__tidal_boundary`); the water map never lists it
describe("a tidal piece is never a part of the water map", () => {
  it("the Skeena: the store's part 0 is tidal, and no entry of its group is part 0", async () => {
    const ord = (await st.itemOrd("gnis:2936"))!;
    expect((await st.parts(ord)).filter((p) => p.tidal).map((p) => [p.partIx, p.akey])).toEqual([[0, null]]);
    const g = await loadWaterGroup(st, "gnis:2936");
    expect(g.parts.filter((p) => p.item === "gnis:2936" && p.partIx === 0)).toEqual([]);
    expect(g.marks.every((m) => [m.down!, ...m.up].every((i) => g.parts[i]!.partIx !== 0))).toBe(true);
  });
});

describe("every part is reached by ▼ / ▲ (P15 review: the Zymoetz's lake part was not)", () => {
  /** Every state one press of ▼ or ▲ leads to from part `at`. */
  const presses = (g: WaterGroup, at: number): number[] => (["down", "up"] as const)
    .map((type) => waterMapStep(g, waterMapStart(at), { type }).at).filter((j) => j !== at);

  it("over every fixture water, each part is stepped INTO from another, and all are reached from the mouth", async () => {
    const missed: string[] = [];
    for (const id of ["gnis:8634", "gnis:3062", "gnis:12227", "wbk:-20", "gnis:3137"]) {
      const g = await loadWaterGroup(st, id);
      const into = new Set(g.parts.flatMap((_, i) => presses(g, i)));
      const seen = new Set([0]);
      const queue = [0];
      while (queue.length) for (const j of presses(g, queue.shift()!)) if (!seen.has(j)) { seen.add(j); queue.push(j); }
      g.parts.forEach((_, j) => {
        if (g.parts.length > 1 && !into.has(j)) missed.push(`${id} part ${j} (${view(g, waterMapStart(j)).current.name})`);
        if (!seen.has(j)) missed.push(`${id} part ${j}: not reached from the mouth`);
      });
    }
    expect(missed).toEqual([]);
  });

});

describe("across waters: the Vedder goes on from the Chilliwack (`water_continue`)", () => {
  it("the Vedder: ▲ from its top part is live and SAYS it goes into the Chilliwack (owner 2026-10-21 late); ▼ from its mouth part is its end", async () => {
    const g = await loadWaterGroup(st, "gnis:3062");
    // (T517) two parts of one run (the DFO salmon chain cuts it at the cable car crossing): ▲ from the mouth part is a step
    const v0 = view(g, waterMapStart(0)), v1 = view(g, waterMapStart(1));
    expect([v0.up, v0.down, v1.up, v1.down]).toEqual([
      { label: "Upstream", aria: "Upstream", disabled: false, cross: null },
      { label: "Lowest part", aria: "Lowest part", disabled: true, cross: null },
      { label: "Upstream into Chilliwack River", aria: "Upstream into Chilliwack River", disabled: false,
        cross: { item: "gnis:8634", part: 0, name: "Chilliwack River" } },
      { label: "Downstream", aria: "Downstream", disabled: false, cross: null }]);
    expect(run(g, waterMapStart(0), { type: "up" })).toEqual(waterMapStart(1));
    // ▲ off the top is not a step inside the group: the state does not move (the caller opens the Chilliwack)
    expect(run(g, waterMapStart(1), { type: "up" })).toEqual(waterMapStart(1));
  });

  it("the Chilliwack: ▼ at its lowest part names the Vedder's top part (1), and 'Flows into' stays; no other part crosses", async () => {
    const g = await loadWaterGroup(st, "gnis:8634");
    expect([view(g, waterMapStart(0)).down, view(g, waterMapStart(0)).exit?.label]).toEqual([
      { label: "Downstream into Vedder River", aria: "Downstream into Vedder River", disabled: false,
        cross: { item: "gnis:3062", part: 1, name: "Vedder River" } }, "Flows into Vedder River"]);
    // (T768) only the lowest part crosses, however many parts the group has
    expect(g.parts.map((_, i) => [view(g, waterMapStart(i)).down.cross, view(g, waterMapStart(i)).up.cross]))
      .toEqual(g.parts.map((_, i) => (i === 0 ? [{ item: "gnis:3062", part: 1, name: "Vedder River" }, null] : [null, null])));
  });

  it("a water with no continuation gets no cross-water step (the Cowichan, the KLWA lake, the Zymoetz)", async () => {
    for (const id of ["gnis:12227", "wbk:-20", "gnis:3137"]) {
      const g = await loadWaterGroup(st, id);
      expect([id, g.parts.flatMap((_, i) => [view(g, waterMapStart(i)).down.cross, view(g, waterMapStart(i)).up.cross])
        .filter((c) => c !== null)]).toEqual([id, []]);
    }
  });
});

describe("the Vedder and the Kootenay Lake West Arm", () => {
  it("Vedder: two parts of one run (T517); its mouth flows into the Sumas (its top part's ▲ goes on into the Chilliwack, above)", async () => {
    const g = await loadWaterGroup(st, "gnis:3062");
    // (T517) the fixture's core names every water a kept water flows into, so the Vedder's mouth links the Sumas
    expect(g.parts.map((_, i) => bar(g, waterMapStart(i)))).toEqual([
      `${lead(g, 0)} | Lowest part (off) | Upstream | Flows into Sumas River`,
      `${lead(g, 1)} | Downstream | Upstream into Chilliwack River`]);
  });

  it("KLWA: the lake's three closure areas in the prototype's order, stepped by their exits, out into the Kootenay River; no placed marks", async () => {
    const g = await loadWaterGroup(st, "wbk:-20");
    expect(waterMapStartIx(g, "wbk:-20", 0)).toBe(2);
    expect(g.parts.map((_, i) => bar(g, waterMapStart(i)))).toEqual([
      `${lead(g, 0)} | Lowest part (off) | Upstream | Flows into Kootenay River`,
      `${lead(g, 1)} | Downstream | Upstream`,
      `${lead(g, 2)} | Downstream | Highest part (off)`]);
    expect([view(g, waterMapStart(2)).marks.filter((m) => !m.mouth), view(g, waterMapStart(2)).whole.label]).toEqual([[], "⤢ Whole lake"]);
    // Show regulations for a closure area names THAT item
    expect(view(g, waterMapStart(0)).regs).toEqual({ item: "wbk:-22", partIx: 0 });
  });
});

describe("leaving the map, through the route (P13)", () => {
  const CHW = "gnis:8634" as ItemId;
  const onMap: Route = { mode: "water", from: HOME,
                         stack: [{ item: CHW, part: 1, tapSid: null, at: null, view: "map" }] };
  const top = (r: Route) => (r.mode === "water" ? r.stack[r.stack.length - 1] : null);

  it("Show regulations for this part: the Regulations view of this water on that part", () => {
    const r = showRegsActions(CHW, CHW, 3).reduce(reduce, onMap);
    expect(r).toEqual({ ...onMap, stack: [{ item: CHW, part: 3, tapSid: null, at: null, view: "regs", last: "map" }] });
  });

  it("(owner 2026-10-22 late) a split lake's other closure area is the same water: the frame moves there, no layer; " +
     "(T2168) back is its map, at that area, then leaves the water", () => {
    const r = showRegsActions(CHW, "wbk:-21" as ItemId, 0).reduce(reduce, onMap);
    const area = { item: "wbk:-21", part: 0, tapSid: null, at: null };
    const back = reduce(r, { type: "back" });
    expect([r, back, reduce(back, { type: "back" })]).toEqual([
      { ...onMap, stack: [{ ...area, view: "regs", last: "map" }] }, { ...onMap, stack: [{ ...area, view: "map" }] }, HOME]);
  });

  it("(T1023) the exit opens the receiving water on its MAP at the part the mouth meets; back returns to the map", () => {
    const r = reduce(onMap, exitAction("gnis:3062" as ItemId, 0));
    expect([top(r), reduce(r, { type: "back" })]).toEqual([
      { item: "gnis:3062", part: 0, tapSid: null, at: null, view: "map" }, onMap]);
    expect(top(reduce(onMap, exitAction("gnis:3062" as ItemId, null)))?.part).toBeNull();
  });

  it("ONE WATER SCREEN: a step on the map is the frame's part, so Regulations opens on the stepped part", async () => {
    const stepped = reduce(onMap, partAction(CHW, CHW, 2));
    expect(stepped).toEqual({ ...onMap, stack: [{ item: CHW, part: 2, tapSid: null, at: null, view: "map" }] });
    expect(top(reduce(stepped, { type: "view", view: "regs" }))).toEqual(
      { item: CHW, part: 2, tapSid: null, at: null, view: "regs", last: "map" });
    // (T369 D1/D2) a tap lies in ONE part: a step to another part (or a split lake's other area) leaves it behind, so
    // the stepped frame is exactly the part's — what a reload of its address draws; the same part again keeps it
    const TAPPED = await miniSec.stream(900000004, 0);   // any section: the route only carries it
    const tapped: Route = { ...onMap, stack: [{ item: CHW, part: 1, tapSid: TAPPED as never, at: { lat: 49, lon: -121 }, view: "map" }] };
    expect([top(reduce(tapped, partAction(CHW, CHW, 2))), top(reduce(tapped, partAction(CHW, "wbk:-21" as ItemId, 0))),
            top(reduce(tapped, partAction(CHW, CHW, 1)))])
      .toEqual([{ item: CHW, part: 2, tapSid: null, at: null, view: "map" },
                { item: "wbk:-21", part: 0, tapSid: null, at: null, view: "map" },
                { item: CHW, part: 1, tapSid: TAPPED, at: { lat: 49, lon: -121 }, view: "map" }]);
  });

  it("from the map beside Conditions a step or an exit into another water stays on Conditions, and back leaves as before", () => {
    const from: Route = { mode: "water", from: HOME,
                          stack: [{ item: "gnis:3062" as ItemId, part: 1, tapSid: null, at: null, view: "conditions" }] };
    const cross = reduce(from, crossAction(CHW, 0, "conditions")), exit = reduce(from, exitAction(CHW, 0, undefined, "conditions"));
    expect([top(cross)?.item, top(cross)?.view, reduce(cross, { type: "back" }), top(exit)?.item, top(exit)?.view, reduce(exit, { type: "back" })])
      .toEqual([CHW, "conditions", HOME, CHW, "conditions", from]);
  });
  it("across waters (owner 2026-10-22 late: a river that changes its name is ONE system): ▲ from the Vedder is the " +
     "Chilliwack's lowest part with its Map in front, IN PLACE of the Vedder; back leaves the system", () => {
    // (T517) the Vedder's top part (1) meets the Chilliwack's lowest (0)
    const onVedder: Route = { mode: "water", from: HOME,
                              stack: [{ item: "gnis:3062" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
    const r = reduce(onVedder, crossAction(CHW, 0));
    expect([crossAction(CHW, 0), r, reduce(r, { type: "back" }), reduce(onMap, crossAction("gnis:3062" as ItemId, 1))])
      .toEqual([
        { type: "cross", item: CHW, part: 0 },
        { mode: "water", from: HOME, stack: [{ item: CHW, part: 0, tapSid: null, at: null, view: "map" }] },
        HOME,
        { ...onMap, stack: [{ item: "gnis:3062", part: 1, tapSid: null, at: null, view: "map" }] }]);
  });

  it("(owner 2026-10-22 late) ▲ / ▼ back and forth across the boundary never stacks: one back from either side leaves", () => {
    const onVedder: Route = { mode: "water", from: HOME,
                              stack: [{ item: "gnis:3062" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] };
    const r = [crossAction(CHW, 0), crossAction("gnis:3062" as ItemId, 1), crossAction(CHW, 0)].reduce(reduce, onVedder);
    expect([r, reduce(r, { type: "back" })]).toEqual([
      { mode: "water", from: HOME, stack: [{ item: CHW, part: 0, tapSid: null, at: null, view: "map" }] }, HOME]);
  });

  it("'Flows into' from a true tributary stays a layer: back returns to the tributary", () => {
    const onTrib: Route = { mode: "water", from: HOME,
                            stack: [{ item: "gnis:11481" as ItemId, part: 0, tapSid: null, at: null, view: "map" }] };
    const r = reduce(onTrib, exitAction(CHW, 2));
    expect([r, reduce(r, { type: "back" })]).toEqual([
      { ...onTrib, stack: [...onTrib.stack, { item: CHW, part: 2, tapSid: null, at: null, view: "map" }] }, onTrib]);
  });
});

// (T345) the Coquitlam's mouth meets the Fraser's TIDAL part (0 in river order), so "Flows into" is said, never a way into a
// part no Fraser map lists (which opened the Fraser on "2 stretches · stretch 1 of 2")
describe("(T345) the Coquitlam: the tidal Fraser is said, not opened", () => {
  // (T1720) the watershed is closed to the public: the part wholly inside it is named by it (T1191), not by its ends
  it("its top part is named by the closed watershed it is inside", async () => {
    const g = await loadWaterGroup(st, "gnis:19986");
    expect(view(g, waterMapStart(g.parts.length - 1)).current.name).toBe("Inside Coquitlam Watershed");
  });

  it("the mouth part says 'Flows into the tidal Fraser River' and offers nothing to open", async () => {
    const g = await loadWaterGroup(st, "gnis:19986");
    expect(view(g, waterMapStart(0)).exit).toEqual(
      { label: "Flows into the tidal Fraser River", name: "Fraser River", item: "gnis:39325", part: 0, tidal: true });
    // the receiving part IS the Fraser's tidal piece, which its map does not list
    const fraser = await loadWaterGroup(st, "gnis:39325");
    expect(fraser.parts.some((p) => p.partIx === 0)).toBe(false);
  });
});

// (T985 #2, owner 2026-11-21: "Label the mouth end") the fixture release was cut before the mouth's place
// (`water_exit.lon` / `lat`), so the group is given one here; the mini release carries it (below)
describe("(T985) the mouth on tidal water", () => {
  const withMouth = (g: WaterGroup): WaterGroup => ({ ...g, exit: { ...g.exit!, at: [-121.96, 49.1] } });

  it("on tidal water: 'Flows into the tidal Fraser River', and a tap opens nothing", async () => {
    const g = withMouth(await loadWaterGroup(st, "gnis:19986"));
    const m = view(g, waterMapStart(0)).marks.at(-1)!;
    expect([m.label, m.a11y, m.mouth, markTap(m)]).toEqual(["Flows into the tidal Fraser River",
      "Mouth: Flows into the tidal Fraser River", { into: null }, null]);
  });

});

describe("(T997 round 2, owner 2026-11-22: \"Only need boundaries for highlighted section\") the lit part's two ends, nothing else", () => {
  /** the labelled marks of part `i`: its lower end (the mark it is above, or the mouth) and its upper end (the mark it is
   *  below), each by the GROUP's own facts — never by `partEnds`, the code under test */
  const ends = (g: WaterGroup, i: number, whole = false) => {
    const v = view(g, { ...waterMapStart(i), whole });
    const ls = v.marks.filter((m) => m.label !== null);
    const lo = ls.filter((m) => (m.mouth ? true : g.marks[m.ix]!.up.includes(i) && g.marks[m.ix]!.token === g.parts[i]!.lo));
    const hi = ls.filter((m) => !m.mouth && g.marks[m.ix]!.down === i && g.marks[m.ix]!.token === g.parts[i]!.hi);
    return { ls, lo, hi };
  };
  /** whether a placed boundary carries part `i`'s end on that side (what the release holds, read here) */
  const has = (g: WaterGroup, i: number, side: "lo" | "hi") => g.marks.some((m) => m.lon !== null
    && m.token !== null   // a side channel's fork is no end of either part (the Fraser's, below the Region 5 line)
    && (side === "lo" ? m.up.includes(i) && m.token === g.parts[i]!.lo : m.down === i && m.token === g.parts[i]!.hi))
    || (side === "lo" && i === 0 && !!g.exit?.at);   // the mouth part's lower end: "Flows into …" (T985)

  it("every part of the Chilliwack, Fraser, Skeena and Cowichan, framed on the part and on the whole: its two ends, read as its name", async () => {
    let both = 0;
    const inside = new Set<string>();
    for (const id of ["gnis:8634", "gnis:39325", "gnis:2936", "gnis:12227"]) {
      const g = await loadWaterGroup(st, id);
      for (let i = 0; i < g.parts.length; i++)
        for (const whole of [false, true]) {
          const { ls, lo, hi } = ends(g, i, whole);
          // nothing but the part's own ends is labelled: one per end it has, never a neighbour's (Skeena part 1's
          // bare "Ecological Reserve boundary" mark touches it and is a ring)
          expect([id, i, whole, ls.length]).toEqual([id, i, whole, Number(has(g, i, "lo")) + Number(has(g, i, "hi"))]);
          expect([lo.length, hi.length]).toEqual([Number(has(g, i, "lo")), Number(has(g, i, "hi"))]);
          // the two labels ARE the halves of the part's name in the bar, whole (AGENTS rule 33)
          // (T1191) a part wholly inside an area whose rule binds it is named by that area ("Inside <area>"), not its ends
          const byArea = partName(g, i).startsWith("Inside ");
          if (byArea) inside.add(`${id} ${partName(g, i)}`);
          if (lo.length && hi.length && !lo[0]!.mouth && !byArea) { both++; expect(`${lo[0]!.label} → ${hi[0]!.label}`).toBe(partName(g, i)); }
          // every ring keeps its words for a screen reader
          expect(view(g, waterMapStart(i)).marks.every((m) => m.a11y.length > 0)).toBe(true);
        }
    }
    expect(both).toBeGreaterThan(20);   // the name check is not vacuous
    // the area exemption is exactly these two reserves: any other part named "Inside …" fails here
    expect([...inside].sort()).toEqual(["gnis:2936 Inside Skeena River Eco Reserve", "gnis:8634 Inside Chilliwack River Eco Reserve"]);
  });

  it("the Nicomekl's Part 2: a boundary 23 m from the part's lower end with OTHER words is a ring, not a second label", async () => {
    // (the owner's shot: "23 m below the Nicomekl floodgates dam" over "Dyke gates") made from the Chilliwack: part 2's
    // lower end (Tamihi Rapids Bridge) with another end's mark 23 m east of it, meeting part 2 from below as the
    // Nicomekl's "23 m below" mark meets "Dyke gates → 208th Street"
    const g = await loadWaterGroup(st, "gnis:8634");
    const at = 2, low = g.marks.findIndex((m) => m.up.includes(at));
    const src = g.marks[low]!;
    const near = { ...src, lon: src.lon! + 0.000315, token: g.parts[0]!.hi };   // ≈ 23 m east, other words
    const g2: WaterGroup = { ...g, marks: [...g.marks, near] };
    const v = view(g2, waterMapStart(at));
    const [lo, hi] = partName(g, at).split(" → ");
    expect(v.marks.filter((m) => m.label !== null).map((m) => [m.ix, m.label])).toEqual(
      [[low, lo], [g.marks.findIndex((m) => m.down === at), hi]]);
    expect(v.marks.find((m) => m.ix === g.marks.length)).toMatchObject({ label: null, a11y: `Boundary: ${markLabel(g2, near)}` });
    // tapped, it opens its own words in the pop and stays a ring on the map
    const open = view(g2, { ...waterMapStart(at), mark: g.marks.length });
    expect([open.pop?.title, open.marks.find((m) => m.ix === g.marks.length)?.label]).toEqual([markLabel(g2, near), null]);
  });

  it("(T443, T747) the Fraser's Landstrom Bar zone: the zone part names both its ends; the parts beside it name one each", async () => {
    const g = await loadWaterGroup(st, "gnis:39325");
    const zone = g.marks.flatMap((m, ix) => (markLabel(g, m)?.startsWith("Landstrom Bar sign zone boundary (km ") ? [ix] : []));
    expect(zone).toHaveLength(2);
    const inside = g.marks[zone[0]!]!.up[0]!;   // the zone itself: above the first mark, below the second
    expect(g.marks[zone[1]!]!.down).toBe(inside);
    const labelled = (i: number) => view(g, waterMapStart(i)).marks.filter((m) => zone.includes(m.ix) && m.label !== null).length;
    expect([labelled(inside - 1), labelled(inside), labelled(inside + 1)]).toEqual([1, 2, 1]);
  });

  it("(T747) two marks of the part's end with the SAME token (Skeena part 1 meets 2 and 5): one label, toward the next part", async () => {
    const g = await loadWaterGroup(st, "gnis:2936");
    const twins = g.marks.flatMap((m, ix) => (m.down === 0 && m.token === g.parts[0]!.hi ? [ix] : []));
    expect(twins).toHaveLength(2);
    const v = view(g, waterMapStart(0));
    expect(v.marks.filter((m) => twins.includes(m.ix)).map((m) => [g.marks[m.ix]!.up.includes(1), m.label !== null]))
      .toEqual([[true, true], [false, false]]);
  });
});

// ── ANY WATER: the mini release (T667 slice 8) ───────────────────────────────────────────────────────────────────────────
// Stub Creek runs 6 km from Fixture River; Mock Range (an area with a rule) lies over its km 3-5, so it is three parts and
// two boundaries. Parts 0 and 2 are two runs of one rule set. Mock Creek is two parts that meet at its falls. Fixture River
// is a tidal piece (no part of the map), then two parts either side of Twofold Lake.
const STUB = "gnis:990004", MOCK = "gnis:990002", FIXTURE = "gnis:990001";
const RANGE = "Mock Range", RANGE_TOKEN = `area:${RANGE} [970000001]`, KM3 = `${RANGE} boundary (km 3)`, KM5 = `${RANGE} boundary (km 5)`;
const STUB_PARTS = [`Mouth → ${KM3}`, `Inside ${RANGE}`, `${KM5} → Source`];
const INTO_FIXTURE = "Flows into Fixture River";

describe("(mini) ▼ / ▲ through a water's parts, the ends disabled, the mouth's exit", () => {
  it("Stub Creek: from the mouth part to the top and back; every word of the bar", async () => {
    const g = await loadWaterGroup(mini, STUB);
    const bars = [
      `Stub Creek | ${STUB_PARTS[0]} | Lowest part (off) | Upstream | ${INTO_FIXTURE}`,
      `Stub Creek | ${STUB_PARTS[1]} | Downstream | Upstream`,
      `Stub Creek | ${STUB_PARTS[2]} | Downstream | Highest part (off)`];
    let s = waterMapStart(waterMapStartIx(g, STUB, 0));
    const up = [bar(g, s)];
    for (let k = 0; k < 3; k += 1) { s = run(g, s, { type: "up" }); up.push(bar(g, s)); }
    expect(up).toEqual([...bars, bars[2]]);                          // ▲ at the top changes nothing
    const down: string[] = [];
    for (let k = 0; k < 3; k += 1) { s = run(g, s, { type: "down" }); down.push(bar(g, s)); }
    expect(down).toEqual([bars[1], bars[0], bars[0]]);               // nor ▼ at the mouth part
    expect(s).toEqual(waterMapStart(0));
    // each part begins where the one below it ends
    expect(g.parts.map((p) => [p.lo, p.hi])).toEqual([
      ["mouth", `${RANGE_TOKEN}@km3`], [`${RANGE_TOKEN}@km3`, `${RANGE_TOKEN}@km5`], [`${RANGE_TOKEN}@km5`, "source"]]);
    // the exit is the part of Fixture River above Twofold Lake
    expect(view(g, waterMapStart(0)).exit).toEqual({ label: INTO_FIXTURE, name: "Fixture River", item: FIXTURE,
      part: await miniSec.part(FIXTURE, "lake_inlet:wbk:800000006", "source") });
  });

  it("(T517) the runs either side of the range are parts of their own, each one piece, in stem order", async () => {
    const g = await loadWaterGroup(mini, STUB);
    expect(g.parts.map((p, i) => [p.partIx === i, p.pieces.length, p.pieces[0] === p.partIx, p.grp === g.parts[0]!.grp, p.run])).toEqual([
      [true, 1, true, true, 0], [true, 1, true, false, 0], [true, 1, true, true, 1]]);
    const top = waterMapStart(2);
    expect(view(g, top).down).toEqual({ label: "Downstream", aria: "Downstream", disabled: false, cross: null });
    expect(run(g, top, { type: "down" })).toEqual(waterMapStart(1));
    expect(run(g, waterMapStart(1), { type: "down" })).toEqual(waterMapStart(0));
  });

  it("(T2158) a part of side channels is known by its place facts, also where the release gives it km; with no place facts, by having none", async () => {
    const g = await loadWaterGroup(mini, FIXTURE), p = g.parts[1]!;
    const sides = (over: Partial<typeof p>) => view({ ...g, parts: [g.parts[0]!, { ...p, ...over }] }, waterMapStart(0)).partSides;
    const old = view({ ...g, areas: undefined, parts: [g.parts[0]!, { ...p, side: true }].map(({ place: _, ...q }) => q) }, waterMapStart(0));   // cut before the facts
    expect([sides({}), sides({ place: { ...p.place!, shape: "side", ch: 1 } }), sides({ side: true }), old.partSides])
      .toEqual([[false, false], [false, true], [false, false], [false, true]]);
  });

  it("Fixture River: its mouth is the sea, so no exit and no mouth mark; its tidal piece is no part of the map", async () => {
    const g = await loadWaterGroup(mini, FIXTURE);
    expect(g.parts.map((_, i) => bar(g, waterMapStart(i)))).toEqual([
      "Fixture River | Shore → Twofold Lake outlet | Lowest part (off) | Upstream",
      "Fixture River | Twofold Lake → Source | Downstream | Highest part (off)"]);
    expect(g.parts.map((_, i) => view(g, waterMapStart(i)).marks)).toEqual([[], []]);
    const tidal = (await mini.parts((await mini.itemOrd(FIXTURE))!)).filter((p) => p.tidal);
    expect(tidal.map((p) => [p.partIx, p.akey])).toEqual([[0, null]]);
    expect(g.parts.some((p) => p.partIx === 0)).toBe(false);
  });
});

describe("(mini) what each part lights", () => {
  it("its own sections, by name: Fixture River's lower part runs on through Fixture Lake; its upper holds the braid", async () => {
    const g = await loadWaterGroup(mini, FIXTURE);
    const lower = await miniSec.streams([[900000001, 1000], [900000001, 19_000]]);
    const upper = await miniSec.streams([[900000001, 27_000], [900000005, 0]]);
    const lit = (i: number) => { const v = view(g, waterMapStart(i)); return [v.selected, v.water]; };
    expect([lit(0), lit(1)]).toEqual([[lower, upper], [upper, lower]]);
  });

  it("parts that meet at a boundary share no section, and the boundary sits between them", async () => {
    const g = await loadWaterGroup(mini, MOCK);
    // (T1722) the mini wildlife area lies over the falls (km 4.5 to 7), so its two edges are boundaries as well as the falls
    const [a, b, c, d] = await miniSec.streams([[900000002, 0], [900000002, 4500], [900000002, 5999], [900000002, 7000]]);
    expect(g.parts.map((_, i) => { const v = view(g, waterMapStart(i)); return [v.current.name, v.selected, v.water]; })).toEqual([
      ["Mouth → Mini Heron National Wildlife Area boundary", [a], [b, c, d]],
      ["Inside Mini Heron National Wildlife Area (km 4.5–6)", [b], [a, c, d]],
      ["Inside Mini Heron National Wildlife Area (km 6–7)", [c], [a, b, d]],
      ["Mini Heron National Wildlife Area boundary → Source", [d], [a, b, c]]]);
    expect(g.marks.map((m) => [markLabel(g, m), m.down, m.up])).toEqual([["Mini Heron National Wildlife Area boundary", 0, [1]],
      ["Mock Creek Falls", 1, [2]], ["Mini Heron National Wildlife Area boundary", 2, [3]]]);
    // the list's pick lights the same part a step does
    expect(view(g, run(g, { ...waterMapStart(1), list: true }, { type: "part", ix: 0 })).selected).toEqual([a]);
  });

  it("selected is exactly the part's part_section rows; the rest of the water is `water`", async () => {
    const g = await loadWaterGroup(mini, STUB), ord = (await mini.itemOrd(STUB))!, w = await mini.water();
    const rows = async (sql: string, ...a: number[]) => (await w.all(sql, ...a)).map((r) => Number(r.sid));
    const all = await rows("SELECT sid FROM part_section WHERE ord = ? ORDER BY sid", ord);
    expect(all).toHaveLength(3);
    for (const [at, p] of g.parts.entries()) {
      const v = view(g, waterMapStart(at));
      const own = await rows("SELECT sid FROM part_section WHERE ord = ? AND part_ix = ? ORDER BY sid", ord, p.partIx);
      expect([at, v.selected, v.water]).toEqual([at, own, all.filter((x) => !own.includes(x))]);
    }
  });

  it("a tap on a part's section selects it; a section of another water changes nothing", async () => {
    const g = await loadWaterGroup(mini, STUB), s = waterMapStart(0);
    expect(run(g, s, { type: "section", sid: await miniSec.stream(900000004, 5000) })).toEqual(waterMapStart(2));
    expect(run(g, s, { type: "section", sid: await miniSec.stream(900000002, 0) })).toBe(s);
    expect(run(g, s, { type: "part", ix: 2 })).toEqual(waterMapStart(2));
    expect(run(g, s, { type: "part", ix: 3 })).toBe(s);
  });
});

describe("(mini) the boundary marks", () => {
  it("a ring at each boundary; only the ends of the part shown carry words", async () => {
    const g = await loadWaterGroup(mini, STUB);
    // (T985 #2) the boundaries only: the mouth's mark has its own tests below
    const marks = (at: number) => view(g, waterMapStart(at)).marks.filter((m) => !m.mouth).map((m) => m.label ?? "(ring)");
    expect([marks(0), marks(1), marks(2)]).toEqual([[KM3, "(ring)"], [KM3, KM5], ["(ring)", KM5]]);
    const [m0, m1] = g.marks;
    expect(view(g, waterMapStart(0)).marks.slice(0, 2)).toEqual([
      { ix: 0, lon: m0!.lon, lat: m0!.lat, label: KM3, a11y: `Boundary: ${KM3}`, on: false },
      { ix: 1, lon: m1!.lon, lat: m1!.lat, label: null, a11y: `Boundary: ${KM5}`, on: false }]);
  });

  it("tapping a mark opens its words with the parts above and below it; a second tap closes it", async () => {
    const g = await loadWaterGroup(mini, STUB);
    const s = run(g, waterMapStart(0), { type: "mark", ix: 1 });
    const part = (ix: number) => ({ ix, item: STUB, partIx: g.parts[ix]!.partIx, name: STUB_PARTS[ix], note: "Stub Creek" });
    expect(view(g, s).pop).toEqual({ title: KM5, close: "Close", upLabel: "Upstream", up: [part(2)],
      downLabel: "Downstream", down: [part(1)] });
    // (T997 round 2) the open mark is a filled ring, its words the pop's title: only the shown part's ends are labelled
    expect(view(g, s).marks.filter((m) => !m.mouth).map((m) => [m.ix, m.on, m.label])).toEqual([[0, false, KM3], [1, true, null]]);
    expect(run(g, s, { type: "mark", ix: 1 }).mark).toBeNull();
    expect(run(g, s, { type: "mark", ix: null }).mark).toBeNull();
    expect(run(g, s, { type: "mark", ix: 9 })).toBe(s);
    expect(run(g, s, { type: "up" })).toEqual(waterMapStart(1));     // a step closes it
  });
});

describe("(mini) the frame", () => {
  it("⤢ frames the whole river, and back to the part", async () => {
    const g = await loadWaterGroup(mini, STUB);
    const part = view(g, waterMapStart(1)), whole = view(g, run(g, waterMapStart(1), { type: "whole" }));
    expect([part.whole, part.fitKey, whole.whole, whole.fitKey]).toEqual([
      { label: "⤢ Whole river", aria: "Whole river", on: false }, "gnis:990004:1",
      { label: "This part", aria: "This part", on: true }, "gnis:990004:whole"]);
    // the part's frame holds the part's box; the whole river's holds every part's
    const holds = (o: readonly number[], i: readonly number[]) => o[0]! <= i[0]! && o[1]! <= i[1]! && o[2]! >= i[2]! && o[3]! >= i[3]!;
    expect([holds(part.bounds!, g.parts[1]!.box!), holds(part.bounds!, g.parts[0]!.box!)]).toEqual([true, false]);
    expect(g.parts.map((p) => holds(whole.bounds!, p.box!))).toEqual([true, true, true]);
    expect(run(g, run(g, waterMapStart(1), { type: "whole" }), { type: "whole" })).toEqual(waterMapStart(1));
  });

  it("(T1305) the opening fit holds the end labels: the box is widened by label room when its ends are named, else as it was", async () => {
    const g = await loadWaterGroup(mini, STUB);
    const v = view(g, waterMapStart(0)), raw = partBounds(g, 0)!, b = v.bounds!, h = raw[3] - raw[1];
    expect(v.marks.some((m) => m.label !== null)).toBe(true);
    expect([b[1] <= raw[1] - h * 0.25 + 1e-9, b[3] >= raw[3] + h * 0.25 - 1e-9, b[0] < raw[0], b[2] > raw[2]]).toEqual([true, true, true, true]);
    // Fixture River's parts have no placed end to label: framed as they are
    const plain = await loadWaterGroup(mini, FIXTURE);
    expect(view(plain, waterMapStart(0)).bounds).toEqual(partBounds(plain, 0));
    expect(withLabelRoom(raw, false)).toBe(raw);
    expect(withLabelRoom(null, true)).toBeNull();
    // an east-west part (almost no height) still gets room above and below its labels
    const ew = withLabelRoom([-123, 49.5, -122, 49.5001], true)!;
    expect(ew[3] - ew[1]).toBeGreaterThan(0.2);
  });
});

describe("(mini, T150) the parts of this water, listed under the map — the header's Parts sheet moved here", () => {
  it("closed, the toggle says how many; open, every part by name and place, the part shown marked", async () => {
    const g = await loadWaterGroup(mini, STUB);
    expect(view(g, waterMapStart(1)).list).toEqual({ title: "Parts of this water", toggle: "Show all 3 parts", open: false, given: false,
      rows: STUB_PARTS.map((name, ix) => ({ ix, item: STUB, partIx: g.parts[ix]!.partIx, note: "", here: ix === 1, name, aria: name })) });
    const open = run(g, waterMapStart(1), { type: "list" });
    expect([open, view(g, open).list!.toggle, view(g, open).list!.open]).toEqual([
      { ...waterMapStart(1), list: true }, "Hide the list of parts", true]);
    // (T1833) every move to another part leaves the list open: a pick, ▲ / ▼, a tap on the map; only the toggle closes it
    expect(run(g, open, { type: "part", ix: 2 })).toEqual({ ...waterMapStart(2), list: true });
    expect(run(g, open, { type: "up" })).toEqual({ ...waterMapStart(2), list: true });
    expect(run(g, open, { type: "down" })).toEqual({ ...waterMapStart(0), list: true });
    expect(run(g, open, { type: "section", sid: g.parts[2]!.sids[0]! })).toEqual({ ...waterMapStart(2), list: true });
    expect(run(g, open, { type: "part", ix: 2 }, { type: "list" })).toEqual(waterMapStart(2));
    expect(run(g, open, { type: "list" })).toEqual(waterMapStart(1));
    // opening the list closes an open mark (one card over the map at a time)
    expect(run(g, waterMapStart(1), { type: "mark", ix: 1 }, { type: "list" })).toEqual({ ...waterMapStart(1), list: true });
  });

  it("(T2168) a list the water was opened with stays `given` through a pick, a step and a mark; closed and opened again it is the reader's", async () => {
    const g = await loadWaterGroup(mini, STUB);
    const s = waterMapStart(1, false, true, true), given = (...a: WaterMapAction[]) => view(g, run(g, s, ...a)).list!;
    expect([given(), given({ type: "part", ix: 2 }), given({ type: "up" }, { type: "mark", ix: 0 }), given({ type: "list" }), given({ type: "list" }, { type: "list" })]
      .map((l) => [l.open, l.given])).toEqual([[true, true], [true, true], [true, true], [false, false], [true, false]]);
    expect(waterMapStart(1, false, false, true)).toEqual(waterMapStart(1));
  });

  it("Show regulations for this part names the part's item and part_ix, not its place in the list", async () => {
    const g = await loadWaterGroup(mini, FIXTURE);
    const upper = await miniSec.part(FIXTURE, "lake_inlet:wbk:800000006", "source");
    expect(upper).not.toBe(1);                                       // the tidal piece is part 0 and is not listed
    expect(view(g, waterMapStart(1)).regs).toEqual({ item: FIXTURE, partIx: upper });
  });

  it("a water of one part has no list, and the toggle action is a no-op there", async () => {
    const g = await loadWaterGroup(mini, STUB), one = await loadWaterGroup(mini, "wbk:800000002");   // Sample Lake (every creek of the mini world crosses an area)
    expect([view(one, waterMapStart(0)).list, run(one, waterMapStart(0), { type: "list" })]).toEqual([null, waterMapStart(0)]);
    // (T875) the list's place is held by a quiet line, so the bar is as tall as a water of many parts; never on one of many
    expect([view(one, waterMapStart(0)).onePart, view(g, waterMapStart(0)).onePart]).toEqual(["This lake is one part", null]);
    // (T1411 PR 2) the save window names the water itself, never the bar's "Whole water" line
    expect([view(one, waterMapStart(0)).where, view(one, waterMapStart(0)).waterName]).toEqual(["Whole water", "Sample Lake"]);
  });
});

// (T985 #2, owner 2026-11-21: "Label the mouth end") the in-app report: a mouth part labelled only its upper end
describe("(mini, T985) the mouth: 'Flows into <water>' at the downstream end of a water with an exit", () => {
  it("the mouth part: its upper end and its mouth both labelled; a ring alone at the mouth one part up", async () => {
    const g = await loadWaterGroup(mini, STUB), [lon, lat] = g.exit!.at!;
    const into = { item: FIXTURE, part: await miniSec.part(FIXTURE, "lake_inlet:wbk:800000006", "source") };
    const labels = (at: number) => view(g, waterMapStart(at)).marks.filter((m) => m.label !== null).map((m) => m.label);
    expect([labels(0), labels(1), labels(2)]).toEqual([[KM3, INTO_FIXTURE], [KM3, KM5], [KM5]]);
    const mouth = { ix: -1, lon, lat, a11y: `Mouth: ${INTO_FIXTURE}`, on: false, mouth: { into } };
    expect([0, 1].map((at) => view(g, waterMapStart(at)).marks.at(-1))).toEqual([
      { ...mouth, label: INTO_FIXTURE }, { ...mouth, label: null }]);
    // the place is the bottom of the mouth part (Stub Creek runs south from Fixture River: its box's north-east corner)
    expect([lon, lat]).toEqual([g.parts[0]!.box![2], g.parts[0]!.box![3]]);
  });

  it("a tap on the mouth opens the receiving water at the part it meets (the bar's link); a boundary's tap opens its words", async () => {
    const g = await loadWaterGroup(mini, STUB), v = view(g, waterMapStart(0));
    expect([markTap(v.marks.at(-1)!), markTap(v.marks[0]!)]).toEqual([
      { open: { item: FIXTURE, part: v.exit!.part } }, { act: { type: "mark", ix: 0 } }]);
    // the mouth is no boundary: a "mark" action naming it changes nothing
    expect(run(g, waterMapStart(0), { type: "mark", ix: -1 })).toEqual(waterMapStart(0));
  });

  it("a release cut before the mouth's place draws no mouth; a water with no exit has none", async () => {
    const got = await loadWaterGroup(mini, STUB);
    const { at: _at, ...exit } = got.exit!;
    const mouths = (g: WaterGroup) => view(g, waterMapStart(0)).marks.filter((m) => m.mouth).length;
    expect([mouths(got), mouths({ ...got, exit }), mouths({ ...got, exit: null })]).toEqual([1, 0, 0]);
  });
});
