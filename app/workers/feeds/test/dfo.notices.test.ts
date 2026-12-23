// T1645: the fishery notices the owner approved (curated dfo_salmon/notices.json) are published as banners on the waters
// they name, whatever happened to the region pages, and change no answer.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { isSalmonIssues, salmonIssueBanners, salmonIssueItems, type SalmonIssues } from "../../../packages/core/src/salmonIssues";
import { runDfo } from "../src/dfo";
import { inForceOn, noticeTold, readNotices, type FisheryNotice } from "../src/dfo/notices";
import { render, sectionFor } from "../src/email";
import { needOf } from "../src/need";
import { dfoEvents } from "../src/index";
import { dfoAnswersChanged } from "../src/push";
import { repoData } from "../../../conformance/src/repoData";
import { MemStore, privStore, REPO } from "./dfo.scenario";

const FIX = join(__dirname, "fixtures/dfo");
const page = (slug: string) => readFileSync(join(FIX, `pages/region${slug}-eng.html`), "utf-8");
const CASES = JSON.parse(readFileSync(join(FIX, "notices-cases.json"), "utf-8")) as { notice: FisheryNotice; cases: { name: string; change: object; ok: boolean }[] };
const N = CASES.notice;
const file = (...notices: unknown[]) => JSON.stringify({ format: FEED_FORMATS.dfoNotices, notices });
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

  it.each(CASES.cases)("reads as the Python check does: $name", ({ change, ok }) => {
    const n = JSON.parse(JSON.stringify({ ...N, ...change }, (_, v) => (v === null ? undefined : v)));
    const read = () => readNotices(file(n), () => {});
    if (ok) expect(read()).toEqual([n]);
    else expect(read).toThrow("a notice out of shape");
  });

  it("reads the curated file the owner approved", () => {
    const text = readFileSync(join(REPO, repoData("curated/dfo_salmon/notices.json")), "utf-8");
    expect(readNotices(text, () => {})).toEqual(JSON.parse(text).notices);
  });

  it("no file is said in the log; one out of shape stops the run (the last good feed stands)", async () => {
    const logs: string[] = [];
    await run(new MemStore(), privStore(), "2026-12-22T14:15:00Z", { logs });
    expect(logs.some((l) => l.startsWith("dfo: no notices.json"))).toBe(true);
    const priv = privStore();
    await priv.put("notices.json", JSON.stringify({ format: "dfo-notices/0", notices: [] }));
    await expect(run(new MemStore(), priv, "2026-12-22T14:15:00Z")).rejects.toThrow("notices.json is not a dfo-notices/1 file");
    const read = (...n: unknown[]) => () => readNotices(file(...n), () => {});
    expect(read({ ...N, to: "2026-02-30" })).toThrow("a notice out of shape (FN0001)");
    expect(read({ ...N, to: "2026-03-01" })).toThrow("a notice out of shape (FN0001)");
    expect(read({ ...N, items: [] })).toThrow("a notice out of shape (FN0001)");
    expect(read(N, N)).toThrow("holds FN0001-2026 twice");
    expect(read(N, { ...N, from: "2027-04-01", to: "2028-03-31" })()!.length).toBe(2);
  });
});
