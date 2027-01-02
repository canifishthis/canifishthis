/**
 * (T620 G1) A search row's status dot answers for the day the MAP is on, not for today: pick Saturday on the date
 * pill and the row, the line it lights and the water page say the same thing. 
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { SearchSheet } from "./SearchSheet";
import { LIGHT } from "./theme";

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 1, 12) }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

// the day decides: the 30th is closed, any other day the water has its own regulations (the real index is gated in tools/one-answer.test.ts)
const INDEX = { waterCodeOn: (_i: string, on: Date) => (on.getDate() === 30 ? "closed" : "own") } as never;
const HIT = { item: "gnis:1", name: "Test Creek", kind: "stream", matchedAs: null, pieces: 1, size: null, areaHa: null,
              near: null } as never;
const SESSION = {
  results: { waters: [HIT], places: [], pointers: [] }, gauges: [], typed: true, busy: false, failed: false, none: false,
  focus: null, town: { state: "idle" }, size: "full",
} as never;
const NO_PICK = { selected: null, town: null };

function rowLabel(day: Date | null): string {
  render(<SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={NO_PICK} onAct={() => {}}
                      onOpenWater={() => {}} onClose={() => {}} statusIndex={INDEX} source={{} as never} day={day} />);
  return screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? "")
    .find((l) => l.includes("Test Creek"))!;
}

describe("the search row's status is the picked day's", () => {
  const dot = () => (screen.getByTestId("hit-dot").firstElementChild as HTMLElement).style.backgroundColor;
  const colour = (hex: string) => { const d = document.createElement("i"); d.style.backgroundColor = hex; return d.style.backgroundColor; };

  // MUTATION (T2100): say "Closed" or "Its own rules" with no day -> reads as today's answer, on a phone where no day is in sight
  it("another day picked: closed names the day; open to its own rules is its dot alone, on screen and aloud", () => {
    expect(rowLabel(new Date(2027, 2, 30))).toBe("Show Test Creek on the map. Closed Mar 30");
    expect([screen.getByTestId("hit-dot").textContent, dot()]).toEqual(["Closed Mar 30", colour(LIGHT.waterStatus.closed)]);
    cleanup();
    expect(rowLabel(new Date(2027, 2, 31))).toBe("Show Test Creek on the map");
    expect([screen.getByTestId("hit-dot").textContent, dot()]).toEqual(["", colour(LIGHT.waterStatus.own)]);
  });

  it("today: the map key's words, with no day", () => {
    expect(rowLabel(null)).toBe("Show Test Creek on the map. Its own rules");
    cleanup();
    vi.setSystemTime(new Date(2026, 5, 30, 12));
    expect(rowLabel(null)).toBe("Show Test Creek on the map. Closed");
  });
});

describe("(T1733) a DFO closure of all fishing counts in the row's status", () => {
  // DFO shuts chain 1 on September 15; sections 11 and 12 are of it, 13 is not; 14 has a one-bank place of chain 2, open. The book gives every section its own rules
  const facts = { chains: 3, chainOf: (s: number) => (s >= 13 ? 0 : 1), payload: {
    p: { bank: { side: "north", bk: { 14: 1 } } }, unmapped: [{ chain: 2 }],
    verdicts: [{ s: "closed", t: "" }, { s: "closed", t: "", f: 1 }],
    chains: [{ sp: [[0, 0]], m: [0, 3] }, { sp: [[0, 0, 250, 1, 270, 0]], m: [0, 1, 250, 3, 270, 1] }, { l: ["bank"], sp: [[0, 0]], m: [0, 1] }] } } as never;
  const FRESH = { profiles: 1, profileOf: () => 0, profileCodeOn: () => "own" };
  const own = { waterCodeOn: () => "own", codeOn: () => "own", access: null, ...FRESH } as never;
  /** The row's words with `today` as today, or with another day picked */
  const label = async (sections: number[], today: Date, index = own, salmonView = false, day: Date | null = null) => {
    vi.setSystemTime(today.getTime() + 12 * 3_600_000);
    const source = { water: async () => ({ sections }) } as never;
    render(<SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={NO_PICK} onAct={() => {}} source={source} salmon={facts} salmonView={salmonView}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={index} day={day} />);
    await act(async () => {});
    const said = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? "").find((l) => l.includes("Test Creek"));
    cleanup();
    return said;
  };

  // MUTATION: read the book alone -> the first row says "Its own rules" beside a line the map draws closed
  it("closed when DFO shuts every stretch that day; the book's own answer when one stays open, or on another day", async () => {
    const sep15 = new Date(2026, 8, 15), nov15 = new Date(2026, 10, 15);
    expect([await label([11, 12], sep15), await label([11, 13], sep15), await label([11, 12], nov15)])
      .toEqual(["Show Test Creek on the map. Closed", "Show Test Creek on the map. Its own rules", "Show Test Creek on the map. Its own rules"]);
  });

  // MUTATION: leave no-access land out before asking DFO -> "Its own rules" beside a line the map draws closed; (T1793) ask DFO of tidal water
  // -> "Closed" beside water the map gives no colour (T1671) and a page that says neither open nor closed
  it("closed in no-access land too, where the map draws DFO's closure; no answer in tidal water, where it draws none", async () => {
    const sep15 = new Date(2026, 8, 15), nov15 = new Date(2026, 10, 15);
    const noAccess = { waterCodeOn: () => "own", codeOn: () => "own", access: { mostly: () => true }, ...FRESH } as never;
    const tidal = { waterCodeOn: () => null, codeOn: () => null, access: null, profiles: 1, profileOf: () => 0, profileCodeOn: () => "tidal" } as never;
    expect([await label([11, 12], sep15, noAccess), await label([11, 12], nov15, noAccess), await label([11, 12], sep15, tidal), await label([11, 13], sep15, tidal)])
      .toEqual(["Show Test Creek on the map. Closed", "Show Test Creek on the map. Its own rules", "Show Test Creek on the map", "Show Test Creek on the map"]);
  });

  // MUTATION: leave the view out -> "Its own rules" (orange, the Salmon key's "Check DFO") beside a river drawn green and red
  it("(T1734) in the Salmon view: the map's own answers, both when the river's parts differ", async () => {
    const nov15 = new Date(2026, 10, 15);
    expect([await label([11, 12], nov15, own, true), await label([13], nov15, own, true), await label([11, 13], nov15, own, true)])
      .toEqual(["Show Test Creek on the map. Keep salmon", "Show Test Creek on the map. Closed", "Show Test Creek on the map. Keep salmon, Closed"]);
  });

  // MUTATION: read each stretch's own chain alone -> "Closed" beside a line whose half the map draws open; no-access land before DFO -> no "Closed"
  it("(T1734) in the Salmon view: a one-bank place's answer is there too, and DFO's closure of all fishing over no-access land", async () => {
    const sep15 = new Date(2026, 8, 15), nov15 = new Date(2026, 10, 15);
    const noAccess = { waterCodeOn: () => "own", codeOn: () => "own", access: { mostly: () => true }, ...FRESH } as never;
    expect([await label([14], nov15, own, true), await label([11], sep15, noAccess, true), await label([11], nov15, noAccess, true)])
      .toEqual(["Show Test Creek on the map. Keep salmon, Closed", "Show Test Creek on the map. Closed", "Show Test Creek on the map. No public access"]);
  });

  // MUTATION: leave the statusless profiles in -> "Closed" beside water the Salmon map gives no colour
  it("(T1734, T1671) in the Salmon view: tidal water has no dot, a river with a tidal end wears its other parts' alone", async () => {
    const nov15 = new Date(2026, 10, 15);
    const tidal = { waterCodeOn: () => "own", codeOn: () => "own", access: null, profiles: 2, profileOf: (s: number) => (s === 13 ? 1 : 0),
                    profileCodeOn: (p: number) => (p === 1 ? "tidal" : "own") } as never;
    expect([await label([13], nov15, tidal, true), await label([11, 13], nov15, tidal, true)])
      .toEqual(["Show Test Creek on the map", "Show Test Creek on the map. Keep salmon"]);
  });

  // MUTATION: leave the day off DFO's closure or the Salmon view's -> "Closed" for a day the reader is not told
  it("(T2100) another day picked: DFO's closure and the Salmon view's name the day, the open answers say nothing; land with no public access is so every day", async () => {
    const jun1 = new Date(2026, 5, 1), sep15 = new Date(2026, 8, 15), nov15 = new Date(2026, 10, 15);
    const noAccess = { waterCodeOn: () => "no_access", codeOn: () => "own", access: { mostly: () => true }, ...FRESH } as never;
    expect([await label([11, 12], jun1, own, false, sep15), await label([11, 13], jun1, own, false, sep15), await label([11, 13], jun1, own, true, nov15),
            await label([11], jun1, noAccess, true, nov15)])
      .toEqual(["Show Test Creek on the map. Closed Sep 15", "Show Test Creek on the map", "Show Test Creek on the map. Closed Nov 15",
                "Show Test Creek on the map. No public access"]);
  });
});
