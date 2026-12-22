/**
 * T192: the slug map is stable, and a water's page model is the app's answer — over the committed regs fixture release
 * (packages/data/dev/regs-release), never the province. Mutation-pinned: a planted wrong verdict, a dropped rule and an
 * invented sentence each fail the comparison.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildRegsPage, decodeSalmonHead, type RegsPage } from "@app/core";
import { loadRegsInputs, type RegsStore } from "@app/data/regs";
import { openFixture, TODAY } from "./fixture";
import { descriptionOf, factsOf } from "./html";
import { buildDayOf, listWaterOrds, waterModel, type BuildDay, type SalmonOf, type WaterModel } from "./model";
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
    expect(text).toMatch(/Keep 2 trout and char today\nor 4 if they’re hatchery rainbow trout 50 cm \(20 in\) or less/);
    expect(text).toMatch(/Keep 4 in all\nHatchery only/);
    expect(text).toMatch(/2 total from these 6/);
    expect(text).toMatch(/only 1 between them/);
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
  const FINFISH = "Finfish closure (Jun 1–Aug 31)";
  /** every section on one DFO place that closes all fishing Jun 1 to Aug 31 (file days 152 to 243, a leap year's) */
  const salmonOf = (finfish: boolean): SalmonOf => {
    const five = <T>(x: T) => [x, x, x, x, x], HANDLES = "0123456789abcdef";
    const json = new TextEncoder().encode(JSON.stringify({
      format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO), freshwater salmon sport fishing regulations", default: 0,
      regions: { "2": { name: "R2", asof: null, url: "https://www.pac.dfo-mpo.gc.ca/", notes: [], shared: [], sizes: [] } }, scopes: {}, unmapped: [], gears: [],
      verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "closed", t: finfish ? FINFISH : "No fishing for salmon", ...(finfish ? { f: 1 } : {}) }],
      chains: [{ r: ["2"], w: "A river", l: ["dfo:a"], sp: five([0, 0, 152, 1, 244, 0]), g: [0, -1], m: [0, 2], a: five([0, 0]) }],
      p: { "dfo:a": { r: "2", water: "A river" } } }));
    const b = new Uint8Array(17 + json.length);
    b.set([0x42, 0x43, 0x53, 0x41, 4]);
    for (let i = 0; i < 8; i++) b[5 + i] = parseInt(HANDLES.slice(2 * i, 2 * i + 2), 16);
    new DataView(b.buffer).setUint32(13, json.length, true);
    b.set(json, 17);
    return { regionsOf: async () => [], salmon: async () => ({ handles: HANDLES, chains: 1, payload: decodeSalmonHead(b, HANDLES), chainOf: () => 0, loaded: [] }) };
  };
  const river = async (salmon: SalmonOf, on: BuildDay = TODAY) => {
    const { store } = await openFixture();
    for (const ord of await listWaterOrds(store)) {
      const m = await waterModel(store, null, ord, TODAY);
      if (m && factsOf(m)[0] === "Open all year") return (await waterModel(store, salmon, ord, on))!;
    }
    throw new Error("the fixture has no water open all year");
  };

  it("the text for search engines and the region's year bar leave out the days DFO closes to all fishing", async () => {
    const m = await river(salmonOf(true));
    expect(factsOf(m)[0]).toBe("Open Sep 1–May 31");
    expect(descriptionOf(m)).toContain(": Open Sep 1–May 31");
    const [row] = regionYear([m]);
    expect([22, 30, 33].map((w) => row!.open[w])).toEqual([0, 0, 0]);   // the weeks of Jun 4, Jul 30 and Aug 20
    expect(m.status).toBe("open");                                       // built on a day DFO does not close it
  }, 60_000);
  it("built on a closed day the page's own words say closed, in DFO's words", async () => {
    const m = await river(salmonOf(true), buildDayOf(new Date(2027, 6, 15, 12)));
    expect(m.status).toBe("closed");
    expect(m.parts[0]!.today).toBe(`DFO closes this water to all fishing today (a finfish closure), trout and other fish included: ${FINFISH}`);
  }, 60_000);
  it("a DFO closure for salmon alone changes nothing: the trout stay open", async () => {
    expect(factsOf(await river(salmonOf(false)))[0]).toBe("Open all year");
  }, 60_000);
});
