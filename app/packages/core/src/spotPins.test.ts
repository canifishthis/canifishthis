/**
 * T131 — YOUR SPOTS ON THE MAP: which marks a map draws at a zoom (a spot alone, or several close spots as one group),
 * which carry their name, which is selected, what each says aloud, and what a tap on each does. Whole values only.
 */
import { describe, expect, it } from "vitest";
import { CAMERA_MAX_ZOOM } from "./ladder";
import { SPOT_PIN, SPOT_PIN_WORDS, spotBack, spotFace, spotMarkers, spotPress, spotsInView, spotUnder, type SpotMarker,
         type SpotPoint } from "./spotPins";

const TAMIHI: SpotPoint = { id: "s1", lat: 49.0974, lon: -121.9675, title: "Tamihi run" };
const VEDDER: SpotPoint = { id: "s2", lat: 49.1, lon: -122.0, title: "Vedder River" };
/** Far from both: the Thompson at Spences Bridge. */
const THOMPSON: SpotPoint = { id: "s3", lat: 50.4189, lon: -121.3482, title: "Spences Bridge" };
/** Exactly where Tamihi run is: no zoom ever splits these two. */
const TWIN: SpotPoint = { id: "s4", lat: 49.0974, lon: -121.9675, title: "Tamihi again" };

const one = (p: SpotPoint, label: string | null, selected = false): SpotMarker => ({
  key: `spot:${p.id}`, ids: [p.id], lat: p.lat, lon: p.lon, label, selected, count: 1, splitZoom: null,
  a11y: SPOT_PIN_WORDS.open(p.title),
});

describe("the policy", () => {
  it("is one set of numbers: a finger-sized (invisible) target, SMALL faces under a cap, names from the reach zoom " +
     "in, close spots grouped (T145)", () => {
    expect(SPOT_PIN).toEqual({ hit: 44, face: 12, groupFace: 18, frame: 2, ring: 4, max: 26, groupPx: 32,
                               showZoom: 9, labelZoom: 12, labelMaxWidth: 120, labelHeight: 15, labelGap: 3 });
    expect(SPOT_PIN.hit).toBeGreaterThanOrEqual(44);
  });

  it("says each mark in words: a spot opens; a group zooms in, or lists when no zoom parts it", () => {
    expect([SPOT_PIN_WORDS.open("Tamihi run"), SPOT_PIN_WORDS.zoom(3), SPOT_PIN_WORDS.list(2)]).toEqual([
      "Open spot Tamihi run", "3 spots here. Zoom in to see them", "2 spots at this place. Open the Spots list"]);
    expect(SPOT_PIN_WORDS.placeTitle(2)).toBe("2 spots at this place");
  });
});

describe("spotMarkers", () => {
  it("CLOSE UP: every spot its own mark with its name, in id order; the selected one says so", () => {
    expect(spotMarkers([VEDDER, TAMIHI, THOMPSON], 12, "s2")).toEqual([
      one(TAMIHI, "Tamihi run"), one(VEDDER, "Vedder River", true), one(THOMPSON, "Spences Bridge")]);
  });

  it("FURTHER OUT, BELOW THE NAME ZOOM: the same marks with no names", () => {
    expect(spotMarkers([TAMIHI, VEDDER, THOMPSON], 10, null)).toEqual([
      one(TAMIHI, null), one(VEDDER, null), one(THOMPSON, null)]);
  });

  it("FAR OUT: two spots under 32 px apart are ONE group at their middle, with the zoom that parts them", () => {
    expect(spotMarkers([TAMIHI, VEDDER, THOMPSON], 9, null)).toEqual([
      { key: "group:s1,s2", ids: ["s1", "s2"], lat: (TAMIHI.lat + VEDDER.lat) / 2, lon: (TAMIHI.lon + VEDDER.lon) / 2,
        label: null, selected: false, count: 2, splitZoom: 9.5, a11y: "2 spots here. Zoom in to see them" },
      one(THOMPSON, null)]);
  });

  it("a group holding the selected spot is selected", () => {
    expect(spotMarkers([TAMIHI, VEDDER], 9, "s2").map((m) => [m.key, m.selected])).toEqual([["group:s1,s2", true]]);
  });

  it("the zoom that parts a group really parts it, and one half-step less does not", () => {
    const g = spotMarkers([TAMIHI, VEDDER], 9, null)[0]!;
    expect([spotMarkers([TAMIHI, VEDDER], g.splitZoom!, null).length,
            spotMarkers([TAMIHI, VEDDER], g.splitZoom! - 0.5, null).length]).toEqual([2, 1]);
  });

  it("TWO SPOTS ON ONE POINT: a group no zoom parts (splitZoom null), even at the camera's deepest", () => {
    expect(spotMarkers([TAMIHI, TWIN], CAMERA_MAX_ZOOM, null)).toEqual([
      { key: "group:s1,s4", ids: ["s1", "s4"], lat: TAMIHI.lat, lon: TAMIHI.lon, label: null, selected: false, count: 2,
        splitZoom: null, a11y: "2 spots at this place. Open the Spots list" }]);
  });

  it("NAMES DO NOT OVERLAP: of two spots whose names would cross, the selected keeps its name", () => {
    // 60 px apart at z12: the marks are apart (> 32 px), their names (~110 px wide) are not
    const a: SpotPoint = { id: "a", lat: 49.5, lon: -122, title: "Upper canyon pool" };
    const b: SpotPoint = { id: "b", lat: 49.5, lon: -122 + 60 / (512 * 2 ** 12) * 360, title: "Lower canyon pool" };
    expect([spotMarkers([a, b], 12, null).map((m) => m.label), spotMarkers([a, b], 12, "b").map((m) => m.label)])
      .toEqual([["Upper canyon pool", null], [null, "Lower canyon pool"]]);
  });

  it("THE SELECTED MARK IS ITS DRAWN SIZE: a name that would cross the selected (ringed) mark is dropped, one that " +
     "would cross only a plain face's size is not mistaken for clear", () => {
    // N sits 33.5 px straight below S at z12 (two marks: > 32 px). N's name (15 px tall, 3 px above N's 6 px half-face)
    // tops out 8.5 px below S's centre — inside the selected mark (half 10), outside a plain face (half 6).
    const z = 12, world = 512 * 2 ** z;
    const at = (x: number, y: number) => ({
      lon: (x / world) * 360 - 180,
      lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / world))) * 180) / Math.PI });
    const x0 = world * 0.16, y0 = world * 0.35;
    const s: SpotPoint = { id: "a", ...at(x0, y0), title: "S" };
    const n: SpotPoint = { id: "b", ...at(x0, y0 + 33.5), title: "A name long enough to sit over S" };
    expect([spotMarkers([s, n], z, null).map((m) => m.label), spotMarkers([s, n], z, "a").map((m) => m.label)])
      .toEqual([["S", n.title], ["S", null]]);
  });

  it("spotFace: a spot 12, a group 18, the selected ringed 8 px wider — whole values", () => {
    expect([spotFace({ count: 1, selected: false }), spotFace({ count: 1, selected: true }),
            spotFace({ count: 3, selected: false }), spotFace({ count: 3, selected: true })]).toEqual([
      { face: 12, extent: 12 }, { face: 12, extent: 20 }, { face: 18, extent: 18 }, { face: 18, extent: 26 }]);
  });

  it("CAPPED AT EVERY ZOOM (owner: \"they get way too big\"): no mark, at any zoom from the province to the camera's " +
     "deepest, selected or not, alone or grouped, is drawn past SPOT_PIN.max", () => {
    const pts = [TAMIHI, VEDDER, THOMPSON, TWIN];
    const extents = new Set<number>();
    for (let z = 4; z <= CAMERA_MAX_ZOOM; z += 0.5)
      for (const sel of [null, "s1", "s3"])
        for (const m of spotMarkers(pts, z, sel)) extents.add(spotFace(m).extent);
    expect([[...extents].sort((a, b) => a - b), Math.max(...extents) <= SPOT_PIN.max]).toEqual([[12, 18, 20, 26], true]);
  });

  it("a long name is the label whole (the face clips nothing); none at all for no spots", () => {
    const long: SpotPoint = { ...THOMPSON, title: "The long run below the railway bridge at Spences Bridge" };
    expect([spotMarkers([long], 14, null)[0]!.label, spotMarkers([], 14, null)]).toEqual([long.title, []]);
  });

  it("is the same whatever order the spots come in", () => {
    expect(spotMarkers([THOMPSON, VEDDER, TAMIHI], 9, null)).toEqual(spotMarkers([TAMIHI, VEDDER, THOMPSON], 9, null));
  });
});

describe("spotUnder: the mark a tap lands on (T145: a tap on a spot is never also the map's)", () => {
  it("on a mark, or anywhere in its 44 px target: that mark; just outside, none; between two, the nearer", () => {
    const z = 14, world = 512 * 2 ** z;
    const shift = (p: SpotPoint, dx: number) => ({ lat: p.lat, lon: p.lon + (dx / world) * 360 });
    const marks = spotMarkers([TAMIHI, VEDDER, THOMPSON], z, null);
    const under = (q: { lat: number; lon: number }) => spotUnder(marks, q.lat, q.lon, z)?.key ?? null;
    expect([under(TAMIHI), under(shift(TAMIHI, 21)), under(shift(TAMIHI, 23)), under(shift(TAMIHI, -21)),
            spotUnder([], TAMIHI.lat, TAMIHI.lon, z)]).toEqual(["spot:s1", "spot:s1", null, "spot:s1", null]);
  });

  it("two marks whose targets overlap: the tap goes to the nearer", () => {
    const z = 14, world = 512 * 2 ** z;
    const b: SpotPoint = { id: "b", lat: TAMIHI.lat, lon: TAMIHI.lon + (36 / world) * 360, title: "B" };
    const marks = spotMarkers([TAMIHI, b], z, null);
    const at = (dx: number) => spotUnder(marks, TAMIHI.lat, TAMIHI.lon + (dx / world) * 360, z)?.key ?? null;
    // (T145 review) both taps sit INSIDE BOTH targets (each 22 px a side; the marks 36 px apart overlap from 14 to 22),
    // so only the distance decides: a first-match would answer s1 for both (it did, and this test still passed)
    const inBoth = (dx: number) => Math.abs(dx) <= SPOT_PIN.hit / 2 && Math.abs(36 - dx) <= SPOT_PIN.hit / 2;
    expect([marks.length, inBoth(16), inBoth(20), at(16), at(20), at(10), at(26)])
      .toEqual([2, true, true, "spot:s1", "spot:b", "spot:s1", "spot:b"]);
  });
});

describe("spotBack: a spot's ‹ names where back goes", () => {
  it("the tab it is over, by name; over a water, Back", () => {
    expect([spotBack("Spots"), spotBack("Map"), spotBack("Conditions"), spotBack(null)])
      .toEqual(["Spots", "Map", "Conditions", "Back"]);
  });
});

describe("spotPress: what a tap on a mark does", () => {
  it("a spot opens; a group zooms to where it parts, at its middle; an unpartable group lists", () => {
    const [group, alone] = spotMarkers([TAMIHI, VEDDER, THOMPSON], 9, null);
    const twin = spotMarkers([TAMIHI, TWIN], 14, null)[0]!;
    expect([spotPress(alone!), spotPress(group!), spotPress(twin)]).toEqual([
      { kind: "open", id: "s3" },
      { kind: "zoom", camera: { lat: group!.lat, lon: group!.lon, zoom: 9.5 } },
      { kind: "list", ids: ["s1", "s4"] },
    ]);
  });
});

describe("(T310) a spot's parking mark", () => {
  it("is its own P mark beside its spot, never grouped with it, and a tap opens the spot", () => {
    const pts = [{ id: "a", lat: 49, lon: -122, title: "Run" }, { id: "a", lat: 49.00001, lon: -122, title: "Run", parking: true as const }];
    const marks = spotMarkers(pts, 14, null);
    expect(marks.map((m) => [m.key, m.count, !!m.parking])).toEqual([["spot:a", 1, false], ["parking:a", 1, true]]);
    expect(spotPress(marks[1]!)).toEqual({ kind: "open", id: "a" });
    expect(marks[1]!.a11y).toContain("Parking");
  });
});

describe("spotsInView (T674)", () => {
  // zoom 12: a degree of longitude is 5,825 px, so the Vedder mark is 189 px west of Tamihi run and 16 px north
  const marks = spotMarkers([TAMIHI, VEDDER, THOMPSON], 12, null);
  const at = (width: number, height: number) => ({ lat: TAMIHI.lat, lon: TAMIHI.lon, zoom: 12, width, height });
  const keys = (v: Parameters<typeof spotsInView>[1]) => spotsInView(marks, v).map((m) => m.key);

  it("holds the marks whose face reaches into the camera's box, and no other", () => {
    expect([keys(at(400, 800)), keys(at(360, 800)), keys(at(40, 40))])
      .toEqual([["spot:s1", "spot:s2"], ["spot:s1"], ["spot:s1"]]);
  });

  it("a face cut by the map's edge is still on the map (half a 12 px face past it); one px further it is off", () => {
    const dx = (VEDDER.lon - TAMIHI.lon) / 360 * 512 * 2 ** 12;      // the Vedder mark, px west of the middle
    const edge = 2 * (Math.abs(dx) - 6);                              // the width whose west edge touches its face
    expect([keys(at(edge + 0.5, 800)), keys(at(edge - 2, 800))]).toEqual([["spot:s1", "spot:s2"], ["spot:s1"]]);
  });

  it("a map that has not been sized holds none", () => {
    expect([keys(at(0, 0)), keys(at(400, 0))]).toEqual([[], []]);
  });
});

describe("(T1424) one tap on a spot's pin, or on its parking P, opens that spot", () => {
  // the pin and its P 100 px apart at zoom 14: two targets, one spot
  const pts: SpotPoint[] = [TAMIHI, { ...TAMIHI, lon: TAMIHI.lon + 100 / (512 * 2 ** 14) * 360, parking: true }, THOMPSON];
  const z = 14;
  const marks = spotMarkers(pts, z, null);
  /** what a tap at (dx px east of the spot's own point) does: the engines' one rule, `spotUnder` then `spotPress` */
  const tapAt = (p: SpotPoint, dx = 0) => {
    const hit = spotUnder(marks, p.lat, p.lon + (dx / (512 * 2 ** z)) * 360, z);
    return hit && spotPress(hit);
  };

  it("a tap on the pin, and a tap on the P, each open the spot", () => {
    expect([tapAt(TAMIHI), tapAt(TAMIHI, 100)]).toEqual([{ kind: "open", id: "s1" }, { kind: "open", id: "s1" }]);
  });

  it("a tap on neither opens nothing (the map's own tap follows)", () => {
    expect(tapAt(TAMIHI, 50)).toBeNull();
  });

  it("a P inside the pin's own 44 px box: a tap between them is a tie the spot wins (first in the list), and either way opens the spot", () => {
    // the P 20 px east of the pin: both targets hold the places between them; the midpoint is exactly 10 px from each
    const close: SpotPoint[] = [TAMIHI, { ...TAMIHI, lon: TAMIHI.lon + 20 / (512 * 2 ** z) * 360, parking: true }];
    const m = spotMarkers(close, z, null);
    const at = (dx: number) => spotUnder(m, TAMIHI.lat, TAMIHI.lon + (dx / (512 * 2 ** z)) * 360, z);
    expect([at(10)?.key, at(14)?.key, at(6)?.key]).toEqual(["spot:s1", "parking:s1", "spot:s1"]);
    expect([at(10), at(14), at(6)].map((k) => k && spotPress(k))).toEqual(Array(3).fill({ kind: "open", id: "s1" }));
  });

  it("a group still zooms in (never opens one of its spots)", () => {
    const group = spotMarkers([TAMIHI, VEDDER], 9, null);
    const hit = spotUnder(group, TAMIHI.lat, TAMIHI.lon, 9);
    expect(hit && spotPress(hit).kind).toBe("zoom");
  });
});

describe("(T1424) spots show only from zoom 9 (owner 2026-12-05: \"From zoom 9, all hide\")", () => {
  const withP: SpotPoint[] = [TAMIHI, VEDDER, { ...TAMIHI, parking: true }, THOMPSON];

  it("is zoom 9: 8.99 draws nothing, 9 draws the marks", () => {
    expect(SPOT_PIN.showZoom).toBe(9);
    expect(spotMarkers(withP, 8.99, null)).toEqual([]);
    expect(spotMarkers(withP, 9, null).length).toBeGreaterThan(0);
  });

  it("hides every kind (pin, group, parking P) and the selected spot too, at any zoom out to the map's floor", () => {
    for (const z of [0, 4, 6, 8, 8.99]) expect(spotMarkers(withP, z, "s1")).toEqual([]);
    expect(spotMarkers(withP, 9, "s1").some((m) => m.selected)).toBe(true);
    expect(spotMarkers(withP, 9, null).some((m) => m.parking)).toBe(true);
  });

  it("a water's own map draws its spots at any zoom, the same marks as the zoom would draw", () => {
    for (const z of [0, 4, 8.99]) expect(spotMarkers(withP, z, "s1", true).length).toBeGreaterThan(0);
    expect(spotMarkers(withP, 12, "s1", true)).toEqual(spotMarkers(withP, 12, "s1"));
  });

  it("a tap where no pin is drawn opens nothing: the hidden spot is not a target, at its own place", () => {
    const hidden = spotMarkers(withP, 8, "s1");
    expect(spotUnder(hidden, THOMPSON.lat, THOMPSON.lon, 8)).toBeNull();
    const drawn = spotMarkers(withP, 9, "s1");
    const hit = spotUnder(drawn, THOMPSON.lat, THOMPSON.lon, 9);
    expect(hit && spotPress(hit)).toEqual({ kind: "open", id: "s3" });
  });

  it("no count further out: the group that shows at 9 is not drawn at 8.99", () => {
    expect(spotMarkers([TAMIHI, VEDDER], 9, null).map((m) => m.count)).toEqual([2]);
    expect(spotMarkers([TAMIHI, VEDDER], 8.99, null)).toEqual([]);
  });
});
