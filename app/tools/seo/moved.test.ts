/**
 * (T1837) MOVED ADDRESSES: `/water/<slug>` that opens another water's page by one 301 (`seo/moved-slugs.json`): a creek whose address held
 * another creek's name, a lake cut into named parts. Their old address is never a page and never given to another water.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { openRegsFixture } from "@app/data/release/node";
import { buildAll } from "./build";
import { TODAY } from "./fixture";
import { assignSlugs, type MovedSlugs, type SlugMap } from "./slug";

const APP = join(dirname(fileURLToPath(import.meta.url)), "../..");
const read = <T,>(f: string): T => JSON.parse(readFileSync(join(APP, "seo", f), "utf8")) as T;
const moved = read<MovedSlugs>("moved-slugs.json"), { waters } = read<SlugMap>("slug-map.json");

describe("the committed list", () => {
  it("each opens a water that has another address, and none is a hop to a second one", () => {
    for (const [slug, id] of Object.entries(moved)) {
      expect(waters[id], slug).toBeDefined();
      expect(waters[id]!.slug in moved, slug).toBe(false);
    }
  });
  it("no water with a page keeps a moved address (Babine Lake's old item has none)", () => {
    expect(Object.entries(waters).filter(([, w]) => w.slug in moved).map(([id]) => id)).toEqual(["wbk:329026676"]);
  });
});

describe("assignSlugs", () => {
  const w = (id: string, name: string) => ({ id, name, region: 2 });
  // MUTATION: leave the moved slugs out of `taken` -> crab-creek goes to Crab Creek, and yesterday's link to Nichols Creek opens it
  it("never gives a moved address to a water, not even the one it is named after", () => {
    const r = assignSlugs([w("a", "Crab Creek"), w("b", "Nichols Creek")], undefined, { "crab-creek": "b" });
    expect(Object.fromEntries(Object.entries(r.map.waters).map(([id, e]) => [id, e.slug]))).toEqual({ a: "crab-creek-r2", b: "nichols-creek" });
    expect(r.misnamed).toEqual([]);
  });
  it("says a kept address that holds another water's name, and not a renamed water's old one", () => {
    const kept: SlugMap = { version: 1, waters: { a: { slug: "aliceville-creek", region: 2 }, b: { slug: "crab-creek-r2", region: 2 }, c: { slug: "chilko-lake", region: 2 } } };
    expect(assignSlugs([w("a", "Crab Creek"), w("b", "Nichols Creek"), w("c", "Tŝilhqox Biny")], kept).misnamed).toEqual(["crab-creek-r2: Nichols Creek"]);
  });
});

describe("a build", () => {
  const go = (m: MovedSlugs, slugMap?: SlugMap) => buildAll({ loader: openRegsFixture(), on: TODAY, bare: true, moved: m, ...(slugMap ? { slugMap } : {}) });
  it("sends a moved address to its water's page, or to its region once the water is gone; it refuses one that is a page", async () => {
    const plain = await go({}), a = plain.build.models[0]!, slug = plain.build.slugMap.waters[a.id]!.slug;
    const was: SlugMap = { version: 1, waters: { ...plain.build.slugMap.waters, "gnis:0": { slug: "gone-lake", region: a.region } } };
    const b = await go({ "old-name": a.id, "gone-lake-old": "gnis:0", "gone-lake": a.id }, was);
    expect(b.build.moved).toEqual([{ slug: "old-name", to: `/water/${slug}` }, { slug: "gone-lake-old", to: `/region/${a.region}` }, { slug: "gone-lake", to: `/water/${slug}` }]);
    expect(b.build.removed).toEqual([]);                          // the moved line wins: one address, one line
    expect(b.files.get("_redirects")).toContain(`/water/old-name /water/${slug} 301\n`);
    // (T2126) a gone water the release says is part of another one opens that one
    const c = await buildAll({ loader: openRegsFixture(), on: TODAY, bare: true, moved: {}, slugMap: was, becomes: async (id) => (id === "gnis:0" ? a.id : null) });
    expect([c.build.moved, c.build.removed]).toEqual([[{ slug: "gone-lake", to: `/water/${slug}` }], []]);
    await expect(go({ [slug]: a.id }, was)).rejects.toThrow(`seo: moved-slugs.json moves ${slug}, which is the address of a page`);
    await expect(go({ x: "gnis:none" })).rejects.toThrow("seo: moved-slugs.json sends x to gnis:none, which has no address in slug-map.json");
  }, 240_000);
});
