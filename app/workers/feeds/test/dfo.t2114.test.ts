// T2114 (bug hunt h2-1, h2-3). DFO adds a row to a river that our known rows open. In words the reader has never seen, or in a row it cannot
// read, the row may be a closure: its fish read "check DFO" on its days, on the map too, and never the old "Open". The real Region 2 page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runDfo } from "../src/dfo";
import { DAYS, Interner, maybeClosed, SPECIES } from "../src/dfo/salmon";
import { MemStore, privStore } from "./dfo.scenario";

const FIX = join(__dirname, "fixtures/dfo");
const PAGE = readFileSync(join(FIX, "pages/region2-eng.html"), "utf-8");
const entries = async (s: string) => readFileSync(join(FIX, `entries/region-${s}.json`), "utf-8");
/** the page with one more row under the Coquitlam (chinook to Dec 31, coho Sep 1 to Dec 31) */
function add(sp: string, dates: string, words: string) {
  const i = PAGE.indexOf("Coquitlam River</td>"), a = PAGE.lastIndexOf("<tr", i), end = PAGE.indexOf("</tr>", i) + 5;
  const first = PAGE.slice(a, end).replaceAll('rowspan="3"', 'rowspan="4"');
  expect(first).toContain('rowspan="4"');
  return `${PAGE.slice(0, a)}${first}\n<tr><td>${sp}</td><td>${dates}</td><td>${words}</td></tr>${PAGE.slice(end)}`;
}
/** the river on the day after the row came (`again`: and after one more run); `on`: a fish's answer on MMDD */
async function river(html: string, again = false) {
  const feed = new MemStore(), priv = privStore(), o = { fetch: async () => new Response(""), feed, priv, entries, regions: ["2"] };
  await runDfo({ ...o, now: "2026-10-09T14:15:00Z", fetcher: async () => [PAGE, null] });
  let got = await runDfo({ ...o, now: "2026-10-10T14:15:00Z", fetcher: async () => [html, null] });
  const told = got.notices.map((n) => n.text).join("\n");
  if (again) got = await runDfo({ ...o, now: "2026-10-11T14:15:00Z", fetcher: async () => [html.replace("</body>", "<!-- --></body>"), null] });
  const ix = got.index as any, lid = Object.keys(ix.locs).find((l) => l.startsWith("2:coquitlam-river"))!;
  const on = (sp: (typeof SPECIES)[number], md: number): string | null => {
    const r = ix.locs[lid].sp[SPECIES.indexOf(sp)], d = DAYS.indexOf(md); let v = -1;
    for (let i = 0; i < r.length; i += 2) if (r[i] <= d) v = r[i + 1];
    return v < 0 ? null : ix.verdicts[v].s;
  };
  const gives = (sp: (typeof SPECIES)[number], md: number): boolean => {
    const r = ix.locs[lid].sp[SPECIES.indexOf(sp)], d = DAYS.indexOf(md); let v = -1;
    for (let i = 0; i < r.length; i += 2) if (r[i] <= d) v = r[i + 1];
    return v >= 0 && ix.verdicts[v].w === 1;
  };
  return { on, gives, told, x: (ix.locs[lid].x ?? []) as { k: string; t: string }[], holds: ix.regions["2"].holds, held: ix.regions["2"].held };
}

describe("(T2114) a new DFO row that may be a closure", () => {
  it("as the page stands, coho is open", async () => {
    const r = await river(PAGE);
    expect([r.on("CO", 1015), r.on("CO", 1115), r.x]).toEqual(["open", "open", []]);
  });
  it.each(["Closed to salmon fishing", "Salmon fishing closed", "Closed"])("in words never seen (%s): check on its days, open on the others", async (words) => {
    const r = await river(add("All", "Oct 10 to Oct 20", words));
    expect([r.held, r.holds]).toEqual([null, []]);
    expect([1009, 1010, 1020, 1021].map((d) => r.on("CO", d))).toEqual(["open", "check", "check", "open"]);
    expect(r.on("CH", 1015)).toBe("check");
    expect(r.x.map((w) => [w.k, w.t])).toEqual([["new", words]]);
  });
  it("in words it knows: closed, as before", async () => {
    expect((await river(add("All", "Oct 10 until further notice", "No fishing for salmon"))).on("CO", 1015)).toBe("closed");
  });
  it.each([false, true])("in a row that cannot be read: check on its days, the last answers on the others, and the card shows its words (one more run: %s)", async (again) => {
    const words = "No fishing for all species", r = await river(add("All", "Oct 10 to Oct 20", words), again);
    expect(r.holds).toMatchObject([{ kept: "carried" }]);
    expect([1009, 1010, 1020, 1021].map((d) => r.on("CO", d))).toEqual(["open", "check", "check", "open"]);
    expect(r.x.map((w) => [w.k, w.t])).toEqual([["new", words]]);
    expect(r.told).toContain(`'check DFO' on the days of '${words}'`);
  });
  it("of one fish: the others keep their answers", async () => {
    const r = await river(add("Chinook", "Oct 10 to Oct 20", "No fishing for adult chinook"));
    expect(r.holds).toMatchObject([{ kept: "carried" }]);
    expect([r.on("CH", 1015), r.on("CH", 1021), r.on("CO", 1015)]).toEqual(["check", "open", "open"]);
  });
  it("whose dates cannot be read either: every day", async () => {
    const r = await river(add("All", "the second week of October", "No fishing for all species"));
    expect([r.on("CO", 901), r.on("CO", 1015), r.on("CO", 1115)]).toEqual(["check", "check", "check"]);
  });
  it("until further notice, first read in January: the start printed is last year's, so it holds now", () => {
    const verdicts = new Interner<unknown>(), open = verdicts.add({ s: "open", t: "1 per day" }), check = verdicts.add({ s: "check", t: "check DFO" });
    const row = { when: { dates: [{ from_month: 10, from_day: 15, to_month: 12, to_day: 31 }], open_ended: true } } as any;
    expect(maybeClosed([[0, open]], [row], check, verdicts, 105)[0]).toEqual([0, check]);
    expect(maybeClosed([[0, open]], [row], check, verdicts, 1005)[0]).toEqual([0, check, DAYS.indexOf(1005), open, DAYS.indexOf(1015), check]);
  });
  // MUTATION: without `w` the app says "check DFO" where a wider place is closed
  it("(T2156) where the last answers say nothing of the fish, it gives way to a wider closure; not over an opening, nor in words that may open", () => {
    const verdicts = new Interner<unknown>(), open = verdicts.add({ s: "open", t: "1 per day" }), check = verdicts.add({ s: "check", t: "check DFO" });
    const row = (verbatim: string) => ({ verbatim, species: ["CO", "CH", "SK", "PK", "CM"], when: { dates: [{ from_month: 1, from_day: 1, to_month: 12, to_day: 31 }] } }) as any;
    const half = [0, open, DAYS.indexOf(701), -1], shut = row("No fishing for all species");
    const got = maybeClosed([half], [shut], check, verdicts, 105)[0]!;
    expect([got.length, got[1], verdicts.items[got[3]!]]).toEqual([4, check, { s: "check", t: "check DFO", w: 1 }]);
    expect(maybeClosed([got], [shut], check, verdicts, 106)[0]).toEqual(got);                   // the next run, from these answers
    expect(maybeClosed([half], [shut, row("Closed except from the pier")], check, verdicts, 105)[0]).toEqual([0, check]);
  });
  // MUTATION: `alone` always true -> the new sockeye row is hidden by a wider closure
  it("(T2156) gives way for a fish the river's rows never named, unless another new row there may open it", async () => {
    const html = add("All", "Oct 10 to Oct 20", "No fishing for all species"), r = await river(html);
    expect([r.on("SK", 1015), r.gives("SK", 1015), r.gives("CO", 1015)]).toEqual(["check", true, false]);
    const two = await river(html.replace('rowspan="4"', 'rowspan="5"').replace("No fishing for all species</td></tr>", "No fishing for all species</td></tr>\n<tr><td>Sockeye</td><td>Oct 10 to Oct 20</td><td>2 per day</td></tr>"));
    expect([two.on("SK", 1015), two.gives("SK", 1015)]).toEqual(["check", false]);
  });
  it("that sets the limit to zero", async () => {
    const r = await river(add("All", "Oct 10 to Oct 20", "0 per day for all species, fishing from 25:00 to 06:00"));
    expect([r.on("CO", 1015), r.on("CO", 1021), r.x.length]).toEqual(["check", "open", 1]);
  });
  it("until further notice: from its start on, past the new year too, and not on the days until a start still ahead", async () => {
    const r = await river(add("All", "Oct 15 until further notice", "No fishing for all species"));
    expect([1010, 1014, 1015, 1115, 115].map((d) => r.on("CH", d))).toEqual(["open", "open", "check", "check", "check"]);
  });
  it("a row that cannot be read and closes nothing: the last answers stand, as before (D6)", async () => {
    const r = await river(add("Coho", "Oct 10 to Oct 20", "2 per day, fishing from 25:00 to 06:00"));
    expect(r.holds).toMatchObject([{ kept: "carried" }]);
    expect([r.on("CO", 1015), r.x]).toEqual(["open", []]);
  });
});
