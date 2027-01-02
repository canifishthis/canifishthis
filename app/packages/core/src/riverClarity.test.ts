/** (T2178) The clarity file of the gauge feed: its days are dates, what it leaves out has no answer, and anything out of shape is refused. */
import { expect, it } from "vitest";
import { CLARITY_MOST_HOURS, clarityCurrent, clarityOn, clarityRef, decodeRiverClarity } from "./riverClarity";

const H = "0123456789abcdef", AT = "2027-01-10T13:30:00.000Z";
// three sections: 7, 12 and 4,000,000,012
const file = (over: object = {}) => ({ format: "river-clarity/1", section_handles: H, made_at: AT, from: "2027-01-10", sid: [7, 5, 4_000_000_000],
  steps: ["013", "023", "03-", "01-"], sure: "012", ...over });
const named = { url: "clarity/a.json", bytes: 100, sha256: "a".repeat(64) };
const ref = (over: object = {}) => ({ format: "river-clarity/1", section_handles: H, file: named, ...over });

it("answers a section by the date, and nothing outside the file's sections and days", () => {
  const c = decodeRiverClarity(file(), H);
  expect(c.days).toEqual(["2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13"]);
  expect(c.days.map((d) => clarityOn(c, 12, d)?.step)).toEqual([1, 2, 3, 1]);
  expect(clarityOn(c, 7, "2027-01-10")).toEqual({ step: 0, sure: 0 });
  expect(clarityOn(c, 4_000_000_012, "2027-01-11")).toEqual({ step: 3, sure: 2 });
  for (const [sid, day] of [[4_000_000_012, "2027-01-12"], [8, "2027-01-10"], [0, "2027-01-10"], [7, "2027-01-09"], [7, "2027-01-14"]] as const)
    expect([sid, day, clarityOn(c, sid, day)]).toEqual([sid, day, null]);
});

it("may be read for 30 hours, and not from ahead of the clock", () => {
  const c = decodeRiverClarity(file(), H), at = Date.parse(AT), hour = 3_600_000;
  expect([0, CLARITY_MOST_HOURS * hour, CLARITY_MOST_HOURS * hour + 1, -hour, -hour - 1].map((d) => clarityCurrent(c, at + d))).toEqual([true, true, false, true, false]);
});

it("refuses a file out of shape, for other sections, or with a key this app does not know", () => {
  const bad: [object, RegExp][] = [[{ format: "river-clarity/2" }, /not a river-clarity\/1/], [{ section_handles: "x" }, /cut for section handles x/], [{ winter: 1 }, /has winter/],
    [{ made_at: "2027-01-10" }, /made_at/], [{ made_at: null }, /made_at/], [{ from: "2027-02-30" }, /from/], [{ from: 3 }, /from/], [{ sid: {} }, /no list/], [{ steps: "013" }, /no list/],
    [{ sid: [], steps: [""], sure: "" }, /0 sections/], [{ steps: [] }, /0 days/], [{ steps: ["013", "013", "013", "013", "013"] }, /5 days/], [{ sid: [7, 0, 1] }, /sid step is 0/],
    [{ sid: [7, 1.5, 1] }, /sid step is 1.5/], [{ sid: [7, 5, 4_294_967_295] }, /past the last/], [{ steps: ["01"] }, /day 0 is not 3 long/], [{ steps: ["014"] }, /holds "4"/],
    [{ steps: ["0/1"] }, /holds "\/"/], [{ sure: "01-" }, /sure holds "-"/], [{ sure: "013" }, /sure holds "3"/]];
  for (const [over, why] of bad) expect(() => decodeRiverClarity(file(over), H), JSON.stringify(over)).toThrow(why);
  for (const doc of [null, [], "x"]) expect(() => decodeRiverClarity(doc, H)).toThrow(/not a/);
});

it("the index: the file for this cut of the sections, null for none, and a bad one throws", () => {
  expect(clarityRef({ clarity: [ref({ section_handles: "other" }), ref({ format: "river-clarity/2" }), ref()] }, H)).toEqual(named);
  for (const index of [null, {}, { clarity: null }, { clarity: [] }, { clarity: [ref({ section_handles: "other" })] }]) expect(clarityRef(index, H)).toBeNull();
  expect(() => clarityRef({ clarity: {} }, H)).toThrow(/no list/);
  for (const [f, why] of [[null, /is no file/], [{ ...named, url: "../a.json" }, /url/], [{ ...named, url: "https://x.example/a.json" }, /url/], [{ ...named, sha256: "a" }, /sha256/],
    [{ ...named, bytes: 0 }, /bytes/], [{ ...named, bytes: 4_000_001 }, /bytes/]] as const) expect(() => clarityRef({ clarity: [ref({ file: f })] }, H)).toThrow(why);
});
