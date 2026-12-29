// T1645: the fishery notices the owner approved (curated dfo_salmon/notices.json) are published as banners on the waters
// they name, whatever happened to the region pages, and change no answer.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { isSalmonIssues, salmonIssueBanners, salmonIssueItems, type SalmonIssues } from "../../../packages/core/src/salmonIssues";
import { runDfo } from "../src/dfo";
import { inForceOn, isNoticePlace, leavesDays, noticeIssues, noticePlaces, noticeTold, readNotices, type FisheryNotice } from "../src/dfo/notices";
import { render, sectionFor } from "../src/email";
import { needOf } from "../src/need";
import { dfoEvents } from "../src/index";
import { dfoAnswersChanged } from "../src/push";
import { repoData } from "../../../conformance/src/repoData";
import { MemStore, privStore, REPO } from "./dfo.scenario";

const FIX = join(__dirname, "fixtures/dfo");
const page = (slug: string) => readFileSync(join(FIX, `pages/region${slug}-eng.html`), "utf-8");
const CASES = JSON.parse(readFileSync(join(FIX, "notices-cases.json"), "utf-8")) as { notice: FisheryNotice; cases: { name: string; change: object; ok: boolean }[]; live: Record<string, string>; live_cases: { name: string; live: unknown; ok: boolean }[] };
const N = CASES.notice;
/** the file: each place's day is the file's `live`, never the notice's */
const file = (...notices: FisheryNotice[]) => JSON.stringify({
  format: FEED_FORMATS.dfoNotices, live: Object.fromEntries(notices.filter((n) => n.closes).map((n) => [n.closes!.place, n.closes!.live])),
  notices: notices.map((n) => (n.closes ? { ...n, closes: { ...n.closes, live: undefined } } : n)),
});
const run = async (feed: MemStore, priv: ReturnType<typeof privStore>, now: string, o: { regions?: string[]; fail?: boolean | string; logs?: string[] } = {}) => {
  const got = await runDfo({ fetch: async () => new Response(""), feed, priv, now, regions: o.regions ?? ["4", "6"], log: (x) => o.logs?.push(x),
                             entries: async (s) => readFileSync(join(FIX, `entries/region-${s}.json`), "utf-8"),
                             fetcher: async (s) => { if (o.fail === true || o.fail === s) throw new Error("down"); return [page(s), null]; } });
  return { got, ix: JSON.parse(feed.m.get("index.json")!) };
};
const shown = (ix: { issues: SalmonIssues }, item: string) => salmonIssueBanners({ feedIssues: ix.issues, chains: [] }, item, new Set()).filter((b) => b.key.startsWith("notice:"));

describe("(T1645) approved fishery notices", () => {
  it("the app shows the notice's words on each water it names, and no place's rows move", async () => {
    const none = (await run(new MemStore(), privStore(), "2026-12-22T14:15:00Z")).ix;
    const priv = privStore();
    await priv.put("notices.json", file(N));
    const { ix } = await run(new MemStore(), priv, "2026-12-22T14:15:00Z");
    expect(isSalmonIssues(ix.issues)).toBe(true);
    expect(shown(ix, "wbk:2")).toEqual([{ key: "notice:FN0001-2026", kind: "unmatched", water: "Test drainage", title: "A DFO rule to check on this water",
      lead: "DFO lists a rule for this water that this app has not placed on the map yet. It may apply here:", area: "Test River and its lakes",
      rows: ["Chinook Salmon: 0 (zero)", "DFO fishery notice FN0001 (2026)"], close: "Check DFO’s page for where it applies before you fish." }]);
    expect(shown(ix, "gnis:3")).toEqual([]);
    expect(salmonIssueItems({ feedIssues: ix.issues, chains: [] }).has("gnis:1")).toBe(true);
    const { ["notice:FN0001-2026"]: _, ...rest } = ix.issues.waters;
    expect({ ...ix, issues: { ...ix.issues, waters: rest } }).toEqual(none);
  });

  it("stands when the pages are unchanged, unread or not asked, and goes with the file", async () => {
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file(N));
    await run(feed, priv, "2026-12-22T14:15:00Z");
    const same = await run(feed, priv, "2026-12-23T14:15:00Z");
    expect(same.got.skipped).toEqual(["4", "6"]);
    expect(shown(same.ix, "gnis:1").length).toBe(1);
    expect(shown((await run(feed, priv, "2026-12-23T15:15:00Z", { regions: ["4"] })).ix, "gnis:1").length).toBe(1);
    const down = await run(feed, priv, "2026-12-26T14:15:00Z", { fail: true });
    expect(down.ix.issues.unread).toMatchObject({ "4": expect.any(String), "6": expect.any(String) });
    expect(shown(down.ix, "gnis:1").length).toBe(1);
    await priv.put("notices.json", file());
    expect(shown((await run(feed, priv, "2026-12-27T14:15:00Z")).ix, "gnis:1")).toEqual([]);
  });

  it.each([["there", true], ["missing", false]])("stands after one page fails and is asked again alone, with its file %s", async (_, there) => {
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file(N));
    await run(feed, priv, "2026-12-22T14:15:00Z");
    if (!there) priv.m.delete("notices.json");
    const seen = [await run(feed, priv, "2026-12-23T14:15:00Z", { fail: "6" }), await run(feed, priv, "2026-12-23T15:50:00Z", { regions: ["6"] }),
                  await run(feed, priv, "2026-12-24T14:15:00Z"), await run(feed, priv, "2026-12-25T14:15:00Z")];
    expect(seen.map((r) => shown(r.ix, "gnis:1").length)).toEqual([1, 1, 1, 1]);
  });

  it("shows from its first day in B.C. to 150 days after its last", () => {
    const on = (at: string) => inForceOn([N], at).length;
    // 07:00 UTC is midnight in B.C.
    expect([on("2026-04-01T06:59:00Z"), on("2026-04-01T07:00:00Z"), on("2027-08-29T06:59:00Z"), on("2027-08-29T07:00:00Z")]).toEqual([0, 1, 1, 0]);
  });

  it("the owner is told 30 days before the last day and once it is over, in words that name the file", () => {
    const keys = (at: string) => noticeTold([N], at).map((n) => n.key);
    expect(keys("2027-02-28T20:00:00Z")).toEqual([]);
    expect(keys("2027-03-01T20:00:00Z")).toEqual(["dfo-notice-end:FN0001-2026:2027-03-31:soon"]);
    expect(keys("2027-03-31T20:00:00Z")).toEqual(["dfo-notice-end:FN0001-2026:2027-03-31:soon"]);
    expect(keys("2027-04-01T20:00:00Z")).toEqual(["dfo-notice-end:FN0001-2026:2027-03-31:over"]);
    const [e] = dfoEvents(noticeTold([N], "2027-04-01T20:00:00Z"), "2027-04-01T20:00:00Z");
    expect(e!.text).toBe("DFO fishery notice FN0001 (Test drainage) ended on 2027-03-31. Its banner stays in the app until 2027-08-28. "
      + "Look for DFO's new notice (https://notices.dfo-mpo.gc.ca/fns-sap/index-eng.cfm), then renew or remove it in data/curated/dfo_salmon/notices.json.");
  });

  it("a notice that starts, changes or goes wakes the phones; the same one does not", async () => {
    const feed = new MemStore(), priv = privStore();
    const bare = (await run(feed, priv, "2026-12-22T14:15:00Z")).ix;
    await priv.put("notices.json", file(N));
    const with1 = (await run(feed, priv, "2026-12-23T14:15:00Z")).ix;
    const again = (await run(feed, priv, "2026-12-24T14:15:00Z")).ix;
    await priv.put("notices.json", file({ ...N, rows: ["Chinook Salmon: 1 (one)"] }));
    const changed = (await run(feed, priv, "2026-12-25T14:15:00Z")).ix;
    expect([dfoAnswersChanged(bare, with1), dfoAnswersChanged(with1, again), dfoAnswersChanged(again, changed), dfoAnswersChanged(changed, bare)])
      .toEqual([true, false, true, true]);
  });

  it("a run hands the owner's reminder on, and its email says what to do", async () => {
    const priv = privStore();
    await priv.put("notices.json", file(N));
    const { got } = await run(new MemStore(), priv, "2027-04-01T20:00:00Z");
    const mine = got.notices.filter((n) => n.key.startsWith("dfo-notice-"));
    expect(mine).toEqual(noticeTold([N], "2027-04-01T20:00:00Z"));
    const evs = dfoEvents(mine, "2027-04-01T20:00:00Z"), ctx = { env: "production", statusUrl: null };
    const mail = render([sectionFor("dfo", evs, ctx)], ctx, needOf(evs[0]!, evs));
    expect(mail.subject).toBe("ACTION [production] DFO: 1 fishery notice reminder");
    expect(mail.text.replace(/\s+/g, " ")).toContain("DFO fishery notice FN0001 (Test drainage) ended on 2027-03-31. Its banner stays in the app until 2027-08-28.");
    expect(mail.text.replace(/\s+/g, " ")).toContain("This is a reminder about one of them, not a change on DFO's pages.");
  });

  it("a file that goes missing keeps the last banners and tells the owner; one never there does neither", async () => {
    const feed = new MemStore(), priv = privStore();
    expect((await run(feed, priv, "2026-12-21T14:15:00Z")).got.notices.filter((n) => n.key.startsWith("dfo-notice-"))).toEqual([]);
    await priv.put("notices.json", file(N));
    await run(feed, priv, "2026-12-22T14:15:00Z");
    priv.m.delete("notices.json");
    for (const at of ["2026-12-23T14:15:00Z", "2026-12-24T14:15:00Z"]) {
      const { got, ix } = await run(feed, priv, at);
      expect(shown(ix, "gnis:1").length).toBe(1);
      expect(got.notices.filter((n) => n.key.startsWith("dfo-notice-")).map((n) => [n.key, n.text])).toEqual([["dfo-notice-file:missing:2026-12",
        "The feeds worker cannot find the approved fishery notices (private/feeds/dfo/notices.json). The last ones stay in the app: Test drainage. Put the file back with sync-inputs.sh."]]);
    }
  });

  const PLACE = "6:test-drainage:notice", OVER = "6:test-drainage:notice-ended";
  const C: FisheryNotice = { ...N, from: "2026-05-15", closes: { place: PLACE, species: ["CH"], rows: N.rows, live: "2026-12-01" } };
  /** one fish's verdict at one place on a day of the year (0-based), or null: the place says nothing */
  const at = (ix: any, lid: string, fish: number, day: number) => {
    const runs = ix.locs[lid].sp[fish] as number[];
    let v = -1;
    for (let i = 0; i < runs.length; i += 2) if (runs[i]! <= day) v = runs[i + 1]!;
    return v < 0 ? null : ix.verdicts[v];
  };
  const JUL = 200, APR = 95, CH = 0, CO = 1;
  const mine = (ix: { locs: object }) => Object.keys(ix.locs).filter(isNoticePlace);

  it("a notice that closes a place of the live release is that place's answer, whatever happened to the pages", async () => {
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file(C));
    const { ix } = await run(feed, priv, "2026-12-22T14:15:00Z");
    expect(at(ix, PLACE, CH, JUL)).toEqual({ s: "closed", t: "Chinook Salmon: 0 (zero) (DFO fishery notice FN0001, 2026) (May 15–Mar 31)" });
    expect([at(ix, PLACE, CH, APR), at(ix, PLACE, CO, JUL)]).toEqual([null, null]);
    expect(ix.locs[PLACE]).toMatchObject({ r: "6", pr: ["DFO fishery notice FN0001, 2026: Chinook Salmon: 0 (zero)"] });
    expect(mine(ix)).toEqual([PLACE, OVER]);
    expect(at((await run(feed, priv, "2026-12-23T14:15:00Z", { regions: ["4"] })).ix, PLACE, CH, JUL).s).toBe("closed");
    expect(at((await run(feed, priv, "2026-12-27T14:15:00Z", { fail: true })).ix, PLACE, CH, JUL).s).toBe("closed");
    expect(at((await run(feed, priv, "2027-03-31T20:00:00Z")).ix, PLACE, CH, JUL).s).toBe("closed");             // its last day
  });

  it("once over it says check DFO at the place's second id, behind the pages' named waters; a renewal closes again", async () => {
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file(C));
    const over = (await run(feed, priv, "2027-04-01T14:15:00Z")).ix;
    expect(mine(over)).toEqual([OVER]);
    expect(at(over, OVER, CH, JUL)).toEqual({ s: "check", t: "This DFO fishery notice has ended and the app has no new one yet (it ended 2027-03-31): "
      + "Chinook Salmon: 0 (zero) (DFO fishery notice FN0001, 2026) (May 15–Mar 31)" });
    expect(at(over, OVER, CH, APR).s).toBe("check");
    await priv.put("notices.json", file(C, { ...C, fn: "FN0002", from: "2027-05-15", to: "2028-03-31" }));
    expect(mine((await run(feed, priv, "2027-05-14T20:00:00Z")).ix)).toEqual([OVER]);
    const next = (await run(feed, priv, "2027-05-15T20:00:00Z")).ix;
    expect(mine(next)).toEqual([PLACE, OVER]);
    expect(at(next, PLACE, CH, JUL).t).toBe("Chinook Salmon: 0 (zero) (DFO fishery notice FN0002, 2027) (May 15–Mar 31)");
    await priv.put("notices.json", file());
    expect(mine((await run(feed, priv, "2027-05-17T20:00:00Z")).ix)).toEqual([]);
  });

  it("(T2142) in force, the days it leaves out read check DFO at the second id, never the page's opening; a whole year leaves none", async () => {
    const priv = privStore();
    await priv.put("notices.json", file(C));
    const { ix } = await run(new MemStore(), priv, "2026-12-29T18:00:00Z");
    expect(at(ix, PLACE, CH, APR)).toBeNull();
    expect(at(ix, OVER, CH, APR)).toEqual({ s: "check", t: "This DFO fishery notice has ended and the app has no new one yet (it ended 2027-03-31): "
      + "Chinook Salmon: 0 (zero) (DFO fishery notice FN0001, 2026) (May 15–Mar 31)" });
    expect(at(ix, OVER, CO, APR)).toBeNull();
    const year = { ...C, from: "2026-04-01" };
    await priv.put("notices.json", file(year));
    expect(mine((await run(new MemStore(), priv, "2026-12-29T18:00:00Z")).ix)).toEqual([PLACE]);
    expect([leavesDays(C), leavesDays(year), leavesDays({ ...C, from: "2026-01-01", to: "2026-12-31" })]).toEqual([true, false, false]);
  });

  it("the file missing: the place keeps its answer and its banner, and the owner is told", async () => {
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file({ ...C, closes: { ...C.closes!, live: "2026-10-01" } }));
    const before = shown((await run(feed, priv, "2026-12-22T14:15:00Z")).ix, "gnis:1");
    expect(before.length).toBe(1);
    priv.m.delete("notices.json");
    const { got, ix } = await run(feed, priv, "2026-12-23T14:15:00Z");
    expect(at(ix, PLACE, CH, JUL).s).toBe("closed");
    expect(shown(ix, "gnis:1")).toEqual(before);
    expect(got.notices.filter((n) => n.key.startsWith("dfo-notice-")).map((n) => n.text)).toEqual([
      "The feeds worker cannot find the approved fishery notices (private/feeds/dfo/notices.json). The last ones stay in the app: Test drainage; 6:test-drainage:notice. Put the file back with sync-inputs.sh."]);
  });

  it("a region header's closure is said for the place too; a region the feed has not read yet is said in the log", async () => {
    const priv = privStore(), logs: string[] = [];
    await priv.put("notices.json", file({ ...C, closes: { ...C.closes!, place: "4:test-drainage:notice" } }));
    const { ix } = await run(new MemStore(), priv, "2027-04-02T14:15:00Z");
    expect(at(ix, "4:test-drainage:notice-ended", CO, JUL)).toEqual(at(ix, "4:region:section", CO, JUL));
    expect(at(ix, "4:test-drainage:notice-ended", CO, JUL).s).toBe("closed");
    const alone = await run(new MemStore(), priv, "2026-12-22T14:15:00Z", { regions: ["6"], logs });
    expect(mine(alone.ix)).toEqual([]);
    expect(logs).toContain("dfo: FN0001 closes 4:test-drainage:notice, but the feed has no region 4 yet");
  });

  it("before the release holds the place only the banner speaks; then both do, for as long as the notice is shown", async () => {
    const live = (day: string | null) => noticePlaces([{ ...C, closes: { ...C.closes!, live: day } }], "2026-12-22T20:00:00Z").length;   // the place and its second id
    expect([live(null), live("2026-12-23"), live("2026-12-22")]).toEqual([0, 0, 2]);
    // an app too old for the release with the place reads "Open" there and has the banner only: months after the live day,
    // on the notice's last day, and for a renewal that began after it
    const feed = new MemStore(), priv = privStore();
    await priv.put("notices.json", file(C, { ...C, fn: "FN0002", from: "2027-05-15", to: "2028-03-31" }));
    const says = async (now: string) => { const { ix } = await run(feed, priv, now); return [mine(ix), Object.keys(ix.issues.waters).filter((k) => k.startsWith("notice:"))]; };
    expect(await says("2026-11-30T20:00:00Z")).toEqual([[], ["notice:FN0001-2026"]]);
    expect(await says("2026-12-01T20:00:00Z")).toEqual([[PLACE, OVER], ["notice:FN0001-2026"]]);
    expect(await says("2027-03-31T20:00:00Z")).toEqual([[PLACE, OVER], ["notice:FN0001-2026"]]);
    expect(await says("2027-09-01T20:00:00Z")).toEqual([[PLACE, OVER], ["notice:FN0002-2027"]]);
  });

  it("the owner's reminder of a closing notice stops once a new one is approved", () => {
    const next: FisheryNotice = { ...C, fn: "FN0002", from: "2027-04-01", to: "2028-03-30" };
    expect(noticeTold([C], "2027-04-02T20:00:00Z").map((n) => n.text)).toEqual(["DFO fishery notice FN0001 (Test drainage) ended on 2027-03-31. "
      + "Its banner stays in the app until 2027-08-28. Look for DFO's new notice (https://notices.dfo-mpo.gc.ca/fns-sap/index-eng.cfm), "
      + "then renew or remove it in data/curated/dfo_salmon/notices.json."]);
    expect(noticeTold([C, next], "2027-04-02T20:00:00Z")).toEqual([]);
  });

  it("the notices of one place must close the same fish", () => {
    const other = { ...C, fn: "FN0002", closes: { ...C.closes!, species: ["CM"] } };
    expect(() => readNotices(file(C, other), () => {})).toThrow("the notices of 6:test-drainage:notice close different fish: give each its own place");
  });

  it("a renewal put in the old notice's stead speaks for the place at once: the day is the place's", () => {
    const { live, ...closes } = C.closes!;
    const next = { ...C, fn: "FN0002", from: "2027-04-01", to: "2028-03-31", closes };
    const read = (days: object) => readNotices(JSON.stringify({ format: FEED_FORMATS.dfoNotices, live: days, notices: [next] }), () => {})!;
    expect(noticePlaces(read({ [PLACE]: live }), "2027-05-17T20:00:00Z").map(([lid, n]) => [lid, n.fn])).toEqual([[PLACE, "FN0002"]]);
    expect(() => read({})).toThrow("dfo: notices.json: `live` does not name 6:test-drainage:notice: null until the data release that holds the place is live");
  });

  it.each(CASES.live_cases)("the places' days read as the Python check reads them: $name", ({ live, ok }) => {
    const { live: _, ...closes } = C.closes!;
    const read = () => readNotices(JSON.stringify({ format: FEED_FORMATS.dfoNotices, live, notices: [{ ...C, closes }] }), () => {});
    if (ok) expect(read()![0]!.closes!.live).toBe((live as Record<string, string | null>)[PLACE]);
    else expect(read).toThrow("dfo: notices.json: `live`");
  });

  it("the file R2 holds before the next sync (dfo-notices/1) is still read", () => {
    expect(readNotices(JSON.stringify({ format: "dfo-notices/1", notices: [N] }), () => {})).toEqual([N]);
  });

  it.each(CASES.cases)("reads as the Python check does: $name", ({ change, ok }) => {
    const n = JSON.parse(JSON.stringify({ ...N, ...change }, (_, v) => (v === null ? undefined : v)));
    const read = () => readNotices(JSON.stringify({ format: FEED_FORMATS.dfoNotices, live: CASES.live, notices: [n] }), () => {});
    if (ok) expect(read()).toEqual([n.closes ? { ...n, closes: { ...n.closes, live: CASES.live[n.closes.place] } } : n]);
    else expect(read).toThrow("a notice out of shape");
  });

  it("reads the curated file the owner approved", () => {
    const text = readFileSync(join(REPO, repoData("curated/dfo_salmon/notices.json")), "utf-8");
    const { live, notices } = JSON.parse(text) as { live: Record<string, string | null>; notices: FisheryNotice[] };
    expect(readNotices(text, () => {})).toEqual(notices.map((n) => (n.closes ? { ...n, closes: { ...n.closes, live: live[n.closes.place] } } : n)));
  });

  it("no file is said in the log; one out of shape stops the run (the last good feed stands)", async () => {
    const logs: string[] = [];
    await run(new MemStore(), privStore(), "2026-12-22T14:15:00Z", { logs });
    expect(logs.some((l) => l.startsWith("dfo: no notices.json"))).toBe(true);
    const priv = privStore();
    await priv.put("notices.json", JSON.stringify({ format: "dfo-notices/0", notices: [] }));
    await expect(run(new MemStore(), priv, "2026-12-22T14:15:00Z")).rejects.toThrow("notices.json is not a dfo-notices/2 file");
    const read = (...n: FisheryNotice[]) => () => readNotices(file(...n), () => {});
    expect(read({ ...N, to: "2026-02-30" })).toThrow("a notice out of shape (FN0001)");
    expect(read({ ...N, to: "2026-03-01" })).toThrow("a notice out of shape (FN0001)");
    expect(read({ ...N, items: [] })).toThrow("a notice out of shape (FN0001)");
    expect(read(N, N)).toThrow("holds FN0001-2026 twice");
    expect(read(N, { ...N, from: "2027-04-01", to: "2028-03-31" })()!.length).toBe(2);
  });
});
