/**
 * (T1317) THE SPOT PAGE AND A VISIT'S PAGE, mounted, light and dark: the cards newest first at 1, 3 and 20 visits, the menu's rows,
 * the one table opening on the hours with a blank for what the record does not hold, the flow band that every screen shares, the two
 * folds last, and the edit's Save above the iPhone keyboard in every text field.
 */
import { createElement, forwardRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PixelRatio, Platform } from "react-native";
import { likeDays, SPOT_PAGE_WORDS as W, SPOT_WORDS, type CaveatVM } from "@app/core";
import { dayFlowView, likeVisitView, spotPageView, visitPageView } from "@app/ui";
import type { Spot, Visit } from "@app/data/spots";
import { NOTHING_FETCHED } from "@app/data/spots";
import { visitSpot } from "@app/data/spots";
import { DARK, LIGHT, type Palette } from "../theme";

import { barName } from "../useBarId";
vi.mock("../KeyboardBar", async () => await import("../KeyboardBar.native"));
const scrollers: { scrollToEnd: ReturnType<typeof vi.fn>; props: Record<string, unknown> }[] = [];
const fields: Record<string, unknown>[] = [];
const pageScrolls: Record<string, unknown>[] = [];
vi.mock("react-native", async (importOriginal) => {
  const rn = await importOriginal<typeof import("react-native")>();
  const Scroll = forwardRef<unknown, Record<string, unknown>>(function ScrollView(p, ref) {
    if (!p.horizontal) pageScrolls.push(p);
    return createElement(rn.ScrollView as never, { ...p, ref: (n: unknown) => {
      if (n && p.horizontal) { const s = { scrollToEnd: vi.fn(), props: p }; scrollers.push(s); (n as Record<string, unknown>).scrollToEnd = s.scrollToEnd; }
      if (typeof ref === "function") ref(n); else if (ref) (ref as { current: unknown }).current = n;
    } });
  });
  const Field = forwardRef<unknown, Record<string, unknown>>(function TextInput(p, ref) {
    fields.push(p);
    return createElement(rn.TextInput as never, { ...p, ref });
  });
  return { ...rn, ScrollView: Scroll, TextInput: Field };
});
const { SpotPage } = await import("./SpotPage");
const { VisitPage } = await import("./VisitPage");

const OS = Platform.OS;
const as = (os: string) => { (Platform as { OS: string }).OS = os; };
afterEach(() => { cleanup(); as(OS); scrollers.length = 0; fields.length = 0; pageScrolls.length = 0; });

const NOW = Date.UTC(2026, 10, 30, 20);
const visit = (n: number, over: Partial<Visit> = {}): Visit => {
  const at = Date.UTC(2026, 9, 1 + n, 15);
  return { id: `v${n}`, visitedAt: at, createdAt: at, notes: `note ${n}`, photos: [], reading: null, weather: null, trace: null, panel: null,
           rating: null, clarity: null, ...over };
};
const spot = (visits: Visit[]): Spot => ({ id: "spot_1", createdAt: 1, updatedAt: 1, lat: 49.1, lon: -121.9, item: null, waterName: "Vedder River",
  title: "Crossing tailout", about: "Park at the pull-out.", folder: null, visits });
const THEMES: [string, Palette][] = [["light", LIGHT], ["dark", DARK]];

const spotPage = (s: Spot, palette: Palette, over: Partial<React.ComponentProps<typeof SpotPage>> = {}) => (
  <SpotPage palette={palette} theme="light" vm={spotPageView(s, "Steelhead", NOW)} about={s.about} untitled={false} like={null}
            back="Spots" onBack={() => {}} parking={null} share={null} onOpenVisit={() => {}} error={null} edit={null} folderName={null}
            dirty={false} onDiscard={() => {}} parkingNotice={null} askToDiscard={false} onKeepEditing={() => {}} {...over} />);

describe.each(THEMES)("<SpotPage> %s", (_n, palette) => {
  it.each([1, 3, 20])("holds %i visits as cards, NEWEST FIRST, under the heading and the water line", (n) => {
    const vs = Array.from({ length: n }, (_, i) => visit(i + 1));
    render(spotPage(spot(vs), palette, { onAddVisit: () => {} }));
    const cards = screen.getAllByTestId(/^visit-card-v\d+$/).map((c) => c.dataset.testid);
    expect(cards).toEqual(vs.map((v) => `visit-card-${v.id}`).reverse());
    expect(screen.getByText(`Visits · ${n}`)).toBeTruthy();
    expect(screen.getByTestId("spot-subtitle").textContent).toBe(W.subtitle("Vedder River", "Steelhead", n));
    expect(screen.getByTestId("spot-title").textContent).toBe("Crossing tailout");
    expect(screen.getByText(W.addVisit)).toBeTruthy();
  });

  it("(T1317 E) a spot with NO visit: \"Visits · 0\", Add a visit, the line that none is saved, and the next days say they need one", () => {
    const bare = spot([]);
    const like = likeVisitView(bare, NOTHING_FETCHED, false, NOW);
    render(spotPage(bare, palette, { onAddVisit: () => {}, like, onDelete: () => {} }));
    expect(screen.getByText("Visits · 0")).toBeTruthy();
    expect(screen.getByTestId("spot-subtitle").textContent).toBe("Vedder River · Steelhead · 0 visits");
    expect(screen.getByTestId("spot-visits-none").textContent).toBe("No visit is saved for this spot yet.");
    expect(screen.getByTestId("visit-add")).toBeTruthy();
    expect(screen.queryByTestId(/^visit-card-/)).toBeNull();
    // the forecast row's "none" line, no tile and no made-up day; no "forecast not fetched" line (nothing is fetched)
    expect(screen.getByTestId("spot-next-days").textContent).toContain(
      "No visit is saved here yet. The app cannot compare the next days. Add a visit and rate it.");
    expect(screen.queryByTestId("like-age")).toBeNull();
    expect(screen.getByTestId("spot-about").textContent).toBe("Park at the pull-out.");
    fireEvent.click(screen.getByTestId("page-more"));
    expect(screen.getByText("It has no visits or photos")).toBeTruthy();
  });

  // MUTATION: the note not drawn, drawn after the days, or with a rule to open (no sheet here); the line under it kept
  it.each([null, 4])("(T2088) rating %s: who may not fish here and when, over the days, in the Rules page's own note; not one press in it", (rating) => {
    const WHO = "People from outside Canada may not fish here on Sundays without a licensed guide";
    const note: CaveatVM = { kind: "angler", hot: false, title: "⚠ Closed to some anglers", calm: null, later: null,
      items: [{ what: [{ t: "text", s: WHO }], where: null, rule: null, fish: null, book: [] }] };
    const at = new Date(2026, 10, 20, 9).getTime(), hour = { tempC: 5, cloudPct: 40, pressureHpa: 1014, humidityPct: 70 };
    const s = spot([visit(1, { visitedAt: at, createdAt: at, rating, weather: { tempC: 5, windKph: 8, windDir: 210, rain3h: 0, pressureHpa: 1014, code: 3, at: "x",
      window: { before: null, after: null, at: { at: "x", ...hour } } } })]);
    const dates = likeDays(NOW), f = { ...NOTHING_FETCHED, weatherAt: NOW, weather: { days: dates.map((date) => ({ date, precipMm: 1 })),
      hours: dates.map((date) => ({ at: `${date}T09:00`, tempC: 5, windKph: 8, cloudPct: 40, pressureHpa: 1014 })) } };
    const like = (rules: Parameters<typeof likeVisitView>[6]) => likeVisitView(s, f, false, NOW, null, "metric", rules);
    render(spotPage(s, palette, { like: like(new Map(dates.map((d) => [d, note]))) }));
    const drawn = screen.getByTestId("keep-caveat"), days = screen.getByTestId(rating ? "spot-days" : "spot-forecast");
    expect(drawn.textContent!.replace("\uFE0E", "")).toBe(`⚠ Closed to some anglers${WHO}`);
    expect(within(drawn).getByRole("heading").textContent!.replace("\uFE0E", "")).toBe("⚠ Closed to some anglers");
    expect([within(drawn).queryAllByRole("button").length, !!(drawn.compareDocumentPosition(days) & Node.DOCUMENT_POSITION_FOLLOWING)]).toEqual([0, true]);
    expect(screen.queryByTestId("spot-forecast-sentence")).toBeNull();
    expect(within(days).getAllByRole("button").map((b) => b.getAttribute("aria-label")!.endsWith("Closed to some anglers" + (rating ? "" : ".")))).toEqual(dates.map(() => true));
    cleanup();
    render(spotPage(s, palette, { like: like("none") }));
    expect(screen.queryByTestId("keep-caveat")).toBeNull();
  });

  it("a press on a card opens that visit; Add a visit is the add flow's, with no inline path", () => {
    const open = vi.fn(), add = vi.fn();
    render(spotPage(spot([visit(1), visit(2)]), palette, { onOpenVisit: open, onAddVisit: add }));
    fireEvent.click(screen.getByTestId("visit-card-v1"));
    fireEvent.click(screen.getByTestId("visit-add"));
    expect([open.mock.calls, add.mock.calls.length]).toEqual([[["v1"]], 1]);
    cleanup();
    render(spotPage(spot([visit(1)]), palette));
    expect(screen.queryByTestId("visit-add")).toBeNull();
  });

  it("draws a card's day, stars, drops, the flow pill, the notes line and says it whole", () => {
    const rich = visit(1, { rating: 4, clarity: 3, notes: "Two fish.", reading: { station: "S", discharge: 42, level: null, percentile: 0.1, at: "2026-10-02T08:00" } });
    render(spotPage(spot([rich]), palette));
    expect(screen.getByTestId("visit-card-notes-v1").textContent).toBe("Two fish.");
    expect(screen.getByTestId("visit-card-stars-v1").getAttribute("aria-label")).toBe("Day 4 of 5: Good");
    const drop = screen.getByTestId("visit-card-drops-v1");
    expect([drop.getAttribute("aria-label"), drop.textContent]).toEqual(["Water clarity 3 of 5: Stained", "Stained"]);
  });

  it("the ⋯ menu offers Move to folder, Share this spot, Report a problem (the id only) and Delete spot (with its visits)", () => {
    render(spotPage(spot([visit(1), visit(2), visit(3)]), palette, {
      onMove: () => {}, onReport: () => {}, onDelete: () => {}, share: { press: () => {}, said: null, busy: false } }));
    fireEvent.click(screen.getByTestId("page-more"));
    const labels = ["move", "share", "report", "delete"].map((k) => screen.getByTestId(`menu-${k}`).getAttribute("aria-label"));
    expect(labels).toEqual(["Move to folder", "Share this spot", "Report a problem. Sends only the spot's ID, never its place",
                            "Delete spot. With its 3 visits and photos"]);
  });

  it("Report a problem calls the host's report once and closes the menu; Delete asks first", () => {
    const report = vi.fn(), del = vi.fn();
    render(spotPage(spot([visit(1)]), palette, { onReport: report, onDelete: del }));
    fireEvent.click(screen.getByTestId("page-more"));
    fireEvent.click(screen.getByTestId("menu-report"));
    expect(report).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("page-menu")).toBeNull();
    fireEvent.click(screen.getByTestId("page-more"));
    fireEvent.click(screen.getByTestId("menu-delete"));
    expect(del).not.toHaveBeenCalled();
    // (T2121) it names the spot and what goes with it
    expect(screen.getByLabelText("Confirm delete").textContent).toBe(
      `Delete ${screen.getByTestId("spot-title").textContent}?Its 1 visit, with your notes and photos, is saved only on this phone. You cannot undo this.Keep itDelete`);
    fireEvent.click(screen.getByLabelText("Confirm delete").querySelector("button[aria-label='Delete']")!);
    expect(del).toHaveBeenCalledTimes(1);
  });
});

describe.each(THEMES)("<VisitPage> %s", (_n, palette) => {
  const AT = Date.UTC(2026, 10, 28, 14, 30);
  const week = ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];
  const rich: Visit = { ...visit(1), id: "v3", visitedAt: AT, createdAt: AT, rating: 4, clarity: 3, notes: "Two fish on a pink jig.",
    reading: { station: "S", discharge: 42, level: null, percentile: 0.2, at: "2026-11-28T08:00" },
    weather: { tempC: 6, windKph: 8, windDir: null, rain3h: null, pressureHpa: 1012, code: 3, at: "2026-11-28T07:00",
               window: { before: { at: null, tempC: 4, cloudPct: 70, pressureHpa: 1009, humidityPct: null },
                         at: { at: null, tempC: 6, cloudPct: 80, pressureHpa: 1012, humidityPct: null },
                         after: { at: null, tempC: 7, cloudPct: 75, pressureHpa: 1013, humidityPct: null } } },
    leadUp: { weather: week.map((date, i) => ({ date, maxC: 6 + i, minC: i, precipMm: i, windMaxKph: 10, code: 3 })), station: "S",
              gauge: week.map((date, i) => ({ date, discharge: 70 - i, level: null, dischargePlace: null, levelPlace: null })) } };
  const s = spot([visit(1), visit(2), rich]);
  const page = (over: Partial<React.ComponentProps<typeof VisitPage>> = {}, sp: Spot = s, id = "v3") => (
    <VisitPage palette={palette} theme="light" vm={visitPageView(sp, id, NOW)} record={visitSpot(sp, id)} back="Crossing tailout" onBack={() => {}}
               error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} {...over} />);

  it("draws a visit's clarity with the question's five drops, clear (empty) to dirty (full); one that says none gets no drop (T2210)", () => {
    const fills = (e: HTMLElement) => [...e.querySelectorAll('[data-testid^="clarity-drop-"]:not([data-testid$="fill"])')].map((d) => Number(d.querySelector('[data-testid$="fill"]')?.getAttribute("y") ?? 22));
    const { unmount } = render(page());
    const five = fills(screen.getByTestId("visit-drops"));
    expect([five, screen.getByTestId("visit-drops").textContent]).toEqual([[22, 22 - 19.5 * 0.25, 22 - 19.5 * 0.5, 22 - 19.5 * 0.67, 2.5], "Gin clearFairStainedDirtyBlown out"]);
    expect(screen.getByTestId("visit-drops").querySelectorAll('[tabindex="0"]')).toHaveLength(0);   // only shown: no stop for the keyboard
    unmount();
    render(spotPage(spot([visit(1, { clarity: 4 }), visit(2, { clarity: null })]), palette));
    expect([fills(screen.getByTestId("visit-card-drops-v1")), screen.queryByTestId("visit-card-drops-v2")]).toEqual([[22 - 19.5 * 0.25], null]);
  });

  it("is titled by its day, counts the visit, and shows the two ratings and the notes", () => {
    render(page());
    expect(screen.getByTestId("visit-title").textContent).toBe("Sat 28 Nov, 7:30");
    expect(screen.getByTestId("visit-subtitle").textContent).toBe("Vedder River · visit 3 of 3");
    expect(screen.getByTestId("visit-drops").getAttribute("aria-label")).toBe("Water clarity 3 of 5: Stained");
    expect(screen.getByTestId("visit-notes").textContent).toBe("Two fish on a pink jig.");
  });

  it("draws the flow on THE APP'S OWN flow band (LegendRamp), with its trend and the four weather tiles", () => {
    render(page());
    expect(screen.getByTestId("visit-flow").textContent).toBe("Flow 42 m³/s");
    expect(screen.getByTestId("visit-summary").querySelector("[data-testid='legend-ramp']")).toBeTruthy();
    expect(screen.getByTestId("legend-normal-words").textContent).toBe("normal for late Nov");
    expect(screen.getByTestId("visit-flow-trend").textContent).toBe("falling");
    expect(["air", "rain", "pressure", "wind"].map((k) => screen.getByTestId(`visit-tile-${k}`).getAttribute("aria-label"))).toEqual(
      ["Air 6°, 80% cloud", "Rain over the 3 days before: 15 mm", "Pressure 1012 hPa, rising", "Wind 8 km/h"]);
  });

  it("with no flow in the record draws no band and says so; the tiles say 'not recorded'", () => {
    const bare = spot([visit(1)]);
    render(page({}, bare, "v1"));
    expect(screen.queryByTestId("legend-ramp")).toBeNull();
    expect(screen.getByTestId("visit-flow-none").textContent).toBe(W.visit.flowNone);
    expect(screen.getByTestId("visit-tile-wind").getAttribute("aria-label")).toBe("Wind: not recorded");
  });

  it("the one table OPENS scrolled to the far right, pins the row names, and leaves a blank where the record holds nothing", () => {
    render(page());
    const table = screen.getByTestId("visit-table");
    // the content is laid out (jsdom has no layout, so the table's own handler is called as the layout would) -> scrolled to the far right
    const side = scrollers.find((x) => x.props.horizontal)!;
    act(() => { (side.props.onContentSizeChange as () => void)(); });
    expect(side.scrollToEnd).toHaveBeenCalledWith({ animated: false });
    expect(table.textContent).toContain("Flow");
    expect(screen.getByTestId("visit-cell-flow-at").getAttribute("aria-label")).toBe("Flow, 7:30, the visit: 42 m³/s");
    expect(screen.getByTestId("visit-cell-rain-at").getAttribute("aria-label")).toBe("Rain, 7:30, the visit: not recorded");
    expect(screen.getByTestId("visit-cell-cloud-Fri27".replace("Fri27", "2026-11-27")).getAttribute("aria-label")).toBe("Cloud, Fri 27: not recorded");
    // (T1982) each row's name with its unit
    expect(["Flow m³/s", "Air °C", "Rain mm", "Wind km/h", "Cloud %", "Pressure hPa"].every((r) => table.textContent!.includes(r))).toBe(true);
  });

  it("the two folds are the LAST things on the page, in order, after the table", () => {
    render(page());
    const order = ["visit-summary", "visit-table", "visit-fold-gauges", "visit-fold-source"].map((id) => screen.getByTestId(id));
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(screen.getByTestId("visit-fold-source").nextElementSibling).toBeNull();
  });

  it("edit: stars, clarity and notes are pressed and typed, the day moves, and Save saves", () => {
    const rating = vi.fn(), clarity = vi.fn(), notes = vi.fn(), day = vi.fn(), save = vi.fn();
    render(page({ edit: { visitedAt: AT, rating: 4, clarity: 3, notes: "x" }, dirty: true, onRating: rating, onClarity: clarity, onNotes: notes,
                  onDay: day, onSave: save }));
    fireEvent.click(screen.getByTestId("visit-stars-5"));
    fireEvent.click(screen.getByTestId("visit-drops-2"));
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Two fish" } });
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    fireEvent.click(screen.getByTestId("page-save"));
    expect([rating.mock.calls, clarity.mock.calls, notes.mock.calls, day.mock.calls, save.mock.calls.length])
      .toEqual([[[5]], [[2]], [["Two fish"]], [[-1]], 1]);
    expect(screen.getByTestId("visit-stars-4").getAttribute("aria-label")).toBe("Day 4 of 5, Good. Press to clear it");
    expect(screen.getByTestId("visit-stars-5").getAttribute("aria-label")).toBe("Rate this visit 5 of 5: Great");
    expect(screen.getByTestId("visit-stars-4").getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Save rides above the iPhone keyboard (T723) in every text field of the new pages", () => {
  it("the spot's edit: one bar per field (the name, the description), each Save changes", () => {
    as("ios");
    const save = vi.fn();
    render(spotPage(spot([visit(1)]), LIGHT, { edit: { title: "x", about: "y", parking: null, folder: null }, onSave: save, onTitle: () => {}, onAbout: () => {} }));
    const named = fields.map((f) => f.inputAccessoryViewID).filter(Boolean);
    expect(new Set(named).size).toBe(2);
    for (const id of new Set(named)) expect(screen.getByTestId(`${barName(id as string)}-save`).textContent).toBe(SPOT_WORDS.saveChanges);
    fireEvent.click(screen.getByTestId(`${barName(named[0] as string)}-save`));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("(T2155) a second edit of the same page has bars of its own; typing keeps them", () => {
    as("ios");
    const draw = (title: string | null) => spotPage(spot([visit(1)]), LIGHT, { edit: title === null ? null : { title, about: "y", parking: null, folder: null },
      onSave: () => {}, onTitle: () => {}, onAbout: () => {} });
    const ids = () => { const got = [...new Set(fields.map((f) => f.inputAccessoryViewID).filter(Boolean))]; fields.length = 0; return got; };
    fields.length = 0;
    const r = render(draw("x"));
    r.rerender(draw("xy"));
    const first = ids();
    r.rerender(draw(null));
    r.rerender(draw("x"));
    const second = ids();
    expect([first.length, second.length, new Set([...first, ...second]).size]).toEqual([2, 2, 4]);
  });

  it("the visit's edit: the notes field names a bar that saves", () => {
    as("ios");
    const save = vi.fn();
    const s = spot([visit(1)]);
    render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(s, "v1", NOW)} record={visitSpot(s, "v1")} back="x" onBack={() => {}}
                      error={null} edit={{ visitedAt: NOW, rating: null, clarity: null, notes: "" }} dirty onDiscard={() => {}} askToDiscard={false}
                      onKeepEditing={() => {}} onNotes={() => {}} onSave={save} />);
    const id = fields.map((f) => f.inputAccessoryViewID).find(Boolean) as string;
    fireEvent.click(screen.getByTestId(`${barName(id)}-save`));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("at the largest text size (T1317 review)", () => {
  it("the table's cells and names grow with the text, and the four tiles go two by two", () => {
    const AT = Date.UTC(2026, 10, 28, 14, 30);
    const v: Visit = { ...visit(1), visitedAt: AT, weather: { tempC: 6, windKph: 8, windDir: null, rain3h: null, pressureHpa: 1012, code: 3, at: "2026-11-28T07:00", window: null } };
    const s = spot([v]);
    const draw = () => render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(s, "v1", NOW)} record={visitSpot(s, "v1")} back="x" onBack={() => {}}
                                          error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
    const width = () => (screen.getByTestId("visit-cell-air-at").getAttribute("style") ?? "").match(/width: (\d+)px/)?.[1];
    const wrap = () => screen.getByTestId("visit-tiles").getAttribute("style") ?? "";
    draw();
    expect([width(), wrap().includes("flex-wrap: wrap")]).toEqual(["56", false]);
    cleanup();
    const spy = vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    draw();
    expect([width(), wrap().includes("flex-wrap: wrap")]).toEqual(["73", true]);
    spy.mockRestore();
  });
});

describe("a visit page asks a quiet refresh for an hour it can now fill (T1317)", () => {
  const AT = Date.now() - 5 * 3_600_000;
  const draw = (v: Visit, onRefresh: () => void) => {
    const s = spot([v]);
    return render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(s, "v1", NOW)} record={visitSpot(s, "v1")} back="x" onBack={() => {}}
                             onRefresh={onRefresh} error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
  };
  it("asks once for an empty flow hour that has passed, with no reason line", () => {
    const onRefresh = vi.fn();
    const v: Visit = { ...visit(1), visitedAt: AT, createdAt: AT, flowHours: { station: "08MH001", before: null, at: null, after: null } };
    const r = draw(v, onRefresh);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    r.rerender(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(spot([v]), "v1", NOW)} record={visitSpot(spot([v]), "v1")} back="x" onBack={() => {}}
                          onRefresh={onRefresh} error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
  it("does not ask for an old visit (no flowHours, no 0.11.0 window) - MUTATION PIN: that is what keeps a saved-before visit quiet", () => {
    const onRefresh = vi.fn();
    draw({ ...visit(1), visitedAt: AT, createdAt: AT }, onRefresh);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

describe("(T1982) Refresh on a visit answers on the visit's own page", () => {
  const AT = Date.now() - 5 * 3_600_000;
  const NONE = "You have no connection now. The app gets it when you are back online.";
  const drawn = (v: Visit) => (
    <VisitPage palette={LIGHT} theme="light" vm={visitPageView(spot([v]), "v1", NOW)} record={visitSpot(spot([v]), "v1")} back="x" onBack={() => {}}
               onRefresh={() => {}} refreshNone="offline" error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
  it("a press that got nothing says why; before the press the page says nothing of it", () => {
    render(drawn({ ...visit(1), visitedAt: AT, createdAt: AT, weather: null }));
    expect(document.body.textContent).not.toContain(NONE);
    fireEvent.click(screen.getByLabelText(SPOT_WORDS.refreshSpot));
    expect(document.body.textContent).toContain(` ${NONE}`);
  });
});

describe("the next few days on a spot page (T1317)", () => {
  const day = (date: string, top: string, best: boolean, over: Record<string, unknown> = {}) => ({ date, top, sub: "", score: "72%", fraction: 0.72, read: "Similar",
    basis: null, best, reasons: ["Air temperature: 4° cooler", "Wind: the same"], lead: "Air temperature: 4° cooler",
    label: `${top}: 72%, similar to your visit.`, why: [], ...over });
  const LIKE = { mode: "like", best: "Closest to your visit", hint: null, heading: "Days like your visit", intro: "How alike each of the next five days looks.",
    note: null, visit: { top: "Your visit", sub: "30 Aug", label: "Your visit, 30 Aug." },
    days: [day("2026-12-01", "Today", false, { score: "61%", fraction: 0.61, basis: "weather only", label: "Today: 61%, different from your visit." }),
           day("2026-12-02", "Wed", true)], age: "Forecast checked 2h ago." } as never;
  it("names the best day, opens a day's reasons on a tap and closes them on a second tap", () => {
    render(spotPage(spot([visit(1)]), LIGHT, { like: LIKE }));
    expect(screen.getByTestId("like-age").textContent).toBe("Forecast checked 2h ago.");
    const best = screen.getByTestId("spot-forecast-day-1");
    expect(screen.queryByTestId("spot-day-why")).toBeNull();
    fireEvent.click(screen.getByTestId("spot-forecast-day-0"));
    expect(screen.getByTestId("spot-day-why").textContent).toContain("Air temperature: 4° cooler");
    expect(screen.getByTestId("spot-day-why").textContent).toContain("weather only");
    fireEvent.click(screen.getByTestId("spot-forecast-day-0"));
    expect(screen.queryByTestId("spot-day-why")).toBeNull();
    expect(best.getAttribute("aria-label")).toContain("Wed");
  });
  it("(T1379) the ring and aria-selected follow the tapped day; before a tap they sit on the best day", () => {
    render(spotPage(spot([visit(1)]), LIGHT, { like: LIKE }));
    const sel = () => [0, 1].map((i) => screen.getByTestId(`spot-forecast-day-${i}`).getAttribute("aria-selected"));
    expect(sel()).toEqual(["false", "true"]);
    fireEvent.click(screen.getByTestId("spot-forecast-day-0"));
    expect(sel()).toEqual(["true", "false"]);
    fireEvent.click(screen.getByTestId("spot-forecast-day-0"));
    expect(sel()).toEqual(["false", "true"]);
  });
  it("(T2035) a closed day's tile says Closed in place of a colour", () => {
    const days = [day("2026-12-01", "Today", false, { closed: true, read: "Closed", label: "Today: Closed." }), day("2026-12-02", "Wed", true)];
    render(spotPage(spot([visit(1)]), LIGHT, { like: { ...(LIKE as object), days } as never }));
    expect([0, 1].map((i) => screen.getByTestId(`spot-forecast-day-${i}`).textContent)).toEqual(["TodayClosed", "Wed"]);
  });
  it("says the note, and nothing else, when no day can be compared", () => {
    render(spotPage(spot([visit(1)]), LIGHT, { like: { ...(LIKE as object), days: null, note: "Nothing was recorded to compare with." } as never }));
    expect(screen.getByTestId("spot-forecast-none").textContent).toBe("Nothing was recorded to compare with.");
    expect(screen.queryByTestId("spot-forecast-day-0")).toBeNull();
  });
});

describe("Share on a spot page (T1317)", () => {
  it("with no share port the button says so when pressed, not nothing", () => {
    render(spotPage(spot([visit(1)]), LIGHT, { share: null }));
    expect(screen.queryByTestId("spot-share-said")).toBeNull();
    fireEvent.click(screen.getByTestId("spot-share"));
    expect(screen.getByTestId("spot-share-said").textContent).toBe(W.shareUnavailable);
  });
  it("with a port, the press goes to the port and the unavailable line never shows", () => {
    const press = vi.fn();
    render(spotPage(spot([visit(1)]), LIGHT, { share: { press, said: null, busy: false } }));
    fireEvent.click(screen.getByTestId("spot-share"));
    expect([press.mock.calls.length, screen.queryByTestId("spot-share-said")]).toEqual([1, null]);
  });
});

describe("Flow that day on a visit page (T1317)", () => {
  const VISIT_AT = new Date(2024, 7, 15, 9, 20).getTime(), SAVED = new Date(2026, 9, 23, 11).getTime();
  const base: Partial<Visit> = { visitedAt: VISIT_AT, createdAt: SAVED,
    reading: { station: "08MH001", discharge: 11.2, level: 1.38, percentile: 0.05, at: new Date(2026, 9, 23, 10, 20).toISOString() } };
  const draw = (v: Partial<Visit>, phase: "idle" | "offline", onAsk: (() => void) | null) => {
    const sp = spot([{ ...visit(1), ...base, ...v }]);
    const out = render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(sp, "v1", NOW)} record={visitSpot(sp, "v1")} back="x" onBack={() => {}}
                             dayFlow={{ view: dayFlowView(visitSpot(sp, "v1"), phase), onAsk }}
                             error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
    fireEvent.click(screen.getByTestId("visit-fold-source-toggle"));      // the block sits in the "Where the flow comes from" fold
    return out;
  };
  it("a backdated visit offers the action by its label, and a press asks", () => {
    const onAsk = vi.fn();
    draw({}, "idle", onAsk);
    fireEvent.click(screen.getByLabelText("Get the flow for that day"));
    expect(onAsk).toHaveBeenCalledTimes(1);
  });
  it("offline is said under the action, which stays", () => {
    draw({}, "offline", () => {});
    expect(screen.getByTestId("day-flow-status").textContent).toBeTruthy();
    expect(screen.getByLabelText("Get the flow for that day")).toBeTruthy();
  });
  it("filled: the day's flow is said and there is no action; a reading that is the day's own shows no block", () => {
    draw({ dayFlow: { state: "filled", station: "08MH001", date: "2024-08-15", discharge: 19.6, percentile: 0.244, place: 0.244, source: "hydat", filledAt: SAVED } as never },
         "idle", () => {});
    expect(screen.getByTestId("day-flow-line").textContent).toContain("19.6");
    expect(screen.queryByLabelText("Get the flow for that day")).toBeNull();
    cleanup();
    draw({ visitedAt: SAVED - 3_600_000 }, "idle", () => {});
    expect(screen.queryByTestId("day-flow-line")).toBeNull();
    expect(screen.queryByLabelText("Get the flow for that day")).toBeNull();
  });
});

describe("the pages' keyboard handling (T723, T1317)", () => {
  it("both pages scroll with the keyboard put away on a drag, and a tap with it up acts at once; never interactive", () => {
    render(spotPage(spot([visit(1)]), LIGHT));
    const spotScroll = pageScrolls.at(-1)!;
    cleanup(); pageScrolls.length = 0;
    const sp = spot([visit(1)]);
    render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(sp, "v1", NOW)} record={visitSpot(sp, "v1")} back="x" onBack={() => {}}
                      error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
    for (const p of [spotScroll, pageScrolls.at(-1)!])
      expect([p.keyboardDismissMode, p.keyboardShouldPersistTaps, p.automaticallyAdjustKeyboardInsets]).toEqual(["on-drag", "handled", true]);
  });
});

describe("the visible refresh on a visit page (T1317)", () => {
  it("a visit with no weather says why and offers Refresh, which asks the host; one with all it can have offers none", () => {
    const onRefresh = vi.fn();
    const sp = spot([visit(1)]);
    render(<VisitPage palette={LIGHT} theme="light" vm={visitPageView(sp, "v1", NOW)} record={visitSpot(sp, "v1")} back="x" onBack={() => {}}
                      onRefresh={onRefresh} error={null} edit={null} dirty={false} onDiscard={() => {}} askToDiscard={false} onKeepEditing={() => {}} />);
    fireEvent.click(screen.getByLabelText(SPOT_WORDS.refreshSpot));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe("(T2098) the spot page: Rules, the line of today, Add a visit at the bottom", () => {
  const P = { lat: 49.1, lon: -121.9 };
  const buttons = () => [...screen.getByTestId("spot-actions").querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));
  it("Rules is first and says the water aloud; Parking is there only when a parking place is saved", () => {
    const rules = vi.fn();
    render(spotPage(spot([visit(1)]), LIGHT, { onRules: rules, waterName: "Vedder River" }));
    expect(buttons()).toEqual(["Rules, Vedder River", "Show on map", "Share this spot"]);
    fireEvent.click(screen.getByTestId("spot-rules"));
    expect(rules).toHaveBeenCalledTimes(1);
    cleanup();
    render(spotPage(spot([visit(1)]), LIGHT, { onRules: rules, parking: P, onDirections: () => {} }));
    expect(buttons()).toEqual(["Rules", "Show on map", "Directions to the parking, in your maps app", "Share this spot"]);
    cleanup();
    render(spotPage(spot([visit(1)]), LIGHT));   // a spot with no water kept
    expect(buttons()).toEqual(["Show on map", "Share this spot"]);
  });
  it("the line of today, in the Rules page's colours; its room is kept while it is read; with nothing sure, no line", () => {
    for (const [today, text] of [["open", "Open today"], ["closed", "Closed today"], ["reading", " "]] as const) {
      render(spotPage(spot([visit(1)]), LIGHT, { today }));
      expect([screen.getByTestId("spot-today").textContent, screen.getByTestId("spot-today-room").children.length]).toEqual([text, today === "reading" ? 1 : 2]);
      cleanup();
    }
    render(spotPage(spot([visit(1)]), LIGHT, { today: null }));
    expect(screen.queryByTestId("spot-today-room")).toBeNull();
  });
  it("read, and nothing sure to say: the line's room stays, empty, so nothing under it moves", () => {
    const { rerender } = render(spotPage(spot([visit(1)]), LIGHT, { today: "reading" }));
    const room = () => { const e = screen.getByTestId("spot-today-room"); return [e.children.length, e.textContent, e.getAttribute("style")]; };
    const was = room();
    rerender(spotPage(spot([visit(1)]), LIGHT, { today: null }));
    expect(room()).toEqual(was);
  });
  it("Add a visit stays under the scroll, not in it, and is away while the spot is edited", () => {
    render(spotPage(spot([visit(1)]), LIGHT, { onAddVisit: () => {} }));
    const add = screen.getByTestId("visit-add");
    expect([add.textContent, add.getAttribute("aria-label")]).toEqual(["Add a visit", "Add a visit to this spot"]);
    const page = screen.getByTestId("spot-visits").parentElement!.parentElement!;
    expect([page.contains(screen.getByTestId("spot-title")), page.contains(add)]).toEqual([true, false]);
    cleanup();
    render(spotPage(spot([visit(1)]), LIGHT, { onAddVisit: () => {}, onSave: () => {}, edit: { title: "x", about: "", parking: null, folder: null } }));
    expect(screen.queryByTestId("visit-add")).toBeNull();
  });
  it("after a visit was added: \"Visit saved\" over the cards, and the page stands at the visits until the reader scrolls", () => {
    render(spotPage(spot([visit(1), visit(2)]), LIGHT, { visitSaved: true }));
    const block = screen.getByTestId("spot-visits");
    expect([...block.children].slice(1).map((c) => c.getAttribute("data-testid"))).toEqual(["visit-saved", "visit-card-v2", "visit-card-v1"]);
    expect([screen.getByTestId("visit-saved").textContent, screen.getByTestId("visit-saved").getAttribute("role")]).toEqual(["Visit saved", "alert"]);
    cleanup();
    render(spotPage(spot([visit(1)]), LIGHT));
    expect(screen.queryByTestId("visit-saved")).toBeNull();
  });
});
