// T1966: words that leave a page and come back are told again, and a notice of two rules keeps the lasting one
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runDfo } from "../src/dfo";
import { NOT_ONE_RANGE, outsideEvent, parseChange, parseInSeason, runInSeason, undatableEvent } from "../src/inseason";
import { MemStore, privStore } from "./dfo.scenario";

const FIX = join(__dirname, "fixtures/dfo");
const read = (f: string) => readFileSync(join(FIX, f), "utf-8");
const page = read("pages/region1-eng.html").replace(/\r\n?/g, "\n");
const WAS = "Learn more about fishing for salmon in B.C.", NOW = "All salmon fishing in the Cowichan River is closed until further notice.";

describe("(T1966) the owner's email when the same words come back", () => {
  it("DFO's: told each time they are put on the page; the same change taken again keeps its key", async () => {
    const feed = new MemStore(), priv = privStore();
    const run = async (now: string, html: string) => {
      const got = await runDfo({ fetch: async () => new Response(""), feed, priv, now, regions: ["1"], entries: async (s) => read(`entries/region-${s}.json`),
                                 fetcher: async () => [html, null] });
      return got.notices.filter((n) => n.key.startsWith("dfo-text:")).map((n) => [n.key, n.text.split("\n").at(-1)] as const);
    };
    const closed = page.replace(WAS, NOW);
    expect(await run("2026-07-10T12:00:00Z", page)).toEqual([]);
    const kept = new Map(priv.m);
    const first = await run("2026-07-11T12:00:00Z", closed);
    expect(first.map(([, t]) => t)).toEqual([`+ now: ${NOW}`]);
    const after = new Map(priv.m);
    priv.m.clear(); for (const [k, v] of kept) priv.m.set(k, v);       // the save was lost: the next run takes the same change
    expect((await run("2026-07-11T18:00:00Z", closed)).map(([k]) => k)).toEqual(first.map(([k]) => k));
    priv.m.clear(); for (const [k, v] of after) priv.m.set(k, v);
    expect(await run("2026-07-12T12:00:00Z", closed)).toEqual([]);
    expect(await run("2026-07-20T12:00:00Z", page)).toHaveLength(1);
    const again = await run("2026-07-30T12:00:00Z", closed);
    expect(again.map(([, t]) => t)).toEqual([`+ now: ${NOW}`]);
    expect(again[0]![0]).not.toBe(first[0]![0]);
  });

  it("the Province's, beside its tables: the same; a file of the older shape is read, and tells nothing by itself", async () => {
    const td = (w: string) => `<tr><td>${w}</td><td>No fishing</td><td>May 1, 2026</td></tr>`;
    const html = (extra = "") => `<html><body><div class="accordion-container"><div class="panel"><div class="panel-title">Region 6 - Skeena</div><table>
      <tr><th>Water</th><th>Change</th><th>Effective</th></tr>${td("Kispiox River")}</table>${extra}</div></div></body></html>`;
    const said = html("<p>The Kispiox River is closed to all fishing.</p>");
    const priv = new MemStore();
    priv.m.set("outside.json", JSON.stringify({ "Region 6 - Skeena": [] }));
    const run = async (now: string, h: string, hold = false) => {
      const r = await runInSeason({ fetch: async () => new Response("ok"), priv, html: h, now: new Date(now), holdSnapshot: hold });
      return { keys: r.events.filter((e) => e.key.startsWith("inseason-outside:")).map((e) => e.key), save: r.save };
    };
    expect((await run("2026-07-10T12:00:00Z", html())).keys).toEqual([]);
    const held = await run("2026-07-11T12:00:00Z", said, true), first = await run("2026-07-11T18:00:00Z", said);
    expect([held.keys.length, first.keys]).toEqual([1, held.keys]);
    expect((await run("2026-07-12T12:00:00Z", said)).keys).toEqual([]);
    expect((await run("2026-07-20T12:00:00Z", html())).keys).toEqual([]);
    const again = await run("2026-07-30T12:00:00Z", said);
    expect([again.keys.length, again.keys[0] === first.keys[0]]).toEqual([1, false]);
    expect(outsideEvent(null, { "Region 6 - Skeena": ["x"] }, "t")).toEqual([]);
  });
});

describe("(T1966) a notice's range is its own only when it is for the whole notice", () => {
  const window = (t: string) => parseChange(t)?.window !== undefined;
  const HEBER = "No fishing upstream of the lower canyon November 1 to August 31. No fishing downstream of top of lower canyon.";
  it.each([
    [HEBER, false],
    ["No fishing July 30 to September 15. Bait ban.", false],
    ["Fly fishing only; no fishing November 1 to March 31", false],
    ["No fishing January 1 to March 31, extended to April 30", false],
    ["No fishing July 30 to September 15.", true],
    ["No fishing. July 30 to September 15.", true],
    ["No fishing upstream of St. Mary River July 30 to September 15", true],
    ["No fishing upstream of Mt. Currie bridge November 1 to August 31. No fishing downstream.", false],
    ["No fishing upstream of St. Mary River July 30 to September 15. Bait ban.", false],
    ["No fishing upstream, November 1 to August 31, no fishing downstream.", false],
    ["No fishing upstream November 1 to August 31 and no fishing downstream.", false],
    ["Fishing closed November 1 to August 31. No fishing downstream.", false],
    ["Closure extended: no fishing July 30 to September 15", true],
    ["No fishing July 1-15 fly fishing only", true],
  ])("%s", (t, own) => expect(window(t)).toBe(own));

  it("such a notice stays on the page, and the owner is asked for its dates", () => {
    const r = { section: "Region 1 - Vancouver Island", water: "Heber Creek", change: HEBER, effective: "November 1, 2026" };
    expect(undatableEvent([r], "t").map((e) => e.data)).toEqual([expect.objectContaining({ undatable: [{ ...r, why: NOT_ONE_RANGE }] })]);
  });

  it("on the saved page only Heber Creek's notice loses its range (its dates are set by hand); ten keep theirs", () => {
    const rows = parseInSeason(readFileSync(join(__dirname, "fixtures/inseason/page-2026-10-28.html"), "utf-8"));
    expect([rows.length, rows.filter((r) => window(r.change)).length, rows.filter((r) => r.water === "Heber Creek").map((r) => window(r.change))]).toEqual([32, 10, [false, false]]);
  });
});
