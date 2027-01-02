/** (T2196, owner 2027-01-01: "I meant using search bar to find gauges too.") */
import { describe, expect, it } from "vitest";
import { closeGauges } from "@app/core";
import type { StationId } from "@app/data";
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
  it("(T2211) without the words gauge, at and near, which a name holds or not", () => {
    expect([names("chilliwack river gauge"), names("slesse at chilliwack"), names("gauges near"), names("squamish at brackendale")]).toEqual([["08MH103", "08MH001", "08MH016"], ["08MH103"], [], ["08GA022"]]);
  });
  it("(T2211) a slip of a letter finds it only where no name holds the words, and only when asked to", () => {
    const close = closeGauges(G.flatMap((g) => (g.name ? [{ ...g, station: g.station as StationId, name: g.name }] : [])));
    const near = (q: string) => gaugeHits(q, G, close).map((g) => g.station);
    expect([names("sqaumish"), near("sqaumish"), near("cheakmus gauge"), near("squamish"), near("zzzz")]).toEqual([[], ["08GA022"], ["08GA043"], ["08GA022"], []]);
  });
  it("the name that starts as typed first, then the shortest; the list shows three before its line for the rest", () => {
    expect(names("chilliwack")).toEqual(["08MH103", "08MH001", "08MH016"]);
    expect(GAUGES_FOUND).toBe(3);
  });
  it("says how the water stands now, and nothing where it is not ranked", () => {
    expect([gaugeNow({ percentile: 0.5 }), gaugeNow({ percentile: 0.95 }), gaugeNow({ percentile: null }), gaugeNow(undefined)]).toEqual(["Normal", "Very high", null, null]);
  });
});
