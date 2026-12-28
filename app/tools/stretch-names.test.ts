/**
 * (T509 → T517) EVERY STRETCH IS NAMED BY ITS OWN ENDS, on the live release. T509: the Fraser's lowest listed part
 * ("Upstream of the CPR Bridge at Mission", cut in two by the 138 m Landstrom Bar sign zone) read "2 stretches ·
 * stretch 1 of 2". T517 made a part ONE connected run of one rule set and one DFO salmon chain, numbered in river order:
 * every entry on the map is a part, named by the pipeline's own two ends (`run_ends`), never "N stretches" or
 * "stretch k of n"; the pieces of one run the salmon chain cuts carry the run's name, which the map says only where the
 * live salmon reads them alike (one mode, owner 2026-11-08). Through the app's own `loadWaterGroup` (the one load path:
 * the header, the parts list and the screen reader all say `partName`).
 */
import { describe, expect, it } from "vitest";
import { endWords, entryNames, headerOf, nameUnder, partName, PLACE_WORDS, spanName, type WaterGroup } from "@app/core";
import { loadRegsInputs, loadWaterGroup, openRegsStore, targetFor, type RegsStore } from "@app/data/regs";
import { liveReleaseAt, openReleaseDir } from "../conformance/src/fixtureRelease";

const at = liveReleaseAt();

it(`T517 stretch names on the live release${at.dir ? "" : ` — SKIPPED: ${at.reason}`}`, () => {
  if (!at.dir) console.warn(`T517 skipped: ${at.reason}`);
});

const names = (g: WaterGroup) => g.parts.map((_, i) => partName(g, i));

/**
 * (T1639) The ruling that names entry `i` other than by its ends, read from its place facts — the whole name, a km only
 * where rule 3 tells it from another entry of its water that reads alike — or null: none does, so its ends name it.
 */
function ruledName(g: WaterGroup, i: number, n: readonly string[]): "main" | "side" | "inside" | "lone" | null {
  const p = g.parts[i]!, f = p.place!, areas = g.areas!;
  const mine = g.parts.map((q, j) => [q, j] as const).filter(([q]) => q.item === p.item);
  const km = p.km ? ` ${PLACE_WORDS.km(p.km[0], p.km[1])}` : null;
  const cut = km && n[i]!.endsWith(km) ? n[i]!.slice(0, -km.length) : null;
  const x = cut !== null && mine.some(([, j]) => j !== i && (n[j] === cut || n[j]!.startsWith(`${cut} (km `))) ? cut : n[i]!;
  const whole = f.why.flatMap((w) => (w.kind === "area" ? f.areas.filter((a) => a.a === w.a && a.in === "whole") : []));
  const binding = whole.find((a) => a.binds !== null);
  if (f.shape === "side") return x === (binding ? PLACE_WORDS.sideInside(f.ch, areas[binding.a]!.short) : PLACE_WORDS.side(f.ch)) ? "side" : null;
  if (f.shape !== "stem") return null;
  if (binding) return x === PLACE_WORDS.inside(areas[binding.a]!.short) ? "inside" : null;
  // T1473: no-access land that binds nothing, both ends on its own boundary, the water's one part touching it
  const lone = whole.find((a) => {
    const w = areas[a.a]!, on = (t: string | null) => !!t?.startsWith("area:") && [w.long, w.short].some((m) => endWords(g.ends, t, "hi").startsWith(`${m} boundary`));
    return a.binds === null && on(p.lo) && on(p.hi) && p.lo!.split("@")[0] === p.hi!.split("@")[0]
      && mine.filter(([q]) => q.place!.areas.some((b) => b.a === a.a)).length === 1;
  });
  if (lone) return x === PLACE_WORDS.inside(areas[lone.a]!.short) ? "lone" : null;
  const main = p.lo === "mouth" && p.hi === "source" && mine.some(([q]) => q.place!.shape === "side");
  return main && x === PLACE_WORDS.main ? "main" : null;
}
// the Fraser, the Fort Nelson (formerly "2 stretches"), the Dean (two salmon-cut runs), Kanaka Creek (T204's part
// below the 112 Avenue bridge AND above Cliff Park Falls), the Skeena, Bulkley and Morice (multi-chain runs)
const WATERS = ["gnis:39325", "gnis:11819", "gnis:16075", "gnis:11318", "gnis:2936", "gnis:2195", "gnis:14918"];

describe.skipIf(!at.dir)("(T517) every part is one connected run, named by its own ends", () => {
  let store: RegsStore;
  const open = async () => (store ??= await openRegsStore(openReleaseDir(at.dir!)));

  it("the Fraser's lowest part: Mission → Landstrom Bar, then Landstrom Bar → the Hope bridge → the Region 2 boundary", async () => {
    const g = await loadWaterGroup(await open(), "gnis:39325");
    const n = names(g);
    // (T517) the split's raw wording is cleaned ("The CPR Bridge…" → "CPR Bridge at Mission"); the zone's two ends are
    // one boundary said at its place (owner 2026-11-09: no "(n)", no "Within")
    expect(n[0]).toBe("CPR Bridge at Mission → Landstrom Bar sign zone boundary (km 156.4)");
    // (r-46e4355a7277) the Highway 1 bridge at Hope is a part end now (the owner's cut answers): the run from the sign
    // zone up to Spuzzum Creek is two parts of one run, each by its own ends, and the run's name is the old part's.
    // The bridge's words are the cut's stored label (it carries a review note today, the data side's T780), so the two
    // parts are found by their end tokens and only the ends this test is about are spelled
    const HOPE = "fraser_river__highway_1_bridge_at_hope_bill_hartley_fraser_hope";
    const below = g.parts.findIndex((p) => p.hi === HOPE), above = g.parts.findIndex((p) => p.lo === HOPE);
    expect([below > 0, above]).toEqual([true, below + 1]);
    // (T1414, T1399) up to Spuzzum Creek the Fraser is in Regions 2 and 3 along the line; (T1474, rc.6) that stretch now
    // starts where the Region 2 line meets the river, so the part above the bridge ends at the Region 2 boundary (was
    // Mary Ann Creek, before that Spuzzum Creek)
    expect([n[below]!.startsWith("Landstrom Bar sign zone boundary (km 156.5) → "), n[above]!.endsWith(" → Region 2 boundary")])
      .toEqual([true, true]);
    expect(spanName(g.ends, "Fraser River", g.parts[below]!, g.parts[above]!))
      .toBe("Landstrom Bar sign zone boundary (km 156.5) → Region 2 boundary");
  }, 60_000);

  it("formerly bare or counted stretches are parts with their own ends: the Fort Nelson, Kanaka Creek", async () => {
    const [fn, kanaka] = await Promise.all(["gnis:11819", "gnis:11318"].map(async (id) => loadWaterGroup(await open(), id)));
    expect(names(fn!)).toEqual(["Mouth → Fort Nelson River Eco Reserve boundary (km 155.2)",
      // (T1191, owner 2026-11-26: "things in closed areas like eco reserves should same they are in that area on the card
      // in ui"; design rule 4) the part the reserve's closure cuts out, wholly inside it, is named by the reserve. The
      // composer always said so; this file read it by its ends only while the node read path loaded no place facts
      // (T1611's `sliceKeys` fix, 9bdd50388, T1639)
      "Inside Fort Nelson River Eco Reserve",
      "Fort Nelson River Eco Reserve boundary (km 158.1) → Source"]);
    expect(names(kanaka!)).toEqual(["CPR Bridge (tidal boundary) → 112 Avenue bridge", "112 Avenue bridge → Cliff Park Falls",
      "Cliff Park Falls → Source"]);
  }, 60_000);

  it("no entry says 'N stretches' or 'stretch k of n', every one has a name, and each is one part", async () => {
    for (const id of WATERS) {
      const g = await loadWaterGroup(await open(), id);
      const n = names(g);
      expect([id, n.filter((x) => /stretch/.test(x) || x.trim() === "")]).toEqual([id, []]);
      // every entry is ONE part of the release (no salmon read: nothing joined)
      expect([id, g.parts.filter((p) => p.pieces.length !== 1).length]).toEqual([id, 0]);
    }
  }, 60_000);

  // (T697, owner 2026-11-12: "No it has to use split names like we said before") EVERY water of the province, not only
  // the seven above: no entry is named by a count ("stretch 1 of 2", "2 stretches", "Part 1 of 2"); a water of several
  // entries names each by its two ends (the split names, `spanName`), so no two of its entries share a name.
  // (T1191, T1473, T1639) The place composer (`composeNames`) names a part by its ends EXCEPT where a ruling names it
  // otherwise, and only where that ruling's facts hold: "Main channel" (Q10: a mouth → source stem beside side-channel
  // parts), plain "Side channel" / "N side channels" (Q9; "Side channels inside <area>" where a binding area is why it is
  // separate), "Inside <area>" (rule 4: a binding area wholly around it is why it exists; T1473, owner 2026-12-16: "say
  // inside if it is onyl one on that stream inside it if multiple parts are then use current name", an area that does
  // not bind, both ends on its boundary). Two alike are told apart by their km (rule 3), never numbered.
  it("province-wide: every entry of a water of several is named by its ends, never by a count", async () => {
    const st = await open();
    const ords = (await (await st.water()).all("SELECT item_ord FROM item WHERE shown = 1")).map((r) => Number(r.item_ord));
    const COUNT = /\b(stretch|part) \d+ of \d+\b|\b(\d+|two|three) stretches\b/i;
    const bad: string[] = [];
    const kinds: Record<string, number> = {};
    let waters = 0;
    for (const ord of ords) {
      const parts = await st.parts(ord);
      if (parts.filter((p) => p.facts && !p.tidal).length < 2) continue;
      const it = await st.item(ord);
      const g = await loadWaterGroup(st, it.id);
      if (g.parts.length < 2) continue;
      // (T1639) the release ships the place facts: every name below is the composer's, never the no-facts fallback
      if (!g.areas || g.parts.some((p) => !p.place)) { bad.push(`${it.id}: no place facts read`); continue; }
      waters += 1;
      const n = names(g);
      n.forEach((x, i) => {
        const p = g.parts[i]!;
        if (COUNT.test(x)) bad.push(`${it.id} ${x}: a count`);
        if (p.lo === null) return;                       // a lake or whole water keeps its water's name
        const kind = ruledName(g, i, n);
        kinds[kind ?? "ends"] = (kinds[kind ?? "ends"] ?? 0) + 1;
        // a water of several entries: each by its own two ends, unless a ruling's facts name it otherwise
        // (T1759) with the closed area that lies inside it: "Davie River confluence → Source, except Nimpkish River Eco Reserve"
        const ends = spanName(g.ends, p.itemName, p), around = p.place!.around ?? [];
        if (kind === null && x !== (around.length ? PLACE_WORDS.except(ends, around.map((a) => g.areas![a]!.short)) : ends)) bad.push(`${it.id} ${x}: not its ends`);
      });
      const dup = n.filter((x, i) => n.indexOf(x) !== i && g.parts[i]!.lo !== null);
      if (dup.length) bad.push(`${it.id} two entries named ${dup[0]}`);
    }
    // r-0a9930fb8826: 562 waters of several entries. r-46e4355a7277: 483 — 86 waters whose second entry was only
    // "Side channel (…)" / "N side channels" are one part again (a named water takes its own channels' rules now, so
    // the channels joined the main part), and 6 waters are newly cut by DFO salmon place ends. The floor keeps room
    expect(bad).toEqual([]);
    expect(waters).toBeGreaterThan(450); // a floor with room, per the release notes above (r-b533cb47afd5: 467)
    // r-b533cb47afd5 (T1639), of 1,366 end-keyed entries on 467 waters: 142 "Inside <area>" by a binding area, 17 by T1473,
    // 6 "Main channel", 9 side-channel names, 1,192 by their ends. Floors, so a release that loses a kind is seen
    expect([kinds.inside! > 100, kinds.lone! > 0, kinds.main! > 0, kinds.side! > 0, kinds.ends! > 1000]).toEqual([true, true, true, true, true]);
  }, 600_000);

  // (T700, owner phone 2026-11-13: "This section got a different location text in regulation panel?") Capilano River
  // part 3 of 3 — the map said "Capilano Lake → Source", its Regulations header "Cable Pool Bridge footbridge → Capilano
  // Lake outlet": the header named the first part of the part's picker choice (parts 2 and 3, both closed all year).
  // EVERY part of EVERY water of several, by EVERY way in: a Map pick, a step, "Show regulations for this part" and a
  // tab switch all open the frame's part (`{kind: "part"}`); a tap opens the part holding the tapped section
  // (`targetFor` with a section); a search opens `targetFor` with none. Each page's header names the part the map
  // names (`entryNames`), and before the group is read (no names) the part's own name; its rules are its own part's key.
  it("(T700) province-wide: the Regulations header names the part the map names, by every way in", async () => {
    const st = await open();
    const ords = (await (await st.water()).all("SELECT item_ord FROM item WHERE shown = 1")).map((r) => Number(r.item_ord));
    const today = { month: 11, day: 13 };
    const bad: string[] = [];
    let checked = 0;
    for (const ord of ords) {
      const parts = await st.parts(ord);
      if (parts.filter((p) => p.facts && !p.tidal).length < 2) continue;
      const it = await st.item(ord);
      const g = await loadWaterGroup(st, it.id);
      const names = entryNames(g, it.id);
      const said = async (partIx: number, nm: typeof names | null) => {
        const inp = await loadRegsInputs(st, { kind: "part", item: it.id, partIx }, today, "Friday", 2026);
        const h = headerOf(inp, { today, status: "closed", names: nm });
        return { inp, short: h.place?.short ?? it.name, full: h.place?.full ?? it.name };
      };
      for (const p of g.parts) {
        if (p.item !== it.id) continue;
        for (const partIx of p.pieces) {
          checked += 1;
          const want = names.get(partIx)!;
          const viaPart = await said(partIx, names), early = await said(partIx, null);
          // (T1140, owner 2026-11-25: "Drop the repeat") the head shows a "<water> <words>" name by its words under the
          // water's name: the same name, said under it
          const under = (x: string) => nameUnder(it.name, x);
          if (viaPart.short !== under(want)) bad.push(`${it.id} part ${partIx}: map "${want}", header "${viaPart.short}"`);
          if (viaPart.full !== under(want) && !(viaPart.inp.item?.picker?.choices.some((c) => c.parts.includes(partIx) && c.text === viaPart.full)))
            bad.push(`${it.id} part ${partIx}: header's long label "${viaPart.full}" is neither the map's name nor this part's choice`);
          // (T1612, T1639) before the group is read, the header names the part over the release's own parts (`composedName`);
          // this group is read with no salmon, so nothing joins and that is the map's name for the entry, which the test
          // above pins to its ends or its ruling (was its ends or the release's runs words, read with no place facts)
          if (p.pieces.length === 1 && early.short !== under(want)) bad.push(`${it.id} part ${partIx}: before the group, "${early.short}" not "${want}"`);
          if (parts[partIx]!.akey !== null && viaPart.inp.key?.akey !== parts[partIx]!.akey)
            bad.push(`${it.id} part ${partIx}: the page read another part's key`);
          // a tap on any of this part's sections opens this entry
          for (const sid of [p.sids[0], p.sids[p.sids.length - 1]]) {
            if (sid === undefined) continue;
            const t = await targetFor(st, it.id, sid);
            if (t.kind !== "part" || !p.pieces.includes(t.partIx)) bad.push(`${it.id} part ${partIx}: a tap on ${sid} opens ${JSON.stringify(t)}`);
          }
        }
      }
      // a search opens the lowest keyed part, said as the map says it
      const s = await targetFor(st, it.id, null);
      if (s.kind === "part" && names.has(s.partIx) && (await said(s.partIx, names)).short !== nameUnder(it.name, names.get(s.partIx)!))
        bad.push(`${it.id}: the searched part ${s.partIx} is said otherwise`);
    }
    // r-0a9930fb8826: 1,589 parts of 562 waters (304 of them, on 206 waters, said another part's name before T700)
    expect(checked).toBeGreaterThan(1000);
    expect(bad).toEqual([]);
  }, 600_000);

  it("a salmon-cut run's pieces: each by its own two ends; read alike, the run joins and says the run's name", async () => {
    const st = await open();
    const raw = await loadWaterGroup(st, "gnis:16075");
    // the pieces of a run the salmon chain cuts: two or more parts sharing a rule-set group and run
    const runOf = (i: number) => `${raw.parts[i]!.grp}:${raw.parts[i]!.run}`;
    const cut = raw.parts.flatMap((_, i) => (raw.parts.filter((_q, j) => runOf(j) === runOf(i)).length > 1 ? [i] : []));
    expect(cut.length).toBeGreaterThan(1);
    // one salmon reading for every section: pieces a mark joins are one entry — each whole run by its first piece's lower
    // end and its last piece's upper end (both runs are mark-connected on this release: T517 finding 10)
    const alike = await loadWaterGroup(st, "gnis:16075", () => "same");
    // each run's whole name: the one name function over its first piece's lower end and its last piece's upper end
    const runs = [...new Set(cut.map(runOf))].map((k) => cut.filter((i) => runOf(i) === k));
    expect(runs.map((r) => spanName(raw.ends, "Dean River", raw.parts[r[0]!]!, raw.parts[r[r.length - 1]!]!)))
      .toEqual(["Iltasyuko River confluence → Anahim Lake outlet", "Anahim Lake → Source"]);
    expect(names(alike).slice(raw.parts.length - cut.length)).toEqual(["Iltasyuko River confluence → Anahim Lake outlet",
      "Anahim Lake → Source"]);
    expect(names(alike).slice(0, raw.parts.length - cut.length)).toEqual(names(raw).slice(0, raw.parts.length - cut.length));
  }, 60_000);
});
