/**
 * T192: the slug map is stable, and a water's page model is the app's answer — over the committed regs fixture release
 * (packages/data/dev/regs-release), never the province. Mutation-pinned: a planted wrong verdict, a dropped rule and an
 * invented sentence each fail the comparison.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildRegsPage, type RegsPage } from "@app/core";
import { loadRegsInputs, openRegsStore, type RegsStore } from "@app/data/regs";
import { openTroutFixture } from "@app/data/release/node";
import { DFO_FINFISH, dfoClosing, openFixture, TODAY } from "./fixture";
import { descriptionOf, factsOf } from "./html";
import { partModel, appPage, buildDayOf, listWaterOrds, sectionsOf, waterModel, type BuildDay, type SalmonOf, type WaterModel } from "./model";
import { regionYear } from "./regionYear";
import { assignSlugs, slugOf } from "./slug";
import { verifyAgainstApp } from "./verify";

const HERE = dirname(fileURLToPath(import.meta.url));

/** the app's pages for a model's parts, built here (not through model.ts) */
async function appPages(store: RegsStore, m: WaterModel): Promise<RegsPage[]> {
  return Promise.all(m.parts.map(async (p) => buildRegsPage(
    await loadRegsInputs(store, { kind: "part", item: m.id, partIx: p.partIx }, TODAY.day, TODAY.weekday, TODAY.year),
    { today: TODAY.day, who: { age: "adult", residency: "resident" } })));
}

describe("slugs (T192)", () => {
  it("folds names to ASCII, lowercase", () => {
    expect(slugOf("Vedder River")).toBe("vedder-river");
    expect(slugOf("Écho Lake / Lac d’Écho")).toBe("echo-lake-lac-decho");
    expect(slugOf("St. Mary’s Creek #2")).toBe("st-marys-creek-2");
  });
  const A = { id: "gnis:1", name: "Mill Creek", region: 3 }, B = { id: "gnis:2", name: "Mill Creek", region: 5 };
  it("collisions both take the region suffix, whichever was seen first", () => {
    const one = assignSlugs([A, B]).map.waters, two = assignSlugs([B, A]).map.waters;
    expect(one).toEqual(two);
    expect([one["gnis:1"]!.slug, one["gnis:2"]!.slug]).toEqual(["mill-creek-r3", "mill-creek-r5"]);
  });
  it("the chain name -> region -> MU(s) -> nearest town -> index stops at the first step that is unique", () => {
    const m = (id: string, region: number, mus: string[], town: string | null) => ({ id, name: "Mud Lake", region, mus, town });
    const r = assignSlugs([m("a", 5, ["5-1"], null), m("b", 3, ["3-12"], "Quesnel"), m("c", 3, ["3-13"], null),
                           m("d", 4, ["4-1"], "Hope"), m("e", 4, ["4-1"], "Yale"), m("f", 6, ["6-1"], "Hope"), m("g", 6, ["6-1"], "Hope")]);
    const s = Object.fromEntries(Object.entries(r.map.waters).map(([k, v]) => [k, v.slug]));
    expect(s).toEqual({ a: "mud-lake-r5", b: "mud-lake-r3-3-12", c: "mud-lake-r3-3-13", d: "mud-lake-r4-4-1-near-hope", e: "mud-lake-r4-4-1-near-yale",
                        f: "mud-lake-r6-6-1-near-hope", g: "mud-lake-r6-6-1-near-hope-2" });
    expect(r.steps).toEqual({ name: 0, region: 1, mu: 2, town: 2, index: 2 });
    expect(assignSlugs([m("a", 5, ["5-1"], null)]).map.waters.a!.slug).toBe("mud-lake");
  });
  it("a slug, once assigned, never moves: a rename keeps it, a newcomer never takes it, a removal is reported", () => {
    const first = assignSlugs([A]).map;
    expect(first.waters["gnis:1"]!.slug).toBe("mill-creek");
    const next = assignSlugs([{ ...A, name: "Mill Brook" }, B], first);
    expect(next.map.waters["gnis:1"]!.slug).toBe("mill-creek");        // renamed, same URL
    expect(next.map.waters["gnis:2"]!.slug).toBe("mill-creek-r5");     // the newcomer cannot take it
    const gone = assignSlugs([B], next.map);
    expect(gone.removed).toEqual([{ id: "gnis:1", slug: "mill-creek", region: 3 }]);
    expect(gone.map.waters["gnis:1"]).toBeDefined();                   // kept: the URL stays reserved for its 301
  });
  it("the same name twice in one region still ends distinct", () => {
    const s = assignSlugs([A, { ...A, id: "gnis:9" }]).map.waters;
    expect(new Set(Object.values(s).map((e) => e.slug)).size).toBe(2);
  });
});

describe("the page model is the app's answer (T192, fixture release)", () => {
  let store: RegsStore, loader: Awaited<ReturnType<typeof openFixture>>["loader"], models: WaterModel[];
  beforeAll(async () => {
    ({ loader, store } = await openFixture());
    models = [];
    for (const ord of await listWaterOrds(store)) { const m = await waterModel(store, null, ord, TODAY); if (m) models.push(m); }
  }, 120_000);

  it("a page for every water with rules, each with a region and a verdict", () => {
    expect(models.length).toBeGreaterThan(20);
    for (const m of models) {
      expect(m.region, m.id).toBeGreaterThanOrEqual(1);
      expect(m.parts.length, m.id).toBeGreaterThan(0);
      expect(m.parts.some((p) => p.sections.length > 0), m.id).toBe(true);
    }
  });

  it("every water's verdict, rules and words equal the app's presenter on the same bundle", async () => {
    const bad: string[] = [];
    for (const m of models) bad.push(...verifyAgainstApp(m, await appPages(store, m)));
    expect(bad).toEqual([]);
  }, 120_000);

  it("the Vedder says what the app says: open today, the 2 a day from streams, the 4 hatchery rainbow", () => {
    const v = models.find((m) => m.name === "Vedder River")!;
    expect(v.status).toBe("open");
    const text = v.parts.flatMap((p) => p.sections.flatMap((s) => s.items.map((i) => i.text))).join("\n");
    // (T810 cutover, trout 4: owner 2026-11-18) the trout table's words (Python's): the lead names Region 2's 2 (hatchery
    // only), its sub the river's own 4 hatchery rainbow; the six other fish share "2 total from these 6", DV + LT inside it
    expect(text).toMatch(/Keep 2 trout and char today\nor 4 if they’re hatchery rainbow trout 50 cm \(19\.7 in\) or less/);
    expect(text).toMatch(/Keep 4 in all\nHatchery only/);
    expect(text).toMatch(/2 total from these 6/);
    expect(text).toMatch(/only 1 between them/);
  });

  it("(T1802) a section's note leads the page, in its own words, and the check against the app takes it", async () => {
    const m = models.find((x) => x.name === "Vedder River")!, says = "⚠ Notice to anglers: a high risk slide area.";
    const pages = (await appPages(store, m)).map((p) => ({ ...p, keep: { ...p.keep, caveats: [
      { kind: "note" as const, hot: true, title: says, calm: null, items: [], later: null }, ...p.keep.caveats] } }));
    const noted = { ...m, parts: m.parts.map((p, i) => ({ ...p, sections: sectionsOf(pages[i]!) })) };
    expect(noted.parts.map((p) => p.sections[0])).toEqual(m.parts.map(() => ({ title: "Note", items: [{ text: says, book: [] }] })));
    expect(verifyAgainstApp(noted, pages)).toEqual([]);
  });

  it("MUTATION: a wrong verdict, a dropped rule and an invented sentence are each reported", async () => {
    const m = models.find((x) => x.name === "Vedder River")!, pages = await appPages(store, m);
    expect(verifyAgainstApp(m, pages)).toEqual([]);
    const flip = { ...m, status: "closed" as const, parts: m.parts.map((p) => ({ ...p, status: "closed" as const })) };
    expect(verifyAgainstApp(flip, pages).join("|")).toMatch(/status closed, the app says open/);
    const dropped = { ...m, parts: m.parts.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, items: s.items.filter((i) => !/hatchery rainbow/.test(i.text)) })) })) };
    expect(verifyAgainstApp(dropped, pages).join("|")).toMatch(/the app's trout table says ".*hatchery rainbow.*" and the page does not/);   // (T810 T) the table's own check
    const invented = { ...m, parts: m.parts.map((p, i) => i ? p : { ...p, sections: [{ title: "Extra", items: [{ text: "Keep 10 a day of anything.", book: [] }] }, ...p.sections] }) };
    expect(verifyAgainstApp(invented, pages).join("|")).toMatch(/Keep 10 a day of anything/);
    expect(verifyAgainstApp({ ...m, answer: "Closed to fishing today." }, pages).join("|")).toMatch(/does not open with its status/);
  });

  it("reads only the bundle: the release's own files, and no module here names a curated or pipeline path", () => {
    const names = Object.keys(loader.manifest.files);
    expect(loader.opened().every((n) => n === "core" || n === "geo" || n === "water" || n === "regs-sid" || n.startsWith("regs-"))).toBe(true);
    expect(names.length).toBeGreaterThan(5);
    for (const f of readdirSync(HERE).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))) {
      expect(readFileSync(join(HERE, f), "utf8"), f).not.toMatch(/data\/curated|data\/generated|pipeline\//);
    }
  });
});

describe("(T1780) DFO's closures to all fishing are in the website's year (owner 2026-12-22: marked a bug)", () => {
  const river = async (salmon: SalmonOf, on: BuildDay = TODAY) => {
    const { store } = await openFixture();
    for (const ord of await listWaterOrds(store)) {
      const m = await waterModel(store, null, ord, TODAY);
      if (m && factsOf(m)[0] === "Open all year") return (await waterModel(store, salmon, ord, on))!;
    }
    throw new Error("the fixture has no water open all year");
  };

  it("the text for search engines and the region's year bar leave out the days DFO closes to all fishing", async () => {
    const m = await river(dfoClosing(() => true));
    expect(factsOf(m)[0]).toBe("Open Sep 1–May 31");
    expect(descriptionOf(m)).toContain(": Open Sep 1–May 31");
    const [row] = regionYear([m], m.parts[0]!.regions[0]!);
    expect([22, 30, 33].map((w) => row!.open[w])).toEqual([0, 0, 0]);   // the weeks of Jun 4, Jul 30 and Aug 20
    expect(m.status).toBe("open");                                       // built on a day DFO does not close it
  }, 60_000);
  it("built on a closed day the page's own words say closed, in DFO's words", async () => {
    const m = await river(dfoClosing(() => true), buildDayOf(new Date(2027, 6, 15, 12)));
    expect(m.status).toBe("closed");
    expect(m.parts[0]!.today).toBe(`Closed by DFO. No fishing for any fish, trout and salmon included. DFO’s notice: ${DFO_FINFISH}`);
  }, 60_000);
  it("a DFO closure for salmon alone changes nothing: the trout stay open", async () => {
    expect(factsOf(await river(dfoClosing(() => false)))[0]).toBe("Open all year");
  }, 60_000);
  it("the closure is on the part whose sections DFO closes, and on no other part of the water", async () => {
    const { store } = await openFixture(), on = buildDayOf(new Date(2027, 6, 15, 12));
    for (const ord of await listWaterOrds(store)) {
      const m = await waterModel(store, null, ord, on);
      if (!m || m.parts.length < 2 || m.status !== "open") continue;
      const [first, second] = [m.parts[0]!.partIx, m.parts[1]!.partIx];
      const sids = new Set((await store.navRows(ord)).sections.filter((s) => s.partIx === second).map((s) => s.sid));
      const pages = (salmon: SalmonOf) => Promise.all([first, second].map((ix) => appPage(store, salmon, m.id, ix, on)));
      const [book, dfo] = [await pages(null), await pages(dfoClosing((sid) => sids.has(sid)))];
      expect(JSON.stringify(dfo[0])).toBe(JSON.stringify(book[0]));   // a page holds functions, new ones each time
      expect(dfo[1]!.keep.banner!.paras.join(" ")).toContain(DFO_FINFISH);
      return;
    }
    throw new Error("the fixture has no open water of two parts");
  }, 60_000);
});

describe("(T1985) the days a water is closed to anglers 16 and over", () => {
  it("come from the stored closure, and the text for search engines says it first; a water without one has none", async () => {
    const store = await openRegsStore(openTroutFixture()), got: [string, string][] = [];
    for (const ord of await listWaterOrds(store)) {
      const m = (await waterModel(store, null, ord, TODAY))!;
      if (!m.parts.some((p) => p.adultsClosed)) { expect(descriptionOf(m), m.name).not.toContain("16 and over"); continue; }
      expect(m.parts.map((p) => p.adultsClosed), m.name).toEqual([[{ closed: true, days: 365 }]]);
      got.push([m.name, factsOf(m)[0]!]);
    }
    expect(got.sort()).toEqual(["Kilgard Creek", "Marshall Creek", "Shamrock Creek"].map((n) => [n, "Closed to most anglers 16 and over"]));
  }, 60_000);
});

describe("(T1988) a part of the water is closed", () => {
  it("is known exactly where the page of an open day warns of it", async () => {
    const { store } = await openFixture(); let warned = 0;
    for (const ord of await listWaterOrds(store)) {
      const m = (await waterModel(store, null, ord, TODAY))!;
      for (const p of m.parts) {
        if (p.status !== "open") continue;
        const page = (await appPage(store, null, m.id, p.partIx, TODAY)).keep.caveats.some((c) => c.kind === "partclosed");
        expect(p.someClosed, `${m.name} ${p.partIx}`).toBe(page);
        if (page) warned++;
      }
    }
    expect(warned).toBeGreaterThan(0);
  }, 60_000);
  it("(T2118) closed at some hours: the same on every build day, and only where a page of the year warns of no fishing at certain hours", async () => {
    const { store } = await openFixture(); const said = new Map<string, boolean>(), read = new Map<string, boolean>();
    for (const month of [1, 5, 8, 11]) {
      const on = buildDayOf(new Date(2026, month - 1, 7, 12));
      for (const ord of await listWaterOrds(store)) for (const p of (await waterModel(store, null, ord, on))!.parts) {
        const k = `${ord}/${p.partIx}`, items = p.sections.filter((s) => /certain times/.test(s.title)).flatMap((s) => s.items);
        expect(said.get(k) ?? p.hoursClosed, k).toBe(p.hoursClosed);
        said.set(k, p.hoursClosed);
        if (items.some((i, n) => /No fishing for any game fish/.test(i.text) && /\d:\d\d|sunset/.test(items[n + 1]?.text ?? ""))) read.set(k, true);
      }
    }
    expect([...said].filter(([, h]) => h).map(([k]) => k).sort()).toEqual([...read.keys()].sort());
    expect(read.size).toBeGreaterThan(0);
  }, 120_000);
  it("who may open a closure is read from the page's banner; none where one of its closures nobody may open", async () => {
    const { store } = await openFixture(), PARKS = "Closed unless opened by Parks Canada";
    const m = (await waterModel(store, null, (await listWaterOrds(store))[0]!, TODAY))!, page = await appPage(store, null, m.id, m.parts[0]!.partIx, TODAY);
    const with_ = (...unless: (string | undefined)[]) => partModel({ ...page, keep: { ...page.keep, banner: {
      kind: "closed", big: [], paras: [], reopen: null, merged: null, chain: unless.map((u) => ({ text: "x", scope: "", rule: "r" as never, book: [], ...(u ? { unless: u } : {}) })) } } }).opener;
    expect([with_(PARKS), with_(PARKS, undefined), with_(undefined), with_()]).toEqual([PARKS, null, null, null]);
  }, 60_000);
});
