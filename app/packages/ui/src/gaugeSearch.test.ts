/** (T2196, owner 2027-01-01: "I meant using search bar to find gauges too.") */
import { describe, expect, it } from "vitest";
import { gaugeHits, gaugeNow, GAUGES_FOUND } from "./gaugeSearch";

const G = [["08MH001", "Chilliwack River at Vedder Crossing"], ["08MH103", "Chilliwack River Above Slesse Creek"], ["08MH016", "Chilliwack River at Outlet of Chilliwack Lake"],
           ["08GA022", "Squamish River near Brackendale"], ["08GA043", "Cheakamus River near Brackendale"], ["08GA099", null]].map(([station, name]) => ({ station: station!, name, now: "Normal" }));
const names = (q: string) => gaugeHits(q, G).map((g) => g.station);

describe("the gauges a search finds", () => {
  it("by words in any order, each from a word's start, or by its number", () => {
    expect(names("vedder chill")).toEqual(["08MH001"]);
    expect(names("08ga0")).toEqual(["08GA022", "08GA043"]);
    expect(names("squamish gauge")).toEqual(["08GA022"]);
    expect([names("edder"), names(""), names("gauge"), names("08g")]).toEqual([[], [], [], []]);   // never from a word's middle; a short number is a typo away from anything
  });
  it("the name that starts as typed first, then the shortest, and three at most", () => {
    expect(names("chilliwack")).toEqual(["08MH103", "08MH001", "08MH016"]);
    expect(GAUGES_FOUND).toBe(3);
  });
  it("says how the water stands now, and nothing where it is not ranked", () => {
    expect([gaugeNow({ percentile: 0.5 }), gaugeNow({ percentile: 0.95 }), gaugeNow({ percentile: null }), gaugeNow(undefined)]).toEqual(["Normal", "Very high", null, null]);
  });
});
