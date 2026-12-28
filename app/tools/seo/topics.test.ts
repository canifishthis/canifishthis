/**
 * THE TOPIC LISTS (topics.ts): which waters each one names. Over sections, rules and salmon tables built by hand, then over the
 * regs fixture release: whatever day the site is built on, every list names the same waters (T672, T1705).
 */
import { describe, expect, it } from "vitest";
import type { SalmonFacts } from "@app/core";
import { openRegsStore } from "@app/data/regs";
import { openRegsFixture } from "@app/data/release/node";
import { buildAll } from "./build";
import { buildDayOf, type Section } from "./model";
import { topicDescription } from "./site";
import { isOwnClosure, salmonOn, sentenceTopics, YEAR_TOPICS } from "./topics";

const section = (title: string, ...texts: string[]): Section => ({ title, items: texts.map((text) => ({ text, book: [] })) });

describe("sentenceTopics: steelhead, trout and boats by the page's words", () => {
  it("reads the rules' sentences", () => {
    expect([...sentenceTopics([section("What you can keep", "Release every steelhead."), section("Trout and char", "Bull trout: release"), section("Boats", "No motors")])])
      .toEqual(["steelhead", "trout", "boat"]);
  });
  it("(T1812, Dawson 2026-12-23: \"Only waters with a real boat rule\") a boat named in the line count or in a closure's bounds is no boat rule", () => {
    expect([...sentenceTopics([section("Gear", "Lines: 1 line (2 while alone in a boat)"), section("Part of this lake closes at times", "Where: north of the boat launch")])]).toEqual([]);
    expect([...sentenceTopics([section("Methods", "Boats less than 20 m in length must not impede the passage of commercial vessels")])]).toEqual(["boat"]);
    expect([...sentenceTopics([section("Boats", "Speed limit 8 km/h")])]).toEqual(["boat"]);
    // (T1920) steelhead named only to leave it out
    const steelhead = (t: string) => sentenceTopics([section("Trout and char", t)]).has("steelhead");
    expect(["This lake’s rule: 2 a day here. Trout and char other than steelhead you kept anywhere else count toward those 2.",
      "Trout and char other than rainbow trout or steelhead you kept anywhere else count toward those 2.", "only 1 over 50 cm (20 in), not counting steelhead",
      "Steelhead have been recorded here, but no steelhead rule applies: treat any rainbow, however big, as a rainbow trout."].map(steelhead)).toEqual([false, false, false, false]);
    expect(["Steelhead rules apply here; steelhead may not be present in this water.", "until May 14, then closed for steelhead", "Keep 2 in all, or 1 if they’re rainbow trout or steelhead",
      "at most 1 over 50 cm (20 in) a day in all — only 1 of them may be anything other than a hatchery steelhead."].map(steelhead)).toEqual([true, true, true, true]);
    expect([...sentenceTopics([section("Methods", "Boats", "Unlimited lines (rods) per angler (from a boat)"), section("Boats", "Unlimited lines (rods) per angler (from a boat)")])]).toEqual([]);
  });
  it("reads no heading, no licence and no possession line, and never makes a salmon, closure, bait or fly list from words", () => {
    expect([...sentenceTopics([{ title: "What you can keep", items: [{ text: "Steelhead", book: [], head: true }] }, section("Licence", "Steelhead stamp"),
      section("Possession", "Trout: 10"), section("Gear", "Fly fishing only", "Bait ban"), section("Closures", "Closed near Salmon Arm")])]).toEqual([]);
  });
});

describe("(T1705) isOwnClosure: a closure of the water's own", () => {
  const rule = (rank: number, fields: Record<string, unknown>, type = "retention_limit", entry_id = "r5:some_creek") => ({ entry_id, type, fields, prov: { rank } });
  const NONE = { may_target: false, take: 0, species: ["ALL_GAME_FISH"] };
  it("is the water's own row, closed to fishing or to some anglers", () => {
    expect([rule(0, NONE), rule(0, { ...NONE, species: ["BULL_TROUT"] }), rule(0, {}, "angler_closure")].map(isOwnClosure)).toEqual([true, true, true]);
  });
  it("is a park's or a reserve's closure to all fishing, not a protected fish's", () => {
    expect([rule(-1, NONE), rule(-1, { ...NONE, species: ["NOOKSACK_DACE"] })].map(isOwnClosure)).toEqual([true, false]);
  });
  // MUTATION: count every rank 0 entry -> white sturgeon's closure lists every creek of the Fraser watershed
  it("a zone table's entry bound to some waters: one that stops all fishing, not one for a single fish", () => {
    expect([rule(0, NONE, "retention_limit", "z5:a_zone_entry"), rule(0, { ...NONE, species: ["WSG"] }, "retention_limit", "z5:a_zone_entry")].map(isOwnClosure)).toEqual([true, false]);
  });
  it("is not a zone's, a region's or the province's closure, nor a catch and release rule", () => {
    expect([rule(2, NONE), rule(3, NONE), rule(4, NONE), rule(0, { may_target: true, take: 0 })].map(isOwnClosure)).toEqual([false, false, false, false]);
  });
});

describe("(T1705) salmonOn: a DFO salmon place on this water", () => {
  const facts = { chainOf: (sid: number) => sid, payload: { chains: [{ l: ["r2:default:streams"] }, { l: ["r2:default:streams", "r2:vedder"] }, { l: ["book:1"] }, { l: [] }],
    p: { "r2:default:streams": { r: "2", water: "Streams" }, "r2:vedder": { r: "2", water: "Vedder River" }, "book:1": { water: "Bear Creek", static: 1 } } } } as unknown as SalmonFacts;
  it("a place DFO lists by its water is; the region's default, a rule book closure and no place at all are not", () => {
    expect([0, 1, 2, 3].map((sid) => salmonOn(facts, sid))).toEqual([false, true, false, false]);
  });
  it("a section with no salmon chain stops the build", () => expect(() => salmonOn(facts, 9)).toThrow("seo: section 9 has no salmon chain"));
});

describe("(T1705, Dawson 2026-12-22: \"Use them all\") a topic page in a search result", () => {
  it("credits DFO for salmon and the synopsis for the rest, whole in the space a result has", () => {
    // the counts are made up for this test and handed in: no release moves them
    expect([topicDescription("salmon", "Salmon fishing regulations", 1188), topicDescription("trout", "Trout and char regulations", 18811)]).toEqual([
      "Salmon fishing regulations for 1188 B.C. freshwater waters, by region, each linking to the rule in plain words from Fisheries and Oceans Canada (DFO).",
      "Trout and char regulations for 18811 B.C. freshwater waters, by region, each linking to the rule in plain words from the provincial synopsis."]);
  });
});

describe("on the regs fixture release", () => {
  it("the strip bits the hubs read are the release's own fly_only / artificial_fly_only / bait_ban", async () => {
    const strip = (await (await openRegsStore(openRegsFixture(), { tiles: null })).statics()).strip;
    const bit = (state: string) => strip.find((s) => s.state === state)!.bit;
    expect(YEAR_TOPICS).toEqual({ "fly-only": [bit("fly_only"), bit("artificial_fly_only")], "bait-ban": [bit("bait_ban")] });
  });

  it("every list names the same waters whatever day the site is built on; the bait ban and fly only lists are the year strips'", async () => {
    const hubs = async (iso: string) => {
      const b = await buildAll({ loader: openRegsFixture(), on: buildDayOf(new Date(`${iso}T12:00:00`)), bare: true, gauges: null });
      const listed = new Map<string, string[]>();
      for (const p of b.build.pages) if (p.kind === "topic" && p.path.startsWith("/region/"))
        listed.set(p.path, [...p.html.matchAll(/<li><a href="(\/water\/[^"]+)">/g)].map((x) => x[1]!));
      const year = new Map<string, string[]>();
      for (const m of b.build.models) for (const [topic, bits] of Object.entries(YEAR_TOPICS))
        for (const r of m.regions)
          if (m.parts.some((p) => p.regions.includes(r) && p.marks.some((k) => bits!.includes(k.bit)))) year.set(`/region/${r}/${topic}`, [...(year.get(`/region/${r}/${topic}`) ?? []), `/water/${b.build.slugMap.waters[m.id]!.slug}`]);
      return { listed, year };
    };
    const sorted = (m: Map<string, string[]>) => [...m].map(([k, v]) => [k, [...v].sort()] as const).sort((a, b) => a[0].localeCompare(b[0]));
    const winter = await hubs("2026-01-15"), summer = await hubs("2026-07-15"), fall = await hubs("2026-11-11");
    expect(sorted(winter.listed).filter(([path]) => /\/(fly-only|bait-ban)$/.test(path))).toEqual(sorted(winter.year));
    expect(sorted(summer.listed)).toEqual(sorted(winter.listed));
    expect(sorted(fall.listed)).toEqual(sorted(winter.listed));
    expect(winter.listed.size, "the fixture has such lists").toBeGreaterThan(0);
    // the fixture has no DFO salmon file, so no salmon list (`salmonOn` is above)
    expect([...new Set([...winter.listed.keys()].map((path) => path.split("/")[3]!))].sort()).toEqual(["bait-ban", "boat", "closed", "fly-only", "steelhead", "trout"]);
  }, 240_000);
});
