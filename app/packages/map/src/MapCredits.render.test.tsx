/**
 * (T424) THE MAP'S CREDITS: one list (`creditLines`), one component (`MapCredits`) on the web and the phone, and the
 * row kept whole. The renderers' own attribution controls are off, so the two cannot list or look different; (T1464) the logo,
 * Esri's badge and the printed words stand in ONE row over the foot.
 */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Dimensions } from "react-native";
import { footRow, GEOMETRY, mapChrome } from "./chrome";
import { MAPBOX } from "@app/core";
import { creditLines, creditLinesFor, lineText, partsHtml, printedCredit, printedCreditWeb, MAP_CREDITS_DRAWN, ATLAS_CREDIT, BASEMAP_CREDIT } from "./credits";
import { MapCredits } from "./MapCredits";

afterEach(cleanup);
/** the row over a foot of 0 (a map with no block over it), no engine logo, the scale drawn */
const ROW = footRow(0, false);
/** the web's printed words (the card is opened by a tap on them) */
const W0 = printedCreditWeb();
const PLAIN = { view: "plain", modes: {}, groups: {}, basemap: "map" } as const;
const ids = (l: Parameters<typeof creditLines>[0]) => creditLines(l).map((c) => c.id);

describe("the one list of credits (T424)", () => {
  it("names the ground, the Province's atlas and the gauges, and only what a look turns on beyond that", () => {
    expect(ids(PLAIN)).toEqual(["basemap", "atlas", "gauges"]);
    expect(ids({ ...PLAIN, basemap: "satellite" })).toEqual(["imagery", "atlas", "gauges"]);
    expect(ids({ ...PLAIN, modes: { stream: "salmon" } })).toEqual(["basemap", "atlas", "gauges", "salmon"]);
    expect(ids({ ...PLAIN, modes: { stream: "runs" } })).toEqual(["basemap", "atlas", "gauges", "runs"]);
    expect(ids({ ...PLAIN, groups: { obstacles: true } })).toEqual(["basemap", "atlas", "gauges", "obstacles"]);
    expect(ids({ ...PLAIN, view: "stocked" })).toEqual(["basemap", "atlas", "gauges", "stocking"]);
  });

  it("carries each licence's own wording: ODbL's, Esri's, OGL-Canada's, with the publisher named", () => {
    const text = (l: Parameters<typeof creditLines>[0]) => creditLines(l).map(lineText).join("\n");
    // OpenStreetMap: ODbL asks for exactly "© OpenStreetMap contributors", linked to its copyright page
    expect(text(PLAIN)).toContain("Basemap: © OpenStreetMap contributors · © Protomaps");
    const osm = creditLines(PLAIN).flatMap((c) => c.parts).filter((p) => typeof p !== "string" && p.text === "© OpenStreetMap contributors");
    expect(osm.map((p) => (p as { href: string }).href)).toEqual(["https://www.openstreetmap.org/copyright", "https://www.openstreetmap.org/copyright"]);
    // satellite: the basemap is not drawn, so it is not named; OpenStreetMap stays (the names and waters) and Esri's wording is whole
    const sat = text({ ...PLAIN, basemap: "satellite" });
    expect(sat).not.toContain("Protomaps");
    expect(sat).toContain("© OpenStreetMap contributors");
    expect(sat).toContain("Imagery: Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community");
    expect(text(PLAIN)).toContain("Province of British Columbia (OGL-BC)");
    expect(text({ ...PLAIN, modes: { stream: "runs" } })).toContain(
      "Run timing: Pacific Salmon Foundation (with permission) · Fisheries and Oceans Canada (OGL-Canada)");
    expect(text(PLAIN)).toContain("Gauges: Environment and Climate Change Canada");
  });

  it("is what the style's sources carry too (their HTML is derived from the same parts)", () => {
    expect(BASEMAP_CREDIT).toBe(partsHtml(creditLines(PLAIN)[0]!.parts));
    expect(ATLAS_CREDIT).toBe(partsHtml(creditLines(PLAIN)[1]!.parts));
    for (const c of MAP_CREDITS_DRAWN) expect(c.html.startsWith(`${c.label}: `)).toBe(true);
  });
});

describe("the credits card (T424)", () => {
  const chrome = mapChrome("light");
  it("a tap on the printed words opens a card naming each source on screen, a second closes it", () => {
    render(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, modes: { stream: "salmon" } }} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    const chip = screen.getByTestId("map-credits-line");
    expect(["", "0px"]).toContain(getComputedStyle(chip).borderRadius);   // square: none set
    fireEvent.click(chip);
    const card = screen.getByTestId("map-credits-card");
    expect(["", "0px"]).toContain(getComputedStyle(card).borderRadius);
    // one row per line, in the list's order, in the list's words: the card is exactly `creditLines`
    const rows = [...card.querySelectorAll("[data-testid^=map-credit-]")].map((e) => e.textContent);
    expect(rows).toEqual(creditLines({ ...PLAIN, modes: { stream: "salmon" } }).map(lineText));
    fireEvent.click(screen.getByTestId("map-credits-close"));
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
  });

  it("a link in the card opens its licence through the app's one way; with none given it is named, not linked", () => {
    const open = vi.fn();
    const { unmount } = render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} onOpenLink={open} />);
    fireEvent.click(screen.getByTestId("map-credits-line"));
    fireEvent.click(screen.getAllByText("© OpenStreetMap contributors")[0]!);
    expect(open).toHaveBeenCalledWith("https://www.openstreetmap.org/copyright");
    unmount();
    render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-line"));
    expect(screen.queryAllByRole("link")).toEqual([]);
    expect(screen.getByTestId("map-credit-basemap").textContent).toContain("© OpenStreetMap contributors");
  });

  it("Esri's 'Powered by Esri' is on the map in the row while its imagery is, and only then", () => {
    const { rerender } = render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("esri-badge")).toBeNull();
    rerender(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    expect(screen.getByTestId("esri-badge-words").textContent).toBe("Powered by Esri");
  });

  it("(owner 2026-12-19 \"should have no white background\") Esri's badge is bare words in ink over a paper halo: no box, no frame", () => {
    render(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    const badge = getComputedStyle(screen.getByTestId("esri-badge"));
    // no ground (fully transparent: alpha 0) and no frame
    expect([badge.backgroundColor.endsWith(", 0)"), badge.borderTopWidth]).toEqual([true, "0px"]);
    expect(screen.getByTestId("esri-badge").textContent).toBe("Powered by Esri".repeat(9));   // eight halo copies under the words
  });

  it("(T1431, T1464) Esri's badge stands in the same row, after the logo (the scale is at the top now), centred on the row", () => {
    const row = footRow(54, true, { badge: true });
    render(<MapCredits words={W0} row={row} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    const badge = getComputedStyle(screen.getByTestId("esri-badge"));
    // it begins 14 px after the Mapbox logo: 16 + 85 + 14 = 115
    expect(row.badgeLeft).toBe(115);
    expect([badge.left, parseFloat(badge.bottom) + 14]).toEqual([`${row.badgeLeft}px`, row.foot + 11]);
  });
});

describe("the open card is above the app's overlays (T729)", () => {
  it("is drawn in a modal layer, whole, with satellite's Esri text; a tap on the dim or Close shuts it", () => {
    const chrome = mapChrome("dark");
    render(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-line"));
    const card = screen.getByTestId("map-credits-card");
    // not inside the map's own corner block (under the foot's legend): in a modal dialog layer
    expect(card.closest("[data-testid=map-credits]")).toBeNull();
    expect(card.closest("[aria-modal=true], [role=dialog]")).not.toBeNull();
    expect(screen.getByTestId("map-credit-imagery").textContent).toContain("Powered by Esri");
    fireEvent.click(screen.getByTestId("map-credits-scrim"));
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
  });
});

describe("the open card goes with the look it was opened on (T729)", () => {
  it("a tab change closes it, scrim included: nothing of it is left to cover the map; no scrim without the card", () => {
    const chrome = mapChrome("light");
    const { rerender } = render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-line"));
    expect(screen.getByTestId("map-credits-scrim")).toBeTruthy();
    expect(screen.getByTestId("map-credits-card")).toBeTruthy();
    rerender(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, modes: { stream: "runs" } }} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-scrim")).toBeNull();
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    rerender(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-scrim")).toBeNull();
    // and the scrim and the card are always together
    fireEvent.click(screen.getByTestId("map-credits-line"));
    expect([!!screen.queryByTestId("map-credits-scrim"), !!screen.queryByTestId("map-credits-card")]).toEqual([true, true]);
    fireEvent.click(screen.getByTestId("map-credits-close"));
    expect([!!screen.queryByTestId("map-credits-scrim"), !!screen.queryByTestId("map-credits-card")]).toEqual([false, false]);
  });
});

describe("the open card's back is the app's one back (T729)", () => {
  it("registers the open state with the back layer it is handed, and a back there closes the card", () => {
    const calls: boolean[] = [];
    let close: () => void = () => {};
    const layer = (open: boolean, c: () => void) => { calls.push(open); close = c; return c; };
    render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={mapChrome("light")} useBackLayer={layer} />);
    fireEvent.click(screen.getByTestId("map-credits-line"));
    expect(calls.at(-1)).toBe(true);
    act(() => { close(); });
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    expect(calls.at(-1)).toBe(false);
  });

  it("(T723) the card sits inside the platform back it is handed (the iOS left-edge swipe), whose back is the card's one back", () => {
    const backs: (() => void)[] = [];
    function EdgeBack({ onBack, children }: { onBack: () => void; children: ReactNode }) {
      backs.push(onBack);
      return <div data-testid="edge-back">{children}</div>;
    }
    const calls: boolean[] = [];
    const layer = (open: boolean, c: () => void) => { calls.push(open); return c; };
    render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={mapChrome("light")} useBackLayer={layer} modalBack={EdgeBack} />);
    expect(screen.queryByTestId("edge-back")).toBeNull();                     // nothing of it while the card is shut
    fireEvent.click(screen.getByTestId("map-credits-line"));
    expect(screen.getByTestId("edge-back").contains(screen.getByTestId("map-credits-card"))).toBe(true);
    act(() => { backs.at(-1)!(); });                                         // the swipe in from the edge
    expect([screen.queryByTestId("map-credits-card"), calls.at(-1)]).toEqual([null, false]);
  });
});

describe("(T1435, owner 2026-12-06) the printed credit line on a Mapbox map", () => {
  const chrome = mapChrome("light");
  const MB = footRow(0, true);
  const WORDS = printedCredit("map");
  const line = () => screen.getByTestId("map-credits-line");
  it("reads the owner's words on the map without a tap, whole, bare at the row's right edge", () => {
    render(<MapCredits row={MB} look={PLAIN} chrome={chrome} words={WORDS} />);
    expect(line().lastElementChild!.textContent).toBe("© Mapbox © OpenStreetMap · Province of BC");
    const s = line().style;
    // (T1464) BARE: no frame, no ground; right edge on the 16 px grid, the foot on the logo's middle line; the 44 px press is a slop, never a layout input
    expect([s.right, parseFloat(s.bottom), s.left]).toEqual(["16px", MB.wordsBottom, ""]);
    const words = line().lastElementChild as HTMLElement;
    expect([words.style.backgroundColor, words.style.borderWidth]).toEqual(["", ""]);
    expect(words.getAttribute("style")).toContain("text-align: right");
  });
  it("satellite adds Maxar", () => {
    render(<MapCredits row={MB} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} words={printedCredit("satellite")} />);
    expect(line().lastElementChild!.textContent).toBe("© Mapbox © OpenStreetMap © Maxar · Province of BC");
  });
  it("a tap opens the credits card (what the (i) opened); a second closes it", () => {
    render(<MapCredits row={MB} look={PLAIN} chrome={chrome} words={WORDS} />);
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    fireEvent.click(line());
    expect(screen.getByTestId("map-credits-card")).toBeTruthy();
    fireEvent.click(line());
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
  });
  it("at the largest text (1.3) and 320 wide the card's foot does not move (it grows up, never into the row) and its line height grows with the text", () => {
    const get = Dimensions.get.bind(Dimensions);
    const spy = vi.spyOn(Dimensions, "get").mockImplementation((k) => (k === "window" ? { width: 320, height: 640, scale: 2, fontScale: 1.3 } : get(k)));
    try {
      render(<MapCredits row={MB} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} words={printedCredit("satellite")} />);
      const s = line().style;
      expect([s.right, parseFloat(s.bottom), s.maxWidth]).toEqual(["16px", MB.wordsBottom, `${320 - MB.wordsLeft - GEOMETRY.right}px`]);
      expect(line().lastElementChild!.getAttribute("style")).toContain("line-height: 19px");
    } finally { spy.mockRestore(); }
  });
  it("(T1435) with the SDK's (i) off the card carries Mapbox's three links on streets, and on satellite too, with Maxar linked", () => {
    // https://docs.mapbox.com/help/getting-started/attribution/: "The text attribution contains at least three links: © Mapbox, © OpenStreetMap and Improve this map."
    const links = (basemap: "map" | "satellite") => creditLinesFor({ ...PLAIN, basemap }, MAPBOX).flatMap((c) => c.parts)
      .filter((p): p is { text: string; href: string } => typeof p !== "string").map((p) => p.text);
    expect(links("map")).toEqual(expect.arrayContaining(["© Mapbox", "© OpenStreetMap", "Improve this map"]));
    expect(links("satellite")).toEqual(expect.arrayContaining(["© Mapbox", "© OpenStreetMap", "© Maxar", "Improve this map"]));
    expect(creditLinesFor(PLAIN, MAPBOX).map((c) => c.id)).toEqual(["mapbox", "basemap", "atlas", "gauges"]);
    expect(creditLinesFor({ ...PLAIN, basemap: "satellite" }, MAPBOX).map((c) => c.id)).toEqual(["imagery", "atlas", "gauges"]);
  });
  it("(T1464) the web's words: OpenStreetMap contributors and the Province, bare at the right, no Mapbox", () => {
    render(<MapCredits row={footRow(0, false)} look={PLAIN} chrome={chrome} words={printedCreditWeb()} />);
    expect(line().lastElementChild!.textContent).toBe("© OpenStreetMap contributors · Province of BC");
    expect(line().style.right).toBe("16px");
  });
});

describe("(T1497, T1504, T1542) the credits show, then fold into a square \"i\" on a card that opens them again", () => {
  const chrome = mapChrome("light");
  it("the words show at first; after five seconds they fold into the i; a press on the i shows the words again", () => {
    vi.useFakeTimers();
    try {
      render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
      expect(screen.getByTestId("map-credits-line")).toBeTruthy();
      expect(screen.queryByTestId("map-credits-fold")).toBeNull();
      act(() => { vi.advanceTimersByTime(4999); });
      expect(screen.queryByTestId("map-credits-fold")).toBeNull();
      act(() => { vi.advanceTimersByTime(2); });
      expect(screen.queryByTestId("map-credits-line")).toBeNull();
      const fold = screen.getByTestId("map-credits-fold");
      expect(fold.getAttribute("aria-label")).toBe("Show the map credits");
      expect(fold.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(fold);
      expect(screen.getByTestId("map-credits-line")).toBeTruthy();
      expect(screen.queryByTestId("map-credits-fold")).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it("(T1542, owner \"A: white card everywhere\") the i stands on the theme's card with the ink frame and ink i, on the map and on satellite, light and dark", () => {
    for (const theme of ["light", "dark"]) {
      const c = mapChrome(theme);
      for (const basemap of ["map", "satellite"] as const) {
        render(<MapCredits words={W0} row={ROW} look={{ ...PLAIN, basemap }} chrome={c} />);
        act(() => { document.dispatchEvent(new Event("pointerdown")); });
        const card = screen.getByTestId("map-credits-fold-card").style, dot = screen.getByTestId("map-credits-fold-dot").style;
        const rgb = (v: string) => { const n = (globalThis as { document: Document }).document.createElement("i"); n.style.color = v; return n.style.color; };
        expect([card.backgroundColor, card.borderTopColor, dot.backgroundColor], `${theme} ${basemap}`).toEqual([rgb(c.card), rgb(c.ink), rgb(c.ink)]);
        cleanup();
      }
    }
  });

  it("the first press on the page folds them at once", () => {
    render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.getByTestId("map-credits-line")).toBeTruthy();
    act(() => { document.dispatchEvent(new Event("pointerdown")); });
    expect(screen.getByTestId("map-credits-fold")).toBeTruthy();
  });

  it("a press on the words (pointerdown, then click) opens the card; the words do not fold under it", () => {
    render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
    const words = screen.getByTestId("map-credits-line");
    fireEvent.pointerDown(words);
    expect(screen.queryByTestId("map-credits-fold")).toBeNull();
    fireEvent.click(words);
    expect(screen.getByTestId("map-credits-card")).toBeTruthy();
  });

  it("an open card is never folded under the reader", () => {
    vi.useFakeTimers();
    try {
      render(<MapCredits words={W0} row={ROW} look={PLAIN} chrome={chrome} />);
      fireEvent.click(screen.getByTestId("map-credits-line"));
      act(() => { vi.advanceTimersByTime(20000); });
      expect(screen.getByTestId("map-credits-card")).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });
});
