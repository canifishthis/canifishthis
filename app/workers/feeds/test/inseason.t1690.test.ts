// T1690: the in-season page's dates, its returning notices, and what counts as this run's change
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSEASON_LINKS_FORMAT } from "../../../packages/core/src/inseason";
import { inSeasonOn, inSeasonSpan } from "../../../packages/core/src/inseasonWindow";
import worker from "../src/index";
import { curatedDated, effectiveDates, halfDatedEvent, handDateEvent, type InSeasonFeed, noSuchDayEvent, parseInSeason, rowId, runInSeason, SUSPECT_RUNS, undatedEvent } from "../src/inseason";
import { PUSH_STATUS_KEY, wakeReason } from "../src/push";
import { MemStore } from "./dfo.scenario";

const PAGE = readFileSync(join(__dirname, "fixtures/inseason/page-2026-10-28.html"), "utf-8");
const noFetch = async () => new Response("ok");
const at = (s: string) => new Date(s);
const SOURCE = "\n\nSource: https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations";
const CURATE = "\n\nGive each a curated `effective` in data/curated/inseason/notice_waters.json.";
const row = (effective: string, change = "No fishing") => ({ section: "Region 3 - Thompson-Nicola", water: "Salmon River", change, effective });
const links = (notices: object = {}) => JSON.stringify({ format: INSEASON_LINKS_FORMAT, notices });
/** the page with `n` of its notices left */
const cut = (n: number) => {
  const rows = parseInSeason(PAGE).slice(0, n);
  return `<html><body><div class="accordion-container">${rows.map((r) => `<div class="panel"><div class="panel-title">${r.section}</div><table>
    <tr><th>Water</th><th>Change</th><th>Effective</th></tr><tr><td>${r.water}</td><td>${r.change}</td><td>${r.effective}</td></tr></table></div>`).join("")}</div></body></html>`;
};
const amended = PAGE.replace("No fishing", "No fishing at all");
const diffs = (r: { events: { key: string; title: string }[] }) => r.events.filter((e) => /^inseason:/.test(e.key)).map((e) => e.title);

describe("an effective date (T1690)", () => {
  it("a winter range with its year printed once starts the year before, and shows all winter", () => {
    const d = effectiveDates("November 1 to March 31, 2027");
    expect(d).toEqual({ from: "2026-11-01", to: "2027-03-31" });
    const span = inSeasonSpan(d);
    expect(["2026-10-01", "2026-10-20", "2026-11-01", "2027-03-31", "2027-04-01"].map((day) => inSeasonOn(span, day)))
      .toEqual([null, "upcoming", "in force", "in force", null]);
    expect(effectiveDates("February 29 to March 31, 2028")).toEqual({ from: "2028-02-29", to: "2028-03-31" });
    expect(effectiveDates("July 30 to September 15, 2026")).toEqual({ from: "2026-07-30", to: "2026-09-15" });
  });
  it("a range printed backwards is no date: shown, and told", () => {
    const back = row("November 1, 2027 to March 31, 2027");
    expect(effectiveDates(back.effective)).toEqual({ from: null, to: null });
    expect(undatedEvent([back], "t")[0]!.title).toBe("1 in-season row has an effective date the feed cannot read (shown as in force now)");
  });
  it("a day that does not exist is no date: told, and how the app shows the row", () => {
    expect(effectiveDates("June 31, 2027")).toEqual({ from: null, to: null });
    expect(undatedEvent([row("June 31, 2027")], "t")).toHaveLength(1);
    expect(noSuchDayEvent([row("June 31, 2027")], "t")).toEqual([]);      // the event above has it
    const [e] = noSuchDayEvent([row("July 1, 2026 to September 31, 2026"), row("June 31 to July 15, 2026"), row("July 1, 2026 to July 31, 2026"),
      row("April 1, 2027 until further notice")], "t");
    expect([e!.kind, e!.need, e!.title, e!.text]).toEqual(["inseason", undefined, "2 in-season rows print a date that does not exist",
      'Region 3 - Thompson-Nicola · Salmon River — effective "July 1, 2026 to September 31, 2026": there is no "September 31, 2026". The app shows it from 2026-07-01 with no end.\n'
      + 'Region 3 - Thompson-Nicola · Salmon River — effective "June 31 to July 15, 2026": there is no "June 31". The app shows it now, until 2026-07-15.'
      + CURATE + SOURCE]);
  });
  it("(T1763) a row of two dates that reads on one side only is told, with how the app shows it", () => {
    const [e] = halfDatedEvent([row("November 15, 2026 to March 31"), row("November 15, 2026 to March 31, 2027 inclusive"),
      row("from November 15, 2026 to March 31, 2027")], "t");
    expect([e!.kind, e!.need, e!.title, e!.text]).toEqual(["inseason", undefined, "3 in-season rows print two dates and the feed can read only one",
      'Region 3 - Thompson-Nicola · Salmon River — effective "November 15, 2026 to March 31": "March 31" cannot be read. The app shows it from 2026-11-15 with no end.\n'
      + 'Region 3 - Thompson-Nicola · Salmon River — effective "November 15, 2026 to March 31, 2027 inclusive": "March 31, 2027 inclusive" cannot be read. The app shows it from 2026-11-15 with no end.\n'
      + 'Region 3 - Thompson-Nicola · Salmon River — effective "from November 15, 2026 to March 31, 2027": "from November 15, 2026" cannot be read. The app shows it now, until 2027-03-31.'
      + CURATE + SOURCE]);
    // whole, open on purpose, or told by another event
    expect(halfDatedEvent(["November 1 to March 31, 2027", "April 1, 2027 until further notice", "April 1, 2027 until further notice (river mouth only)", "Immediately to March 31, 2027", "April 1, 2027", "July 1, 2026 to September 31, 2026",
      "spring to fall", "November 1, 2027 to March 31, 2027", ""].map((d) => row(d)), "t")).toEqual([]);
    expect(halfDatedEvent(parseInSeason(PAGE), "t")).toEqual([]);
    const half = row("November 15, 2026 to March 31");
    expect(halfDatedEvent([half], "t", new Set([rowId("3", half.water, half.change)]))).toEqual([]);   // dated by hand
  });
  it("a run hands the half-read date over once per set", async () => {
    const html = `<html><body><div class="accordion-container"><div class="panel"><div class="panel-title">Region 6 - Skeena</div><table>
      <tr><th>Water</th><th>Change</th><th>Effective</th></tr><tr><td>Kispiox River</td><td>No fishing</td><td>November 15, 2026 to March 31</td></tr></table></div></div></body></html>`;
    const r = await runInSeason({ fetch: noFetch, priv: new MemStore(), html, now: at("2026-11-01T12:00:00Z") });
    expect(r.events.filter((e) => e.key.startsWith("inseason-halfdated:"))).toHaveLength(1);
  });
  it("a hand-set date the Province has changed since is told and no longer counts as dated", () => {
    const r = row("April 1, 2027");
    const id = rowId("3", r.water, r.change);
    const set = links({ [id]: { from: "2025-09-16", printed: "Sept 16, 2025", waters: { "gnis:1": { all: true } } } });
    expect([...curatedDated(set, [r])]).toEqual([]);
    const [e] = handDateEvent([r], set, "t");
    expect([e!.title, e!.text]).toEqual(["The Province changed the date of 1 in-season notice you had dated by hand",
      'Region 3 - Thompson-Nicola · Salmon River — the page now prints "April 1, 2027", before "Sept 16, 2025". Your date (2025-09-16 to no end) is no longer used; the app uses the page\'s.'
      + "\n\nIf the page's date is not enough, give each a new curated `effective` in data/curated/inseason/notice_waters.json." + SOURCE]);
    const still = row("Sept  16, 2025");
    expect([[...curatedDated(set, [still])], handDateEvent([still], set, "t")]).toEqual([[id], []]);
    const old = links({ [id]: { from: "2025-09-16", waters: { "gnis:1": { all: true } } } });   // set before T1690
    expect([[...curatedDated(old, [r])], handDateEvent([r], old, "t")]).toEqual([[id], []]);
  });
});

describe("a run of the in-season page (T1690)", () => {
  it("short readings weeks apart are never taken as a mass removal; the same one in a row is", async () => {
    const priv = new MemStore(), feed = new MemStore();
    feed.m.set("matches.json", links());
    const run = (html: string, day: string) => runInSeason({ fetch: noFetch, priv, feed, html, now: at(`${day}T12:00:00Z`) }).then((r) => r.rows, () => "refused");
    expect([await run(PAGE, "2026-09-19"), await run(cut(7), "2026-09-20"), await run(PAGE, "2026-09-21"), await run(cut(7), "2026-09-28"),
      await run(PAGE, "2026-09-29"), await run(cut(7), "2026-10-09")]).toEqual([32, "refused", 32, "refused", 32, "refused"]);
    const more: unknown[] = [];
    for (let i = 1; i < SUSPECT_RUNS; i++) more.push(await run(cut(7), `2026-10-1${i}`));
    expect(more.at(-1)).toBe(7);
  });

  it("(T1762) a page cut short is refused and writes nothing, however many of its notices were read", async () => {
    const priv = new MemStore(), feed = new MemStore();
    feed.m.set("matches.json", links());
    await runInSeason({ fetch: noFetch, priv, feed, html: PAGE, now: at("2026-10-28T12:00:00Z") });
    const was = [new Map(priv.m), new Map(feed.m)];
    const whole = parseInSeason(PAGE).length;
    for (const [n, part] of [[whole, PAGE.slice(0, PAGE.lastIndexOf("</html>"))], [whole - 6, PAGE.slice(0, PAGE.indexOf("Region 8 - Okanagan"))]] as const) {
      expect(parseInSeason(part)).toHaveLength(n);
      await expect(runInSeason({ fetch: noFetch, priv, feed, html: part, now: at("2026-10-29T12:00:00Z") })).rejects.toMatchObject({ cls: "parse",
        message: `in-season: the page is cut short (no </html> in its ${part.length} characters); nothing written` });
    }
    expect([priv.m, feed.m]).toEqual(was);
  });

  it("(T1762) a whole region gone from the page is taken only when it stays gone; one whose notices all ended is taken at once", async () => {
    const SKEENA = "Region 6 - Skeena", PEACE = "Region 7B - Peace";
    const page = (peace: string) => `<html><body><div class="accordion-container">${[[SKEENA, "<tr><td>Kispiox River</td><td>No fishing</td><td>Nov 1, 2026</td></tr>"], [PEACE, peace]]
      .filter(([, rows]) => rows !== "gone").map(([title, rows]) => `<div class="panel"><div class="panel-title">${title}</div>${rows === "no table" ? "<p>Peace</p>"
        : `<table><tr><th>Water</th><th>Change</th><th>Effective</th></tr>${rows}</table>`}</div>`).join("")}</div></body></html>`;
    const both = page("<tr><td>Sukunka River</td><td>No fishing</td><td>Nov 1, 2026</td></tr>");
    const run = (priv: MemStore, html: string, day: number) => runInSeason({ fetch: noFetch, priv, html, now: at(`2026-11-0${day}T12:00:00Z`) })
      .then((r) => r.rows, (e: Error) => e.message);
    const refused = `in-season: page read 1 row(s) (last good 2), no table under "${PEACE}"; nothing written`;
    for (const missing of ["gone", "no table"]) {
      const priv = new MemStore();
      expect([await run(priv, both, 1), await run(priv, page(missing), 2), await run(priv, both, 3), await run(priv, page(missing), 4),
        await run(priv, page(missing), 5), await run(priv, page(missing), 6)]).toEqual([2, refused, 2, refused, refused, 1]);
    }
    // another region's new notices while one is missing do not start the count again
    const busy = new MemStore();
    const more = (n: number) => page("gone").replace("</table>", `${Array.from({ length: n }, (_, i) => `<tr><td>Creek ${i}</td><td>No fishing</td><td>Nov 1, 2026</td></tr>`).join("")}</table>`);
    expect([await run(busy, both, 1), await run(busy, more(0), 2), await run(busy, more(1), 3), await run(busy, more(2), 4)])
      .toEqual([2, refused, refused.replace("1 row", "2 row"), 3]);
    const priv = new MemStore();
    expect([await run(priv, both, 1), await run(priv, page(""), 2)]).toEqual([2, 1]);
    expect(await run(priv, both.replace(SKEENA, "Region 6 - Skeena and Haida Gwaii"), 3)).toBe(2);   // the same region, worded anew
  });

  it("a notice taken off and put back is told each time; the same diff taken again keeps its key", async () => {
    const priv = new MemStore();
    const run = (html: string, day: string) => runInSeason({ fetch: noFetch, priv, html, now: at(`${day}T12:00:00Z`) });
    await run(cut(9), "2026-10-01");
    const gone = await run(cut(8), "2026-10-02"), back = await run(cut(9), "2026-10-03"), again = await run(cut(8), "2026-10-04");
    expect([diffs(gone), diffs(back), diffs(again)]).toEqual([["0 added, 0 changed, 1 removed on the provincial in-season page"],
      ["1 added, 0 changed, 0 removed on the provincial in-season page"], ["0 added, 0 changed, 1 removed on the provincial in-season page"]]);
    expect(new Set([gone, back, again].map((r) => r.events.find((e) => e.key.startsWith("inseason:"))!.key)).size).toBe(3);
    const held = (day: string) => runInSeason({ fetch: noFetch, priv, html: cut(9), now: at(`${day}T12:00:00Z`), holdSnapshot: true });
    const key = async (day: string) => (await held(day)).events.find((e) => e.key.startsWith("inseason:"))!.key;
    expect(await key("2026-10-05")).toBe(await key("2026-10-06"));
  });

  it("an amended notice stays Updated, with its old words, when the snapshot was not saved", async () => {
    const priv = new MemStore(), feed = new MemStore();
    feed.m.set("matches.json", links());
    const run = async (html: string, day: string, holdSnapshot = false) => {
      const r = await runInSeason({ fetch: noFetch, priv, feed, html, now: at(`${day}T12:00:00Z`), holdSnapshot });
      const doc = JSON.parse(feed.m.get("index.json")!) as InSeasonFeed;
      return { moved: r.feed!.moved, changed: doc.rows.filter((x) => x.status === "changed").map((x) => [x.change, x.previous?.change]) };
    };
    expect(await run(PAGE, "2026-10-28")).toEqual({ moved: false, changed: [] });      // the first feed: nothing to wake for
    const first = await run(amended, "2026-10-29", true);                               // its `save` never ran
    expect([first.moved, first.changed.length]).toEqual([true, 1]);
    expect(await run(amended, "2026-10-30")).toEqual({ moved: false, changed: first.changed });
  });
});

describe("the wake after an in-season change (T1690)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it("only the run that changed the notices wakes the phones", async () => {
    expect(wakeReason("inseason", true, { new: 1, changed: 0, removed: 0, moved: 0 })).toBe(null);
    const m = new Map<string, string>([["feeds/inseason/matches.json", links()]]);
    let html = PAGE;
    vi.stubGlobal("fetch", async () => new Response(html));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { MemBucket } = await import("./membucket");
    const b = new MemBucket(); b.m = m;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const run = async () => ((await (await worker.fetch(new Request("https://w/run/inseason", { method: "POST", headers: { Authorization: "Bearer t" } }), { BUCKET: b, RUN_TOKEN: "t" } as never)).json()) as any).push?.reason ?? null;
    const first = await run();
    html = amended;
    expect([first, await run(), await run(), await run()]).toEqual([null, "inseason", null, null]);
    expect(b.m.has(PUSH_STATUS_KEY)).toBe(true);
    // the notice is linked to its water later, then dated by hand: each once; a link of a notice not on the page: never
    const [r] = parseInSeason(amended);
    const id = rowId("1", r!.water, r!.change);
    const after: unknown[] = [];
    for (const notices of [{ [id]: { waters: { "gnis:1": { all: true } } } }, { [id]: { waters: { "gnis:1": { all: true } }, from: "2026-10-01" } },
      { [id]: { waters: { "gnis:1": { all: true } }, from: "2026-10-01" }, "is-000000000000": { waters: { "gnis:2": { all: true } } } }]) {
      m.set("feeds/inseason/matches.json", links(notices));
      after.push(await run(), await run());
    }
    expect(after).toEqual(["inseason", null, "inseason", null, null, null]);
  });
});
