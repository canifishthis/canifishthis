/**
 * (T1739) A water page knows its later days (days.ts): opened on any day it covers, before the app has loaded, it says what a page drawn
 * on that day says. The comparison is over the committed fixture's own waters; the rest is the script's own rules, in jsdom.
 */
import { JSDOM } from "jsdom";
import { afterEach, describe, expect, it } from "vitest";
import { makeReleaseSource } from "@app/data/release";
import type { ItemId } from "@app/data";
import { bcNoon, pinClock } from "./buildClock";
import { AHEAD, asOf, asOn, COVER_DAYS, dateOf, daysBlock, editsOf, LATER_GZIP, turnsFrom, turnsOf } from "./days";
import { DAYS_SCRIPT } from "./daysScript";
import { openFixture } from "./fixture";
import { listWaterOrds, waterModel, buildDayOf } from "./model";
import { PaneRenderer } from "./pane";
import { HANDOFF, KEPT, PRERENDER_CSS } from "./prerender";

const said: string[] = [];
afterEach(() => { said.length = 0; });
/** the page's pane as a reader's browser has it once the script ran, at noon in B.C. on `day` (or at `at`) */
function opened(pane: string, day: string, at = bcNoon(dateOf(day))) {
  const w = new JSDOM(`<div id="prerender">${pane}</div>`, { runScripts: "outside-only" }).window as unknown as Window & { eval(s: string): void; Date: DateConstructor; console: Console };
  w.Date.now = () => at;
  w.console.error = (...a: unknown[]) => { said.push(a.map(String).join(" ")); };
  w.eval(DAYS_SCRIPT);
  return w.document.getElementById("prerender")!;
}

describe("the turns", () => {
  const over = (...ds: string[]) => async (day: string) => ds.find((d) => d > day) ?? null;
  it("each date the answers may change, and the day the page begins to say so; until the book's end", async () => {
    expect(await turnsFrom("2026-12-22", "2027-03-31", over("2027-01-01", "2027-02-01", "2027-04-01", "2027-06-01"))).toEqual(
      { dates: ["2027-01-01", "2027-01-11", "2027-02-01", "2027-03-11"], end: "2027-04-01" });
    expect([AHEAD, COVER_DAYS]).toEqual([21, 120]);
  });
  it("a common year's days are counted: February 29 is not one, as on the page", async () => {
    expect((await turnsFrom("2028-01-20", null, over("2028-03-10"))).dates).toEqual(["2028-02-17", "2028-03-10"]);
  });
  it("no end named, or a far one: as far as the page covers", async () => {
    expect([await turnsFrom("2026-12-22", null, over()), await turnsFrom("2026-12-22", "2029-03-31", over())]).toEqual([
      { dates: [], end: "2027-04-21" }, { dates: [], end: "2027-04-21" }]);
  });
  it("a stretch that reads day by day ends it once it has begun; two dates in a row are only two dates", async () => {
    const plus = (day: string) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);
    const daily = (from: string) => async (day: string) => (plus(day) < from ? from : plus(day));
    const ends = await Promise.all([daily("2026-12-23"), daily("2027-02-10"), over("2027-01-01", "2027-01-02")].map(async (n) => (await turnsFrom("2026-12-22", "2027-03-31", n)).end));
    expect(ends).toEqual(["2026-12-23", "2027-02-11", "2027-04-01"]);
  });
});

describe("the page's words for its day", () => {
  const dated = '<b aria-label="Today Dec 22, change date"><i>Today, Dec 22</i></b><p>Today, Dec 22</p><b aria-label="Today Dec 22, change date"><i>Today</i><svg></svg><i>Dec 22</i></b><i>Today’s prices</i>';
  it("with no script: the date it was made for, never Today", () => {
    expect(asOf(dated, "2026-12-22")).toBe(
      '<b aria-label="As of Dec 22, change date"><i>As of Dec 22</i></b><p>As of Dec 22</p><b aria-label="As of Dec 22, change date"><i>As of</i><svg></svg><i>Dec 22</i></b><i>Today’s prices</i>');
  });
  it("another day's drawing is told apart by its answers alone: the date, the year bars' mark and the sun are put back", () => {
    const at = (d: string, left: string, up: string, down: string, rest: string) =>
      `<b aria-label="Today ${d}, change date"><i>Today</i><i>${d}</i></b><u style="position:absolute;top:-4px;left:${left}%;width:2px"></u><div aria-label="Sunrise ${up}, sunset ${down} PT"><i>${up}</i><i>${down}</i></div>${rest}`;
    const base = at("Dec 22", "97.26027397260275", "9:04", "17:15", "Open");
    expect(asOn(at("Jan 20", "5.205479452054795", "8:57", "17:47", "Closed until Jan 20"), "2027-01-20", base, "2026-12-22"))
      .toBe(at("Dec 22", "97.26027397260275", "9:04", "17:15", "Closed until Jan 20"));
  });
});

describe("the script", () => {
  const box = (word: string) => `<div data-testid="regs-date" aria-label="As of Dec 22, change date"><i>As of</i><i>Dec 22</i></div><div data-testid="regs-scroll"><b class="x">${word}</b><!-- --><p>Kept</p></div>`;
  const base = box("Open"), page = (n = "") => base + n + daysBlock(base, "2026-12-22", "2027-04-01", [
    { from: "2027-01-01", edits: editsOf(base, box("Closed <em>&amp; shut</em>")) }, { from: "2027-02-01", edits: [] }]);
  const read = (p: Element) => [p.querySelector("[data-testid=regs-date]")!.textContent, p.querySelector("[data-testid=regs-date]")!.getAttribute("aria-label"),
    p.querySelector("[data-testid=regs-scroll]")!.textContent, p.hasAttribute("data-old")];

  it("shows the version of the reader's day in B.C.: the build's, a later one from its first minute, the first one again", () => {
    expect([opened(page(), "2026-12-22"), opened(page(), "", Date.parse("2027-01-01T06:59:00Z")), opened(page(), "", Date.parse("2027-01-01T07:00:00Z")), opened(page(), "2027-02-01")].map(read)).toEqual([
      ["TodayDec 22", "Today Dec 22, change date", "OpenKept", false],
      ["TodayDec 31", "Today Dec 31, change date", "OpenKept", false],
      ["TodayJan 1", "Today Jan 1, change date", "Closed & shutKept", false],
      ["TodayFeb 1", "Today Feb 1, change date", "OpenKept", false]]);
    expect(said).toEqual([]);
  });
  it("on a day it cannot speak for (past its end, before it was made) it hides its answers and says it is checking", () => {
    const checking = ["As ofDec 22", "As of Dec 22, change date", "Checking today’s rulesOpenKept", true];
    expect([opened(page(), "2027-04-01"), opened(page(), "2026-12-21")].map(read)).toEqual([checking, checking]);
    expect(said).toEqual([]);
    expect(PRERENDER_CSS).toContain("#prerender[data-old] :is([data-testid=regs-scroll],[data-testid=water-map-parts-list])>*,#prerender[data-old] [data-testid=regs-dot]{visibility:hidden}");
  });
  it("a page that is not as it was built says so in the console and is checking too, never another day's answer", () => {
    expect(read(opened(page("<hr>"), "2027-01-01")).slice(2)).toEqual(["Checking today’s rulesOpenKept", true]);
    expect(said).toEqual(["still page: Error: the page is not as built"]);
  });
  it("moves the mark on the year bars to the day", () => {
    const bar = '<u style="position:absolute;top:-4px;left:97.26027397260275%;width:2px"></u>';
    expect(opened(bar + daysBlock(bar, "2026-12-22", "2027-04-01", []), "2027-01-20").querySelector("u")!.style.left).toBe("5.205479452054795%");
  });
  it("a block that cannot be read is said too, and never stops the hand-over", () => {
    expect(read(opened(`${base}<script type="application/json" id="days">{"day"</script>`, "2027-01-01")).slice(2)).toEqual(["Checking today’s rulesOpenKept", true]);
    expect(said).toHaveLength(1);
  });
  it("sends a block that stays only once: what comes, goes or changes beside it, in a list or a drawing", () => {
    const a = '<ul><li class="a">1</li><li class="b">2</li><li class="c">3</li></ul><svg><rect x="1"></rect><g></g></svg><p>end</p>';
    const b = '<h2>New</h2><ul><li class="b">2</li><li class="c">three</li><li class="d">4</li></ul><svg><rect x="2"></rect><g><path d="M0"></path></g></svg><p>end</p>';
    const edits = editsOf(a, b);
    expect(edits).toEqual([[[], 0, 0, "<h2>New</h2>"], [[0], 0, 1, ""], [[0, 2], 0, 1, "three"], [[0], 3, 0, '<li class="d">4</li>'],
      [[1], 0, 1, '<rect x="2"></rect>'], [[1, 1], 0, 0, '<path d="M0"></path>']]);
    const p = opened(a + daysBlock(a, "2026-12-22", "2027-04-01", [{ from: "2027-01-01", edits }]), "2027-01-01");
    expect([p.innerHTML, p.querySelector("path")!.namespaceURI]).toEqual([b, "http://www.w3.org/2000/svg"]);
  });
  it("versions past the size a page may add are left out, the last first, and the page speaks for fewer days", () => {
    const big = (n: number) => Array.from({ length: 1500 }, (_, i) => Math.sin(n * 9999 + i).toString(36).slice(3, 9)).join(" ");
    const j = JSON.parse(/id="days">(.*)<\/script>$/s.exec(daysBlock("<i></i>", "2026-12-22", "2027-04-01",
      ["2027-01-01", "2027-02-01", "2027-03-01"].map((from, i) => ({ from, edits: [[[0], 0, 0, big(i + 1)]] }))))![1]!) as { end: string; later: unknown[] };
    expect([j.later.length, j.end, LATER_GZIP]).toEqual([1, "2027-02-01", 10240]);
  });
  it("is the hand-over's first lines, and its data can never end the block early", () => {
    expect(HANDOFF.startsWith(`<script type="module">${DAYS_SCRIPT}`)).toBe(true);
    expect(daysBlock("<i></i>", "2026-12-22", "2027-04-01", [{ from: "2027-01-01", edits: [[[0], 0, 0, "</script><!-- x"]] }]))
      .toBe('<script type="application/json" id="days">{"day":"2026-12-22","end":"2027-04-01","n":1,"later":[["2027-01-01",[[[0],0,0,"<\\/script>\\u003c!-- x"]]]]}</script>');
  });
});

describe("a page opened on a later day says what a page drawn that day says", () => {
  it("over the fixture's waters, on the days their answers turn and between them", async () => {
    const fx = await openFixture(), from = "2026-10-27", make = () => new PaneRenderer({ source: makeReleaseSource(fx.loader), loader: fx.loader, gaps: true });
    const drawn = async (r: PaneRenderer, item: ItemId, day: string) => { const back = pinClock(bcNoon(dateOf(day))); try { const [pane, kept] = (await r.water(item)).split(KEPT); facts.set(`${item}|${day}`, kept); return pane!; } finally { back(); } };
    /** (T1152) the Facts tab each page keeps: no script turns it to the reader's day, so it must say the same on every one */
    const facts = new Map<string, string | undefined>();
    /** all of the pane but the sun, which hides on a later day, and styles as one browser writes them */
    const read = (p: HTMLElement) => {
      for (const s of p.querySelectorAll("[data-testid=regs-sun]")) s.replaceWith("sun");
      for (const s of p.querySelectorAll<HTMLElement>('[style*="left"]')) s.setAttribute("style", s.style.cssText);
      return p.innerHTML;
    };
    // the waters with the most turns, some of several parts (a phone opens those on their Map)
    const waters: { item: ItemId; parts: number; turns: number }[] = [];
    for (const ord of await listWaterOrds(fx.store)) {
      const m = await waterModel(fx.store, null, ord, buildDayOf(dateOf(from)));
      if (m) waters.push({ item: m.id as ItemId, parts: m.parts.length, turns: (await turnsOf(fx.loader, m.id as ItemId, from)).dates.length });
    }
    waters.sort((a, b) => b.turns - a.turns);
    const some = [...waters.filter((w) => w.parts === 1).slice(0, 2), ...waters.filter((w) => w.parts > 1).slice(0, 2)];
    const old = make(), fresh = new Map<string, PaneRenderer>();
    let changed = 0, compared = 0;
    for (const { item } of some) {
      const page = await drawn(old, item, from), { later, end } = JSON.parse(/id="days">(.*)<\/script>$/s.exec(page)![1]!) as { later: [string, unknown][]; end: string };
      changed += later.length;
      for (const day of new Set(["2026-10-31", ...later.map(([d]) => d), "2027-01-20"])) {
        // (`LATER_GZIP`) a page with many changes covers fewer days: past them it is checking
        if (day >= end) { expect(opened(page, day).hasAttribute("data-old"), `${item} on ${day}`).toBe(true); continue; }
        compared++;
        if (!fresh.has(day)) fresh.set(day, make());
        expect(read(opened(page, day)), `${item} on ${day}`).toBe(read(opened(await drawn(fresh.get(day)!, item, day), day)));
        expect(facts.get(`${item}|${day}`), `${item}: its Facts tab on ${day}`).toBe(facts.get(`${item}|${from}`));
      }
    }
    expect([some.length, changed > 3, compared > 10, said]).toEqual([4, true, true, []]);
  }, 60_000);
});
