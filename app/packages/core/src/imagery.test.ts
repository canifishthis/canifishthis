/**
 * SATELLITE IS ONLINE-ONLY (owner 2026-10-21, decisions.md): Esri World Imagery shows while the device can reach it,
 * and the drawn map shows otherwise, with the reader's choice kept. The reachability rule and the words are pure, here.
 */
import { describe, expect, it } from "vitest";
import { basemapInUse, IMAGERY, IMAGERY_CREDIT, IMAGERY_START, imageryProbeUrl, imageryReach, imageryRefused, imageryUp, probeAnswer,
         withImageryCredit, type ImageryEvent, type ImageryProvider } from "./imagery";

const run = (events: ImageryEvent[], start = IMAGERY_START) => events.reduce(imageryReach, start);

describe("imagery reachability", () => {
  it("starts up: a device that has not said it is offline is assumed online, and nothing has failed", () => {
    expect(IMAGERY_START).toEqual({ online: true, failed: false, refused: false });
    expect(imageryUp(IMAGERY_START)).toBe(true);
  });

  it("offline is down; online again is up by itself", () => {
    expect([run([{ type: "offline" }]), run([{ type: "offline" }, { type: "online" }])].map(imageryUp))
      .toEqual([false, true]);
  });

  it("a failed tile or probe is down even while the device says it is online; a probe that answers brings it back", () => {
    expect([run([{ type: "failed" }]), run([{ type: "failed" }, { type: "reached" }]),
            run([{ type: "failed" }, { type: "online" }])].map(imageryUp))
      .toEqual([false, true, true]);
  });

  it("(T1415) a refusal is down and said apart; a later outage, an answer or coming back online clears the refusal; offline hides it", () => {
    const at = (events: ImageryEvent[]) => { const s = run(events); return `${imageryUp(s)} ${imageryRefused(s)}`; };
    expect([at([{ type: "refused" }]), at([{ type: "refused" }, { type: "failed" }]), at([{ type: "refused" }, { type: "reached" }]),
            at([{ type: "refused" }, { type: "online" }]), at([{ type: "refused" }, { type: "offline" }])])
      .toEqual(["false true", "false false", "true false", "true false", "false false"]);
  });

  it("(T1415) a probe's HTTP status: 2xx up; 401 / 403 refused (the key or token); 429 limited; no answer, 404, 5xx down", () => {
    expect([200, 204, 401, 403, 429, undefined, 0, 404, 500, 503].map(probeAnswer))
      .toEqual(["up", "up", "refused", "refused", "limited", "down", "down", "down", "down", "down"]);
  });

  it("a reached probe does not override the device saying it is offline", () => {
    expect(imageryUp(run([{ type: "offline" }, { type: "reached" }]))).toBe(false);
  });

  it("a 404 is a hole in the imagery (blankTile=false), not an outage; anything else is", () => {
    expect([404, 0, undefined, 401, 403, 500, 503].map(IMAGERY.outage))
      .toEqual([false, true, true, true, true, true, true]);
  });
});

describe("the basemap actually drawn", () => {
  it("satellite only while it is reachable; the drawn map otherwise; the drawn map whatever the reach", () => {
    expect([basemapInUse("satellite", true, IMAGERY, false), basemapInUse("satellite", false, IMAGERY, false),
            basemapInUse("map", true, IMAGERY, false), basemapInUse("map", false, IMAGERY, false)])
      .toEqual(["satellite", "map", "map", "map"]);
  });

  it("(T1154) a provider that keeps nothing offline is not drawn unreached, even said to be held; one kept as files is, where held", () => {
    const file: ImageryProvider = { ...IMAGERY, offline: "file" };
    expect([basemapInUse("satellite", false, IMAGERY, true), basemapInUse("satellite", false, file, true),
            basemapInUse("satellite", false, file, false), basemapInUse("map", false, file, true), basemapInUse("map", false, IMAGERY, true)])
      // (T1541) held satellite under the Corridors layer (chosen ground: the map) never switches the ground: the map's own
      .toEqual(["map", "satellite", "map", "map", "map"]);
  });

  it("the Layers sheet's reason line, whole", () => {
    expect(IMAGERY.words.offline).toBe(
      "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself.");
  });
});

describe("the imagery credit", () => {
  it("Esri's required credit: Powered by Esri and the service's copyrightText, whole", () => {
    expect(IMAGERY_CREDIT).toBe(
      "Satellite imagery: Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community");
  });

  it("is listed while satellite is drawn, and not otherwise", () => {
    const base = ["Basemap © OpenStreetMap contributors · © Protomaps", "Weather from Open-Meteo.com (CC BY 4.0)"];
    expect(withImageryCredit(base, "satellite", IMAGERY)).toEqual([...base, IMAGERY_CREDIT]);
    expect(withImageryCredit(base, "map", IMAGERY)).toEqual(base);
  });
});

describe("(T1154) the imagery provider", () => {
  it("the provider in use is Esri's: drawn by both map engines from the style's `imagery` source, kept for no offline use, its badge and words whole", () => {
    expect({ id: IMAGERY.id, engines: IMAGERY.engines, source: IMAGERY.source, offline: IMAGERY.offline, badge: IMAGERY.badge,
             note: IMAGERY.words.note, sources: IMAGERY.words.sources })
      .toEqual({ id: "esri", engines: ["maplibre-gl"], source: "imagery", offline: "none",
                 badge: "Powered by Esri", note: "Photo map · needs internet", sources: "Satellite imagery needs the internet, except areas you save for offline use." });
  });
});

describe("the probe", () => {
  it("asks for the one world tile at z0 of the template, keeping its query", () => {
    expect(imageryProbeUrl(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false"))
      .toBe("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/0/0/0?blankTile=false");
  });
});
