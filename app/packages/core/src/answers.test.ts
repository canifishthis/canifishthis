/**
 * (T1793) A water's two answers from its stretches' (`waterAnswers`), on invented waters: what a search row's dots say where stretches differ,
 * in tidal water, in no-access land and beside a one-bank place. That every other place says the same: tools/both-answers.test.ts.
 */
import { describe, expect, it } from "vitest";
import { partAnswers, partSays, sectionAnswers, waterAnswers } from "./answers";
import type { SalmonFacts } from "./salmon";
import type { StatusIndex } from "./statusIndex";

const JUL = new Date(2026, 6, 15, 12), OCT = new Date(2026, 9, 15, 12);
/** a stretch is 10 × its book profile + its salmon chain; +100 is in no-access land, +200 has a one-bank place open to salmon */
const OWN = 0, CLOSED = 1, TIDAL = 2, SHUT = 1, OPEN = 2, NO_ACCESS = 100, BANK = 200;
const at = (book: number, chain: number, more = 0) => 10 * book + chain + more;
type Code = ReturnType<StatusIndex["codeOn"]>;
const CODES: readonly Code[] = ["own", "closed", "tidal"];
const profileOf = (s: number) => Math.floor((s % 100) / 10);
const book = (roll: Code): StatusIndex => ({
  handles: "0".repeat(16), reachDigest: "0".repeat(16), sections: 300, waters: 1, profiles: 3, profileOf,
  profileCodeOn: (p: number) => CODES[p]!, codeOn: (s: number) => CODES[profileOf(s)]!, waterCodeOn: () => roll,
  access: { mostly: (s: number) => s >= NO_ACCESS && s < BANK },
}) as unknown as StatusIndex;
/** chain 0 is closed to salmon alone, 1 to all fishing in July, 2 is open; the bank place (chain 2) is on every stretch from 200 */
const facts = {
  handles: "0".repeat(16), chains: 3, chainOf: (s: number) => s % 10,
  payload: {
    p: { bank: { side: "north", bk: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [BANK + i, 0])) } }, unmapped: [{ chain: 2 }],
    verdicts: [{ s: "closed", t: "" }, { s: "closed", t: "", f: 1 }],
    chains: [{ sp: [[0, 0]], m: [0, 3] }, { sp: [[0, 0, 183, 1, 214, 0]], m: [0, 3] }, { l: ["bank"], sp: [[0, 0]], m: [0, 1] }],
  },
} as unknown as SalmonFacts;
const says = (roll: Code, sections: number[], on = JUL) => {
  const a = waterAnswers(book(roll), "gnis:1", sections, facts, on);
  return [a.gameFish, a.salmon.join(" and ")];
};

describe("a water's two answers", () => {
  it("game fish and salmon follow their own rules: closed to salmon alone leaves game fish open", () => {
    expect([says("own", [at(OWN, 0)]), says("own", [at(OWN, OPEN)]), says("closed", [at(CLOSED, 0)])])
      .toEqual([["own", "closed"], ["own", "open"], ["closed", "closed"]]);
  });

  // MUTATION: `every` -> `some`: the half-open river says "closed"
  it("DFO's closure of all fishing closes the water only when each stretch is closed, by it or by the book", () => {
    expect([says("own", [at(OWN, SHUT)]), says("own", [at(OWN, SHUT)], OCT), says("own", [at(OWN, SHUT), at(CLOSED, 0)]), says("own", [at(OWN, SHUT), at(OWN, 0)])])
      .toEqual([["closed", "closed"], ["own", "closed"], ["closed", "closed"], ["own", "closed"]]);
  });

  // MUTATION: no `decide` filter: the tidal end or the no-access stretch keeps a closed river "own"
  it("a tidal end or a no-access stretch DFO leaves alone does not keep the row open; one DFO shuts in no-access land counts", () => {
    expect([says("own", [at(OWN, SHUT), at(TIDAL, SHUT)]), says("own", [at(OWN, SHUT), at(OWN, 0, NO_ACCESS)]), says("own", [at(OWN, SHUT, NO_ACCESS)])])
      .toEqual([["closed", "closed"], ["closed", "closed"], ["closed", "closed"]]);
  });

  it("tidal water has neither answer, on a day DFO closes all fishing there too", () => {
    expect(says("tidal", [at(TIDAL, SHUT)])).toEqual([null, ""]);
    expect(sectionAnswers(book("tidal"), facts, at(TIDAL, SHUT), JUL)).toEqual({ gameFish: null, book: null, byDfo: false, salmon: [] });
  });

  // MUTATION: the filter where the book gives the water no answer: the no-access stretch is left out and the row says "closed"
  it("a water the book gives no answer for is closed only when every stretch is", () => {
    expect([says("tidal", [at(OWN, SHUT), at(OWN, 0, NO_ACCESS)]), says("tidal", [at(OWN, SHUT)])]).toEqual([[null, "closed"], ["closed", "closed"]]);
  });

  // MUTATION: the first answer alone, or no-access whenever some stretch is
  it("salmon: each answer its stretches have, a bank's own among them; no public access only when the whole water is so", () => {
    expect([says("own", [at(OWN, 0), at(OWN, OPEN)]), says("own", [at(OWN, 0, BANK)]), says("own", [at(OWN, 0, NO_ACCESS), at(OWN, OPEN)]),
      says("own", [at(OWN, 0, NO_ACCESS)]), says("own", [at(OWN, 0, NO_ACCESS), at(TIDAL, 0)])].map((x) => x[1]))
      .toEqual(["open and closed", "open and closed", "open", "no_access", ""]);
  });

  it("with no salmon file there is no salmon answer and the book's stands; with no status file, no game fish answer", () => {
    expect([waterAnswers(book("own"), "gnis:1", [at(OWN, SHUT)], null, JUL), waterAnswers(null, "gnis:1", [at(OWN, SHUT)], facts, JUL)])
      .toEqual([{ gameFish: "own", salmon: [] }, { gameFish: null, salmon: ["closed"] }]);
  });
});

describe("(T2101) a part's two answers, in the list of parts", () => {
  const NONE: ReadonlySet<number> = new Set();
  const row = (sections: number[], on = JUL, notForAll = false, noticed = NONE) => partSays("Tete Jaune Cache", partAnswers(book("own"), facts, sections, on, notForAll, noticed));

  it("each says what it is of: the book's answer and DFO's", () => {
    expect([row([at(OWN, 0)]), row([at(OWN, OPEN)]), row([at(CLOSED, 0)])]).toEqual([
      "Tete Jaune Cache, Game fish Open, Salmon Closed", "Tete Jaune Cache, Game fish Open, Salmon Open", "Tete Jaune Cache, Game fish Closed, Salmon Closed"]);
  });

  // MUTATION: `some((a) => a.byDfo)` -> `every`: the page closes on one stretch, the row said open
  it("DFO's closure of all fishing on one stretch closes the row, as it closes the page, and only on its days", () => {
    expect([row([at(OWN, SHUT), at(OWN, OPEN)]), row([at(OWN, SHUT)], OCT)])
      .toEqual(["Tete Jaune Cache, Game fish Closed, Salmon Closed", "Tete Jaune Cache, Game fish Open, Salmon Closed"]);
  });

  it("salmon that is not one answer along the part, or on its two banks, says so; none in DFO's file is DFO's to say", () => {
    const silent = { ...facts, payload: { ...facts.payload, chains: facts.payload.chains.map((c) => ({ ...c, m: [0, 0] })) } } as unknown as SalmonFacts;
    expect([row([at(OWN, 0), at(OWN, OPEN)]), row([at(OWN, 0, BANK)]), partSays("A", partAnswers(book("own"), silent, [at(OWN, 0)], JUL, false, NONE))])
      .toEqual(["Tete Jaune Cache, Game fish Open, Salmon Differs", "Tete Jaune Cache, Game fish Open, Salmon Differs", "A, Game fish Open, Salmon Check DFO"]);
  });

  // MUTATION: `every` -> `some` in `salmonTbd`: a place nobody could read beside one DFO has not set says "To be determined"
  it("salmon DFO has not set yet has its page's word (T882), one DFO's file is silent on keeps \"Check DFO\"", () => {
    const check = (v: number) => ({ l: [0], sp: Array.from({ length: 5 }, () => [0, v]), m: [0, 4] }), chain = { TBD: 0, UNREAD: 1, SHUT: 2 };
    const unset = { ...facts, payload: { ...facts.payload, p: {}, unmapped: [], verdicts: [{ s: "check", t: "To be determined" }, { s: "check", t: "See the notice" }, { s: "closed", t: "" }],
      chains: [check(0), check(1), { ...check(2), m: [0, 3] }] } } as unknown as SalmonFacts;
    expect(partAnswers(book("own"), unset, [at(OWN, 0)], JUL, false, NONE, "today")[0]!.word).toBe("Open today until noon");   // (T2125)
    expect(partAnswers(book("own"), unset, [at(OWN, 0)], JUL, false, NONE, "that day")[0]!.word).toBe("Open until noon");   // (T2144)
    expect(partAnswers(book("own"), unset, [at(CLOSED, 0)], JUL, false, NONE, "today")[0]!.word).toBe("Closed");
    const salmon = (...chains: number[]) => partAnswers(book("own"), unset, chains.map((c) => at(OWN, c)), JUL, false, NONE)[1]!.word;
    expect([salmon(chain.TBD), salmon(chain.TBD, chain.TBD), salmon(chain.UNREAD), salmon(chain.TBD, chain.UNREAD), salmon(chain.TBD, chain.SHUT)])
      .toEqual(["To be determined", "To be determined", "Check DFO", "Check DFO", "Differs"]);
  });

  it("tidal water has no answer, nor open land nobody may enter; closed there is still closed", () => {
    expect([row([at(TIDAL, 0)]), row([at(OWN, OPEN, NO_ACCESS)]), row([at(CLOSED, 0, NO_ACCESS)]), row([at(OWN, OPEN, NO_ACCESS), at(OWN, 0)])]).toEqual([
      "Tete Jaune Cache", "Tete Jaune Cache", "Tete Jaune Cache, Game fish Closed, Salmon Closed", "Tete Jaune Cache, Game fish Open, Salmon Closed"]);
  });

  it("open water closed to some anglers, or on one side, has no answer; closed to everyone is still closed", () => {
    expect([row([at(OWN, OPEN)], JUL, true), row([at(CLOSED, 0)], JUL, true), row([at(OWN, SHUT)], JUL, true)]).toEqual([
      "Tete Jaune Cache", "Tete Jaune Cache, Game fish Closed, Salmon Closed", "Tete Jaune Cache, Game fish Closed, Salmon Closed"]);
  });

  it("a notice in force on any stretch of the part leaves it with no answer; one on another part does not", () => {
    expect([row([at(OWN, OPEN), at(OWN, 0)], JUL, false, new Set([at(OWN, 0)])), row([at(CLOSED, 0)], JUL, false, new Set([at(CLOSED, 0)])), row([at(OWN, OPEN)], JUL, false, new Set([at(OWN, 0)]))])
      .toEqual(["Tete Jaune Cache", "Tete Jaune Cache", "Tete Jaune Cache, Game fish Open, Salmon Open"]);
  });

  it("the words are coloured as the page's: the salmon map's colours for salmon, the rule book's for game fish", () => {
    expect([[at(OWN, OPEN)], [at(CLOSED, 0)], [at(OWN, 0), at(OWN, OPEN)]].map((s) => partAnswers(book("own"), facts, s, JUL, false, NONE).map((a) => a.tone)))
      .toEqual([["salmonOpen", "salmonOpen"], ["closed", "salmonClosed"], ["salmonOpen", "sub"]]);
  });
});
