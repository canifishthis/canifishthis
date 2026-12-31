/** (T1572) A spot from a share link: what it keeps, what it leaves null for the refresh to fill, and the duplicate check. */
import { describe, expect, it } from "vitest";
import { mintSpotLink, parseSpotLink } from "@app/core";
import { needsRefresh } from "./refresh";
import { hasSameSpot, spotFromSharedLink } from "./sharedSpot";
import { captureVisit } from "./visits";

const S = { lat: 49.0962, lon: -121.9651, name: "Bar", note: "Park at the gate.", date: "2026-12-14", visits: [] };
const NOW = Date.UTC(2026, 11, 14, 20);

describe("spotFromSharedLink", () => {
  it("is the reader's own spot made now: the sender's place, name and note, no folder, no visit, no photos", () => {
    const s = spotFromSharedLink(S, NOW, () => "spot_x");
    expect(s).toEqual({ id: "spot_x", createdAt: NOW, updatedAt: NOW, lat: 49.0962, lon: -121.9651, item: null, waterName: null, title: "Bar",
                        about: "Park at the gate.", folder: null, visits: [], gauge: { members: null, station: null, trace: null } });
  });
  it("takes the water only when this app reads its id as one, with the gauge and parking", () => {
    const s = spotFromSharedLink({ ...S, item: "gnis:3062", waterName: "Vedder River", station: "08MH001", parking: { lat: 49.1, lon: -121.9 } }, NOW);
    expect([s.item, s.waterName, s.gauge?.station, s.parking]).toEqual(["gnis:3062", "Vedder River", "08MH001", { lat: 49.1, lon: -121.9 }]);
    const bad = spotFromSharedLink({ ...S, item: "nonsense", waterName: "Vedder River" }, NOW);
    expect([bad.item, bad.waterName]).toEqual([null, null]);
  });
  // MUTATION: the key left out of the link -> the friend's visit shows the big river's flow as the creek's own
  it("(T2118) the small-water warning comes along with its gauge, in the release's words; without them the spot is not saved", async () => {
    const link = parseSpotLink(mintSpotLink("https://x.ca", { ...S, station: "08MG005", smallWater: true })), none = parseSpotLink(mintSpotLink("https://x.ca", { ...S, station: "08MG005" }));
    if (!link.ok || !none.ok) throw new Error("the link did not read");
    expect([link.spot.smallWater, none.spot.smallWater]).toEqual([true, undefined]);
    const s = spotFromSharedLink(link.spot, NOW, undefined, "Much smaller than its gauge's river.");
    expect([s.gauge, spotFromSharedLink(none.spot, NOW).gauge]).toEqual([{ members: null, station: "08MG005", trace: null, smallWater: "Much smaller than its gauge's river." },
      { members: null, station: "08MG005", trace: null }]);
    expect(() => spotFromSharedLink(link.spot, NOW)).toThrow("small-water");
    const old = spotFromSharedLink({ ...link.spot, visits: [{ at: NOW - 9 * 86_400_000, rating: 4, clarity: null, notes: "" }] }, NOW, undefined, "Much smaller than its gauge's river.");
    expect(old.visits[0]!.smallWater).toBe("Much smaller than its gauge's river.");   // its "Flow that day" is that gauge's too
    const source = { gaugeNow: async () => null, gaugeSeries: async () => null, gaugeParameters: async () => [] } as never;
    expect((await captureVisit(s, { source, visitedAt: NOW, now: NOW })).smallWater).toBe("Much smaller than its gauge's river.");
  });
  it("makes each visit from its day, stars, clarity and notes only; everything the app reads is null, so the refresh fills it", () => {
    const s = spotFromSharedLink({ ...S, visits: [{ at: NOW, rating: 5, clarity: null, notes: "late" }, { at: NOW - 86_400_000, rating: 3, clarity: 2, notes: "" }] }, NOW);
    expect(s.visits.map((v) => [v.visitedAt, v.rating, v.clarity, v.notes])).toEqual([[NOW - 86_400_000, 3, 2, ""], [NOW, 5, null, "late"]]);
    for (const v of s.visits) {
      expect([v.photos, v.reading, v.weather, v.trace, v.panel, v.createdAt]).toEqual([[], null, null, null, null, NOW]);
      expect(v.leadUp).toBeUndefined();
    }
    expect(new Set(s.visits.map((v) => v.id)).size).toBe(2);
    expect(needsRefresh(s)).toBe(true);
  });
});

describe("hasSameSpot", () => {
  const saved = [{ title: "bar ", lat: 49.0962, lon: -121.9651 }];
  it("a spot with the same name at the same place (about 30 m) is a twin", () => {
    expect(hasSameSpot(saved, { name: "Bar", lat: 49.0963, lon: -121.9652 })).toBe(true);
  });
  // MUTATION: compare the names as typed -> false: Add makes a second copy of the sender's own spot
  it("(T1838) your own link knows your spot: a joined emoji, a Persian half-space, a name longer than a link carries", () => {
    for (const title of ["👨‍👩‍👧 family beach", "رودخانه‌ی چیلیواک", "Long name ".repeat(12)]) {
      const r = parseSpotLink(mintSpotLink("https://canifishthis.ca", { ...S, name: title }));
      expect(r.ok && hasSameSpot([{ title, lat: S.lat, lon: S.lon }], r.spot), title).toBe(true);
    }
  });
  // MUTATION: compare only as this app sends a name -> false: a link an older app sent makes a second copy
  it("(T1838) a link of 1.0.0 or 1.1.0, which left the joiners out, still knows your spot", () => {
    for (const title of ["👨‍👩‍👧 family beach", "رودخانه‌ی چیلیواک"]) {
      const name = title.replace(/[\u200C\u200D]/gu, "");
      expect(name).not.toBe(title);
      expect(hasSameSpot([{ title, lat: S.lat, lon: S.lon }], { name, lat: S.lat, lon: S.lon }), title).toBe(true);
    }
  });
  it("another name, or another place, is not", () => {
    expect(hasSameSpot(saved, { name: "Bar 2", lat: 49.0962, lon: -121.9651 })).toBe(false);
    expect(hasSameSpot(saved, { name: "Bar", lat: 49.0962, lon: -121.9601 })).toBe(false);
    expect(hasSameSpot([], { name: "Bar", lat: 49, lon: -121 })).toBe(false);
  });
});
