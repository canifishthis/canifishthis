/**
 * (T424) THE MAP'S CREDITS: one list (`creditLines`), one component (`MapCredits`) on the web and the phone, and the
 * row kept whole. The renderers' own attribution controls are off, so the two cannot list or look different; (T1431) the ©,
 * the scale and Esri's badge stand in ONE row over the foot, from the left, at the narrowest width.
 */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Dimensions } from "react-native";
import { footRow, GEOMETRY, mapChrome } from "./chrome";
import { MAPBOX } from "@app/core";
import { creditLines, creditLinesFor, lineText, partsHtml, MAP_CREDITS_DRAWN, ATLAS_CREDIT, BASEMAP_CREDIT } from "./credits";
import { MapCredits, STARTUP_CREDIT, STARTUP_MS, resetStartupCredit, startupMaxWidth } from "./MapCredits";

afterEach(cleanup);
/** the row over a foot of 0 (a map with no block over it), no engine logo, the scale drawn */
const ROW = footRow(0, false, true);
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

describe("the credits chip and card (T424)", () => {
  const chrome = mapChrome("light");
  it("is a square © chip; a tap opens a card naming each source on screen, a second closes it", () => {
    render(<MapCredits row={ROW} look={{ ...PLAIN, modes: { stream: "salmon" } }} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    const chip = screen.getByTestId("map-credits-chip");
    expect(chip.textContent).toBe("©");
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
    const { unmount } = render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} onOpenLink={open} />);
    fireEvent.click(screen.getByTestId("map-credits-chip"));
    fireEvent.click(screen.getAllByText("© OpenStreetMap contributors")[0]!);
    expect(open).toHaveBeenCalledWith("https://www.openstreetmap.org/copyright");
    unmount();
    render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-chip"));
    expect(screen.queryAllByRole("link")).toEqual([]);
    expect(screen.getByTestId("map-credit-basemap").textContent).toContain("© OpenStreetMap contributors");
  });

  it("Esri's 'Powered by Esri' is on the map beside the chip while its imagery is, and only then", () => {
    const { rerender } = render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("esri-badge")).toBeNull();
    rerender(<MapCredits row={ROW} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    expect(screen.getByTestId("esri-badge").textContent).toBe("Powered by Esri");
  });

  it("(T1431) stands first in the row over the foot, where the (i) stands: the 28 px chip on the 16 px grid, in a 44 x 44 press", () => {
    for (const [inset, left] of [[0, 0], [120, 0], [0, 56]] as const) {
      cleanup();
      render(<MapCredits row={footRow(inset, false, true)} insetLeft={left} look={PLAIN} chrome={chrome} />);
      const s = getComputedStyle(screen.getByTestId("map-credits"));
      const press = getComputedStyle(screen.getByTestId("map-credits-chip")), face = getComputedStyle(screen.getByTestId("map-credits-face"));
      // the press reaches (44 - 28) / 2 = 8 px past the chip each way, so the chip itself stands on the grid (16 px in)
      expect([s.left, s.bottom, press.width, press.height, face.width, face.height])
        .toEqual([`${left + 8}px`, `${inset}px`, "44px", "44px", "28px", "28px"]);
    }
    expect([GEOMETRY.scaleLeft, GEOMETRY.chip, GEOMETRY.target]).toEqual([16, 28, 44]);
  });

  it("(T1431) a Mapbox map draws no © of ours (the SDK's (i) stands there); the opening line and Esri's badge still show", () => {
    resetStartupCredit();
    render(<MapCredits row={footRow(0, true, true)} look={PLAIN} chrome={chrome} button={false} />);
    expect(screen.queryByTestId("map-credits-chip")).toBeNull();
    expect(screen.getByTestId("map-credits-startup").textContent).toBe(STARTUP_CREDIT);
  });

  it("(T1431) Esri's badge stands in the same row, after the widest scale, centred on it", () => {
    render(<MapCredits row={footRow(54, false, true)} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    const badge = getComputedStyle(screen.getByTestId("esri-badge")), chip = getComputedStyle(screen.getByTestId("map-credits"));
    const row = footRow(54, false, true);
    // the scale begins 14 px after the chip's glyph: 16 + 28 + 14 = 58; its card reaches 6 out, the gap is 6
    expect([row.scaleLeft, row.badgeLeft]).toEqual([58, 58 + 92 + 6 + 6]);
    expect([badge.left, parseFloat(badge.bottom) + 14, parseFloat(chip.bottom) + 22]).toEqual([`${row.badgeLeft}px`, row.foot + 13, row.foot + 13 + 1]);
    // at 320 wide the badge (at most `esriBadgeMax`) ends inside the window
    expect(row.badgeLeft + GEOMETRY.esriBadgeMax).toBeLessThan(320 - GEOMETRY.scaleLeft);
  });
});

describe("the open card is above the app's overlays (T729)", () => {
  it("is drawn in a modal layer, whole, with satellite's Esri text; a tap on the dim or Close shuts it", () => {
    const chrome = mapChrome("dark");
    render(<MapCredits row={ROW} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-chip"));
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
    const { rerender } = render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-chip"));
    expect(screen.getByTestId("map-credits-scrim")).toBeTruthy();
    expect(screen.getByTestId("map-credits-card")).toBeTruthy();
    rerender(<MapCredits row={ROW} look={{ ...PLAIN, modes: { stream: "runs" } }} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-scrim")).toBeNull();
    expect(screen.queryByTestId("map-credits-card")).toBeNull();
    rerender(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-scrim")).toBeNull();
    // and the scrim and the card are always together
    fireEvent.click(screen.getByTestId("map-credits-chip"));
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
    render(<MapCredits row={ROW} look={PLAIN} chrome={mapChrome("light")} useBackLayer={layer} />);
    fireEvent.click(screen.getByTestId("map-credits-chip"));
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
    render(<MapCredits row={ROW} look={PLAIN} chrome={mapChrome("light")} useBackLayer={layer} modalBack={EdgeBack} />);
    expect(screen.queryByTestId("edge-back")).toBeNull();                     // nothing of it while the card is shut
    fireEvent.click(screen.getByTestId("map-credits-chip"));
    expect(screen.getByTestId("edge-back").contains(screen.getByTestId("map-credits-card"))).toBe(true);
    act(() => { backs.at(-1)!(); });                                         // the swipe in from the edge
    expect([screen.queryByTestId("map-credits-card"), calls.at(-1)]).toEqual([null, false]);
  });
});

describe("the credit is shown first, then folds (OSMF attribution guideline)", () => {
  const chrome = mapChrome("light");
  afterEach(() => { vi.useRealTimers(); resetStartupCredit(); });

  it("the first map of a session shows '© OpenStreetMap contributors' and folds it to the chip after five seconds", () => {
    vi.useFakeTimers();
    resetStartupCredit();
    render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.getByTestId("map-credits-startup").textContent).toBe(STARTUP_CREDIT);
    act(() => { vi.advanceTimersByTime(STARTUP_MS - 1); });
    expect(screen.queryByTestId("map-credits-startup")).not.toBeNull();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByTestId("map-credits-startup")).toBeNull();
    expect(screen.getByTestId("map-credits-chip")).toBeTruthy();          // the licence is still one tap away
  });

  it("a tap folds it at once; a later map in the same session starts folded", () => {
    resetStartupCredit();
    const first = render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    fireEvent.click(screen.getByTestId("map-credits-startup"));
    expect(screen.queryByTestId("map-credits-startup")).toBeNull();
    first.unmount();
    render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-startup")).toBeNull();
  });
});

describe("T1431 the opening credit line stands over the row and wraps whole (320 wide)", () => {
  it("at the grid's left edge, over the row's top, as wide as the window less the two edges", () => {
    const G = GEOMETRY;
    expect([320, 360, 412].map((w) => startupMaxWidth(w))).toEqual([288, 328, 380]);
    expect(startupMaxWidth(900, 56)).toBe(900 - 56 - 32);
    expect([G.scaleLeft, G.gap]).toEqual([16, 6]);
    const look = { view: "plain", modes: {}, groups: {}, basemap: "drawn" } as never;
    for (const foot of [0, 54, 106]) {   // no block; the key chip's row; with the isolate row over it
      resetStartupCredit();
      cleanup();
      const row = footRow(foot, false, true);
      render(<MapCredits row={row} look={look} chrome={mapChrome("light")} />);
      const s = getComputedStyle(screen.getByTestId("map-credits-startup"));
      expect([foot, s.left, parseFloat(s.bottom), parseFloat(s.maxWidth)])
        .toEqual([foot, "16px", row.top + G.gap, startupMaxWidth(Dimensions.get("window").width)]);
    }
  });
});

describe("(T1435, owner 2026-12-06) the printed credit line on a Mapbox map", () => {
  const chrome = mapChrome("light");
  const MB = footRow(0, true, true, { line: true });
  const line = () => screen.getByTestId("map-credits-line");
  it("reads the owner's words on the map without a tap, whole, over the row from the grid's left edge; no © chip, no opening line", () => {
    resetStartupCredit();
    render(<MapCredits row={MB} look={PLAIN} chrome={chrome} button={false} line />);
    expect(line().textContent).toBe("© Mapbox © OpenStreetMap · Province of BC");
    expect(screen.queryByTestId("map-credits-chip")).toBeNull();
    expect(screen.queryByTestId("map-credits-startup")).toBeNull();
    const s = line().style;
    // the card's foot stands ON the row's top plus the gap, at the grid's left edge; the 44 px press is a slop, never a layout input
    expect([s.left, parseFloat(s.bottom)]).toEqual(["16px", MB.top + GEOMETRY.gap]);
  });
  it("satellite adds Maxar", () => {
    render(<MapCredits row={MB} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} button={false} line />);
    expect(line().textContent).toBe("© Mapbox © OpenStreetMap © Maxar · Province of BC");
  });
  it("a tap opens the credits card (what the (i) opened); a second closes it", () => {
    render(<MapCredits row={MB} look={PLAIN} chrome={chrome} button={false} line />);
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
      render(<MapCredits row={MB} look={{ ...PLAIN, basemap: "satellite" }} chrome={chrome} button={false} line />);
      const s = line().style;
      expect([s.left, parseFloat(s.bottom), s.maxWidth]).toEqual(["16px", MB.top + GEOMETRY.gap, `${startupMaxWidth(320)}px`]);
      expect(line().firstElementChild!.firstElementChild!.getAttribute("style")).toContain("line-height: 19px");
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
  it("a map with no line (the web) draws none", () => {
    render(<MapCredits row={ROW} look={PLAIN} chrome={chrome} />);
    expect(screen.queryByTestId("map-credits-line")).toBeNull();
  });
});
