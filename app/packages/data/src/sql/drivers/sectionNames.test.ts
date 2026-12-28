/**
 * (T667) `sectionNames` by mutation: a RENUMBERED release changes no named answer (the test types no number, so it has
 * nothing to edit); a section or part that MOVED fails, naming what was asked for. The sections' names come from the
 * fixture's own list (`dev/section-lines.json`), never from a handle; the parts are the mini release's (T667), named by
 * their end tokens or a place, never by a number.
 */
import { describe, expect, it } from "vitest";
import type { Db, Row } from "../db";
import { LINE_OPEN } from "../../regs/line";
import { openLineReads } from "../../regs/place";
import { openMiniRelease, openRegsFixtureWithLines, regsFixtureLines, regsFixtureUnnamedTaps, sectionNames, type LineRow } from "./releaseDir";

const ROWS = regsFixtureLines().lines;
/** three closed stream sections of the fixture that begin where another ends (a cut), as names: [stream key, start metre] */
const PICKED = ROWS.filter(([, blk, from, to]) => to !== LINE_OPEN && to - from > 200 &&
  ROWS.some((r) => r[1] === blk && r[3] === from)).slice(0, 3);
const NAMES = PICKED.map(([, blk, from]) => [blk, from] as const);

/** the mini world's Fixture River, its stream key, and its part from the shore up to Twofold Lake (above a tidal piece) */
const RIVER = "gnis:990001", RIVER_KEY = 900000001;
const RIVER_LOW = ["shore:900000001:1000", "lake_outlet:wbk:800000006"] as const;

/** the water file with every part one higher: what a new cut below every part does to `part_ix` */
const partsShifted = (d: Db): Db => ({
  ...d,
  all: async (sql, ...params) => (await d.all(sql, ...params)).map((r): Row => "part_ix" in r ? { ...r, part_ix: Number(r.part_ix) + 1 } : r),
});

describe("T667 section names: a renumbering is absorbed, a move fails by name", () => {
  it("the fixture has sections to name", () => {
    expect(PICKED).toHaveLength(3);
  });

  it("renumbered handles: the same names find the same sections under their new numbers", async () => {
    const shifted = ROWS.map(([h, blk, from, to]): LineRow => [h + 7, blk, from, to]);
    const was = await sectionNames(openRegsFixtureWithLines()).streams(NAMES);
    const loader = openRegsFixtureWithLines(shifted), now = await sectionNames(loader).streams(NAMES);
    expect(was).toEqual(PICKED.map(([h]) => h));
    expect(now).toEqual(was.map((h) => h + 7));                      // every NUMBER moved
    const lines = openLineReads(loader);                             // … and names the same water, the same metres
    expect(await Promise.all(now.map((h) => lines.sectionLine(h))))
      .toEqual(PICKED.map(([, blk, from, to]) => ({ blk, from, to })));
  });

  it("a section whose start moved 100 m is refused by its name, in the release's own words", async () => {
    const [h0, blk, from] = PICKED[1]!;
    // the cut moved 100 m upstream: the section below now runs through the old place, this one starts later
    const moved = ROWS.map((r): LineRow => r[0] === h0 ? [r[0], r[1], r[2] + 100, r[3]]
      : r[1] === blk && r[3] === from ? [r[0], r[1], r[2], r[3] + 100] : r);
    expect(await openLineReads(openRegsFixtureWithLines(moved)).sectionAt(blk, from)).not.toBeNull();   // a section IS there
    const loader = openRegsFixtureWithLines(moved), names = sectionNames(loader);
    await expect(names.stream(blk, from)).rejects.toThrow(
      `section names: no stream section starts at ${blk}:${from} in release ${loader.manifest.data_release}`);
    await expect(names.streams(NAMES)).rejects.toThrow(`${blk}:${from}`);
    expect(await names.stream(blk, from + 100)).toBe(h0);            // named where it starts now
    // and on the release as cut, a metre INSIDE a section is not its name
    await expect(sectionNames(openRegsFixtureWithLines()).stream(blk, from + 50)).rejects.toThrow(`no stream section starts at ${blk}:${from + 50}`);
  });

  it("renumbered parts: a part named by its ends, or by a place on it, follows its new number", async () => {
    const names = sectionNames(openMiniRelease());
    const low = await names.part(RIVER, ...RIVER_LOW), top = await names.part(RIVER, "lake_inlet:wbk:800000006", "source");
    expect([low > 0, top]).toEqual([true, low + 1]);                 // not the first part, nor the only one with named ends
    // the same parts, by a place on each: a part starts at its first metre and ends before its last
    expect(await Promise.all([1000, 5000, 24_999, 27_000].map((m) => names.partAt(RIVER, RIVER_KEY, m)))).toEqual([low, low, low, top]);
    const cut = sectionNames(openMiniRelease({ db: (name, d) => /^water(-|$)/.test(name) ? partsShifted(d) : d }));
    expect(await cut.part(RIVER, ...RIVER_LOW)).toBe(low + 1);
    expect(await cut.partAt(RIVER, RIVER_KEY, 5000)).toBe(low + 1);
  });

  // (T768) the WHOLE list, against an answer this code did not compute: the fixture keeps the golden taps' unnamed
  // sample (taps.json, the pipeline's), of which the streams are those with a line; its wetlands and lakes have none
  it("the unnamed streams are exactly the golden unnamed taps that have a stream line, ascending; a water's own section is never one", async () => {
    const loader = openRegsFixtureWithLines(), names = sectionNames(loader);
    const unnamed = await names.unnamedStreams();
    const lined = new Set(regsFixtureLines().lines.map((l) => l[0]));
    const taps = regsFixtureUnnamedTaps().map((u) => u.handle);
    expect(unnamed).toEqual(taps.filter((h) => lined.has(h)).sort((a, b) => a - b));
    expect([unnamed.length > 0, unnamed.length < taps.length]).toEqual([true, true]);   // both kinds are in the sample
    const named = new Set((await (await loader.db("water")).all("SELECT sid FROM part_section")).map((r) => Number(r.sid)));
    expect(unnamed.filter((h) => named.has(h))).toEqual([]);
    // MUTATION: an unnamed tap that loses its line is no stream any more, though its slot is still in a block that
    // other rows fill (a filler, spanning nothing): this found that "has a line" alone let such a slot through
    expect(await sectionNames(openRegsFixtureWithLines(ROWS.filter((l) => l[0] !== unnamed[0]))).unnamedStreams())
      .toEqual(unnamed.slice(1));
  });

  it("a part whose end moved to another boundary, or a place off the water, is refused by name", async () => {
    const loader = openMiniRelease(), names = sectionNames(loader);
    // an end that is only the beginning of the real one names nothing
    const cutShort = RIVER_LOW[1].slice(0, -1);
    await expect(names.part(RIVER, RIVER_LOW[0], cutShort)).rejects.toThrow(
      `section names: ${RIVER} has 0 parts from ${RIVER_LOW[0]} to ${cutShort}, not 1, in release ${loader.manifest.data_release}`);
    await expect(names.partAt(RIVER, RIVER_KEY, 99_000_000)).rejects.toThrow(
      `section names: ${RIVER} has 0 parts at ${RIVER_KEY}:99000000, not 1`);
  });
});
