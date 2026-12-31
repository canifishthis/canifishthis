import { describe, expect, it } from "vitest";
import {
  INSEASON_FAILURES, INSEASON_LINKS_FORMAT, INSEASON_WORDS, inSeasonGap, inSeasonOldAt, inSeasonOldPage, inSeasonOtherDay, inSeasonRiver, inSeasonAbsentWaters, inSeasonBanner, inSeasonCover, inSeasonDates,
  inSeasonLineTone, inSeasonOnTributaries, inSeasonTributariesOf, inSeasonSummary, inSeasonUnplaced, inSeasonWhere, joinInSeason, parseInSeasonFeed, parseInSeasonLinks, type InSeasonChange, type InSeasonFeed, type InSeasonRow,
  type InSeasonRun, type InSeasonSection,
} from "./inseason";
// imported, never read from disk: core has no platform (AGENTS rule 22, the boundaries gate)
import { inSeasonKeepOf } from "./inseasonKeep";
import { STALE_AFTER } from "./staleness";
import { INSEASON_UNDATED, inSeasonDating, inSeasonSpan } from "./inseasonWindow";
import parity from "./inseason-cover.parity.json" with { type: "json" };
const PARITY = parity as unknown as {
  water: InSeasonSection[]; cases: { name: string; runs: number[][]; lakes: boolean; expect: number[] }[] };
import spanCases from "./inseason-span.parity.json" with { type: "json" };
const SPAN = spanCases as unknown as { cases: { name: string; row: Partial<InSeasonRow> & { id: string };
  effective?: { from?: string; to?: string; printed?: string }; dating: "dated" | "undated" | "unreadable"; dated: boolean; seven?: true;
  expect: [string | null, string | null]; on: Record<string, "upcoming" | "in force" | null> }[] };

const SRC = "https://www2.gov.bc.ca/fishing-regulations";
const row = (o: Partial<InSeasonRow> & { id: string }): InSeasonRow =>
  ({ region: "4", water: "Kaslo River", effective: "", from: null, to: null, change: "No fishing", ...o });
const feed = (rows: InSeasonRow[], removed: string[] = []): InSeasonFeed =>
  ({ format: "inseason-feed/1", fetchedAt: "2026-10-28T12:00:00Z", source: SRC, rows, removed: removed.map((id) => ({ id })) });

describe("in-season: reading the feed and links", () => {
  it("refuses what is not a whole feed / links", () => {
    expect(parseInSeasonFeed({ format: "dfo-feed/1" })).toBeNull();
    expect(parseInSeasonFeed({ format: "inseason-feed/1", fetchedAt: "x", rows: "no" })).toBeNull();
    expect(parseInSeasonFeed(feed([row({ id: "is-a" })]))).toMatchObject({ unread: 0, unreadRows: [] });
    expect(parseInSeasonFeed(feed([row({ id: "is-a" })]))?.rows).toHaveLength(1);
  });
  it("(T548 item 4) a row it cannot read is dropped and named; the other rows stand", () => {
    const good = ["is-a", "is-b", "is-e", "is-f", "is-g"].map((id) => row({ id }));
    const bad = [{ id: 1 }, { ...row({ id: "is-c" }), change: null }, { ...row({ id: "is-d" }), from: 20260101 }, null];
    const f = parseInSeasonFeed({ ...feed([]), rows: [good[0], ...bad, ...good.slice(1)] });
    expect(f?.rows.map((r) => r.id)).toEqual(["is-a", "is-b", "is-e", "is-f", "is-g"]);
    expect([f?.unread, f?.unreadRows]).toEqual([4, ["row 2", "is-c", "is-d", "row 5"]]);
    // MORE THAN HALF unreadable is a feed this app does not read: refused whole (half exactly still reads)
    expect(parseInSeasonFeed({ ...feed([]), rows: [good[0], ...bad] })).toBeNull();
    expect(parseInSeasonFeed({ ...feed([]), rows: [good[0], bad[0]] })?.unread).toBe(1);
    expect(INSEASON_FAILURES.unreadRows(["is-c"])).toBe(
      "in-season index.json: 1 row this app could not read (is-c) — dropped, the other changes shown");
    expect(parseInSeasonLinks({ format: "nope", matches: {} })).toBeNull();
  });
  it("refuses the whole links file on any notice it cannot read — never a narrower or wider one (T520)", () => {
    const ok = { format: INSEASON_LINKS_FORMAT, notices: {
      "is-a": { waters: { "gnis:1": { all: true } } },
      "is-b": { to: "2026-12-31", waters: { "gnis:2": { runs: [[7, 0, 100]], ends: [["a", "source"]] } } },
      "is-c": { waters: { "gnis:3": { lakes: true, ends: [] } } } } };
    expect(Object.keys(parseInSeasonLinks(ok)!.notices)).toEqual(["is-a", "is-b", "is-c"]);
    const bad = (w: unknown) => parseInSeasonLinks({ ...ok, notices: { ...ok.notices, "is-z": { waters: { "gnis:9": w } } } });
    expect(bad({ runs: [[7, 100, 0]], ends: [] })).toBeNull();            // not a range
    expect(bad({ runs: [[7, 0, 100]], ends: [["a", ""]] })).toBeNull();   // an empty end token
    expect(bad({ runs: [], ends: [] })).toBeNull();                       // covers nothing
    expect(bad({ all: true, runs: [[7, 0, 1]] })).toBeNull();
    expect(bad({ lakes: [0], ends: [] })).toBeNull();                     // (T673) /3's lake places: lakes is `true`
    expect(parseInSeasonLinks({ format: "inseason-links/1", release: "r-1", matches: {} })).toBeNull();   // the old format
    expect(parseInSeasonLinks({ format: "inseason-links/2", release: "r-1", words: {}, notices: {} })).toBeNull();   // the words-carrying one
    // (T673) /3 named the one release its ranges were read on: refused whole (the caller reports it, naming the format)
    expect(parseInSeasonLinks({ format: "inseason-links/3", release: "r-1", notices: {} })).toBeNull();
    expect(INSEASON_FAILURES.unreadableLinks("inseason-links/3")).toBe(`in-season matches.json: inseason-links/3, but this app reads ${INSEASON_LINKS_FORMAT} — refused (matched notices fall back to the last links read, else to the list of changes not on the map)`);
    // (T673) no release, no words: an empty file of notices reads
    expect(parseInSeasonLinks({ format: INSEASON_LINKS_FORMAT, notices: {} })).toEqual({ format: INSEASON_LINKS_FORMAT, notices: {} });
  });
});

describe("one case file, two readers (T548, T1167): Python dating / span / on and core's agree", () => {
  for (const c of SPAN.cases)
    it(c.name, () => {
      const r = row({ ...c.row, id: c.row.id });
      expect(inSeasonDating(r).kind).toBe(c.dating);
      expect(inSeasonSpan(r, c.effective)).toEqual({ from: c.expect[0], to: c.expect[1], dated: c.dated });
      const links = c.effective ? parseInSeasonLinks({ format: INSEASON_LINKS_FORMAT,
        notices: { [r.id]: { ...c.effective, waters: { "gnis:1": { all: true } } } } }) : null;
      for (const [day, want] of Object.entries(c.on)) {
        const j = joinInSeason(feed([r]), links, day);
        expect([day, [...j.matched, ...j.unmatched].map((x) => x.phase)]).toEqual([day, want === null ? [] : [want]]);
      }
    });
});

describe("(T1167) a notice's banner window: two weeks before its stated first day, through its last day", () => {
  const okanagan = row({ id: "is-2fa458fef3c3", region: "8", water: "Okanagan River", effective: "July 30, 2026", from: "2026-07-30",
                         change: "No fishing July 30 to September 15.",
                         parsed: { kinds: ["closure"], window: { from_month: 7, from_day: 30, to_month: 9, to_day: 15 } } });
  const on = (day: string) => [...joinInSeason(feed([okanagan]), null, day).unmatched].map((c) => c.phase);
  it("day -15 nothing, day -14 upcoming, the first day in force, the last day in force, the day after nothing", () => {
    expect(["2026-07-15", "2026-07-16", "2026-07-29", "2026-07-30", "2026-09-15", "2026-09-16"].map(on))
      .toEqual([[], ["upcoming"], ["upcoming"], ["in force"], ["in force"], []]);
    // over: counted as met (`ended`), never shown again
    expect(joinInSeason(feed([okanagan]), null, "2026-09-16").ended).toEqual(["is-2fa458fef3c3"]);
  });
  it("the seven July 30-Sept 15, 2026 closures show nothing on 2026-11-26 (they all did before T1167)", () => {
    const seven = SPAN.cases.filter((c) => c.seven).map((c) => row({ ...c.row, id: c.row.id }));
    expect(seven).toHaveLength(7);
    const j = joinInSeason(feed(seven), null, "2026-11-26");
    expect([j.matched, j.unmatched, j.ended.length]).toEqual([[], [], 7]);
    expect(joinInSeason(feed(seven), null, "2026-08-01").unmatched.map((c) => c.phase)).toEqual(Array(7).fill("in force"));
  });
  it("a notice with no range in its text keeps the rule of 2026-11-11: no lead, shown until the page drops it", () => {
    const stave = row({ id: "is-c77bf6cd7da6", from: "2025-11-18", change: "No Fishing in the Northrop Spawning Channel" });
    expect(inSeasonDating(stave)).toEqual({ kind: "undated" });
    expect(joinInSeason(feed([stave]), null, "2025-11-04").unmatched).toEqual([]);
    expect(joinInSeason(feed([stave]), null, "2026-11-26").unmatched.map((c) => [c.phase, c.dated, c.to])).toEqual([["in force", false, null]]);
  });
  it("an unreadable range is undated (shown, as before), with why (the feeds worker tells the owner, `undatableEvent`)", () => {
    const fraser = row({ id: "is-8cd37f6e5bf9", region: "2", water: "Fraser River", from: "2025-09-16",
                         parsed: { kinds: ["closure"], window: { from_month: 8, from_day: 15, to_month: 12, to_day: 31 } } });
    expect(joinInSeason(feed([fraser, okanagan]), null, "2026-11-26").unmatched.map((c) => [c.id, c.phase, c.dated])).toEqual([["is-8cd37f6e5bf9", "in force", false]]);
    expect(inSeasonDating(fraser)).toEqual({ kind: "unreadable", why: INSEASON_UNDATED.notOnEffective });
    expect(INSEASON_UNDATED.notOnEffective).toBe("its range does not open on its effective day, so its year cannot be read");
  });
  it("an effective day that is not a real day (2026-02-30) is unreadable: no effective date, never a thrown or guessed year", () => {
    const bad = row({ id: "is-bad-day", from: "2026-02-30",
                      parsed: { kinds: ["closure"], window: { from_month: 7, from_day: 30, to_month: 9, to_day: 15 } } });
    expect(inSeasonDating(bad)).toEqual({ kind: "unreadable", why: INSEASON_UNDATED.noEffective });
  });
});

describe("(T1767) the river a notice on tributaries too is about", () => {
  const all = "No fishing July 30 to September 15, including tributaries.";
  const river = (water: string, text: string, page: string | null) => inSeasonRiver({ water, text }, page);
  it("is named on another water's page and on an unnamed creek's, not on its own", () => {
    expect([river("Salmon River", all, "Ivor Creek"), river("Salmon River", all, null), river("Salmon River", all, "Salmon River")])
      .toEqual(["Salmon River and its tributaries", "Salmon River and its tributaries", null]);
  });
  it("the stretch the feed adds in brackets is said, and does not make it another water", () => {
    const lodgepole = "Lodgepole Creek (upstream of falls)";
    expect([river(lodgepole, all, "Lodgepole Creek"), river("LODGEPOLE CREEK ", all, "Lodgepole Creek"), river(lodgepole, all, null)])
      .toEqual([null, null, "Lodgepole Creek (upstream of falls) and its tributaries"]);
  });
  it("a notice that does not say 'including tributaries' names none", () => {
    expect([river("Granby River’s Tributaries", "No fishing July 30-Sept 15 from 12:00 pm to midnight.", "Burrell Creek"),
            river("Fraser River", "No Fishing, excluding tributaries", "Hope Slough")]).toEqual([null, null]);
  });
  it("the banner's whole line carries it; a page whose name is not known names none", () => {
    const c = { id: "is-a", region: "3", water: "Salmon River", text: all, from: "2026-07-30", to: "2026-09-15", dated: true,
                phase: "in force", source: SRC, waters: null } as const;
    expect(inSeasonBanner(c, { where: null }, null, "Ivor Creek").line)
      .toBe(`In-season change (Jul 30–Sep 15): Salmon River and its tributaries: ${all} — ${INSEASON_WORDS.source}`);
    expect(inSeasonBanner(c, { where: null }).river).toBeNull();
  });
});

describe("(T1167) louder: the banner's words in each state, the status line's pointer, the year bars' marks", () => {
  const dated = { id: "is-a", region: "8", water: "Okanagan River", text: "No fishing July 30 to September 15.", from: "2026-07-30",
                  to: "2026-09-15", dated: true, source: SRC, waters: null } as const;
  const upcoming = inSeasonBanner({ ...dated, phase: "upcoming" }, { where: null });
  /** a page that draws the game-fish strip (only whether it does is read) */
  const STRIP = { strip: {} as never, order: ["strip" as const] };
  const inForce = inSeasonBanner({ ...dated, phase: "in force" }, { where: null });
  it("before the window: 'Upcoming', with its dates; inside: the in-force head", () => {
    expect([upcoming.head, inSeasonSummary([upcoming])]).toEqual(
      ["Upcoming in-season change (Jul 30–Sep 15)", "Upcoming in-season change (Jul 30–Sep 15)"]);
    expect(upcoming.line).toBe("Upcoming in-season change (Jul 30–Sep 15): No fishing July 30 to September 15. — B.C. in-season changes ↗");
    expect([inForce.head, inSeasonSummary([inForce])]).toEqual(
      ["In-season change (Jul 30–Sep 15)", "In-season change (Jul 30–Sep 15)"]);
    expect(inSeasonSummary([inForce, upcoming, { ...upcoming, id: "is-b", mark: "New" }])).toBe("3 in-season changes (1 new, 2 upcoming)");
  });
  it("(T1167, owner 2026-11-26) in force wears the warning tone and the caution mark; upcoming stays quiet (grey)", () => {
    expect([[inForce.tone, inForce.warn], [upcoming.tone, upcoming.warn]]).toEqual([["warn", "⚠"], ["quiet", null]]);
    expect([inSeasonLineTone([upcoming, inForce]), inSeasonLineTone([upcoming])]).toEqual([{ tone: "warn", warn: "⚠" }, { tone: "quiet", warn: null }]);
    expect([inSeasonKeepOf(STRIP, [inForce]).pointerWarn, inSeasonKeepOf(STRIP, [upcoming]).pointerWarn]).toEqual(["⚠", null]);
  });
  it("the status line points at a notice in force, never at an upcoming one", () => {
    const pointer = (bs: typeof upcoming[]) => inSeasonKeepOf(STRIP, bs).pointer;
    expect([pointer([inForce]), pointer([inForce, { ...inForce, id: "is-b" }]), pointer([upcoming]), pointer([])])
      .toEqual(["See the in-season notice above", "See the 2 in-season notices above", null, null]);
    // drawn on the game-fish strip when the page draws one, else at the top of the Keep tab (salmon block, trout table, banner)
    expect([inSeasonKeepOf(STRIP, [inForce]).pointerOn, inSeasonKeepOf({ strip: null, order: ["trout"] }, [inForce]).pointerOn,
            inSeasonKeepOf({ strip: STRIP.strip, order: ["banner"] }, [inForce]).pointerOn]).toEqual(["strip", "tab", "tab"]);
  });
  it("whole-year bars mark a dated notice's range (book days), one over the new year in two; undated: none", () => {
    const marks = (bs: typeof upcoming[]) => inSeasonKeepOf(STRIP, bs).marks;
    expect(marks([upcoming])).toEqual({ runs: [{ at: 210 / 365, len: 48 / 365 }], label: "In-season notice, Jul 30–Sep 15" });
    const winter = inSeasonBanner({ ...dated, from: "2026-11-01", to: "2027-03-31", phase: "in force" }, { where: null });
    expect(marks([winter, inForce])).toEqual({ runs: [{ at: 0, len: 90 / 365 }, { at: 210 / 365, len: 48 / 365 }, { at: 304 / 365, len: 61 / 365 }],
                                                           label: "In-season notices" });
    expect(marks([inSeasonBanner({ ...dated, dated: false, to: null, phase: "in force" }, { where: null })])).toBeNull();
  });
});

describe("(T1782) a notice on tributaries too, in the Province's own words", () => {
  it.each([
    ["Similkameen River", "No fishing July 30 to September 15, including tributaries.", true],
    ["Granby River’s Tributaries", "No fishing July 30-Sept 15 from 12:00 pm to midnight.", true],
    ["Fraser River", "Rescind the “No Fishing for trout in the Fraser mainstem, excluding tributaries, sloughs” closure", false],
    ["Duncan River", "Rescinding “No Fishing on Duncan River tributaries downstream of Duncan Dam”", false],
    ["Stave River", "No Fishing in the Northrop Spawning Channel, including its tributaries containing the fishway.", false],
    ["Heber Creek", "Bait ban", false],
  ])("%s: %s", (water, text, yes) => expect(inSeasonOnTributaries({ water, text })).toBe(yes));
});

it.each([["Granby River’s Tributaries", "Granby River", true], ["Granby River's tributaries ", "granby river", true], ["Granby River", "Granby River", false],
         ["Granby River’s Tributaries (upstream of Burrell Creek)", "Granby River", false], ["Granby River’s Tributaries", "Kettle River", false]] as const)(
  "(T1782) inSeasonTributariesOf %s, %s: %s", (water, name, yes) => expect(inSeasonTributariesOf({ water }, name)).toBe(yes));

describe("in-season: when a row is in effect", () => {
  it("(T1872) a notice the book holds is on no page and in no list; one not marked stays", () => {
    const f = feed([row({ id: "is-a", from: "2025-04-04" }), row({ id: "is-b", from: "2025-04-04" }), row({ id: "is-c", from: "2025-04-04", to: "2025-05-01" })]);
    const l = { format: "inseason-links/4", notices: { "is-a": { book: true, waters: { "gnis:1": { all: true } } },
      "is-b": { waters: { "gnis:1": { all: true } } }, "is-c": { book: true, waters: { "gnis:1": { all: true } } } } };
    const j = joinInSeason(f, parseInSeasonLinks(l), "2026-12-24");
    expect([j.matched.map((c) => c.id), j.unmatched, j.ended, j.inBook]).toEqual([["is-b"], [], [], ["is-a", "is-c"]]);
    // any other value is not a file this app reads
    expect(parseInSeasonLinks({ ...l, notices: { "is-a": { ...l.notices["is-a"], book: 1 } } })).toBeNull();
  });
  it("joins: removed rows never, a future or past row not, matched vs unmatched by the links", () => {
    const f = feed([row({ id: "is-a", from: "2026-01-01" }), row({ id: "is-b", from: "2026-11-01" }),
                    row({ id: "is-c", from: "2025-07-04", to: "2025-08-31" }), row({ id: "is-d" }), row({ id: "is-e" })], ["is-e"]);
    const l = parseInSeasonLinks({ format: INSEASON_LINKS_FORMAT, notices: { "is-a": { waters: { "gnis:1": { all: true } } } } });
    const j = joinInSeason(f, l, "2026-10-28");
    expect(j.matched.map((c) => c.id)).toEqual(["is-a"]);
    expect(j.unmatched.map((c) => c.id)).toEqual(["is-d"]);
    expect(joinInSeason(f, l, "2026-11-02").unmatched.map((c) => c.id)).toEqual(["is-b", "is-d"]);
  });
});

// (T520) a water of five sections: stream 7 at [0, 100), [100, 200), [200, 300), [300, 400) (handles 1-4) and one lake
// piece (handle 9)
const WATER: InSeasonSection[] = [...[1, 2, 3, 4].map((sid): InSeasonSection =>
  ({ sid, line: { blk: 7, from: (sid - 1) * 100, to: sid * 100 } })), { sid: 9, line: null }];
/** (T517) the release's `display.ends` (what "Where" says, through the one end resolver) */
const TABLE = { a: ["A"], b: ["B"], mouth: ["Mouth"], source: ["Source"] };
const ch = (waters: InSeasonChange["waters"]): InSeasonChange =>
  ({ id: "is-a", region: "2", water: "W", text: "No fishing", from: null, to: null, dated: false, phase: "in force" as const, source: SRC, waters });

describe("inSeasonWhere (T518, T520): the sentence, composed in core from end tokens", () => {
  const W = { hg: ["Hell's Gate"], sp: ["Spuzzum Creek confluence"], p: ["Pitt Lake outlet", "to:Pitt Lake inlet"],
              mouth: ["Mouth"], source: ["Source"] };
  it("from A to B, upstream of A, downstream of B, several joined; the whole main line says nothing", () => {
    expect(inSeasonWhere([["sp", "hg"]], W)).toBe("From Spuzzum Creek confluence to Hell's Gate");
    expect(inSeasonWhere([["p", "source"]], W)).toBe("Upstream of Pitt Lake inlet");
    expect(inSeasonWhere([["mouth", "sp"]], W)).toBe("Downstream of Spuzzum Creek confluence");
    expect(inSeasonWhere([["mouth", "sp"], ["hg", "source"]], W))
      .toBe("Downstream of Spuzzum Creek confluence; Upstream of Hell's Gate");
    expect(inSeasonWhere([["mouth", "source"]], W)).toBeNull();
    expect(inSeasonWhere([], W)).toBeNull();
  });
  it("(T517) a lower end says its `to:` words, an upper end its first; a token the release lacks throws, naming it", () => {
    expect(inSeasonWhere([["mouth", "p"]], W)).toBe("Downstream of Pitt Lake outlet");
    expect(() => inSeasonWhere([["sp", "gone"]], W)).toThrow("ends: token gone is not in this release's display.ends");
  });
});

describe("one fixture, two readers (T520, T673): Python touched and inSeasonCover agree", () => {
  for (const c of PARITY.cases)
    it(c.name, () => {
      const got = inSeasonCover(ch({ i: { runs: c.runs as unknown as InSeasonRun[], ...(c.lakes ? { lakes: true as const } : {}),
                                          ends: [] } }), "i", PARITY.water, null, TABLE);
      expect(got?.sections ?? []).toEqual(c.expect);
    });
});

describe("inSeasonCover (T520): where a change lands on a page", () => {
  const part = { "i": { runs: [[7, 100, 300]] as const, lakes: true as const, ends: [["a", "b"]] as const } };
  it("all: every section, no ends — on any release", () => {
    expect(inSeasonCover(ch({ i: { all: true } }), "i", WATER, new Set([1]), TABLE)).toEqual({ sections: null, where: null, failure: null, whereFailure: null });
    expect(inSeasonCover(ch({ i: { all: true } }), "i", null, null, TABLE)).toEqual({ sections: null, where: null, failure: null, whereFailure: null });
  });
  it("some: exactly the sections a range touches, every lake piece with `lakes`; the ends said", () => {
    expect(inSeasonCover(ch(part), "i", WATER, null, TABLE)).toEqual({ sections: [2, 3, 9], where: "From A to B", failure: null, whereFailure: null });
    expect(inSeasonCover(ch(part), "i", WATER, new Set([1, 2]), TABLE)).toEqual({ sections: [2], where: "From A to B", failure: null, whereFailure: null });
    // a page it covers whole: no "where" words
    expect(inSeasonCover(ch(part), "i", WATER, new Set([2, 3]), TABLE)).toEqual({ sections: [2, 3], where: null, failure: null, whereFailure: null });
  });
  it("none: not on this page, not on another water", () => {
    expect(inSeasonCover(ch(part), "i", WATER, new Set([1, 4]), TABLE)).toBeNull();
    expect(inSeasonCover(ch(part), "other", WATER, null, TABLE)).toBeNull();
    expect(inSeasonCover(ch(null), "i", WATER, null, TABLE)).toBeNull();
  });
  it("no lines, or touching nothing: the whole water, its ends, and a failure to report", () => {
    expect(inSeasonCover(ch(part), "i", null, new Set([1]), TABLE))
      .toEqual({ sections: null, where: "From A to B", failure: INSEASON_FAILURES.noLines, whereFailure: null });
    expect(inSeasonCover(ch({ i: { runs: [[8, 0, 50]], ends: [["mouth", "a"]] } }), "i", WATER, new Set([1]), TABLE))
      .toEqual({ sections: null, where: "Downstream of A", failure: INSEASON_FAILURES.nothing("is-a", "i"), whereFailure: null });
  });
  it("(T517) an end the release's `display.ends` lacks drops ONLY the \"Where\" line: the sections stay, the reason is given", () => {
    expect(inSeasonCover(ch({ i: { runs: [[7, 100, 300]], ends: [["a", "gone"]] } }), "i", WATER, null, TABLE))
      .toEqual({ sections: [2, 3], where: null, failure: null,
                 whereFailure: INSEASON_FAILURES.noWords("is-a", "ends: token gone is not in this release's display.ends") });
  });
  it("(T517) the table could not be read: the notice is placed as ever, with no \"Where\" and the reason", () => {
    expect(inSeasonCover(ch({ i: { runs: [[7, 100, 300]], ends: [["a", "b"]] } }), "i", WATER, null, null))
      .toEqual({ sections: [2, 3], where: null, failure: null, whereFailure: INSEASON_FAILURES.noTable });
  });
});

describe("in-season: the words, whole", () => {
  it("dates", () => {
    expect(inSeasonDates("2026-10-15", "2026-11-30")).toBe("Oct 15–Nov 30");
    expect(inSeasonDates("2025-09-16", "2026-01-31")).toBe("Sep 16, 2025–Jan 31, 2026");
    expect(inSeasonDates("2026-04-01", null)).toBe("since Apr 1, 2026");
    // (T1673) a change of one day names the day once
    expect(inSeasonDates("2026-10-15", "2026-10-15")).toBe("Oct 15");
    expect(inSeasonDates(null, null)).toBeNull();
  });
  it("the banner line, as the owner wrote it", () => {
    const b = inSeasonBanner({ id: "is-a", region: "8", water: "Okanagan River", from: "2026-10-15",
      to: "2026-11-30", text: "No fishing July 30 to September 15.", dated: false, phase: "in force" as const, source: SRC, waters: null }, { where: null });
    expect(b.line).toBe("In-season change (Oct 15–Nov 30): No fishing July 30 to September 15. — B.C. in-season changes ↗");
    expect([b.url, b.where, b.note]).toEqual([SRC, null, "Shown as posted; the answers on this page do not include it yet."]);
    // (T518) a change on part of the page says where, in its own ends
    const p = inSeasonBanner({ id: "x", region: "8", water: "W", from: null, to: null, text: "T", dated: false, phase: "in force" as const, source: SRC, waters: null },
      { where: "From Hell's Gate to Spuzzum Creek confluence" });
    expect([p.where, p.line]).toEqual(["Where: From Hell's Gate to Spuzzum Creek confluence",
      "In-season change: T Where: From Hell's Gate to Spuzzum Creek confluence. — B.C. in-season changes ↗"]);
  });
  it("(T694) an unread notice's mark leads its line", () => {
    const b = inSeasonBanner({ id: "is-a", region: "8", water: "Okanagan River", from: "2026-10-15",
      to: "2026-11-30", text: "No fishing.", dated: false, phase: "in force" as const, source: SRC, waters: null }, { where: null }, "updated");
    expect([b.mark, b.line]).toEqual(["Updated", "Updated · In-season change (Oct 15–Nov 30): No fishing. — B.C. in-season changes ↗"]);
  });
});

describe("in-season: ONE file, any release (T673, owner 2026-11-13)", () => {
  // the same links, read on two releases of one water: R1 (the one the range was resolved on: stream 7 cut at 100, 200,
  // 300 — `WATER`) and R0, an older one whose boundaries sit elsewhere (cut at 50, 150, 250, 350: no boundary at 100 or
  // 300), and a lake piece in each
  const links = parseInSeasonLinks({ format: INSEASON_LINKS_FORMAT,
    notices: { "is-a": { waters: { "gnis:7551": { runs: [[7, 100, 300]], ends: [["a", "b"]] },
                                   "gnis:9": { all: true } } } } })!;
  const R0: InSeasonSection[] = [[21, 0, 50], [22, 50, 150], [23, 150, 250], [24, 250, 350], [25, 350, 400]]
    .map(([sid, from, to]): InSeasonSection => ({ sid: sid!, line: { blk: 7, from: from!, to: to! } }))
    .concat([{ sid: 29, line: null }]);
  const [c] = joinInSeason(feed([row({ id: "is-a" })]), links, "2026-10-29").matched;
  it("on the release it was resolved on: exactly its sections, with its \"Where\"", () => {
    expect(inSeasonCover(c!, "gnis:7551", WATER, null, TABLE))
      .toEqual({ sections: [2, 3], where: "From A to B", failure: null, whereFailure: null });
  });
  it("on an older release whose boundaries moved: every section the stretch touches — the two it reaches only partly into too — and its \"Where\"", () => {
    expect(inSeasonCover(c!, "gnis:7551", R0, null, TABLE))
      .toEqual({ sections: [22, 23, 24], where: "From A to B", failure: null, whereFailure: null });
    // a page holding only a partly-touched section shows it there, never drops it
    expect(inSeasonCover(c!, "gnis:7551", R0, new Set([24, 25]), TABLE))
      .toEqual({ sections: [24], where: "From A to B", failure: null, whereFailure: null });
    expect(inSeasonCover(c!, "gnis:7551", R0, new Set([21, 25, 29]), TABLE)).toBeNull();
  });
  it("a whole water holds on both", () => {
    for (const w of [WATER, R0])
      expect(inSeasonCover(c!, "gnis:9", w, null, TABLE)).toEqual({ sections: null, where: null, failure: null, whereFailure: null });
  });
});

describe("inSeasonSummary (T472)", () => {
  const b = (from: string | null) => inSeasonBanner({ id: "x", region: "2", water: "Fraser River", from, to: null, text: "t", dated: false, phase: "in force" as const, source: "u", waters: null }, { where: null });
  it("none: null; one: its head, no see stub (T1513); several: the count", () => {
    expect(inSeasonSummary([])).toBeNull();
    expect(inSeasonSummary([b("2025-05-16")])).toBe("In-season change (since May 16, 2025)");
    expect(inSeasonSummary([b(null), b(null)])).toBe("2 in-season changes");
  });
  it("(T694) unread marks: one says its mark first; several count them", () => {
    const m = (mark: "new" | "updated" | null) => inSeasonBanner({ id: "x", region: "2", water: "Fraser River", from: "2025-05-16", to: null, text: "t", dated: false, phase: "in force" as const, source: "u", waters: null }, { where: null }, mark);
    expect(inSeasonSummary([m("new")])).toBe("New · In-season change (since May 16, 2025)");
    expect(inSeasonSummary([m("new"), m("updated"), m(null)])).toBe("3 in-season changes (1 new, 1 updated)");
    expect(inSeasonSummary([m("updated"), m("updated")])).toBe("2 in-season changes (2 updated)");
  });
});

describe("in-season: waters this release does not hold (T693)", () => {
  const f = feed([row({ id: "is-a" }), row({ id: "is-b" }), row({ id: "is-c" })]);
  const l = parseInSeasonLinks({ format: INSEASON_LINKS_FORMAT, notices: {
    "is-a": { waters: { "gnis:gone": { all: true } } },
    "is-b": { waters: { "gnis:gone": { all: true }, "gnis:here": { all: true } } },
    "is-c": { waters: { "gnis:here": { all: true } } } } });
  it("every water absent: not matched (the bell takes it); a held one keeps it matched; none absent: as before", () => {
    const j = joinInSeason(f, l, "2026-10-28", new Set(["gnis:gone"]));
    expect([j.matched.map((c) => c.id), j.unmatched.map((c) => [c.id, c.waters])]).toEqual([["is-b", "is-c"], [["is-a", null]]]);
    expect(joinInSeason(f, l, "2026-10-28").matched.map((c) => c.id)).toEqual(["is-a", "is-b", "is-c"]);
    expect(joinInSeason(f, l, "2026-10-28", new Set()).unmatched).toEqual([]);
  });
  it("names the absent waters of a change, sorted", () => {
    const [, b] = joinInSeason(f, l, "2026-10-28").matched;
    expect(inSeasonAbsentWaters(b!, new Set(["gnis:gone", "gnis:x"]))).toEqual(["gnis:gone"]);
  });
});


describe("inSeasonOtherDay (T1967)", () => {
  it.each([
    ["2026-07-30", "2026-09-15", "2026-09-19", "This notice is for July 30 to September 15"],
    ["2026-07-30", "2026-09-15", "2027-07-01", "This notice is for July 30, 2026 to September 15, 2026"],
    ["2026-11-01", "2027-03-31", "2027-05-01", "This notice is for November 1, 2026 to March 31, 2027"],
    ["2026-07-30", "2026-07-30", "2026-09-19", "This notice is for July 30"],
    ["2026-07-30", null, "2026-07-01", "This notice is for July 30 and later"],
    [null, "2026-09-15", "2026-09-19", "This notice is for the days until September 15"],
    [null, null, "2026-09-19", null],
  ] as const)("%s to %s, on %s", (from, to, day, want) => expect(inSeasonOtherDay({ from, to }, day)).toBe(want));
});

describe("inSeasonGap (T1960)", () => {
  const feed = (n: number) => ({ rows: Array.from({ length: n }, (_, i) => ({ id: `r${i}` })) }) as unknown as InSeasonFeed;
  const links = { format: INSEASON_LINKS_FORMAT, notices: {} };
  const placed = { feed: feed(1), links }, unplaced = { feed: feed(1), links: null };
  it.each([
    ["not asked (no feed in this app)", { data: null }, null],
    ["asked, nothing saved", { data: null, pending: true }, "loading"],
    ["asked, the saved changes stand", { data: placed, pending: true }, null],
    ["asked, the saved changes have no waters", { data: unplaced, pending: true }, "loading"],
    ["it ended with nothing", { data: null, pending: false }, "missing"],
    ["it ended with changes nobody can place", { data: unplaced, pending: false }, "missing"],
    ["it ended with a feed this app cannot read, the bell's to say", { data: null, pending: false, failure: "x" }, null],
    ["it ended well", { data: placed, pending: false }, null],
  ] as const)("%s", (_what, now, want) => expect(inSeasonGap(now)).toBe(want));
});

describe("the saved changes are old (T2095)", () => {
  const NOW = Date.parse("2026-12-28T20:00:00Z"), LIMIT = 30 * 3_600_000, ago = (ms: number) => new Date(NOW - ms).toISOString();
  const at = (fetchedAt: string, links: unknown = { format: INSEASON_LINKS_FORMAT, notices: {} }, pending = false) =>
    ({ data: { feed: { fetchedAt, rows: [{ id: "r" }] } as unknown as InSeasonFeed, links: links as never }, pending });
  it("past 30 hours, DFO's own limit: when they were read; up to it, with none saved, or with changes nobody can place: nothing", () => {
    expect(STALE_AFTER.inseason.ms).toBe(STALE_AFTER.dfo.ms);
    const old = ago(LIMIT + 60_000);
    expect([at(old), at(old, undefined, true), at(ago(LIMIT)), at(ago(0)), { data: null, pending: false }, at(old, null)].map((d) => inSeasonOldAt(d, NOW)))
      .toEqual([old, old, null, null, null, null]);
  });
  it("the words, whole, by B.C.'s day: alone, with DFO's closures of the same day, and of another day", () => {
    const read = "2026-12-15T05:00:00Z", note = "This page may miss a change or a closure. The app will check again soon.";   // 9 PM on Dec 14 in B.C.
    expect([inSeasonOldPage(read, null), inSeasonOldPage(read, "2026-12-14T20:00:00Z"), inSeasonOldPage(read, "2026-12-12T20:00:00Z")]).toEqual([
      { head: "In-season changes last checked Dec 14", note },
      { head: "In-season changes and DFO closures last checked Dec 14", note },
      { head: "In-season changes last checked Dec 14. DFO closures last checked Dec 12.", note }]);
  });
});

describe("inSeasonUnplaced (T1658)", () => {
  const feed = (rows: number) => ({ format: "inseason-feed/1" as const, fetchedAt: "x", source: "s", removed: [],
                                    rows: Array.from({ length: rows }, (_, i) => ({ id: `is-${i}` })) as never });
  it("changes with no links; not when the links came, when there is no change, or before the first answer", () => {
    expect([inSeasonUnplaced({ feed: feed(1), links: null }), inSeasonUnplaced({ feed: feed(1), links: { format: INSEASON_LINKS_FORMAT, notices: {} } }),
            inSeasonUnplaced({ feed: feed(0), links: null }), inSeasonUnplaced(null)]).toEqual([true, false, false, false]);
  });
});
