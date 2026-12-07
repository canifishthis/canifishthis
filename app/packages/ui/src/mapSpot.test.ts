/**
 * (T1264) The map's spot in the address: the parameter names, the rounding, the "a water link wins" order, and that
 * no section id or dense id is ever written (AGENTS 5).
 */
import { describe, expect, it } from "vitest";
import { HOME, reduce } from "./route";
import { SPOT_KEYS, mapSpotOf, parseMapSpot, spotRoute, withSpot } from "./mapSpot";
import { parseStartLink } from "./startLink";

describe("(T1264) the map's spot in the address", () => {
  it("is lat, lon and z, rounded to a metre and a hundredth of a zoom", () => {
    expect(SPOT_KEYS).toEqual(["lat", "lon", "z"]);
    expect(withSpot("", { lat: 49.123456789, lon: -121.987654321, zoom: 10.12345 })).toBe("?lat=49.12346&lon=-121.98765&z=10.12");
    expect(withSpot("?theme=dark&lat=1&lon=2&z=3", { lat: 50, lon: -120, zoom: 8 })).toBe("?theme=dark&lat=50&lon=-120&z=8");
  });

  it("keeps the other keys and takes the spot out when given none", () => {
    expect(withSpot("?lat=1&lon=2&z=3&theme=dark", null)).toBe("?theme=dark");
    expect(withSpot("?lat=1&lon=2&z=3", null)).toBe("");
  });

  it("reads back what it wrote (a reload lands on the same centre and zoom)", () => {
    const s = { lat: 49.15, lon: -121.85, zoom: 12.5 };
    expect(parseMapSpot(withSpot("", s))).toEqual(s);
    expect(withSpot(withSpot("", s), parseMapSpot(withSpot("", s)))).toBe(withSpot("", s));
  });

  it("names nothing when the page names none, and refuses a part or a bad value by name", () => {
    expect(parseMapSpot("")).toBeNull();
    expect(parseMapSpot("?theme=dark")).toBeNull();
    expect(() => parseMapSpot("?lat=49&lon=-121")).toThrow("start link: lat=49 is not a map spot without z");
    expect(() => parseMapSpot("?lat=99&lon=-121&z=5")).toThrow("lat=99 is not a latitude");
    expect(() => parseMapSpot("?lat=49&lon=-200&z=5")).toThrow("lon=-200 is not a longitude");
    expect(() => parseMapSpot("?lat=49&lon=-121&z=abc")).toThrow("z=abc is not a zoom");
  });

  it("is the camera only when the link opens no water: a water link wins", () => {
    const at = "&lat=49.1&lon=-121.9&z=11";
    const link = (q: string) => parseStartLink(q);
    // the page names only a spot: it is the camera
    expect(mapSpotOf("?lat=49.1&lon=-121.9&z=11", link("?lat=49.1&lon=-121.9&z=11"))).toEqual({ lat: 49.1, lon: -121.9, zoom: 11 });
    // a water, a place, a show, a box, a gauge or an open spot beside it wins
    for (const q of [`?regs=wsc:100-019698-831000${at}`, `?blk=123&m=40${at}`, `?show=wsc:100-019698-831000${at}`,
                     `?fit=-122,49,-121,50${at}`, `?gauge=08MF005${at}`, `?spot=abc${at}`])
      expect(mapSpotOf(q, link(q)), q).toBeNull();
    // a browse tab beside it keeps the camera
    expect(mapSpotOf(`?browse=conditions${at}`, link(`?browse=conditions${at}`))?.zoom).toBe(11);
  });

  it("is in the address only on the browse map, and never carries a section id or dense id", () => {
    expect(spotRoute(HOME)).toBe(true);
    expect(spotRoute(reduce(HOME, { type: "openSpot", id: "s1" }))).toBe(false);
    const q = withSpot("?regs=wsc:100-019698-831000", { lat: 49, lon: -121, zoom: 9 });
    expect([...new URLSearchParams(q).keys()].filter((k) => !["regs", ...SPOT_KEYS].includes(k as never))).toEqual([]);
    expect(withSpot("", { lat: 49, lon: -121, zoom: 9 })).not.toMatch(/sid|section|dense/i);
  });
});
