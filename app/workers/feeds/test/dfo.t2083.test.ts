// T2083 (bug hunt on rc.2). (1) A DFO page that opens but cannot be used was marked as read, so the app's "last checked" warning never
// came: `used` is the time of the last page whose rows ARE the region's answers. (2) One new or reworded row held a whole small region:
// one or two added or reworded rows are read while every place we have is still on the page; a page that lost a place, that changes
// several, that looks rebuilt or is empty holds as before.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runDfo } from "../src/dfo";
import { byFingerprint, loadEntryFile, reconcile } from "../src/dfo/entries";
import { extract, fingerprint } from "../src/dfo/locations";
import { parseRegion } from "../src/dfo/parse";
import { untangle } from "../src/dfo/untangle";
import { dfoAnswersChanged } from "../src/push";
import { MemStore, privStore } from "./dfo.scenario";

const FIX = join(__dirname, "fixtures/dfo");
const page = (slug: string) => readFileSync(join(FIX, `pages/region${slug}-eng.html`), "utf-8");
const entries = async (slug: string) => readFileSync(join(FIX, `entries/region-${slug}.json`), "utf-8");
const row = (water: string) => `<tr><td>${water}</td><td>Entire river</td><td>Coho</td><td>Nov 1 to Dec 31</td><td>No fishing for coho</td></tr>\n`;
/** `n` rows of made-up rivers at the end of the page's table */
const WATERS = ["Testing Alpha River", "Testing Bravo River", "Testing Charlie River", "Testing Delta River"];
const withRows = (html: string, n: number) => {
  const i = html.lastIndexOf("</tr>") + "</tr>".length;
  return html.slice(0, i) + "\n" + WATERS.slice(0, n).map(row).join("") + html.slice(i);
};
/** the page with its table's rows gone, `n` made-up ones in their place */
const cutTo = (html: string, n: number) => {
  const a = html.indexOf("<tr", html.indexOf("</tr>")), b = html.lastIndexOf("</tr>") + "</tr>".length;
  return html.slice(0, a) + WATERS.slice(0, n).map(row).join("") + html.slice(b);
};
/** the page without every row of `waters` (a water's first cell spans its rows) */
const without = (html: string, ...waters: string[]) => {
  let left = 0, dropped = 0;
  const out = html.replace(/<tr\b[\s\S]*?<\/tr>/g, (tr) => {
    if (!left && waters.some((w) => new RegExp(`^<tr[^>]*>\\s*<td[^>]*>${w}\\s*</td>`).test(tr))) {
      left = Number(/^<tr[^>]*>\s*<td[^>]*rowspan="(\d+)"/.exec(tr)?.[1] ?? 1);
      dropped++;
    }
    return left ? (left--, "") : tr;
  });
  expect(dropped).toBe(waters.length);
  return out;
};
type Region = { checked: string; used: string | null; asof: string | null; held: string | null; stale: boolean };
function feedOf(slug: string) {
  const feed = new MemStore(), priv = privStore();
  return { feed, priv, run: async (now: string, html: string | null) => {
    const before = JSON.parse(feed.m.get("index.json") ?? "null");
    const got = await runDfo({ fetch: async () => new Response(""), feed, priv, entries, now, regions: [slug],
                               fetcher: async () => { if (html === null) throw new Error("HTTP 503"); return [html, null]; } });
    return { r: (got.index.regions as Record<string, Region>)[slug]!, got, wakes: dfoAnswersChanged(before, got.index),
             told: got.notices.filter((n) => n.key.startsWith("dfo-held:")).map((n) => n.key) };
  } };
}

describe("(T2083) the time of the last page really used", () => {
  it("stays at the last good page while a new one is held, through a failed fetch, and moves again once a page is read", async () => {
    const { run } = feedOf("2");
    const good = (await run("2026-10-28T14:15:00Z", page("2"))).r;
    expect(good).toMatchObject({ checked: "2026-10-28T14:15:00Z", used: "2026-10-28T14:15:00Z", held: null });
    expect((await run("2026-10-29T02:15:00Z", page("2"))).r.used).toBe("2026-10-29T02:15:00Z"); // the same page, typing skipped
    const cut = cutTo(page("2"), 1).replace(/dateModified">[\d-]+/, 'dateModified">2026-10-29');
    for (const day of ["2026-10-29", "2026-10-30", "2026-11-20"]) {
      const { r } = await run(`${day}T14:15:00Z`, cut);
      expect(r).toMatchObject({ checked: `${day}T14:15:00Z`, used: "2026-10-29T02:15:00Z", asof: good.asof, held: expect.stringContaining("location count moved 22 -> 1") });
    }
    expect((await run("2026-11-21T14:15:00Z", null)).r).toMatchObject({ checked: "2026-11-20T14:15:00Z", used: "2026-10-29T02:15:00Z", held: expect.any(String) });
    expect((await run("2026-11-22T14:15:00Z", page("2"))).r).toMatchObject({ used: "2026-11-22T14:15:00Z", held: null });
  });

  it("a feed from before `used`: a region read then keeps that time; one held then, no later than the day its page changed", async () => {
    const start = async (o: object) => {
      const f = feedOf("8");
      f.feed.m.set("index.json", JSON.stringify({ regions: { "8": { checked: "2026-10-27T14:15:00Z", asof: "2026-04-01", stale: false, held: null, ...o } } }));
      return (await f.run("2026-10-28T14:15:00Z", "<html>nothing</html>")).r.used;
    };
    expect([await start({}), await start({ held: "x", changed: "2026-10-20T14:15:00Z" })]).toEqual(["2026-10-27T14:15:00Z", "2026-10-20T14:15:00Z"]);
  });

  it("the owner is told once a day while the region is held, also on a day the fetch fails; the phones are not woken for it", async () => {
    const { run } = feedOf("8");
    await run("2026-10-28T14:15:00Z", page("8"));
    const bad = "<html>nothing</html>";
    const days = [await run("2026-10-29T14:15:00Z", bad), await run("2026-10-29T20:15:00Z", bad), await run("2026-10-30T14:15:00Z", bad), await run("2026-10-31T14:15:00Z", null)];
    const keys = days.map((d) => d.told);
    expect(keys.map((k) => k.length)).toEqual([1, 1, 1, 1]);
    expect(keys[0]).toEqual(keys[1]);
    expect(new Set(keys.flat()).size).toBe(3);
    expect(days.map((d) => d.wakes)).toEqual([true, false, false, false]);
    expect((await run("2026-11-01T14:15:00Z", page("8"))).told).toEqual([]);
  });
});

describe("(T2083) one or two new rows hold no region", () => {
  it.each([["3", 2], ["4", 1], ["5a", 1], ["5b", 2], ["7", 1], ["8", 1], ["8", 2]] as const)("region %s with %i new rows: read, its places kept, the new ones listed", async (slug, n) => {
    const { run } = feedOf(slug);
    const was = await run("2026-10-28T14:15:00Z", page(slug));
    const now = await run("2026-10-29T14:15:00Z", withRows(page(slug), n));
    expect(now.r).toMatchObject({ held: null, used: "2026-10-29T14:15:00Z" });
    expect(Object.keys(now.got.index.locs as object)).toEqual(Object.keys(was.got.index.locs as object));
    expect(now.got.unplaced.map((u) => u.water).sort()).toEqual(WATERS.slice(0, n));
  });

  it.each(["1", "2", "3", "4", "5a", "5b", "6", "7", "8"])("region %s still holds on a page with no places, and on one where every place is unknown", async (slug) => {
    for (const html of [cutTo(page(slug), 0), cutTo(page(slug), 1), cutTo(page(slug), 3)]) {
      const { run } = feedOf(slug);
      const was = await run("2026-10-28T14:15:00Z", page(slug));
      const now = await run("2026-10-29T14:15:00Z", html);
      expect(now.r.held).toEqual(expect.any(String));
      expect(now.got.index.locs).toEqual(was.got.index.locs);
    }
  });

  it.each([["5b", ["Long Lake", "Wannock River"], "9 -> 7"], ["3", ["South Thompson River", "Thompson River"], "6 -> 4"], ["8", ["Mabel Lake"], "3 -> 2"]] as const)(
    "region %s without %j (a page cut short or misread) is held: their closures stay", async (slug, waters, moved) => {
      const { run } = feedOf(slug);
      const was = await run("2026-10-28T14:15:00Z", page(slug));
      const now = await run("2026-10-29T14:15:00Z", without(page(slug), ...waters));
      expect(now.r).toMatchObject({ held: expect.stringContaining(`location count moved ${moved}`), used: "2026-10-28T14:15:00Z" });
      expect(now.got.index.locs).toEqual(was.got.index.locs);
    });

  it("a place gone while one or two new rows stand in its stead is held too: the count alone does not show it", async () => {
    for (const n of [1, 2]) {
      const { run } = feedOf("8");
      const was = await run("2026-10-28T14:15:00Z", page("8"));
      const now = await run("2026-10-29T14:15:00Z", withRows(without(page("8"), "Shuswap River"), n));
      expect(now.r.held).toEqual(expect.any(String));
      expect(now.got.index.locs).toEqual(was.got.index.locs);
    }
  });

  it("a closed place swapped for one that reads like it is held: another landmark is no rewording", async () => {
    const swap = (html: string, ...edits: [string, string][]) => edits.reduce((h, [a, b]) => { expect(h).toContain(a); return h.replaceAll(a, b); }, html);
    const closed7 = swap(page("7"), ["2 per day, bait ban", "No fishing for sockeye"], ["4 per day, bait ban", "No fishing for pink"]);
    const cases = [
      ["7", closed7, swap(page("7"), ["Foothills Boulevard Bridge", "Cottonwood Island Bridge"])],
      ["8", page("8"), swap(page("8"), ["Trinity Valley Road Bridge", "Trinity Creek"], ["(middle) between", "(middle) that portion between"])
        .replace(/(Trinity Creek\.<\/td>\s*<td>Chinook<\/td>\s*<td>Apr 1 until further notice<\/td>\s*<td>)No fishing for chinook/, "$14 per day")],
    ] as const;
    expect(cases[1][2]).toContain("<td>4 per day</td>");
    for (const [slug, before, after] of cases) {
      const { run } = feedOf(slug);
      const was = await run("2026-10-28T14:15:00Z", before);
      expect(was.r.held).toBeNull();
      const now = await run("2026-10-29T14:15:00Z", after);
      expect(now.r.held).toContain("locations unbound");
      expect(now.got.index.locs).toEqual(was.got.index.locs);
    }
  });

  const shorter = (t: string) => { const w = t.split(" "); return w.slice(0, Math.max(4, Math.floor(w.length * 0.6))).join(" "); };
  it.each(["1", "2", "3", "5b", "6", "8"])("region %s with many places reworded (shortened, or words put in front) is held, close matches or not", async (slug) => {
    const ef = loadEntryFile(slug, await entries(slug)), known = byFingerprint(ef);
    for (const reword of [shorter, (t: string) => `The waters ${t}`]) {
      const [locs, , shape] = extract(untangle(parseRegion(page(slug), slug)));
      expect(reconcile(ef, locs, shape).structural).toEqual([]);
      const now = locs.map((l) => ({ ...l, specific_area: reword(l.specific_area), fingerprint: fingerprint(l.section, l.water, reword(l.specific_area)) }));
      expect(now.filter((l) => !known.has(l.fingerprint)).length).toBeGreaterThan(2);
      expect(reconcile(ef, now, shape).structural.join()).toContain("locations unbound");
    }
  });

  it("three new rows in a region of three places hold it: several places, and a big share", async () => {
    const { run } = feedOf("8");
    await run("2026-10-28T14:15:00Z", page("8"));
    expect((await run("2026-10-29T14:15:00Z", withRows(page("8"), 3))).r.held).toContain("location count moved 3 -> 6");
  });
});
