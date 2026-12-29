/** (T2128) On April 1, 2027 the Province's in-season page may have its tables and no rows. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { runInSeason, readInSeason } from "../src/inseason";
import { MemStore } from "./dfo.scenario";
const PAGE = readFileSync(join(__dirname, "fixtures/inseason/page-2026-10-28.html"), "utf-8");
/** every table keeps its heading row, all its notices gone */
const EMPTY = PAGE.replace(/<table[\s\S]*?<\/table>/g, (t) => { let n = 0; return t.replace(/<tr\b[\s\S]*?<\/tr>/g, (r) => (n++ ? "" : r)); });
const start = async () => {
  const priv = new MemStore(), feed = new MemStore();
  await feed.put("matches.json", JSON.stringify({ format: "inseason-links/4", notices: {} }));
  const run = async (html: string, at: string) => { try { const r = await runInSeason({ fetch: (async () => new Response("")) as never, priv, feed, html, now: new Date(at) }); return r.rows; } catch (e) { return String(e).slice(0, 60); } };
  await run(PAGE, "2027-03-31T18:00:00Z");
  const rows = async () => (JSON.parse((await feed.get("index.json"))!) as { rows: unknown[] }).rows.length;
  return { run, rows };
};
const no = expect.stringMatching(/page read 0 row/);

// MUTATION: an empty page is never taken -> the old book's notices stay until the first new one was read three times
it("(T2128) the Province empties the page for a new book: taken at the third reading, and the first new notice at once", async () => {
  const { run, rows } = await start();
  const got = [];
  for (let d = 1; d <= 5; d++) got.push(await run(EMPTY, `2027-04-0${d}T18:00:00Z`));
  expect([got, await rows()]).toEqual([[no, no, 0, 0, 0], 0]);
  expect(await run(PAGE, "2027-04-06T18:00:00Z")).toBeGreaterThan(8);
});

// MUTATION: the month not asked -> a redesign in July drops every closure
it("(T2128) in any other month an empty page is refused for good, whole or not; an empty feed stays empty after April", async () => {
  const { run, rows } = await start(), before = await rows();
  for (let d = 1; d <= 5; d++) expect(await run(EMPTY, `2027-07-0${d}T18:00:00Z`)).toEqual(no);
  expect(await rows()).toBe(before);
  const b = await start();
  for (let d = 1; d <= 3; d++) await b.run(EMPTY, `2027-04-0${d}T18:00:00Z`);
  expect(await b.run(EMPTY, "2027-05-20T18:00:00Z")).toBe(0);
});

it("(T2128) a page with a region's table gone, or a line it cannot read, is never taken as empty", async () => {
  const cut = EMPTY.lastIndexOf("<table"), less = EMPTY.slice(0, cut) + EMPTY.slice(EMPTY.indexOf("</table>", cut) + 8);
  const odd = EMPTY.replace("</table>", "<tr><td>All streams</td></tr></table>");
  expect([readInSeason(less).tables.length, readInSeason(EMPTY).tables.length, readInSeason(odd).unread.length]).toEqual([9, 10, 1]);
  for (const page of [less, odd]) {
    const { run, rows } = await start(), before = await rows();
    for (let d = 1; d <= 5; d++) expect(await run(page, `2027-04-0${d}T18:00:00Z`)).toEqual(no);
    expect(await rows()).toBe(before);
  }
});
