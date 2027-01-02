import { describe, expect, it } from "vitest";
import { CLARITY_ASK_WORDS, CLARITY_ASKED, CLARITY_BIG, clarityAnswer, clarityPlace, claritySeen, measureOf } from "./clarityAnswer";
import { CLARITY } from "./spotVisits";

describe("a clarity answer (T2171)", () => {
  const i = { id: "0123456789abcdef", created: "2027-01-10T20:00:00.000Z", seen: "2027-01-09", water: "gnis:25671", section: 7, release: "r-1", clarity: 2, app: "1.1.0 (70)" };
  it("holds the water, the stretch, the time, the day, the answer and the versions, and nothing else", () => {
    expect(clarityAnswer({ ...i, measured: null })).toEqual({ format: "clarity/1", ...i });
    expect(clarityAnswer({ ...i, section: null, measured: { by: "meter", ntu: 4.2 } })).toEqual({ format: "clarity/1", ...i, section: null, measured: { by: "meter", ntu: 4.2 } });
    expect([clarityAnswer({ ...i, photo: null }), clarityAnswer({ ...i, photo: "UklG" })]).toEqual([{ format: "clarity/1", ...i }, { format: "clarity/1", ...i, photo: "UklG" }]);
  });
  it("is a big one with a photo, and an answer still without it", () => {
    const a = clarityAnswer({ ...i, photo: "UklG" });
    expect([CLARITY_BIG.is(a), CLARITY_BIG.slim(a), CLARITY_BIG.is(CLARITY_BIG.slim(a))]).toEqual([true, { format: "clarity/1", ...i }, false]);
  });
  it("marks a place to about 100 m, never closer", () => {
    expect(clarityPlace(49.795512, -123.203449)).toEqual({ lat: 49.796, lon: -123.203 });
    expect([clarityAnswer({ ...i, at: null }), clarityAnswer({ ...i, at: clarityPlace(49.7, -123.2) }).at]).toEqual([{ format: "clarity/1", ...i }, { lat: 49.7, lon: -123.2 }]);
  });
  it("refuses an answer that is none of the five drops", () => {
    for (const clarity of [0, 6, 2.5]) expect(() => clarityAnswer({ ...i, clarity })).toThrow("is no answer");
  });
  it("reads a typed number: a comma as a point, nothing typed as no measure, anything else as bad", () => {
    expect(measureOf("card", " 45 ")).toEqual({ by: "card", cm: 45 });
    expect(measureOf("card", "90", true)).toEqual({ by: "card", cm: 90, over: true });
    expect(measureOf("meter", "4,2", true)).toEqual({ by: "meter", ntu: 4.2 });
    expect(measureOf("meter", "0")).toEqual({ by: "meter", ntu: 0 });
    expect(measureOf("card", "  ")).toBeNull();
    for (const t of ["0", "1001", "-3", "1.2.3", "deep", "4e2"]) expect([t, measureOf("card", t)]).toEqual([t, "bad"]);
    expect([measureOf("card", "1000"), measureOf("card", "1"), measureOf("meter", "4001")]).toEqual([{ by: "card", cm: 1000 }, { by: "card", cm: 1 }, "bad"]);
  });
  it("asks for the five answers of a visit, clear to dirty, each drop fuller than the last (T2171)", () => {
    expect(CLARITY_ASKED.map((a) => [CLARITY.words[a.clarity - 1], a.fill])).toEqual([["Gin clear", 0], ["Fair", 0.25], ["Stained", 0.5], ["Dirty", 0.67], ["Blown out", 1]]);
  });
  it("says the day by B.C.'s clock, over a new year and late in the evening", () => {
    for (const at of ["2027-01-02T07:30:00Z", "2027-01-03T06:30:00Z"]) expect([0, 1, 2, 7].map((n) => claritySeen(Date.parse(at), n)))
      .toEqual([{ day: "2027-01-02", words: "Today, Jan 2" }, { day: "2027-01-01", words: "Fri, Jan 1" }, { day: "2026-12-31", words: "Thu, Dec 31" }, { day: "2026-12-26", words: "Sat, Dec 26" }]);
  });
  it("says (rule 33: the owner judges the words)", () => {
    expect(CLARITY_ASK_WORDS).toEqual({
      back: "Back", tell: "Tell us",
      title: "At the river? Tell us how clear\u00a0it\u00a0is", ask: "How clear is the water?", where: "Tap where you saw it", off: "Remove the place",
      today: "Today", day: "Day",
      photo: "Photo", photoNote: "We remove its location. No faces, please.", added: "Added",
      depth: "See down to", add: "Add", by: "How did you measure?", card: "White card", meter: "Meter",
      cardHow: "How deep can you see a white card?", meterHow: "What does the meter say?",
      cm: "cm", ntu: "NTU", bad: { card: "1 to 1000 cm", meter: "0 to 4000 NTU" },
      done: "Done",
      send: "Send", sending: "Sending…",
      sent: "Thank you.", queued: "Thank you. Sent when you are online.",
      memory: "Keep the app open until you are online.", refused: "Could not be sent.",
    });
  });
});
