/** (T1482) Every way a point is written, each with a real copy, and the bad input of each (rule 33: whole sentences). */
import { describe, expect, it } from "vitest";
import { ADD_COORD_WORDS, parseCoordinates } from "./addSpot";
import { decodePlusCode, FORMAT_WORDS, utmToLatLon } from "./coordinates";
import { POINT_WORDS, pointResult } from "./searchPoint";

const at = (text: string) => {
  const r = parseCoordinates(text);
  if (!r.ok) throw new Error(`${text}: ${r.why}`);
  return [r.point.lat, r.point.lon];
};
const near = (text: string, lat: number, lon: number, digits = 4) => {
  const [a, b] = at(text);
  expect(a).toBeCloseTo(lat, digits);
  expect(b).toBeCloseTo(lon, digits);
};
const why = (text: string) => { const r = parseCoordinates(text); return r.ok ? null : r.why; };

describe("decimal and degrees (as copied from other apps)", () => {
  it("Google Maps copy, Apple Maps copy, iPhone Compass copy, letter first or last", () => {
    expect(at("49.0975, -121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("49.0975° N, 121.9671° W")).toEqual([49.0975, -121.9671]);
    near("49°5′51.0″N 121°58′2.0″W", 49.0975, -121.9672, 3);
    near("N49°5.85' W121°58.03'", 49.0975, -121.9672, 3);
    near("49 5.85 N, 121 58.03 W", 49.0975, -121.9672, 3);
  });

  it("a pair written longitude first is not guessed: it gets the normal answer", () => {
    expect(why("-121.9671, 49.0975")).toBe(ADD_COORD_WORDS.badLat);
    // a westless longitude in the right order is still asked about, never guessed
    expect(why("49.0975, 121.9671")).toBe(ADD_COORD_WORDS.westless);
    expect(why("10.5, -121.9")).toBe(ADD_COORD_WORDS.outside);
  });
});

describe("map links and geo:", () => {
  it("Google Maps: the @ view, ?q=, the place data, a place with a name", () => {
    expect(at("https://www.google.com/maps/@49.0975,-121.9671,15z")).toEqual([49.0975, -121.9671]);
    expect(at("https://www.google.com/maps?q=49.0975,-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("https://www.google.com/maps?q=49.0975%2C-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("https://www.google.com/maps/place/Chehalis/data=!3d49.0975!4d-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("https://www.google.com/maps/place/49.0975,-121.9671")).toEqual([49.0975, -121.9671]);
  });

  it("a long Google place link: the pin past character 300 wins over the viewport centre", () => {
    const link = "https://www.google.com/maps/place/Chehalis+River+Fishing+Access/@49.2000,-122.2000,14z/data=!4m6!3m5!1s0x5485a1b2c3d4e5f6:0xabcdef0123456789!7e2!8m2!16s%2Fg%2F11abcdefgh?entry=ttu&g_ep=" + "EgoyMDI2MTIwOC4wIKXMDSoASAFQAw%3D%3D".repeat(12) + "!3d49.0975!4d-121.9671!5e0";
    expect(link.length).toBeGreaterThan(600);
    expect(link.indexOf("!3d49.0975")).toBeGreaterThan(300);
    expect(at(link)).toEqual([49.0975, -121.9671]);
  });

  it("Apple Maps: ll=, q=, with a name before the link", () => {
    expect(at("https://maps.apple.com/?ll=49.0975,-121.9671&q=Dropped%20Pin")).toEqual([49.0975, -121.9671]);
    expect(at("https://maps.apple.com/?q=49.0975,-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("Fishing hole https://maps.apple.com/?ll=49.0975,-121.9671")).toEqual([49.0975, -121.9671]);
  });

  it("(T1702) Google's search links, with a plus for the space, and the pin before the view", () => {
    for (const link of ["https://www.google.com/maps/search/49.0975,+-121.9671?entry=tts", "https://www.google.com/maps/search/49.0975,-121.9671",
                        "https://www.google.com/maps?q=49.0975,+-121.9671", "https://www.google.com/maps/search/?api=1&query=49.0975,-121.9671",
                        "https://www.google.com/maps/place/49.0975,-121.9671/@49.2,-122.3,12z"])
      expect(at(link), link).toEqual([49.0975, -121.9671]);
  });

  it("(T1702) a directions link is read for its end, and refused in words when the end is a name", () => {
    for (const link of ["https://maps.apple.com/?saddr=49.2,-123.1&daddr=49.0975,-121.9671", "https://maps.apple.com/?daddr=49.0975,-121.9671&saddr=49.2,-123.1",
                        "https://www.google.com/maps/dir/49.2,-123.1/49.0975,-121.9671/@49.15,-122.5,10z", "https://www.google.com/maps/dir//49.0975,-121.9671",
                        "https://www.google.com/maps/dir/49.2,-123.1/49.0975,+-121.9671/@49.15,-122.5,10z/data=!3m1!4b1",
                        "https://www.google.com/maps/dir/?api=1&origin=49.2,-123.1&destination=49.0975%2C-121.9671",
                        "https://www.openstreetmap.org/directions?engine=osrm_car&route=49.2,-123.1;49.0975,-121.9671#map=10/49.15/-122.5"])
      expect(at(link), link).toEqual([49.0975, -121.9671]);
    for (const link of ["https://www.google.com/maps/dir/49.2,-123.1/Harrison+Mills/@49.15,-122.5,10z", "https://maps.apple.com/?saddr=49.2,-123.1&daddr=Mission",
                        "https://maps.apple.com/?saddr=49.2,-123.1"])
      expect(why(link), link).toBe(FORMAT_WORDS.linkNoPoint);
  });

  it("OpenStreetMap and geo:", () => {
    expect(at("https://www.openstreetmap.org/?mlat=49.0975&mlon=-121.9671#map=15/49.0975/-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("https://www.openstreetmap.org/#map=15/49.0975/-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("geo:49.0975,-121.9671")).toEqual([49.0975, -121.9671]);
    expect(at("geo:49.0975,-121.9671?z=15")).toEqual([49.0975, -121.9671]);
  });

  it("a link with no point, and a link to a place outside B.C.", () => {
    expect(why("https://maps.app.goo.gl/AbCdEf123")).toBe(
      "This link has no coordinates in it. Open it in the map app, then copy the coordinates.");
    expect(FORMAT_WORDS.linkNoPoint).toBe(why("https://maps.app.goo.gl/AbCdEf123"));
    expect(why("geo:51.5,-0.12")).toBe(ADD_COORD_WORDS.outside);
  });
});

describe("UTM", () => {
  it("reads zone, easting and northing, with or without the band, units or the word UTM", () => {
    near("10U 563000 5438000", 49.091626, -122.137079, 4);
    near("10U 563000E 5438000N", 49.091626, -122.137079, 4);
    near("UTM 10 563000mE 5438000mN", 49.091626, -122.137079, 4);
    near("11U 300000 5600000", 50.517741, -119.821311, 4);
  });

  it("is exact to the metre against a reference transform", () => {
    const p = utmToLatLon(10, 563000, 5438000, false);
    expect(p.lat).toBeCloseTo(49.0916255, 6);
    expect(p.lon).toBeCloseTo(-122.1370794, 6);
  });

  it("bad input: a zone that is not one, an easting out of range, a point outside B.C.", () => {
    expect(why("0U 563000 5438000")).toBe(FORMAT_WORDS.utmBad);
    expect(why("61U 563000 5438000")).toBe(FORMAT_WORDS.utmBad);
    expect(why("10U 50000 5438000")).toBe(FORMAT_WORDS.utmBad);
    expect(why("10U 563000 4000000")).toBe(ADD_COORD_WORDS.outside);
    expect(FORMAT_WORDS.utmBad).toBe(
      "The app cannot read these UTM numbers. Write the zone, then the easting and the northing, like 10U 563000 5438000.");
  });
});

describe("plus codes", () => {
  it("decodes a full code to its centre (the reference code in Zurich)", () => {
    const z = decodePlusCode("8FVC9G8F+6W")!;
    expect(z.lat).toBeCloseTo(47.365562, 4);
    expect(z.lon).toBeCloseTo(8.524813, 4);
  });

  it("reads a full code in B.C., any case, with its town after it", () => {
    near("84XW32WM+X5", 49.0975, -121.9671, 3);
    near("84xw32wm+x5", 49.0975, -121.9671, 3);
    near("84XW32WM+X5 Harrison Mills", 49.0975, -121.9671, 3);
  });

  it("bad input: a short code, a code outside B.C., letters that are not code digits", () => {
    expect(why("32WM+X5 Harrison Mills")).toBe(
      "This plus code needs its town to say where it is. Copy the whole code, like 84VW6345+Q2.");
    expect(why("8FVC9G8F+6W")).toBe(ADD_COORD_WORDS.outside);
    expect(why("84XW32WA+X5")).toBe(ADD_COORD_WORDS.badCharacter("X"));
  });
});

describe("bad input stays plain", () => {
  it("nothing, a word, one number, three numbers", () => {
    expect(why("")).toBe(ADD_COORD_WORDS.empty);
    expect(why("Chehalis")).toBe(ADD_COORD_WORDS.badCharacter("C"));
    expect(why("49.0975")).toBe(ADD_COORD_WORDS.needTwo);
    expect(why("49.0975, -121.9671, 5")).toBe(ADD_COORD_WORDS.needTwo);
  });
});

describe("(T1482) a point in search", () => {
  const towns = [{ name: "Harrison Mills", lat: 49.2386, lon: -121.9453 }, { name: "Hope", lat: 49.38, lon: -121.44 }];
  it("reads any format as the first result, with the town it is near", () => {
    const r = pointResult("49.2390, -121.9480", towns)!;
    expect([r.text, r.sub, r.label]).toEqual(["49.2390, -121.9480", "Near Harrison Mills, 1 km",
                                              "Point 49.2390, -121.9480. Near Harrison Mills, 1 km"]);
    expect(pointResult("https://maps.apple.com/?ll=49.239,-121.948", towns)!.text).toBe("49.2390, -121.9480");
    expect(pointResult("geo:49.239,-121.948", towns)!.sub).toBe("Near Harrison Mills, 1 km");
  });

  it("is no point for a name, a single number or a point outside B.C.; no town within reach says so", () => {
    expect([pointResult("Chehalis", towns), pointResult("2024", towns), pointResult("51.5, -0.12", towns)]).toEqual([null, null, null]);
    // Hope is about 50 km away: past the reach of a town that names a point
    expect(pointResult("49.0975, -121.9671", [{ name: "Hope", lat: 49.38, lon: -121.44 }])!.sub).toBe("No town near this point");
    expect(pointResult("49.0975, -121.9671", [])!.sub).toBe("No town near this point");
    expect(POINT_WORDS.addSpot).toBe("Add a spot here");
    expect(POINT_WORDS.head).toBe("Point");
  });
});

describe("(CodeQL js/polynomial-redos) long white-space-padded text is read or refused fast", () => {
  const tabs = "\t".repeat(50_000);
  const fast = (text: string) => { const t0 = performance.now(); const r = parseCoordinates(text); return { r, ms: performance.now() - t0 }; };
  it("tabs inside a UTM, a link and a plus code do not hang", () => {
    for (const text of [`10U${tabs}563000${tabs}`, `UTM${tabs}10${tabs}U${tabs}563000${tabs}x`, `https://maps.example/@49.09${tabs}x`,
                        `geo:49.09${tabs}${tabs}-121.9`, `${tabs}84VW6345+Q2${tabs}`, `49${tabs}${tabs}.${tabs}`]) {
      expect(fast(text).ms).toBeLessThan(250);
    }
  });
  it("a long tab-padded good point still parses", () => {
    expect(fast(`10U\t\t\t563000\t\t,\t5438000`).r.ok).toBe(true);
    expect(fast(`https://www.google.com/maps/@49.0975\t,\t-121.9671,15z`).r.ok).toBe(true);
  });
});
