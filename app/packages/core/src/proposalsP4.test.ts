/** (0.12.1 proposals, lane P4: AGENTS 34d) the proposals' whole sentences (rule 33), and the figures they say. */
import { describe, expect, it } from "vitest";
import { CORRIDOR_FIT_WORDS, CORRIDOR_SHARP_WORDS, corridorAfterWords, corridorBlockVM, corridorEstimate, corridorFit, corridorRoom,
         corridorRoomWords, SATELLITE_HOME_WORDS, sharpestBytes, sizeWords } from "./corridorSave";
import { corridorShape, type Corridor, type LonLat } from "./corridors";
import { factorRow, factorTrend, pointResult, readProposalLook, SPOT_PANE_WORDS, spotDayReading, starRow } from "./index";

const line: LonLat[] = [[-123.3, 49.1], [-123.1, 49.1]];
const river = (over: Partial<Corridor> = {}): Corridor => ({
  id: "a", item: "item-a", name: "River A", detail: "closeup", noun: "river", part: "whole", km: 15, state: "kept",
  bytes: 95_000_000, of: null, progress: null, ...corridorShape([line])!, ...over });

describe("the look switch", () => {
  it("reads a named look; anything else is today", () => {
    expect(["A", "D", "today", "a", "", null].map(readProposalLook)).toEqual(["A", "D", "today", "today", "today", "today"]);
  });
});

describe("(T1503) the satellite room", () => {
  it("nothing saved: all of it left, said in km of Close-up river", () => {
    expect(corridorRoom([])).toEqual({ used: 0, left: 750, share: 0, km: 3050 });
    expect(corridorRoomWords(corridorRoom([]))).toEqual({ left: "About 3,050 km of river left to save (Close-up).",
                                                          used: "0% of your satellite space used", near: null });
  });

  it("a river at Close-up holds its 5 packs; a failed one holds none", () => {
    const r = corridorRoom([river()]);
    expect([r.used, r.left]).toEqual([5, 745]);
    expect(corridorRoomWords(r)).toEqual({ left: "About 3,050 km of river left to save (Close-up).",
                                           used: "1% of your satellite space used", near: null });
    expect(corridorRoom([river({ state: "failed" })]).used).toBe(0);
  });

  it("after this save, and near the limit", () => {
    const est = { packs: 700, bytes: 0, full: false };
    expect(corridorAfterWords(corridorRoom([river()], est))).toBe("After this save: about 180 km left.");
    expect(corridorRoomWords(corridorRoom([river()], est)).near)
      .toBe("Almost full. To save more, remove some satellite in More, Offline maps.");
  });
});

describe("(T1502) the Map tab's one block", () => {
  it("the same title and buttons' place in every state; only the words change", () => {
    const none = corridorBlockVM([], "item-a", "river");
    expect([none.title, none.state, none.line, none.sub, none.main, none.second]).toEqual(
      ["Satellite offline", "none", "Nothing saved for this river.", "Save satellite photos to see them with no internet.",
       "Save satellite", null]);
    const kept = corridorBlockVM([river({ stretch: { from: 6, to: 17, total: 39 } })], "item-a", "river");
    expect([kept.state, kept.line, kept.sub, kept.main, kept.second]).toEqual(
      ["saved", "Saved: From 6 km to 17 km", "Close-up · 95.0 MB", "Save another part", { label: "Remove", action: "remove" }]);
    const coming = corridorBlockVM([river({ state: "downloading", progress: 0.45, of: 152_200_000 })], "item-a", "river");
    expect([coming.state, coming.line, coming.sub, coming.progress, coming.second]).toEqual(
      ["saving", "Saving whole river: 45%", "Close-up · 152.2 MB", 0.45, { label: "Stop", action: "stop" }]);
    const failed = corridorBlockVM([river({ state: "failed" })], "item-a", "river");
    expect([failed.line, failed.main]).toEqual(["Not saved: whole river. The download stopped.", "Try again"]);
  });
});

describe("(T1505) Sharpest, a guess", () => {
  it("Close-up plus its z14-15 band 3.2 times over, said as a guess", () => {
    const c = river();
    const std = corridorEstimate({ ...c, detail: "standard" }, []), close = corridorEstimate(c, []);
    expect(sharpestBytes(close, std)).toBe(close.bytes + Math.round((close.bytes - std.bytes) * 3.2));
    expect(CORRIDOR_SHARP_WORDS.guess("570.0 MB")).toBe("about 570.0 MB (a guess)");
    expect(CORRIDOR_SHARP_WORDS.lessSharp).toBe(
      "Saved photos are less sharp than the online map. With internet, the map shows the sharp online photos.");
  });
});

describe("(T1502, T1505 round 2) the satellite's own place, and whether a save fits", () => {
  it("the place's words", () => {
    expect([SATELLITE_HOME_WORDS.head("Chehalis River"), SATELLITE_HOME_WORDS.rail("Chehalis River"),
            SATELLITE_HOME_WORDS.layers("Chehalis River"), SATELLITE_HOME_WORDS.layersSub]).toEqual([
      "Satellite offline · Chehalis River", "Satellite offline for Chehalis River", "Save Chehalis River for offline",
      "Satellite photos to see with no internet"]);
  });

  it("fits on the phone and in the limit; too big for the phone; Sharpest cannot be saved", () => {
    const close = corridorEstimate(river(), []);
    const ok = corridorFit({ held: [], adding: close, bytes: 219_000_000, free: 12_300_000_000 });
    expect([ok.thisSave, ok.fits, ok.line, ok.phone]).toEqual(["This save: 219.0 MB", true, "It fits.", "Free on this phone: 12.3 GB"]);
    const big = corridorFit({ held: [], adding: close, bytes: 219_000_000, free: 100_000_000 });
    expect([big.fits, big.line]).toEqual([false, "It does not fit: free some space on this phone."]);
    const cant = corridorFit({ held: [], adding: close, bytes: 811_500_000, free: null, cant: true });
    expect([cant.fits, cant.line, cant.thisSave, cant.phone]).toEqual([null, "Cannot be saved yet", "This save: 811.5 MB", null]);
    expect(CORRIDOR_FIT_WORDS.why).toBe("Sharpest cannot be saved yet: the map engine saves Close-up at most. It needs a new way to save.");
    expect(CORRIDOR_FIT_WORDS.noRoom).toBe("It does not fit: remove some saved satellite first.");
    expect(sizeWords(1_250_000_000)).toBe("1.3 GB");
  });
});

describe("(T1476 round 2) the day's info pane", () => {
  it("its words, and each factor's arrow", () => {
    const W = SPOT_PANE_WORDS;
    expect([W.visits(1), W.visits(3), W.visit("4★", "Sun 6 Dec"), W.similar(41), W.compared("4★", "Sun 6 Dec"), W.weak]).toEqual([
      "1 rated visit", "3 rated visits", "4★ on Sun 6 Dec", "41% similar", "Compared with your 4★ visit on Sun 6 Dec",
      "Weak guess: this day is not much like any of your visits."]);
    expect([W.score, W.basedOn, W.closest, W.guessHead, W.whyHead, W.similarHead]).toEqual(["Score", "Based on", "Closest visit", "The guess", "Why", "Similar"]);
    expect(["32 points higher", "41.4 mm wetter", "4 hPa lower", "1° cooler", "the same"].map(factorTrend))
      .toEqual(["up", "up", "down", "down", "same"]);
  });
});

describe("(T1476) a spot's picked day, one statement", () => {
  it("the closest visit said once, with how weak the guess is when it is far", () => {
    expect(spotDayReading({ day: "Fri 11 Dec", word: "Good", score: "4.2★", rests: 1, far: true,
                            closest: { stars: "5★", date: "Tue 8 Dec", pct: 34 } })).toEqual({
      head: "Fri 11 Dec: Good (4.2★)",
      lines: ["From 1 rated visit.", "Closest: your 5★ visit on Tue 8 Dec. It is only 34% similar, so this guess is weak."] });
    expect(spotDayReading({ day: "Today, Thu 10 Dec", word: "Great", score: "4.8★", rests: 3, far: false,
                            closest: { stars: "5★", date: "Sun 15 Nov", pct: 84 } }).lines)
      .toEqual(["From 3 rated visits.", "Closest: your 5★ visit on Sun 15 Nov (84% similar)."]);
  });

  it("a factor line as a row, and stars", () => {
    expect(factorRow("Rain in the 3 days before: 68.3 mm wetter")).toEqual({ label: "Rain in the 3 days before", value: "68.3 mm wetter" });
    expect(factorRow("Wind")).toEqual({ label: "Wind", value: "" });
    expect([starRow(4.2, 5), starRow(0.4, 5)]).toEqual(["★★★★☆", "☆☆☆☆☆"]);
  });
});

describe("(T1482) a point typed into search", () => {
  const towns = [{ name: "Harrison Mills", lat: 49.24, lon: -121.95 }, { name: "Far Town", lat: 54, lon: -125 }];
  it("reads coordinates and names the town near", () => {
    expect(pointResult("49.2390, -121.9480", towns)).toEqual({
      at: { lat: 49.239, lon: -121.948 }, text: "49.2390, -121.9480", sub: "Near Harrison Mills, 1 km",
      label: "Point 49.2390, -121.9480. Near Harrison Mills, 1 km" });
    expect(pointResult("49°14.34'N 121°56.88'W", towns)?.text).toBe("49.2390, -121.9480");
    expect(pointResult("50.5, -127.5", towns)?.sub).toBe("No town near this point");
  });

  it("a name or one number is no point", () => {
    expect([pointResult("chehalis", towns), pointResult("49", towns), pointResult("Highway 7", towns)]).toEqual([null, null, null]);
  });
});
