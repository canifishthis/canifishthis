/**
 * (T672 W4, owner 2026-11-12) the meta description names EVERY region a water runs through.
 * (T1042) and it holds the page's own facts: page-specific, in range, no day word, no licence words.
 */
import { describe, expect, it } from "vitest";
import { SEARCH_RESULT_WORDS } from "@app/core";
import { type AccessOf, accessOfWater, descriptionHasFacts, descriptionOf, descriptionProblem, factsOf, FACTLESS_TAIL, openWindows, waterRegions } from "./html";
import { shareSvg } from "./site";
import type { Item, PartModel, Section, WaterModel } from "./model";

const m = (regions: number[], focus: string | null = null, parts: PartModel[] = []) => ({ name: "Fraser River", regions, region: regions[0] ?? 0, focus, parts }) as unknown as WaterModel;
const it_ = (text: string, o: Partial<Item> = {}): Item => ({ text, book: [], ...o });
type Run = { bits: number | null; days: number };
/** a part with a year strip: runs of (bits, days); closed = bit 1 */
const part = (sections: Section[], runs: Run[] | null = [{ bits: 0, days: 365 }], marks: PartModel["marks"] = []): PartModel => ({
  partIx: 0, akey: 0, regions: [], label: "x", closedBy: null, opener: null, someClosed: false, hoursClosed: false, adultsClosed: null, status: "open", today: "", sections, marks, yearBits: runs,
  year: runs ? runs.map((r) => ({ closed: r.bits === null ? null : (r.bits & 1) === 1, days: r.days })) : null });
const boats = (t: string): Section => ({ title: "Boats", items: [it_(t)] });
const licence: Section = { title: "Licence", items: [it_("If you are a resident of B.C. and disabled: You may qualify for a basic freshwater angling licence at the reduced fee of $1.14.")] };
const dayRows: Section = { title: "Other fish", items: [it_("Kokanee · release"), it_("Whitefish · 15 a day")] };
const gear: Section = { title: "Gear", items: [it_("Hooks: One fly")] };

describe("descriptionOf regions", () => {
  it("a multi-region water names all of them, ascending, once each", () => {
    expect(waterRegions(m([7, 2, 5, 3, 2], "2"))).toBe("Regions 2, 3, 5, 7");
    expect(descriptionOf(m([2, 3, 5, 7], "2"), "Fraser River", "Quesnel")).toContain("(near Quesnel, Regions 2, 3, 5, 7)");
  });
  it("a one-region water keeps its own code", () => {
    expect(waterRegions(m([7], "7a"))).toBe("Region 7A");
    expect(descriptionOf(m([7], "7a"))).toContain("(Region 7A)");
  });
  it("(T1837) the shared picture names every region, as the description does", () => {
    const foot = (x: ReturnType<typeof m>) => / y="560"[^>]*>([^<]*)</.exec(shareSvg({ ...x, name: "Shuswap River" }, { name: "CanIFishThis", origin: "https://canifishthis.ca" }))![1];
    expect([foot(m([3, 8], "3")), foot(m([7], "7a"))]).toEqual(["CanIFishThis · Regions 3, 8 · canifishthis.ca", "CanIFishThis · Region 7A · canifishthis.ca"]);
  });
  it("a one-region water without a focus says the hub's number", () => expect(waterRegions(m([4]))).toBe("Region 4"));
});

describe("openWindows (T1042)", () => {
  const w = (...r: [number | null, number][]) => openWindows(part([], r.map(([bits, days]) => ({ bits, days }))).year);
  it("reads the strip's open runs as calendar windows, the new year's two ends joined", () => {
    expect(w([0, 120], [1, 61], [0, 184])).toEqual(["Jul 1–Apr 30"]);
    expect(w([1, 151], [0, 44], [1, 48], [0, 91], [1, 31])).toEqual(["Jun 1–Jul 14", "Sep 1–Nov 30"]);
    expect(w([0, 365])).toEqual(["all year"]);
    expect(w([1, 365])).toEqual([]);
  });
  it("a run the strip does not know, or no strip, gives no windows", () => {
    expect(w([0, 100], [null, 265])).toBeNull();
    expect(openWindows(null)).toBeNull();
  });
});

describe("(T1704) a water whose every part is tidal", () => {
  const tidal = { ...part([boats("No powered boats")], null), status: "tidal" as const };
  it("says the federal tidal rules apply, never the B.C. synopsis; a river tidal only at its mouth keeps its own facts", () => {
    expect(descriptionOf(m([1], "1", [tidal, tidal]), "Nitinat Lake", "Malachan"))
      .toBe("Nitinat Lake fishing regulations, B.C. (near Malachan, Region 1): Tidal water: the federal (DFO) tidal fishing rules apply.");
    expect(descriptionHasFacts(m([1], "1", [tidal]))).toBe(true);
    expect(factsOf(m([1], "1", [tidal, part([boats("No powered boats")])]))).toEqual(["No powered boats"]);
  });
});

describe("descriptionOf facts (T1042, owner 2026-11-23: season windows)", () => {
  const A = m([2], "2", [part([boats("No powered boats on parts"), dayRows, gear, licence], [{ bits: 0, days: 120 }, { bits: 1, days: 61 }, { bits: 0, days: 184 }])]);
  const B = m([2], "2", [part([licence], [{ bits: 1, days: 151 }, { bits: 0, days: 214 }])]);
  it("is page-specific: two waters in the same place with different seasons read differently", () => {
    expect(descriptionOf(A)).not.toBe(descriptionOf(B));
    expect(descriptionOf(A)).toBe("Fraser River fishing regulations, B.C. (Region 2): Open Jul 1–Apr 30; No powered boats on parts. See in-season changes in the app.");
    expect(descriptionOf(B)).toContain("Open Jun 1–Dec 31");
  });
  it("holds only what is true on every day: never a day's Other fish rows or Hooks line, never the licence", () => {
    const d = descriptionOf(A);
    expect(d).not.toMatch(/Kokanee|Whitefish|Hooks|One fly|licence|\$1\.14|today|Oct 27/i);
    expect(factsOf(A)).toEqual(["Open Jul 1–Apr 30", "No powered boats on parts"]);
  });
  it("is in range: at most 155 characters; a long name drops 'fishing regulations' before a fact, and a fact that does not fit is left out whole", () => {
    expect(descriptionOf(A).length).toBeLessThanOrEqual(155);
    const long = m([2], "2", [part([boats("x".repeat(200))], [{ bits: 0, days: 365 }])]);
    expect(descriptionOf(long)).toBe("Fraser River fishing regulations, B.C. (Region 2): Open all year. See in-season changes in the app.");
    const name = "A".repeat(110);   // "<name> fishing regulations, B.C. (Region 2): Open all year." is 164 characters, without "fishing regulations" 144
    expect(descriptionOf(long, name)).toBe(`${name}, B.C. (Region 2): Open all year.`);
  });
  it("on a water in parts, only what every part says", () => {
    const two = m([2], "2", [part([boats("No powered boats")], [{ bits: 0, days: 365 }]), part([boats("No powered boats")], [{ bits: 0, days: 100 }, { bits: 1, days: 265 }])]);
    expect(factsOf(two)).toEqual(["No powered boats"]);
    const same = m([2], "2", [part([boats("No powered boats")]), part([boats("Speed limit 20 km/h")])]);
    expect(factsOf(same)).toEqual(["Open all year"]);
  });
  it("a mark goes in only when it holds on EVERY open day (the strip's bit on every open run)", () => {
    const fly = [{ bit: 4, label: "fly fishing only" }, { bit: 16, label: "bait ban" }];
    const all = m([2], "2", [part([], [{ bits: 4, days: 200 }, { bits: 1, days: 65 }, { bits: 4 | 16, days: 100 }], fly)]);
    expect(factsOf(all)).toContain("fly fishing only");
    expect(factsOf(all)).not.toContain("bait ban");   // only on part of the open year
    const some = m([2], "2", [part([], [{ bits: 4, days: 200 }, { bits: 0, days: 165 }], fly)]);
    expect(factsOf(some)).not.toContain("fly fishing only");
  });
  it("a page with no fact says so in whole words, never cut, and the build counts it", () => {
    const none = m([2], "2", [part([licence], null)]);
    expect(factsOf(none)).toEqual([]);
    expect(descriptionHasFacts(none)).toBe(false);
    expect(descriptionOf(none)).toBe(`Fraser River fishing regulations, B.C. (Region 2): ${FACTLESS_TAIL}`);
    const d = descriptionOf(none, "B".repeat(70));
    expect(d.length).toBeLessThanOrEqual(155);
    expect(d).toMatch(/from the B\.C\. synopsis\.$/);   // a longer name takes the shorter whole sentence, not a cut one
    expect(descriptionHasFacts(A)).toBe(true);
  });
});

describe("(T1811, owner 2026-12-22) the text for search engines says who may not fish, and that the app holds the changes", () => {
  const year = (closed: boolean): Run[] => [{ bits: closed ? 1 : 0, days: 365 }];
  const p = (partIx: number, closed: boolean, closedBy: string | null = null): PartModel => ({ ...part([boats("No powered boats")], year(closed)), partIx, closedBy });
  const barred = () => ({ tag: "No public access", all: true }), WATER = "Greater Vancouver Water District";
  const say = (parts: PartModel[], access: AccessOf = () => null) => descriptionOf(m([2], "2", parts), "Coquitlam Lake", null, null, access);
  const HEAD = "Coquitlam Lake fishing regulations, B.C. (Region 2): ";

  it("the words, whole", () => {
    expect([SEARCH_RESULT_WORDS.closed(null), SEARCH_RESULT_WORDS.closed("City of Surrey"), SEARCH_RESULT_WORDS.inSeason, SEARCH_RESULT_WORDS.someBarred])
      .toEqual(["Closed all year", "Closed all year by the City of Surrey", "See in-season changes in the app.", "Some parts have no public access."]);
  });
  it("on land nobody may enter: that first, and never Open nor how to fish it", () => {
    expect(say([p(0, false)], barred)).toBe(`${HEAD}No public access.`);
    expect(say([p(0, true, WATER)], barred)).toBe(`${HEAD}No public access; Closed all year by the Greater Vancouver Water District.`);
  });
  it("a bylaw's closure names who closed it; two authorities, or the synopsis on one part, name none", () => {
    expect(say([p(0, true, "City of Surrey")])).toBe(`${HEAD}Closed all year by the City of Surrey; No powered boats. See in-season changes in the app.`);
    expect(say([p(0, true, "City of Surrey"), p(1, true, "City of Delta")])).toBe(`${HEAD}Closed all year; No powered boats. See in-season changes in the app.`);
    expect(say([p(0, true, "City of Surrey"), p(1, true)])).toBe(`${HEAD}Closed all year; No powered boats. See in-season changes in the app.`);
  });
  it("the changes line comes after the days, before a fact it leaves no room for, and is whole or not there", () => {
    expect(say([p(0, false)])).toBe(`${HEAD}Open all year; No powered boats. See in-season changes in the app.`);
    const long = m([2], "2", [part([boats("x".repeat(60))], year(false))]);
    expect(descriptionOf(long)).toBe("Fraser River fishing regulations, B.C. (Region 2): Open all year. See in-season changes in the app.");
    const d = descriptionOf(long, "A".repeat(115));
    expect(d).toBe(`${"A".repeat(115)}, B.C. (Region 2): Open all year.`);
    expect(d.length).toBeLessThanOrEqual(155);
    // no days said (the parts differ): the line stands on nothing, and is left out
    expect(say([p(0, false), p(1, true)])).toBe(`${HEAD}No powered boats.`);
  });
  it("a part is all, partly or hardly on such land, by the share in the release's own sentence; a release without the file knows none", () => {
    const none = { tier: "no_access", tag: "No public access", warn: true, areas: [] }, permit = { tier: "permit", tag: "Permit needed", warn: false, areas: [] };
    const rest = "is on land the public may not enter. A fishing licence does not change this.";
    const frames = [{ tags: [], text: "" }, { tags: [none], text: `All of this part ${rest}` }, { tags: [none], text: `Under 1% of this water ${rest}` },
      { tags: [none], text: `About 99% of this water ${rest}` }, { tags: [permit], text: "All of this part is on land where you need a permit." },
      { tags: [none, permit], text: `About 4% of this part ${rest} All of this part is on land where you need a permit.` }];
    const at = accessOfWater({ part: (_ord: number, ix: readonly number[]) => frames[ix[0]!]! } as never, 7);
    expect(frames.map((_, ix) => at(ix))).toEqual([null, barred(), null, { ...barred(), all: false }, null, { ...barred(), all: false }]);
    expect(accessOfWater(null, 7)(1)).toBeNull();
  });
  it("(T1812) on some of the water only: said after the days, kept when a long name drops the rest, and asked of every page", () => {
    const some: AccessOf = (ix) => (ix === 1 ? barred() : null), two = [p(0, false), p(1, false)], w = m([2], "2", two), name = "A".repeat(98);
    expect(say(two, some)).toBe(`${HEAD}Open all year; No powered boats. Some parts have no public access. See in-season changes in the app.`);
    expect(say([p(0, false)], () => ({ ...barred(), all: false }))).toBe(`${HEAD}Open all year; No powered boats. Some parts have no public access. See in-season changes in the app.`);
    expect(say([{ ...p(0, false), sections: [] }, p(1, true)], some)).toBe(`${HEAD}Some parts have no public access.`);
    // one part closed all year, the other all closed land: nobody may fish it, and that is said first
    const seymour = [{ ...p(0, true), sections: [] }, p(1, false)];
    expect(say(seymour, some)).toBe(`${HEAD}Closed all year. Some parts have no public access.`);
    expect(descriptionProblem(m([2], "2", seymour), some, `${HEAD}Some parts have no public access.`)).toBe(`does not say Closed all year first: ${HEAD}Some parts have no public access.`);
    expect(descriptionOf(w, name, null, null, some)).toBe(`${name}, B.C. (Region 2): Some parts have no public access.`);
    expect(descriptionProblem(w, some, `${HEAD}Open all year.`)).toBe(`does not say Some parts have no public access. ${HEAD}Open all year.`);
  });
  it("a long name drops who closed the water, never that it is closed", () => {
    const shut = m([2], "2", [p(0, true, WATER)]), name = "A".repeat(98);
    expect(descriptionOf(shut, name)).toBe(`${name} fishing regulations, B.C. (Region 2): Closed all year.`);
    expect(descriptionProblem(shut, () => null, `${name} (Region 2): No powered boats.`)).toBe(`does not say Closed all year first: ${name} (Region 2): No powered boats.`);
    expect(descriptionProblem(shut, () => null, descriptionOf(shut, name))).toBeNull();
  });
  it("a build stops on a text that says Open where nobody may fish, or that leaves the land out; a name holding Open is no fault", () => {
    const one = m([2], "2", [p(0, false), p(1, true)]), first = (ix: number) => (ix === 0 ? barred() : null);
    expect(descriptionProblem(one, first, `${HEAD}Open all year.`)).toBe(`says Open of a water nobody may fish: ${HEAD}Open all year.`);
    expect(descriptionProblem(one, first, "Open Creek (Region 2): Closed all year. Some parts have no public access.")).toBeNull();
    expect(descriptionProblem(one, barred, `${HEAD}No powered boats.`)).toBe(`does not say No public access first: ${HEAD}No powered boats.`);
    for (const a of [first, barred, () => null]) expect(descriptionProblem(one, a, descriptionOf(one, "Open Creek", null, null, a))).toBeNull();
  });
});

describe("(T1985, owner 2026-12-25) a water closed to most adults says so first", () => {
  type Shut = NonNullable<PartModel["adultsClosed"]>;
  const ALL: Shut = [{ closed: true, days: 365 }], APR_SEP: Shut = [{ closed: false, days: 90 }, { closed: true, days: 183 }, { closed: false, days: 92 }];
  const p = (adultsClosed: PartModel["adultsClosed"], runs: Run[] = [{ bits: 0, days: 365 }], sections: Section[] = []): PartModel => ({ ...part(sections, runs), adultsClosed });
  const lake = (...parts: PartModel[]) => m([4], "4", parts), HEAD = "Idlewild Lake fishing regulations, B.C. (Region 4): ", APP = "See in-season changes in the app.";
  const say = (...parts: PartModel[]) => descriptionOf(lake(...parts), "Idlewild Lake");

  it("the words, whole", () => {
    expect([SEARCH_RESULT_WORDS.closedToAdults(null), SEARCH_RESULT_WORDS.closedToAdults(["Apr 1–Sep 30"])])
      .toEqual(["Closed to most anglers 16 and over", "Closed to most anglers 16 and over Apr 1–Sep 30"]);
  });
  it("all year: never Open, whatever days the water is open to the others", () => {
    expect(say(p(ALL))).toBe(`${HEAD}Closed to most anglers 16 and over. ${APP}`);
    expect(say(p(ALL, [{ bits: 0, days: 90 }, { bits: 1, days: 91 }, { bits: 0, days: 184 }], [boats("No powered boats")])))
      .toBe(`${HEAD}Closed to most anglers 16 and over; No powered boats. ${APP}`);
  });
  it("part of the year: its dates, then only the days open to every angler", () => {
    expect(say(p(APR_SEP))).toBe(`${HEAD}Closed to most anglers 16 and over Apr 1–Sep 30; Open Oct 1–Mar 31. ${APP}`);
    // the water itself is closed Jan 1–Jun 30
    expect(say(p(APR_SEP, [{ bits: 1, days: 181 }, { bits: 0, days: 184 }]))).toBe(`${HEAD}Closed to most anglers 16 and over Apr 1–Sep 30; Open Oct 1–Dec 31. ${APP}`);
  });
  it("one part only, or on other days in another part: no days are said", () => {
    for (const other of [p(null), p(APR_SEP)]) expect(factsOf(lake(p(ALL, undefined, [boats("No powered boats")]), { ...other, sections: [boats("No powered boats")] }))).toEqual(["No powered boats"]);
  });
  it("a water closed to everybody says that, not this", () => {
    expect(say(p(ALL, [{ bits: 1, days: 365 }]))).toBe(`${HEAD}Closed all year. ${APP}`);
    expect(factsOf(lake(p(APR_SEP, [{ bits: 0, days: 90 }, { bits: 1, days: 183 }, { bits: 0, days: 92 }])))).toEqual(["Open Oct 1–Mar 31"]);
  });
  it("a build stops on a text that does not say it first", () => {
    const w = lake(p(APR_SEP)), none: AccessOf = () => null;
    expect(descriptionProblem(w, none, `${HEAD}Open all year.`)).toBe(`says Open all year of a water closed to most adults: ${HEAD}Open all year.`);
    expect(descriptionProblem(w, none, `${HEAD}No powered boats.`)).toBe(`does not say Closed to most anglers 16 and over Apr 1–Sep 30 first: ${HEAD}No powered boats.`);
    expect(descriptionProblem(w, none, descriptionOf(w, "Idlewild Lake"))).toBeNull();
    const all = `${HEAD}Closed to most anglers 16 and over; Open all year.`;
    expect(descriptionProblem(lake(p(ALL)), none, all)).toBe(`says Open all year of a water closed to most adults: ${all}`);
    expect(descriptionProblem(lake(p(ALL), p(null)), none, `${HEAD}Open all year.`)).toBe(`says Open all year of a water closed to most adults: ${HEAD}Open all year.`);
  });
});

describe("(T1988, owner 2026-12-25) a closed part, and a closure Parks Canada may lift", () => {
  const PARKS = "Closed unless opened by Parks Canada", APP = "See in-season changes in the app.";
  const some = (runs?: Run[], sections: Section[] = []): PartModel => ({ ...part(sections, runs), someClosed: true });
  const shut = (opener: string | null): PartModel => ({ ...part([], [{ bits: 1, days: 365 }]), opener });
  const lake = (...parts: PartModel[]) => m([4], "4", parts), HEAD = "Dinosaur Lake fishing regulations, B.C. (Region 4): ";
  const say = (...parts: PartModel[]) => descriptionOf(lake(...parts), "Dinosaur Lake"), none: AccessOf = () => null;

  it("the words, whole", () => { expect(SEARCH_RESULT_WORDS.someClosed).toBe("Some parts are closed."); });
  it("after the open days: some parts are closed", () => {
    expect(say(some())).toBe(`${HEAD}Open all year. Some parts are closed. ${APP}`);
    expect(say(some([{ bits: 1, days: 181 }, { bits: 0, days: 184 }]))).toBe(`${HEAD}Open Jul 1–Dec 31. Some parts are closed. ${APP}`);
    expect(say(part([]), some())).toBe(`${HEAD}Open all year. Some parts are closed. ${APP}`);
  });
  it("beside land the public may not enter, both are said", () => {
    const first: AccessOf = (ix) => (ix === 0 ? { tag: "No public access", all: false } : null);
    expect(descriptionOf(lake(some()), "Dinosaur Lake", null, null, first))
      .toBe(`Dinosaur Lake, B.C. (Region 4): Open all year. Some parts have no public access. Some parts are closed. ${APP}`);
  });
  it("(T2118) after the open days: closed at some hours; a build whose text leaves it out stops", () => {
    const night = (p: PartModel): PartModel => ({ ...p, hoursClosed: true }), w = lake(night(part([])));
    expect(SEARCH_RESULT_WORDS.hoursClosed).toBe("Closed at some hours.");
    expect(say(night(part([])))).toBe(`${HEAD}Open all year. Closed at some hours. ${APP}`);
    expect(say(night(some()))).toBe(`${HEAD}Open all year. Some parts are closed. Closed at some hours. ${APP}`);
    expect(say(night(part([], [{ bits: 1, days: 365 }])))).toBe(`${HEAD}Closed all year. ${APP}`);
    expect([descriptionProblem(w, none, `${HEAD}Open all year.`), descriptionProblem(w, none, descriptionOf(w, "Dinosaur Lake"))])
      .toEqual([`does not say Closed at some hours. ${HEAD}Open all year.`, null]);
  });
  // MUTATION: the open days written without the warnings when nothing holds them all -> the build stops on a long name
  it("(T2118) any name of up to 80 letters: a text the build takes, and the land nobody may enter always said", () => {
    const first: AccessOf = (ix) => (ix === 0 ? { tag: "No public access", all: false } : null);
    const w = lake({ ...some(), hoursClosed: true });
    for (const access of [none, first]) for (let n = 1; n <= 80; n++) {
      const d = descriptionOf(w, "x".repeat(n), "Harrison Hot Springs", null, access);
      expect([descriptionProblem(w, access, d), d.length <= 155], d).toEqual([null, true]);
    }
  });
  it("a water closed all year, or with no days said, does not add it", () => {
    expect(say(some([{ bits: 1, days: 365 }]))).toBe(`${HEAD}Closed all year. ${APP}`);
    expect(say(some(), some([{ bits: 1, days: 181 }, { bits: 0, days: 184 }]))).not.toContain("Some parts are closed");
  });
  it("a national park's water says who may open it; when only one part has that closure, it is closed all year", () => {
    expect(say(shut(PARKS))).toBe(`${HEAD}${PARKS}. ${APP}`);
    expect(say(shut(PARKS), shut(null))).toBe(`${HEAD}Closed all year. ${APP}`);
  });
  it("a build stops on a text that leaves either out", () => {
    expect(descriptionProblem(lake(some()), none, `${HEAD}Open all year.`)).toBe(`does not say Some parts are closed. ${HEAD}Open all year.`);
    expect(descriptionProblem(lake(shut(PARKS)), none, `${HEAD}Closed all year.`)).toBe(`does not say ${PARKS} first: ${HEAD}Closed all year.`);
    for (const w of [lake(some()), lake(shut(PARKS)), lake(shut(PARKS), shut(null))]) expect(descriptionProblem(w, none, descriptionOf(w, "Dinosaur Lake"))).toBeNull();
  });
});
