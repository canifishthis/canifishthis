/**
 * (T2148) THE RULES THAT START SOON, over the invented release: the river's night closure (Aug 1 to Dec 31, 21:00 to 05:00) is
 * said from 30 days before, not once it holds; the other kinds are put on the same page as rules and gear frames of its days.
 * MUTATIONS (each fails a test here): `STARTS_SOON_DAYS` 30 -> 29; `kind === "bait" && bans` -> false; `=== "keep"` -> any
 * answer; `f.status !== "closed"` dropped from `open`.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, STARTS_SOON_DAYS, type CaveatVM, type RegsInputs, type RuleView } from "@app/core";
import { openMiniRelease, sectionNames } from "../sql/drivers/releaseDir";
import { loadRegsInputs } from "./inputs";
import { openRegsStore } from "./store";

/** Fixture River from the shore to Twofold Lake, on a day of 2026 */
const load = async (month: number, day: number) => {
  const loader = openMiniRelease();
  const partIx = await sectionNames(loader).part("gnis:990001", "shore:900000001:1000", "lake_outlet:wbk:800000006");
  return loadRegsInputs(await openRegsStore(loader), { kind: "part", item: "gnis:990001", partIx }, { month, day }, "Friday", 2026);
};
const soon = (inp: RegsInputs): CaveatVM | undefined =>
  buildRegsPage(inp, { today: { ...inp.day, year: 2026 }, who: { age: "adult", residency: "resident" } }).keep.caveats.find((c) => c.kind === "soon");
const says = (inp: RegsInputs) => soon(inp)?.items.map((x) => [x.what.map((w) => (w.t === "text" ? w.s : "")).join(""), x.where]) ?? [];
const NIGHT = ["Aug 1–Dec 31: No fishing for any game fish 21:00–05:00", null];

/** the page with one more rule, in the gear frame of the days from Aug 1 (`gear`) and, asked for, in today's */
async function withRule(over: { type: string; parts: Record<string, string>; fields?: Record<string, unknown>; part?: string }, o: { held?: Record<string, unknown>; now?: Record<string, unknown>; month?: number; day?: number } = {}) {
  const inp = await load(o.month ?? 7, o.day ?? 20), IX = 9999, base = [...(inp.ruleset?.reach ?? [])].map((ix) => inp.rules.get(ix))[0]!;
  const r = { ...base, rix: IX, key: "x::y", kind: "gear", wins: [[801, 1031]], tcond: "", missing: false, part: over.part ?? null, f: over.fields ?? {},
    export: { ...base.export, type: over.type, family: ({ vessel_rule: "vessel", retention_limit: "retention" } as Record<string, string>)[over.type] ?? "gear_and_method", label: over.parts.what, parts: over.parts, fields: over.fields ?? {},
      not_yet_mapped: over.part ? { part: over.part } : null } } as unknown as RuleView;
  const gear = (g: unknown, add: Record<string, unknown>) => ({ ...(g as object), ...add });
  return { ...inp, rules: { ...inp.rules, get: (ix: number) => (ix === IX ? r : inp.rules.get(ix)), has: (ix: number) => ix === IX || inp.rules.has(ix), size: inp.rules.size },
    frames: { ...inp.frames!, gear: gear(inp.frames!.gear, o.now ?? {}) },
    gearSoon: new Map([...inp.gearSoon!].map(([j, g]) => [j, gear(g, o.held ?? { decides: [IX] })])) } as unknown as RegsInputs;
}

describe("the rules that start soon", () => {
  it("a closure for part of the day is said from 30 days before, above the year bars, with its book page; not on the day it starts", async () => {
    expect(STARTS_SOON_DAYS).toBe(30);
    for (const [m, d] of [[7, 2], [7, 31]] as const) expect(says(await load(m, d))).toEqual([NIGHT]);
    for (const [m, d] of [[7, 1], [8, 1]] as const) expect(says(await load(m, d))).toEqual([]);
    const inp = await load(7, 31), page = buildRegsPage(inp, { today: { ...inp.day, year: 2026 }, who: { age: "adult", residency: "resident" } });
    const s = soon(inp)!, at = page.keep.order.findIndex((b) => typeof b === "object" && "caveat" in b && page.keep.caveats[b.caveat]!.kind === "soon");
    expect([s.title, s.items[0]!.book.some((x) => x.t === "book"), at >= 0 && at < page.keep.order.indexOf("strip")]).toEqual(["Starts soon", true, true]);
  });

  it("a boat rule, a hook size, a bait ban and an undrawn part's gear are said in their own words", async () => {
    const dates = "Aug 1–Oct 31: ";
    const one = async (...a: Parameters<typeof withRule>) => says(await withRule(...a)).filter(([t]) => t !== NIGHT[0]);
    expect(await one({ type: "method_rule", parts: { what: "No angling (from a boat)" }, fields: { gear: [{ slot: "method", when: { angler: "in_boat" } }] } })).toEqual([[dates + "No angling from a boat", null]]);
    expect(await one({ type: "vessel_rule", parts: { what: "Electric motor only (max 7.5 kW)" } }, { held: { vessel: { active: [9999], timed: [] } } })).toEqual([[dates + "Electric motor only (max 7.5 kW)", null]]);
    expect(await one({ type: "tackle_restriction", parts: { what: "No hook more than 15 mm from point to shank" }, fields: { gear: [{ slot: "hook_gap_mm" }] } })).toEqual([[dates + "No hook more than 15 mm from point to shank", null]]);
    expect(await one({ type: "bait_restriction", parts: { what: "Bait ban" } }, { now: { bait_ban: false } })).toEqual([[dates + "Bait ban", null]]);
    expect(await one({ type: "bait_restriction", parts: { what: "Bait ban" }, part: "within the signs" }, { held: { in_part: [9999] } })).toEqual([[dates + "Bait ban", "Where: Within the signs"]]);
    // what is no news: bait is banned already, the first day's frame does not hold it, another kind of rule
    expect(await one({ type: "bait_restriction", parts: { what: "Bait ban" } }, { now: { bait_ban: true } })).toEqual([]);
    expect(await one({ type: "bait_restriction", parts: { what: "Bait ban" } }, { held: {}, now: { bait_ban: false } })).toEqual([]);
    expect(await one({ type: "tackle_restriction", parts: { what: "Fly fishing only" }, fields: { gear: [{ slot: "method" }] } })).toEqual([]);
    // nor a rule that starts on a day the water is closed, nor anything on a day it is closed (April to June)
    const inp = await withRule({ type: "bait_restriction", parts: { what: "Bait ban" } }, { now: { bait_ban: false } }), shut = inp.year!.displayBySeg.find((f) => f?.status === "closed")!;
    expect(says({ ...inp, year: { ...inp.year!, displayBySeg: inp.year!.displayBySeg.map((f, j) => (inp.year!.segStarts[j] === 214 ? shut : f)) } }).filter(([t]) => t !== NIGHT[0])).toEqual([]);
    expect(await one({ type: "bait_restriction", parts: { what: "Bait ban" } }, { month: 6, day: 25 })).toEqual([]);
  });

  it("a size limit is said only for a fish that may be kept today", async () => {
    const put = async (today: "keep" | "release", kind = "size") => {
      const inp = await withRule({ type: "retention_limit", parts: { what: "Kokanee", size: "none over 35 cm" } });
      const S = inp.frames!.rows.spp.find((x) => JSON.stringify(inp.frames!.rows.fish[x]).includes('"status":"keep"'))!;
      Object.assign(inp.rules.get(9999), { kind, species: [S] });
      const ladderBySeg = inp.year!.ladderBySeg.map((L) => L && { ...L, common: [[...L.common[0], 9999], ...L.common.slice(1)] });
      const rowsBySeg = inp.year!.rowsBySeg.map((x) => JSON.parse(JSON.stringify(x).replaceAll('"status":"keep"', `"status":"${today}"`)) as typeof x);
      return says({ ...inp, year: { ...inp.year!, ladderBySeg, rowsBySeg } } as unknown as RegsInputs).filter(([t]) => t !== NIGHT[0]);
    };
    expect(await put("keep")).toEqual([["Aug 1–Oct 31: Kokanee (none over 35 cm)", null]]);
    expect(await put("release")).toEqual([]);
    expect(await put("keep", "pool")).toEqual([]); // a shared limit stands with others of its row: alone it allows too much
  });
});
