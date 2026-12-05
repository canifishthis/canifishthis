/** (T723 G8) "Directions" goes to Apple Maps on an iPhone and to Google Maps everywhere else (Android unchanged). */
import { describe, expect, it } from "vitest";
import { androidGeoUrl, DIRECTIONS_WORDS, directionsUrl, IOS_MAP_APPS, iosDirectionsUrl, iosMenu, iosProbe } from "./spotWords";

describe("directionsUrl", () => {
  it("iOS: the Apple Maps universal link", () => {
    expect(directionsUrl("ios", 49.25, -123.1)).toBe("http://maps.apple.com/?daddr=49.25,-123.1");
  });
  it("Android and web: the Google Maps link, byte for byte what the app opened before", () => {
    const g = "https://www.google.com/maps/dir/?api=1&destination=49.25,-123.1";
    expect([directionsUrl("android", 49.25, -123.1), directionsUrl("web", 49.25, -123.1)]).toEqual([g, g]);
  });
});

describe("the phone's own menu (T1423)", () => {
  it("iPhone: one link per app, latitude before longitude", () => {
    expect(IOS_MAP_APPS.map((a) => iosDirectionsUrl(a.id, 49.25, -123.1))).toEqual([
      "http://maps.apple.com/?daddr=49.25,-123.1",
      "comgooglemaps://?daddr=49.25,-123.1&directionsmode=driving",
      "waze://?ll=49.25,-123.1&navigate=yes",
    ]);
  });
  it("Android: a geo link, a point on the south-west side keeps its minus signs", () => {
    expect(androidGeoUrl(49.25, -123.1)).toBe("geo:49.25,-123.1?q=49.25,-123.1");
    expect(androidGeoUrl(-33.5, 151.2)).toBe("geo:-33.5,151.2?q=-33.5,151.2");
  });
  it("each app is probed by its own scheme", () => {
    expect(IOS_MAP_APPS.map(iosProbe)).toEqual(["maps://", "comgooglemaps://", "waze://"]);
  });
  it("the menu lists only the apps that can open, in order", () => {
    expect(iosMenu({ apple: true, google: false, waze: true })).toEqual([{ id: "apple", name: "Apple Maps" }, { id: "waze", name: "Waze" }]);
    expect(iosMenu({ apple: false, google: false, waze: false })).toEqual([]);
  });
  it("the words, whole", () => {
    expect(DIRECTIONS_WORDS).toEqual({ title: "Directions to the parking", message: "Choose a map app.", cancel: "Cancel" });
  });
});
