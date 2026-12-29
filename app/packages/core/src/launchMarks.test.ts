/** (T1119) The browse map's launches, marinas and piers: which points are marks, and the key's words. */
import { describe, expect, it } from "vitest";
import type { AccessPoint } from "./infoAccess";
import { LAUNCH_KEY, LAUNCH_MARK_WORDS, launchMarks } from "./launchMarks";

const at = (kind: AccessPoint["kind"], name: string | null, lon = -120, more: Partial<AccessPoint> = {}): AccessPoint =>
  ({ kind, lon, lat: 50, name, source: "osm", camp_sites: null, possibly_private: null, ...more });

describe("(T1119) launch marks", () => {
  it("says these three things in the key, in this order", () => {
    expect(LAUNCH_KEY.map((k) => [LAUNCH_MARK_WORDS[k.id], k.icons, k.maybe]))
      .toEqual([["Boat launch", ["sail"], false], ["Marina or pier", ["anchor"], false], ["May be private", ["sail"], true]]);
  });
  it("marks launches, marinas and named piers, a private one too; no campground and no unnamed pier", () => {
    const keep = [at("launch", null), at("launch", null, -121, { possibly_private: true }), at("marina", null, -122), at("dock", "Town Pier", -123)];
    expect(launchMarks([...keep, at("dock", null, -124), at("camp", "Camp", -125)])).toEqual(keep);
  });
  it("marks a place two waters list once, and two places twice", () => {
    expect(launchMarks([at("launch", "A"), at("launch", "A"), at("launch", "A", -121)])?.map((p) => p.lon)).toEqual([-120, -121]);
  });
  it("is null with no point to mark", () => {
    expect([launchMarks(null), launchMarks([]), launchMarks([at("camp", "Camp")])]).toEqual([null, null, null]);
  });
});
