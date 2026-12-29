/**
 * (T1332 M2) THE PINNED LAKE MAP'S ACCESS MARKS: Brewster Lake's Rec Sites launches and campgrounds (the looks' points)
 * handed to the map to cluster, a key under it drawing each kind's icon beside its name; none, or null (an older release): the map as before
 * (its Depth colouring and the lake's own line unchanged), no marks and no key.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import type { AccessPoint, LakeFacts } from "@app/core";
import { LIGHT } from "../theme";

vi.mock("../MiniMap", () => ({
  MiniMap: (p: { info?: { access: unknown } | null; modes?: unknown; waterLine?: { sections: readonly number[]; box?: unknown }; height?: number }) => (
    <View><Text testID="mini-map">{JSON.stringify({ access: p.info?.access ?? null, modes: p.modes, water: p.waterLine?.sections, box: p.waterLine?.box, height: p.height })}</Text></View>
  ),
}));
const { DepthMap, DEPTH_CARD_MODES, STREAM_CARD_MODES } = await import("../InfoPanels");
afterEach(cleanup);

/** Brewster Lake (wbk:329069970): the Rec Sites points the looks drew (positions from the matched 0.10.0 sources). */
const BREWSTER: AccessPoint[] = [
  { kind: "camp", lon: -125.58904, lat: 50.07634, name: "Brewster Camp", source: "rec", camp_sites: 6, possibly_private: null },
  { kind: "launch", lon: -125.587, lat: 50.07979, name: "Apple Point", source: "rec", camp_sites: 7, possibly_private: null },
  { kind: "launch", lon: -125.57755, lat: 50.08813, name: "Brewster Lake", source: "rec", camp_sites: 19, possibly_private: null },
  { kind: "launch", lon: -125.59156, lat: 50.08027, name: "Camp 5", source: "rec", camp_sites: 5, possibly_private: null },
  { kind: "camp", lon: -125.5876, lat: 50.1146, name: "Brewster Point", source: "rec", camp_sites: 3, possibly_private: null },
];
const mount = (access?: readonly AccessPoint[] | null) =>
  render(<DepthMap testID="info-depth-map" at={{} as never} theme="light" palette={LIGHT} camera={{ lon: -125.58, lat: 50.1, zoom: 12 }}
                   sections={[13043 as never]} lakes={null} label="Depth chart map of this lake" access={access} box={[-125.6, 50.07, -125.56, 50.12]} />);

/** (T1571) with a name box, the Key stands under it (in the name's column), never at the bottom */
const mountNamed = (name: string | null) =>
  render(<DepthMap testID="info-depth-map" at={{} as never} theme="light" palette={LIGHT} camera={{ lon: -125.58, lat: 50.1, zoom: 12 }}
                   sections={[13043 as never]} lakes={null} label="Depth chart map of this lake" access={BREWSTER} height={200} name={name} />);

const openKey = () => fireEvent.click(screen.getByTestId("map-key-chip"));

describe("(T1332) the pinned lake map's access marks", () => {
  it("handed to the map to cluster; the key names each kind shown, an icon beside each", () => {
    mount(BREWSTER);
    // (T1536 A) the key is on the map, behind its Key button
    expect(screen.queryByTestId("info-depth-map-access-key")).toBeNull();
    openKey();
    const map = JSON.parse(screen.getByTestId("mini-map").textContent!);
    expect(map.access).toEqual(BREWSTER);
    expect(map.modes).toEqual(STREAM_CARD_MODES);
    expect(map.water).toEqual([13043]);
    expect(map.box).toEqual([-125.6, 50.07, -125.56, 50.12]);   // (T1742) where the map reads the lake's outline
    expect(map.height).toBe(168);
    expect(screen.getByTestId("info-depth-map-access-key").textContent).toBe("boat launchcampground");
    expect(screen.getByTestId("info-depth-map-access-key").getAttribute("aria-label")).toBe("On the map: boat launch, campground");
    // (T1401) an icon beside each name, the map's own image: one per kind shown, none for a kind not on the map
    expect(screen.getByTestId("info-depth-map-access-key-launch")).toBeTruthy();
    expect(screen.getByTestId("info-depth-map-access-key-camp")).toBeTruthy();
    expect(screen.queryByTestId("info-depth-map-access-key-marina")).toBeNull();
  });

  it("(T1354) a possibly private mark: handed to the map like the rest, and a brown line in the key", () => {
    const PRIVATE: AccessPoint = { kind: "marina", lon: -125.58, lat: 50.09, name: "Bay Marina", source: "osm", camp_sites: null,
                                   possibly_private: true };
    mount([...BREWSTER, PRIVATE]);
    openKey();
    expect(JSON.parse(screen.getByTestId("mini-map").textContent!).access).toEqual([...BREWSTER, PRIVATE]);
    // its kind has no public mark: no ink "M marina", only the brown line (T1354 review)
    expect(screen.getByTestId("info-depth-map-access-key").textContent).toBe("boat launchcampgroundmay be private");
    expect(screen.getByTestId("info-depth-map-access-key").getAttribute("aria-label"))
      .toBe("On the map: boat launch, campground, may be private");
    expect(screen.getByTestId("info-depth-map-access-key-private").textContent).toBe("may be private");
    cleanup();
    // its only mark brown: the key is the brown line alone
    mount([PRIVATE]);
    openKey();
    expect(screen.getByTestId("info-depth-map-access-key").textContent).toBe("may be private");
    expect(screen.getByTestId("info-depth-map-access-key").getAttribute("aria-label")).toBe("On the map: may be private");
  });

  it("none, null or absent: the map as before, no marks, no key", () => {
    for (const a of [[], null, undefined]) {
      mount(a);
      expect(JSON.parse(screen.getByTestId("mini-map").textContent!).access).toBeNull();
      expect(screen.queryByTestId("info-depth-map-access-key")).toBeNull();
      cleanup();
    }
  });
});

describe("(T1571, owner 2026-12-14 \"under the name\") the lake map's Key under the name box", () => {
  it("with a name box the Key is in the name's column; without one it keeps the bottom", () => {
    mountNamed("Brewster Lake");
    const name = screen.getByTestId("info-depth-map-name"), key = screen.getByTestId("info-depth-map-map-key");
    expect(key.parentElement).toBe(name.parentElement!.parentElement);
    cleanup();
    mountNamed(null);
    expect(screen.getByTestId("info-depth-map-map-key").getAttribute("style")).toContain("bottom");
  });
});

describe("(T2104) the lake's own depth bar in its Key", () => {
  const HANDLE = 13043;
  const facts = (survey: "digitised" | "sheet" | null, deepestM: number | null) => ({ facts: { surveyed: survey ? 1 : 0,
    survey: (s: number) => (s === HANDLE ? survey : null), chart: (s: number) => (s === HANDLE ? { deepestM, year: null, units: null } : null) } as unknown as LakeFacts });
  const lake = (survey: "digitised" | "sheet" | null, deepestM: number | null, access: AccessPoint[] | null = null) =>
    render(<DepthMap testID="info-depth-map" at={{} as never} theme="light" palette={LIGHT} camera={{ lon: -125.58, lat: 50.1, zoom: 12 }}
                     sections={[HANDLE as never]} lakes={facts(survey, deepestM) as never} label="Depth chart map of this lake" access={access} height={240} name="Elk Lake" />);
  const modes = () => JSON.parse(screen.getByTestId("mini-map").textContent!).modes;

  it("a lake with depth colours and no launch has a Key: the steps it has, their colours, and the same said aloud", () => {
    lake("digitised", 19);
    openKey();
    expect(screen.getByTestId("lake-depth-key").textContent).toBe("Depth in metres0251015");
    expect(screen.getByTestId("lake-depth-key").getAttribute("aria-label"))
      .toBe("Depth colours, pale to dark: 0 to 2 metres; 2 to 5 metres; 5 to 10 metres; 10 to 15 metres; 15 to 20 metres");
    expect(screen.getAllByTestId("lake-depth-swatch")).toHaveLength(5);
    expect(screen.queryByTestId("info-depth-map-access-key")).toBeNull();   // no marks: no empty "On the map" line
    expect(modes()).toEqual(DEPTH_CARD_MODES);
  });

  it("with launches the bar stands over their rows", () => {
    lake("digitised", 19, BREWSTER);
    openKey();
    expect(screen.getByTestId("lake-depth-key").compareDocumentPosition(screen.getByTestId("info-depth-map-access-key")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a lake with no depth colours is drawn the normal lake blue, and its Key has no bar", () => {
    for (const s of ["sheet", null] as const) {
      lake(s, null, BREWSTER);
      expect(modes()).toEqual(STREAM_CARD_MODES);
      openKey();
      expect(screen.queryByTestId("lake-depth-key")).toBeNull();
      cleanup();
    }
  });
});
