// T2115: a notice the Province rewords stays on the waters of the one it replaces, and the owner is told its match no longer holds
import { describe, expect, it } from "vitest";
import { INSEASON_LINKS_FORMAT, joinInSeason, parseInSeasonFeed, parseInSeasonLinks } from "../../../packages/core/src/inseason";
import { inSeasonSection } from "../src/email";
import { type InSeasonFeed, rowId, runInSeason } from "../src/inseason";
import { MemStore } from "./dfo.scenario";

const S = "Region 8 - Okanagan", OLD = "No fishing July 30 to September 15.", NEW = "No fishing July 30 to September 30.", NEWER = "No fishing July 30 to October 5.";
const page = (...rows: [string, string, string?][]) => `<html><body><div class="accordion-container"><div class="panel"><div class="panel-title">${S}</div><table>
  <tr><th>Water</th><th>Change</th><th>Effective</th></tr>${rows.map(([w, c, e]) => `<tr><td>${w}</td><td>${c}</td><td>${e ?? "July 30, 2026"}</td></tr>`).join("")}</table></div></div></body></html>`;
const id = (change: string, water = "Okanagan River") => rowId("8", water, change);
const RIVER = { "gnis:1": { runs: [[7, 0, 900]], ends: [["mouth", "source"]] } };

async function world(notices: object) {
  const priv = new MemStore(), feed = new MemStore();
  const link = (n: object) => feed.put("matches.json", JSON.stringify({ format: INSEASON_LINKS_FORMAT, notices: n }));
  await link(notices);
  let hour = 0;
  return {
    link, priv,
    run: async (html: string) => {
      const r = await runInSeason({ fetch: async () => new Response(""), priv, feed, html, now: new Date(Date.UTC(2026, 8, 1, hour++)) });
      const doc = JSON.parse((await feed.get("index.json"))!) as InSeasonFeed;
      const j = joinInSeason(parseInSeasonFeed(doc), parseInSeasonLinks(JSON.parse((await feed.get("matches.json"))!)), "2026-09-12");
      return { r, doc, on: j.matched.map((c) => [c.water, c.text, Object.keys(c.waters!).join(), c.carried ?? false]), bell: j.unmatched.map((c) => c.text), inBook: j.inBook };
    },
  };
}

describe("a reworded in-season notice (T2115)", () => {
  it("stays on its waters, run after run and through a second rewording, until it has its own link", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER } });
    expect((await w.run(page(["Okanagan River", OLD]))).on).toEqual([["Okanagan River", OLD, "gnis:1", false]]);
    const a = await w.run(page(["Okanagan River", NEW]));
    expect([a.on, a.bell, a.doc.rows[0]!.was, a.doc.rows[0]!.matched, a.doc.matching.unmatched]).toEqual([[["Okanagan River", NEW, "gnis:1", true]], [], id(OLD), false, 1]);
    expect((await w.run(page(["Okanagan River", NEW]))).on).toEqual(a.on);
    const c = await w.run(page(["Okanagan River", NEWER], ["Mabel Lake", "No fishing"]));
    expect([c.on, c.bell]).toEqual([[["Okanagan River", NEWER, "gnis:1", true]], ["No fishing"]]);
    await w.link({ [id(OLD)]: { waters: RIVER }, [id(NEWER)]: { waters: { "gnis:2": { all: true } } } });
    const d = await w.run(page(["Okanagan River", NEWER], ["Mabel Lake", "No fishing"]));
    expect([d.on, d.doc.rows[0]!.was]).toEqual([[["Okanagan River", NEWER, "gnis:2", false]], undefined]);
  });
  it("takes only the waters: never the dates set by hand, nor that the book holds it", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER, from: "2026-07-30", to: "2026-09-10", printed: "July 30, 2026", book: true } });
    expect((await w.run(page(["Okanagan River", OLD]))).inBook).toEqual([id(OLD)]);
    const a = await w.run(page(["Okanagan River", NEW]));
    expect([a.on, a.inBook]).toEqual([[["Okanagan River", NEW, "gnis:1", true]], []]);
  });
  it("two notices of one water that both changed: neither is placed by a guess, and the owner is told", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER }, [id("No fishing")]: { waters: RIVER } });
    await w.run(page(["Okanagan River", OLD], ["Okanagan River", "No fishing"]));
    const before = await w.priv.get("latest.json");
    const a = await w.run(page(["Okanagan River", NEW], ["Okanagan River", "No fishing at the weir"]));
    expect([a.on, a.bell]).toEqual([[], [NEW, "No fishing at the weir"]]);
    const told = `"${NEW}": a matched notice of this water was replaced, and the app cannot tell by which. This one is only in the app's bell: match it.`;
    expect(a.r.events[0]!.text).toContain(told);
    // the snapshot was not saved: the next run says the same though the feed is written
    await w.priv.put("latest.json", before!);
    expect((await w.run(page(["Okanagan River", NEW], ["Okanagan River", "No fishing at the weir"]))).r.events[0]!.text).toContain(told);
    // one of them is reworded again: it still has no match
    expect((await w.run(page(["Okanagan River", NEWER], ["Okanagan River", "No fishing at the weir"]))).r.events[0]!.text).toContain(told.replace(NEW, NEWER));
  });
  it("a reworded closure beside a new notice of another kind keeps its waters, and the new one is neither placed nor said to be it", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER } });
    await w.run(page(["Okanagan River", OLD]));
    const a = await w.run(page(["Okanagan River", "Daily quota = 1 trout"], ["Okanagan River", NEW]));
    expect([a.on, a.bell]).toEqual([[["Okanagan River", NEW, "gnis:1", true]], ["Daily quota = 1 trout"]]);
    expect(a.r.feed!.standIns).toEqual([{ row: expect.objectContaining({ change: NEW }), kept: true }]);
    expect(a.r.diff!.changed.map((c) => [c.before.change, c.after.change])).toEqual([[OLD, NEW]]);
  });
  it("a second notice with the same words and other dates moves the first one's id, not its waters", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER } });
    await w.run(page(["Okanagan River", OLD]));
    const a = await w.run(page(["Okanagan River", OLD], ["Okanagan River", OLD, "July 30, 2025"]));
    expect(a.doc.rows.map((r) => r.was)).toEqual([id(OLD), undefined]);
    expect([a.on, a.bell, a.r.feed!.standIns]).toEqual([[["Okanagan River", OLD, "gnis:1", false]], [], []]);
  });
  it("the email says it on the notice's row; a notice that was never matched, and one beside it, say nothing", async () => {
    const w = await world({ [id(OLD)]: { waters: RIVER } });
    await w.run(page(["Okanagan River", OLD], ["Mabel Lake", "No fishing"]));
    const { r } = await w.run(page(["Okanagan River", NEW], ["Mabel Lake", "No fishing at all"], ["Nicola Lake", "Bait ban"]));
    const mail = inSeasonSection(r.events, "s").blocks.flatMap((b) => b.items.map((i) => i.note)).join("\n");
    expect(mail.match(/The app keeps it on the old notice's waters, marked "Updated", until you match it again/g)).toHaveLength(1);
    expect(mail).not.toContain("a matched notice of this water");
  });
});
