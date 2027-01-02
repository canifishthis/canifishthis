/** (T2180) The points along the stretches of the clarity file: where they are, which step each has on a day, and nothing for another set. */
import { expect, it } from "vitest";
import { clarityAlong, clarityPlacesRef, decodeClarityPlaces } from "./clarityPlaces";
import { decodeRiverClarity } from "./riverClarity";

const SET = "0123456789ab", H = "0123456789abcdef";
// three stretches: two points, none (all in a lake), one
const file = (over: object = {}) => ({ format: "clarity-places/1", set: SET, n: [2, 0, 1], lat: [497_000, 120, -5_000], lon: [-1_231_000, -50, 20_000], ...over });
const daily = (stretches?: unknown) => decodeRiverClarity({ format: "river-clarity/1", section_handles: H, made_at: "2027-01-10T13:30:00Z", from: "2027-01-10",
  sid: [7], steps: ["0", "1"], sure: "0", ...(stretches === undefined ? {} : { stretches }) }, H);
const named = { url: "clarity/p.json", bytes: 100, sha256: "a".repeat(64) };

it("puts each point in its stretch and on its place", () => {
  const p = decodeClarityPlaces(file(), SET);
  expect([p.set, p.stretches, [...p.stretch], [...p.lat], [...p.lon]]).toEqual([SET, 3, [0, 0, 2], [49.7, 49.712, 49.212], [-123.1, -123.105, -121.105]]);
});

it("gives every point its stretch's step on a day, and nothing for another set, day or length", () => {
  const p = decodeClarityPlaces(file(), SET), c = daily({ set: SET, steps: ["013", "20-"] });
  expect([...clarityAlong(c, p, "2027-01-10")!]).toEqual([0, 0, 3]);
  expect([...clarityAlong(c, p, "2027-01-11")!]).toEqual([2, 2, 255]);
  expect(clarityAlong(c, p, "2027-01-12")).toBeNull();
  for (const other of [undefined, { set: "ba9876543210", steps: ["013", "20-"] }, { set: SET, steps: ["01", "20"] }]) expect(clarityAlong(daily(other), p, "2027-01-10")).toBeNull();
});

it("(T2192) may say from which zoom each stretch's river is drawn, for every stretch or not at all", () => {
  expect([decodeClarityPlaces(file(), SET).z, decodeClarityPlaces(file({ z: [6, 13, 4] }), SET).z]).toEqual([null, [6, 13, 4]]);
  for (const z of [null, [6, 13], [6, 13, 3], [6, 14, 4], [6, 7.5, 4], "6"]) expect(() => decodeClarityPlaces(file({ z }), SET)).toThrow(/z is no list of 3 zooms/);
});

it("the daily file: a set and as many days as the sections have, or refused", () => {
  expect(daily().stretches).toBeNull();
  const bad: [unknown, RegExp][] = [[null, /not a set/], [{ set: SET, steps: ["0", "1"], more: 1 }, /not a set/], [{ set: "x", steps: ["0", "1"] }, /set of stretches is "x"/],
    [{ set: SET, steps: ["0"] }, /for 2 days/], [{ set: SET, steps: "01" }, /for 2 days/], [{ set: SET, steps: ["", ""] }, /0 stretches/], [{ set: SET, steps: [1, 2] }, /0 stretches/],
    [{ set: SET, steps: ["01", "0"] }, /day 1 is not 2 long/], [{ set: SET, steps: ["0", "4"] }, /holds "4"/], [{ set: SET, steps: ["0".repeat(50_001), "0"] }, /50001 stretches/]];
  for (const [s, why] of bad) expect(() => daily(s), JSON.stringify(s)?.slice(0, 60)).toThrow(why);
});

it("refuses a places file out of shape or of another set", () => {
  const bad: [object, RegExp][] = [[{ format: "clarity-places/2" }, /not a clarity-places\/1/], [{ set: "x" }, /set is "x"/], [{ set: "ba9876543210" }, /of the set ba9876543210, not/],
    [{ n: [] }, /no list/], [{ n: 3 }, /no list/], [{ n: [3.5] }, /n holds 3.5/], [{ n: [4, -1] }, /n holds -1/], [{ n: [0, 0] }, /0 points/], [{ n: [400_001] }, /400001 points/],
    [{ lat: [1, 2] }, /lat is not a list of 3/], [{ lon: "abc" }, /lon is not a list of 3/], [{ lat: [497_000, "1", 2] }, /lat holds "1"/],
    [{ lat: [469_999, 0, 0] }, /lat 46.9999 is not/], [{ lat: [610_001, 0, 0] }, /lat 61.0001/], [{ lon: [-1_420_001, 0, 0] }, /lon -142.0001/], [{ lon: [-1_129_999, 0, 0] }, /lon -112.9999/]];
  for (const [over, why] of bad) expect(() => decodeClarityPlaces(file(over), SET), JSON.stringify(over)).toThrow(why);
  for (const doc of [null, [], "x"]) expect(() => decodeClarityPlaces(doc, SET)).toThrow(/not a/);
});

it("the index: the file of this set, null for none, and a bad one throws", () => {
  const ref = (over: object = {}) => ({ format: "clarity-places/1", set: SET, file: named, ...over });
  expect(clarityPlacesRef({ clarity_places: [ref({ set: "ba9876543210" }), ref({ format: "clarity-places/2" }), ref()] }, SET)).toEqual(named);
  for (const index of [null, {}, { clarity_places: null }, { clarity_places: [] }, { clarity_places: [ref({ set: "ba9876543210" })] }]) expect(clarityPlacesRef(index, SET)).toBeNull();
  expect(() => clarityPlacesRef({ clarity_places: {} }, SET)).toThrow(/no list/);
  expect(() => clarityPlacesRef({ clarity_places: [ref({ file: { ...named, url: "../p.json" } })] }, SET)).toThrow(/url/);
});
