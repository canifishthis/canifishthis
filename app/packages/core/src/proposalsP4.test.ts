/** (0.12.1 proposals, lane P4: AGENTS 34d) the proposals' whole sentences (rule 33), and the figures they say. */
import { describe, expect, it } from "vitest";
import { CORRIDOR_SHARP_WORDS, corridorAfterWords, corridorBlockVM, corridorEstimate, corridorRoom, corridorRoomWords,
         sharpestBytes } from "./corridorSave";
import { corridorShape, type Corridor, type LonLat } from "./corridors";
import { factorRow, pointResult, readProposalLook, spotDayReading, starRow } from "./index";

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
