// T2083 (bug hunt on rc.2). (1) A DFO page that opens but cannot be used was marked as read, so the app's "last checked" warning never
// came: `used` is the time of the last page whose rows ARE the region's answers. (2) One new or reworded row held a whole small region:
// both limits now also need more than a few places, a close match counts as known, and a page that looks rebuilt or empty still holds.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runDfo } from "../src/dfo";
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

  it("three new rows in a region of three places hold it: several places, and a big share", async () => {
    const { run } = feedOf("8");
    await run("2026-10-28T14:15:00Z", page("8"));
    expect((await run("2026-10-29T14:15:00Z", withRows(page("8"), 3))).r.held).toContain("location count moved 3 -> 6");
  });
});
