/**
 * (T1572) THE SPOT SHARE LINK, format v1: what is minted is read back whole (with and without visits), and the fragment — untrusted
 * input — is refused when its version, size, place, day, water, visits or text are wrong. The words are pinned whole (AGENTS 33).
 */
import { deflateSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { LINK_WARN, MAX_FRAGMENT, MAX_JSON, SPOT_LINK_LIMITS, SPOT_LINK_WORDS, mintSpotLink, parseSpotLink, spotLinkDay, spotLinkPlace, spotLinkVisitDay, type SharedSpot } from "./spotLink";

const O = "https://canifishthis.ca";
const frag = (l: string) => l.slice(l.indexOf("#"));
const SPOT: SharedSpot = { lat: 49.3812, lon: -121.9445, name: "Bar, below the bridge", note: "Park at the gate.\nWalk 5 min.", date: "2026-12-14", visits: [] };
const why = (s: string) => { const r = parseSpotLink(s); return r.ok ? "ok" : r.why; };
/** a link from raw JSON, as a hostile sender could make it */
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64url");
const raw = (o: unknown) => `#v1.${b64(deflateSync(strToU8(typeof o === "string" ? o : JSON.stringify(o))))}`;
const good = { n: "x", la: 49, lo: -123, a: "", d: "" };

describe("mintSpotLink", () => {
  it("is a fragment link, v1, and holds no readable place or name in the path or query", () => {
    const l = mintSpotLink(O, SPOT);
    expect(l.startsWith("https://canifishthis.ca/spot/#v1.")).toBe(true);
    expect(l).not.toContain("?");
    expect(/^https:\/\/canifishthis\.ca\/spot\/#v1\.[A-Za-z0-9_-]+$/.test(l)).toBe(true);
  });
  it("reads back whole: place to 5 decimals, text, day", () => {
    expect(parseSpotLink(mintSpotLink(O, SPOT))).toEqual({ ok: true, spot: SPOT });
  });
  it("round-trips the water, gauge and parking, and none of them when absent", () => {
    const full: SharedSpot = { ...SPOT, parking: { lat: 49.38, lon: -121.94 }, item: "gnis:3062", waterName: "Vedder River", station: "08MH001" };
    expect(parseSpotLink(mintSpotLink(O, full))).toEqual({ ok: true, spot: full });
    const bare = parseSpotLink(mintSpotLink(O, SPOT));
    expect(bare.ok && Object.keys(bare.spot).sort()).toEqual(["date", "lat", "lon", "name", "note", "visits"]);
  });
  it("(review) a real long wsc: id (52 and 56 characters) round-trips whole; an id the reader would refuse is left out, not sent", () => {
    for (const item of ["wsc:100-019698-561179-672700-176000-321000-316300-394900", "wsc:" + Array.from({ length: 8 }, () => "123456").join("-")]) {
      const full: SharedSpot = { ...SPOT, item, waterName: "Long water" };
      expect(parseSpotLink(mintSpotLink(O, full))).toEqual({ ok: true, spot: full });
    }
    const bad = parseSpotLink(mintSpotLink(O, { ...SPOT, item: "bad id with spaces", waterName: "Vedder River" }));
    expect(bad).toMatchObject({ ok: true });
    expect(bad.ok && bad.spot.item).toBeUndefined();
    expect(bad.ok && bad.spot.waterName).toBe("Vedder River");
  });
  it("round-trips visits, with stars and clarity or none, and keeps only what a visit is: no photos, no record", () => {
    const v = [{ at: 1_765_000_000_000, rating: 4, clarity: 2, notes: "Nice bar, 3 fish\nclear" }, { at: 1_766_000_000_000, rating: null, clarity: null, notes: "" }];
    const r = parseSpotLink(mintSpotLink(O, { ...SPOT, visits: v }));
    expect(r).toEqual({ ok: true, spot: { ...SPOT, visits: v } });
    const withExtras = mintSpotLink(O, { ...SPOT, visits: [{ ...v[0]!, photos: ["p.jpg"], weather: { t: 1 }, reading: { q: 2 } } as never] });
    expect(JSON.stringify(parseSpotLink(withExtras))).not.toMatch(/photos|weather|reading|p\.jpg/);
  });
  it("rounds an at to whole seconds", () => {
    const r = parseSpotLink(mintSpotLink(O, { ...SPOT, visits: [{ at: 1_765_000_000_999, rating: 3, clarity: null, notes: "" }] }));
    expect(r.ok && r.spot.visits[0]!.at).toBe(1_765_000_000_000);
  });
  it("cuts a long name and note, and keeps the newest visits when there are too many; the result still reads", () => {
    const visits = Array.from({ length: SPOT_LINK_LIMITS.visits + 20 }, (_, i) => ({ at: 1_700_000_000_000 + i * 86_400_000, rating: 3, clarity: null, notes: "n" }));
    const r = parseSpotLink(mintSpotLink(O, { ...SPOT, name: "n".repeat(300), note: "x".repeat(2000), visits }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Array.from(r.spot.name)).toHaveLength(SPOT_LINK_LIMITS.name);
    expect(r.spot.name.endsWith("…")).toBe(true);
    expect(Array.from(r.spot.note)).toHaveLength(SPOT_LINK_LIMITS.note);
    expect(r.spot.visits).toHaveLength(SPOT_LINK_LIMITS.visits);
    expect(r.spot.visits.at(-1)!.at).toBe(visits.at(-1)!.at);
  });
  it("leaves out a day that is not one, and drops control and direction characters", () => {
    const r = parseSpotLink(mintSpotLink(O, { ...SPOT, name: "A‮b\u0007c", note: "x​y", date: "2026-02-30" }));
    expect(r).toEqual({ ok: true, spot: { ...SPOT, name: "Abc", note: "xy", date: "" } });
  });
  it("keeps non-English letters", () => {
    expect(parseSpotLink(mintSpotLink(O, { ...SPOT, name: "Pêche à l'été 魚" }))).toMatchObject({ ok: true, spot: { name: "Pêche à l'été 魚" } });
  });
  it("a spot with 10 visits with notes is a link a sharer can send (under the warning length)", () => {
    const notes = ["Low clear water, 3 fish on a small nymph.", "Cold morning, nothing until noon.", "Busy: four anglers on the bar."];
    const visits = Array.from({ length: 10 }, (_, i) => ({ at: 1_760_000_000_000 + i * 6 * 86_400_000, rating: (i % 5) + 1, clarity: (i % 4) + 1, notes: notes[i % 3]! }));
    const l = mintSpotLink(O, { ...SPOT, item: "gnis:3062", waterName: "Vedder River", station: "08MH001", visits });
    expect(l.length).toBeLessThan(LINK_WARN);
  });
});

describe("parseSpotLink: a good link", () => {
  it("with or without the # or the address", () => {
    const l = mintSpotLink(O, SPOT);
    for (const s of [l, frag(l), frag(l).slice(1)]) expect(parseSpotLink(s)).toEqual({ ok: true, spot: SPOT });
  });
  it("the edges of the globe, and no name, note or day", () => {
    expect(parseSpotLink(raw({ ...good, la: 90, lo: 180 })).ok).toBe(true);
    expect(parseSpotLink(raw({ ...good, la: -90, lo: -180 })).ok).toBe(true);
    expect(parseSpotLink(raw({ la: 1, lo: 2, n: "", a: "" }))).toEqual({ ok: true, spot: { lat: 1, lon: 2, name: "", note: "", date: "", visits: [] } });
  });
});

describe("parseSpotLink: a link that is refused", () => {
  it("empty, no version, another version, and the plain form that never shipped", () => {
    expect(why("")).toBe("empty"); expect(why("#")).toBe("empty");
    expect(why("#49,-123,a,b,2026-01-01")).toBe("version");
    expect(why("#v2.abc")).toBe("version");
    expect(why("#V1.abc")).toBe("version");
    expect(why(`${raw(good).replace("#v1.", "#v2.")}`)).toBe("version");
  });
  it("not base64url, or not deflate, or empty after the version", () => {
    expect(why("#v1.")).toBe("encoding");
    expect(why("#v1.a")).toBe("encoding");
    expect(why("#v1.@@@@")).toBe("encoding");
    expect(why("#v1.a+b/")).toBe("encoding");
    expect(why(`#v1.${b64(strToU8("this is not deflate at all, honestly"))}`)).toBe("encoding");
  });
  it("a fragment over the cap, before it is decoded", () => {
    expect(why(`#v1.${"A".repeat(MAX_FRAGMENT)}`)).toBe("too long");
  });
  it("a zip bomb: small to send, huge when decoded, is refused by size without being read", () => {
    const bomb = deflateSync(strToU8(`{"n":"${"a".repeat(MAX_JSON * 20)}"}`));
    expect(bomb.length).toBeLessThan(MAX_FRAGMENT / 2);
    expect(why(`#v1.${b64(bomb)}`)).toBe("size");
    const edge = deflateSync(strToU8(JSON.stringify({ ...good, a: "x".repeat(400) }) + " ".repeat(MAX_JSON)));
    expect(why(`#v1.${b64(edge)}`)).toBe("size");
  });
  it("JSON that is not an object", () => {
    for (const j of ["not json", "[]", "5", "null", '"s"', "{"]) expect(why(raw(j))).toBe("json");
  });
  it("a place off the globe or not a number", () => {
    for (const p of [{ la: 91 }, { la: -91 }, { lo: 181 }, { lo: -180.5 }, { la: "49" }, { lo: null }, { la: undefined }, { la: 1e999 }, { la: NaN }]) expect(why(raw({ ...good, ...p }))).toBe("place");
    expect(why(raw({ ...good, p: [1] }))).toBe("place");
    expect(why(raw({ ...good, p: [95, 0] }))).toBe("place");
  });
  it("a name or note over the limit, or not text", () => {
    expect(why(raw({ ...good, n: "n".repeat(SPOT_LINK_LIMITS.name + 1) }))).toBe("name");
    expect(why(raw({ ...good, n: "n".repeat(SPOT_LINK_LIMITS.name) }))).toBe("ok");
    expect(why(raw({ ...good, a: "x".repeat(SPOT_LINK_LIMITS.note + 1) }))).toBe("note");
    expect(why(raw({ ...good, a: "x".repeat(SPOT_LINK_LIMITS.note) }))).toBe("ok");
    expect(why(raw({ ...good, n: 5 }))).toBe("text");
    expect(why(raw({ ...good, a: ["x"] }))).toBe("text");
  });
  it("control and direction characters, and a newline in a name", () => {
    for (const bad of ["a\u0000b", "‮evil", "hid​den", "a\nb", "a\tb"]) expect(why(raw({ ...good, n: bad }))).toBe("text");
    expect(why(raw({ ...good, a: "two\nlines" }))).toBe("ok");
    expect(why(raw({ ...good, a: "bell\u0007" }))).toBe("text");
  });
  it("(T1838) reads a joined emoji and a Persian half-space, in a name, a note, a water and a visit, and sends them", () => {
    const FAMILY = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467} beach", PERSIAN = "\u0631\u0648\u062F\u062E\u0627\u0646\u0647\u200C\u06CC";
    expect(parseSpotLink(raw({ ...good, n: FAMILY, a: PERSIAN, w: ["", PERSIAN, ""], v: [[1765000000, 0, 0, FAMILY]] })))
      .toMatchObject({ ok: true, spot: { name: FAMILY, note: PERSIAN, waterName: PERSIAN, visits: [{ notes: FAMILY }] } });
    const sent = parseSpotLink(mintSpotLink(O, { ...SPOT, name: FAMILY, note: PERSIAN, waterName: PERSIAN, visits: [{ at: 1765000000000, rating: null, clarity: null, notes: FAMILY }] }));
    expect(sent).toMatchObject({ ok: true, spot: { name: FAMILY, note: PERSIAN, waterName: PERSIAN, visits: [{ notes: FAMILY }] } });
  });
  it("(T1838) a name cut inside a joined emoji does not end in a joiner", () => {
    // 77 letters, then a family: the cut falls right after its first joiner
    const r = parseSpotLink(mintSpotLink(O, { ...SPOT, name: `${"n".repeat(77)}\u{1F468}\u200D\u{1F469}\u200D\u{1F467}` }));
    expect(r).toMatchObject({ ok: true, spot: { name: `${"n".repeat(77)}\u{1F468}…` } });
  });
  it("a day that is not one", () => {
    for (const d of ["2026-13-01", "2026-02-30", "2027-02-29", "1999-12-31", "2101-01-01", "2026-1-1", "yesterday", 5, null]) expect(why(raw({ ...good, d }))).toBe("date");
    expect(why(raw({ ...good, d: "2028-02-29" }))).toBe("ok");
  });
  it("a water that is not one", () => {
    for (const w of ["x", ["a"], ["bad id", "", ""], ["gnis:1", "", "no good!"], ["gnis:1", "a\nb", ""], [1, "", ""], ["gnis:1", "n".repeat(81), ""]]) expect(why(raw({ ...good, w }))).toBe("water");
    expect(why(raw({ ...good, w: ["gnis:3062", "Vedder", "08MH001"] }))).toBe("ok");
  });
  it("visits that are not visits: too many, wrong shape, a time out of range, a rating that is not whole 0-5", () => {
    const v = (x: unknown) => raw({ ...good, v: x });
    expect(why(v("x"))).toBe("visits");
    expect(why(v(Array.from({ length: SPOT_LINK_LIMITS.visits + 1 }, () => [1_700_000_000, 3, 0, ""])))).toBe("visits");
    expect(why(v([[1_700_000_000, 3, 0]]))).toBe("visits");
    expect(why(v([["x", 3, 0, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000.5, 3, 0, ""]]))).toBe("visits");
    expect(why(v([[100, 3, 0, ""]]))).toBe("visits");
    expect(why(v([[1e12, 3, 0, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 6, 0, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000, -1, 0, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 2.5, 0, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 3, 9, ""]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 3, 0, "x".repeat(SPOT_LINK_LIMITS.visitNote + 1)]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 3, 0, "bad‮"]]))).toBe("visits");
    expect(why(v([[1_700_000_000, 3, 0, "ok"]]))).toBe("ok");
  });
  it("markup is not refused: it is text, drawn as text", () => {
    expect(parseSpotLink(raw({ ...good, n: "<img src=x onerror=alert(1)>", a: "<script>alert(1)</script>" }))).toMatchObject({ ok: true, spot: { name: "<img src=x onerror=alert(1)>", note: "<script>alert(1)</script>" } });
  });
  it("never throws, whatever it is given", () => {
    for (const s of ["#%", "#v1.%%%", "#v1." + "A".repeat(100), "javascript:alert(1)", "#v1.////", "\u0000", "#v1.___-"]) expect(() => parseSpotLink(s)).not.toThrow();
  });
});

describe("what a reader sees", () => {
  it("the place and the days", () => {
    expect(spotLinkPlace({ lat: 49.3812, lon: -121.9445 })).toBe("49.38120, -121.94450");
    expect(spotLinkDay("2026-12-14")).toBe("14 Dec 2026");
    expect(spotLinkDay("")).toBe("");
    expect(spotLinkVisitDay(Date.UTC(2026, 11, 15, 5, 0))).toBe("14 Dec 2026");
    // (T1701) a winter before March 2026 was UTC-8: 23:47 on the 9th
    expect(spotLinkVisitDay(Date.parse("2023-01-10T07:47:00Z"))).toBe("9 Jan 2023");
  });
  it("the words, whole", () => {
    expect(SPOT_LINK_WORDS.ask).toBe("Add this spot to your spots?");
    expect(SPOT_LINK_WORDS.bad).toBe("This link does not show a spot. It may be cut short or changed. Ask the sender to share the spot again.");
    expect(SPOT_LINK_WORDS.privacy).toBe("The spot is in the link. We do not keep it. If you open it on our map, our server sees the area so it can draw the map.");
    expect(SPOT_LINK_WORDS.includeVisits(3)).toBe("Include my visits (3)");
    expect(SPOT_LINK_WORDS.includeVisitsDetail).toBe("Sends the day, stars, water clarity and notes of each visit. Photos are never sent.");
    expect(SPOT_LINK_WORDS.tooLong).toBe("This link is too long to send with the visits. You can share the spot without them.");
    expect(SPOT_LINK_WORDS.addFailed).toBe("The spot could not be saved. Please try again.");
    expect(SPOT_LINK_WORDS.already).toBe("You already have a spot with this name at this place.");
    expect(SPOT_LINK_WORDS.visitsHeading(2)).toBe("Visits (2)");
    expect(SPOT_LINK_WORDS.visitsApp).toBe("The app fills in the flow and weather for these days again.");
  });
});
