/**
 * THE MENU, mounted (owner 2026-10-21; T48: the More tab holds what the hamburger's drawer held — moved, not copied): the
 * More tab's list, its pages, the report form and the regs tabs' report link — through react-native-web, with the app's
 * real back (`useBack`) and the menu's real state (`useMenu`).
 *
 * What this proves: every page draws its core VM's words exactly; every open level is a back layer (back closes the
 * top one, and at the browse root there is nothing left to close); a report is composed from what the reader sees and
 * leaves on, and goes out only on a press. What it does NOT: the native share sheet itself. (Back from the More tab to
 * the Map tab is the route's tab rule: apps/mobile back.test.tsx.)
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Linking, PixelRatio, Share, Text } from "react-native";
import { FISH_CREDITS, LICENCE_ROWS, MENU_WORDS, regsReportWhere, waterReportWhere, type DataInput, type GlossaryTerm, type RegsPage } from "@app/core";
import type { RegsLoader } from "@app/data/regs";
import { BackLayerContext, CrashSettingRoot, createCrashSetting, ERROR_LOG, LayoutWidthContext, routeWhere, useBack, useMenu, useRoute, UnitsRoot, type Back, type BackLayers,
         type MenuControls } from "@app/ui";
import { LIGHT, type ThemePick } from "../theme";
import { drawPhoneScreensOnWeb } from "../storeShots";
import { GlossaryPage } from "./GlossaryPage";
import { setSynopsisNet, setSynopsisSource } from "../regs/synopsisSource";
import { MenuContext } from "./MenuContext";
import { MenuPage } from "./MenuPage";
import { MoreScreen, type MobileDataControl } from "./MoreScreen";
import { MenuHost, type MenuInfo } from "./MenuHost";
import { ReportLink, WaterReportLink } from "./ReportLink";
import { RegsScreen } from "../regs/RegsScreen";
import { createTabStore } from "../regs/tabStore";
import vedder1010 from "../regs/fixtures/vedder_1010.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "../regs/testing/sources";

afterEach(() => { cleanup(); drawPhoneScreensOnWeb(false); vi.restoreAllMocks(); ERROR_LOG.clear(); });

/**
 * (T859) A release that holds a glossary, for the real MenuHost: `useGlossary` answers this one loader with its terms
 * (reading a real store is the regs tests' business); every other loader, null included, goes to the real hook.
 */
const GLOSSARY_LOADER = { release: "r-glossary", manifest: null } as unknown as RegsLoader;
vi.mock("@app/ui", async (orig) => {
  const ui = await orig<typeof import("@app/ui")>();
  const terms = [{ id: "bait", term: "Bait", says: "Anything an angler offers a fish to eat.", pages: [80], quote: "", source: "" }];
  return {
    ...ui,
    useGlossary: (loader: RegsLoader | null, on: boolean) => (loader === GLOSSARY_LOADER
      ? (on ? { state: "ready", value: { terms, pdfPages: { 80: 82 } }, error: null } : { state: "loading", value: null, error: null })
      : ui.useGlossary(loader, on)),
  };
});

const INFO: MenuInfo = { appBuild: "1.2.0 (34)", contact: null };
const NOW = Date.now();
/** The release the Data block reads in most tests: the edition named, the atlas and basemap dated, tiles paired. */
const DATA: DataInput = {
  sources: { synopsis: { title: "2025–2027 BC Freshwater Fishing Regulations Synopsis", date: null },
             basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 27 * 3.6e6).toISOString(), now: NOW, newRelease: null,
  forecastIssuedAt: new Date(NOW - 9 * 3.6e6).toISOString(),
};

/** The Shell's wiring, and nothing else: the one back, the menu, the More tab and the host — at a window width. */
function App({ info = INFO, loader = null, out, data = DATA, theme = "light", onTheme = () => {}, width = null, metered = null }: {
  metered?: MobileDataControl | null;
  info?: MenuInfo; loader?: RegsLoader | null; out: { back?: Back; menu?: ReturnType<typeof useMenu> }; data?: DataInput;
  theme?: ThemePick; onTheme?: (t: ThemePick) => void; width?: number | null;
}) {
  const [route, go] = useRoute();
  const b = useBack(route, go, null);
  out.back = b;
  const menu = useMenu();
  out.menu = menu;
  return (
    <LayoutWidthContext.Provider value={width}>
      <BackLayerContext.Provider value={b.layers}>
        <MenuContext.Provider value={menu}>
          <MoreScreen palette={LIGHT} data={data} onBack={b.back} contact={info.contact}
                      theme={theme} onTheme={onTheme} metered={metered}
                      onPick={(k) => (k === "report" ? menu.report(routeWhere(route, null), "more") : menu.show(k, "more"))} />
          <MenuHost menu={menu} palette={LIGHT} loader={loader as React.ComponentProps<typeof MenuHost>["loader"]} info={info} tiles="d768d6e135e62b99.c9f9604f12bf"
                    route={route} day={null} />
        </MenuContext.Provider>
      </BackLayerContext.Provider>
    </LayoutWidthContext.Provider>
  );
}

/**
 * react-native-web keeps a closing Modal mounted until its exit animation ends, which jsdom never plays: end every
 * animation, as the browser would (jsdom has no AnimationEvent, so React listens under the prefixed name; both go).
 */
const settle = () => act(() => {
  for (const el of Array.from(document.body.querySelectorAll("*")))
    for (const t of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(t, { bubbles: true }));
});
const press = (label: string) => { act(() => { fireEvent.click(screen.getByLabelText(label)); }); settle(); };
const pick = (id: string) => { act(() => { fireEvent.click(screen.getByTestId(id)); }); settle(); };
const text = (id: string) => screen.getByTestId(id).textContent;
const said = (id: string) => screen.getByTestId(id).getAttribute("aria-label");

describe("the More tab (T48; owner 2026-10-22 refinement; T167)", () => {
  it("top to bottom: Back, the title, Settings and the pages as rows, Data, Contact — the only list (the website's: no Offline " +
     "maps, T1306)", () => {
    render(<App out={{}} />);
    expect({
      back: [text("more-back"), said("more-back")],
      headings: screen.getAllByRole("heading").map((e) => e.textContent),
      rows: screen.getAllByTestId(/^menu-item-/).map((e) => e.textContent),
    }).toEqual({
      back: ["Back", "Back"],
      // (T1633) the website's More ends with Get the app (the phone's has none: the test below)
      headings: ["More", "Data", "Contact", "Get the app"],
      rows: [
        "SettingsColours, units, zoom buttons and downloads",
        "HelpWhat the colours, lines and symbols mean",
        "GlossaryWhat the regulations' words mean",
        "Sources and licencesWho publishes the data, and under which licence",
        "AboutWhat this app is, and what it is not",
        "Report a problemSomething wrong, missing or confusing",
      ],
    });
  });

  it("(T1306) the phone's list: Offline maps is a row of its own, after Settings; the website's list has none", () => {
    drawPhoneScreensOnWeb(true);
    render(<App out={{}} />);
    expect(screen.getAllByTestId(/^menu-item-/).map((e) => e.getAttribute("data-testid"))).toEqual(
      ["menu-item-settings", "menu-item-offline", "menu-item-help", "menu-item-glossary", "menu-item-sources", "menu-item-about",
       "menu-item-report"]);
    expect(screen.queryByTestId("more-get-app")).toBeNull();     // (T1633) a phone has the app: no Get the app
    cleanup(); drawPhoneScreensOnWeb(false);
    render(<App out={{}} />);
    expect(screen.queryByTestId("menu-item-offline")).toBeNull();
    expect(screen.getByTestId("more-get-app")).toBeTruthy();
  });

  it("(T858) ↓ in the menu list moves the focus to the next control (the list's arrow keys are on its scroll view)", () => {
    render(<App out={{}} />);
    const scroll = screen.getByTestId("more-scroll");
    const stops = [...scroll.querySelectorAll<HTMLElement>('[role="button"], [tabindex="0"]')];
    expect(stops.length).toBeGreaterThan(1);
    stops[0]!.focus();
    fireEvent.keyDown(stops[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(stops[1]);
  });

  it("(T897) the head is plain Back whatever tab More was opened from, and it sits OUTSIDE the scroll view (sticky)", () => {
    render(<App out={{}} />);
    const back = screen.getByTestId("more-back");
    const scroll = screen.getByTestId("more-scroll");
    expect([back.textContent, back.getAttribute("aria-label")]).toEqual(["Back", "Back"]);
    expect(scroll.contains(back)).toBe(false);
    expect(scroll.contains(screen.getByRole("heading", { name: "More" }))).toBe(false);
    // the page's own parts scroll
    expect(scroll.contains(screen.getByTestId("more-data"))).toBe(true);
  });

  it("(T897) a page opened from More reads ‹ More (said \"Back to More\"), apart from the tab's own Back", () => {
    render(<App out={{}} />);
    pick("menu-item-about");
    const back = screen.getByRole("button", { name: "Back to More" });
    expect(back.textContent).toBe("More");
    expect(screen.getByTestId("more-back").getAttribute("aria-label")).toBe("Back");
  });

  it("(T897) a page opened from anywhere but More reads plain Back; from About it follows where Back goes", () => {
    const out: { menu?: ReturnType<typeof useMenu> } = {};
    render(<App out={out} />);
    act(() => { out.menu!.report({ mode: "water" } as never); }); settle();      // a water's Report link
    const names = () => screen.getAllByRole("button").map((e) => e.getAttribute("aria-label")).filter((n) => n?.startsWith("Back"));
    expect(names()).toEqual(["Back", "Back"]);                                    // the tab's own, and the page's
    act(() => { out.menu!.show("sources"); }); settle();                         // the first-run notice's Sources
    expect(names()).toEqual(["Back", "Back"]);
    // opened from More, then on from About: (T2120) Back returns to About, and says so
    act(() => { out.menu!.show("about", "more"); }); settle();
    expect(names()).toContain("Back to More");
    act(() => { out.menu!.show("sources", "more", "about"); }); settle();
    expect(names()).toContain("Back to About");
    // opened from elsewhere, About then Sources: plain Back
    act(() => { out.menu!.show("about"); }); settle();
    act(() => { out.menu!.show("sources", undefined); }); settle();
    expect(names()).toEqual(["Back", "Back"]);
  });

  it("(T2120) Data sources, opened off About well down the page: Back is About again, at the same place; opened afresh it starts at its top", () => {
    render(<App out={{}} />);
    const drawn = () => { const page = screen.getByTestId("menu-page-about-scroll");
      act(() => { (page.firstElementChild as unknown as { __reactLayoutHandler: (e: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 1800 } } }); });
      return page; };
    pick("menu-item-about");
    const page = drawn();
    expect(page.scrollTop).toBe(0);
    page.scrollTop = 640;
    act(() => { fireEvent.scroll(page); });
    act(() => { fireEvent.click(screen.getByTestId("about-sources")); }); settle();
    expect([screen.queryByTestId("menu-page-about-scroll"), !!screen.getByTestId("menu-page-sources")]).toEqual([null, true]);
    press("Back to About");
    expect(drawn().scrollTop).toBe(640);
    press("Back to More");
    pick("menu-item-about");
    expect(drawn().scrollTop).toBe(0);
  });

  it("(T1418) past 1.3x a data row's status sits under its name, full width at the right; at 1 and 1.3 the row is as before", () => {
    const at = (scale: number) => {
      vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
      render(<App out={{}} />);
      const rows = screen.getAllByTestId(/^data-row-/) as HTMLElement[];
      const shown = screen.getAllByTestId(/^data-shown-/) as HTMLElement[];
      const out = [new Set(rows.map((r) => r.style.flexWrap)), new Set(shown.map((t) => t.style.width))];
      cleanup(); vi.restoreAllMocks();
      return out.map((x) => [...x].join(","));
    };
    expect([at(1), at(1.3), at(2)]).toEqual([["", ""], ["", ""], ["wrap", "100%"]]);
  });

  it("(T167) the Data block: one summary badge, the in-season warning, then EVERY source as one row — drawn compact, " +
     "said aloud in full", () => {
    render(<App out={{}} />);
    expect({
      summary: text("data-summary"),
      warning: text("data-inseason"),
      drawn: screen.getAllByTestId(/^data-row-/).map((e) => e.textContent),
      aloud: screen.getAllByTestId(/^data-row-/).map((e) => e.getAttribute("aria-label")),
    }).toEqual({
      summary: "1 likely out of date",
      warning: "In-season changes"
        + "Shown on the waters they apply to. Some may not be placed on the map yet, so check the Province's notices before you fish."
        + "Province's in-season changes ↗",
      drawn: [
        "B.C. Synopsis2025–2027 edition",
        "In-season changesNot checked yet",
        "DFO salmonNot checked yet",
        "Freshwater AtlasNo date recorded",
        "Map tilesMatches the data",
        "BasemapMar 5, 2026",
        "Past gauge recordsNo date recorded",
        "Live gauge readings27h ago · Likely out of date",
        "River forecastsIssued 9h ago",
        "WeatherPer saved spot",
        "Satellite imageryOnline only",
      ],
      aloud: [
        "B.C. Synopsis: 2025–2027 edition. Unknown.",
        "In-season changes: Not checked yet. Unknown.",
        "DFO salmon: Not checked yet. Unknown.",
        "Freshwater Atlas: No date recorded. Unknown.",
        "Map tiles: Matches the data. Up to date.",
        "Basemap: Mar 5, 2026.",
        "Past gauge records: No date recorded. Unknown.",
        "Live gauge readings: 27h ago. Likely out of date.",
        "River forecasts: Issued 9h ago. Up to date.",
        "Weather: Per saved spot. Live.",
        "Satellite imagery: Online only. Live.",
      ],
    });
    // each row's dot is its state's shape: filled for an age (or a date with no verdict), a ring for none
    expect(screen.getAllByTestId(/^data-row-/).map((e) => e.querySelector("[data-testid^=fresh-]")!.getAttribute("data-testid")))
      .toEqual(["fresh-unknown", "fresh-unknown", "fresh-unknown", "fresh-unknown", "fresh-fresh", "fresh-dated", "fresh-unknown",
                "fresh-stale", "fresh-fresh", "fresh-live", "fresh-live"]);
    // the map tiles say their state, never their hash, on the tab
    expect(text("more-data")).not.toContain("d768d6e1");
    expect(screen.queryByTestId("data-new-release")).toBeNull();
  });

  it("(T167) the in-season warning's link opens the Province's in-season changes", () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    render(<App out={{}} />);
    press("Province's in-season changes");
    expect(open.mock.calls).toEqual([[
      "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations#In-Season-changes"]]);
  });

  it("a newer release is said at the top of the block, and in its badge", () => {
    render(<App out={{}} data={{ ...DATA, newRelease: "r-newer" }} />);
    expect([text("data-summary"), text("data-new-release")])
      .toEqual(["Newer data is available", "Newer data is available. Close the app and open it again to get the newer data."]);
  });

  it("(T2102, owner 2026-12-28 \"Menu first\") a phone: every page's row, then all the data; what is out of date is said in the head, which never scrolls", () => {
    const { rerender } = render(<App out={{}} width={390} />);
    const at = (id: string) => [...document.querySelectorAll("[data-testid]")].indexOf(screen.getByTestId(id));
    expect(at("menu-item-settings")).toBeLessThan(at("menu-item-report"));
    expect(at("menu-item-report")).toBeLessThan(at("more-data"));
    expect(at("more-data")).toBeLessThan(at("more-contact"));
    expect(text("more-stale")).toBe("1 likely out of date");
    expect(screen.getByTestId("more-scroll").contains(screen.getByTestId("more-stale"))).toBe(false);
    // nothing out of date: nothing is said; a wide screen has the data in view from the start
    rerender(<App out={{}} width={390} data={{ ...DATA, feedFetchedAt: new Date(DATA.now).toISOString() }} />);
    expect(screen.queryByTestId("more-stale")).toBeNull();
    rerender(<App out={{}} width={1280} />);
    expect([text("data-summary"), screen.queryByTestId("more-stale")]).toEqual(["1 likely out of date", null]);
  });

  it("(T167) a phone: one column; a wide screen: the data in its own column beside the rest", () => {
    const where = (id: string) => {
      const el = screen.getByTestId(id);
      return el.closest("[data-testid=more-column-data]") ? "data"
        : el.closest("[data-testid=more-column-rest]") ? "rest" : "single";
    };
    const ids = ["more-data", "menu-item-settings", "menu-item-sources", "more-contact"];
    const layouts: Record<string, string[]> = {};
    for (const width of [390, 1000, 1280, 1600]) {
      render(<App out={{}} width={width} />);
      layouts[width] = [screen.queryByTestId("more-columns") ? "columns" : "one", ...ids.map(where)];
      cleanup();
    }
    expect(layouts).toEqual({
      390: ["one", "single", "single", "single", "single"],
      1000: ["columns", "data", "rest", "rest", "rest"],
      1280: ["columns", "data", "rest", "rest", "rest"],
      1600: ["columns", "data", "rest", "rest", "rest"],
    });
  });

  it("the Sources and credits row opens the references; back closes them to the tab", () => {
    const out: { back?: Back } = {};
    render(<App out={out} />);
    pick("menu-item-sources");
    expect(screen.getByTestId("menu-page-sources")).toBeTruthy();
    let r = false;
    act(() => { r = out.back!.back(); });
    settle();
    expect([r, screen.queryByTestId("menu-page-sources")]).toEqual([true, null]);
  });

  it("has no menu button, no drawer and nothing to close: it is a tab, not a surface", () => {
    const out: { back?: Back } = {};
    render(<App out={out} />);
    let r = true;
    act(() => { r = out.back!.back(); });
    expect([screen.queryByLabelText("Open menu"), screen.queryByTestId("menu-drawer"), r]).toEqual([null, null, false]);
  });

  it("(T703) the controls are not on More: no palette tiles, no mobile-data choice, no crash switch, no low-bandwidth row", () => {
    render(<App out={{}} theme="dark" />);
    expect([screen.queryAllByRole("radio").length, screen.queryAllByRole("switch").length, screen.queryByTestId("display-palette"),
            screen.queryByTestId("data-updates-metered"), screen.queryByTestId("data-crash"), screen.queryByTestId("data-low")])
      .toEqual([0, 0, null, null, null, null]);
  });

  it("Contact, inline at the bottom: a placeholder until the owner supplies the one value; then that address", () => {
    render(<App out={{}} />);
    expect(text("more-contact")).toBe("Questions, corrections and ideas are welcome. I read every message. Send a note from the "
      + "app with Report a problem. A water's regulations have their own Report a problem link, which names the water "
      + "for you."
      + "Contact details are coming soon. Until then, use Report a problem to share a note from your device.");
    cleanup();
    render(<App out={{}} info={{ appBuild: null, contact: "hello@example.org" }} />);
    expect(screen.getByLabelText("Email: hello@example.org")).toBeTruthy();
  });

  it("(T860) Contact names Report a problem beside the email, in words: the row on the same page is the one way in (T60)", () => {
    render(<App out={{}} info={{ appBuild: null, contact: "hello@example.org" }} />);
    expect(text("contact-intro")).toBe(
      "Questions, corrections and ideas are welcome. I read every message. Email me, or send a note from the app with Report a problem. "
        + "A water's regulations have their own Report a problem link, which names the water for you.");
    expect(screen.queryByTestId("contact-report")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Report a problem" })).toHaveLength(1);
  });
  it("the first row of More opens it: Data / Privacy / Display headings over square cards, the Display tiles as before", () => {
    const picked: string[] = [];
    render(<App out={{}} theme="dark" onTheme={(t) => picked.push(t)} />);
    pick("menu-item-settings");
    const page = screen.getByTestId("menu-page-settings");
    // no phone-only / website-only / reporter control exists in this harness: Data and Privacy draw nothing, never an empty heading
    expect(Array.from(page.querySelectorAll("[role=heading]")).map((e) => e.textContent)).toEqual(["Settings", "Display"]);
    expect(text("display-palette")).toBe(
      "Same as phoneLightDarkColour-blindThe colour-blind setting changes only the colours. The setting works only with a light background.");
    expect(screen.getAllByRole("radio").map((r) => `${r.textContent}${r.getAttribute("aria-checked") === "true" ? " *" : ""}`))
      .toEqual(["Same as phone", "Light", "Dark *", "Colour-blind"]);
    expect(screen.getByRole("radiogroup").getAttribute("aria-label")).toBe("Colours");
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Colour-blind" })); });
    expect(picked).toEqual(["cvd"]);
  });

  it("(T703) every palette tile shows its word in full: no one-line clamp, no ellipsis (\"Colour-b…\" at phone width)", () => {
    render(<App out={{}} width={360} />);
    pick("menu-item-settings");
    for (const k of ["light", "dark", "cvd"]) {
      const word = MENU_WORDS.display.options.find((o) => o.k === k)!.t;
      const label = Array.from(screen.getByTestId(`theme-${k}`).querySelectorAll("*")).find((e) => e.children.length === 0 && e.textContent === word)!;
      const cs = getComputedStyle(label);
      expect([k, label.textContent, cs.textOverflow === "ellipsis", (cs.webkitLineClamp ?? "") !== "" && cs.webkitLineClamp !== "none"])
        .toEqual([k, word, false, false]);
    }
  });

  it("with the phone's mobile-data choice and a reporter: Data, Privacy and Display, in that order, the controls where they were", () => {
    drawPhoneScreensOnWeb(true);
    const set: string[] = [];
    const mem = { v: null as string | null };
    const crash = createCrashSetting({ read: () => mem.v, write: (t) => { mem.v = t; } });
    render(<CrashSettingRoot setting={crash}><App out={{}} metered={{ value: "ask", set: (x) => set.push(x) }} /></CrashSettingRoot>);
    pick("menu-item-settings");
    const page = screen.getByTestId("menu-page-settings");
    expect(Array.from(page.querySelectorAll("[role=heading]")).map((e) => e.textContent)).toEqual(["Settings", "Data", "Privacy", "Display"]);
    expect(screen.getByTestId("settings-data").contains(screen.getByTestId("data-mobile-wifi"))).toBe(true);
    expect(screen.getByTestId("settings-privacy").contains(screen.getByTestId("data-crash-switch"))).toBe(true);
    expect(screen.getByTestId("display-palette").contains(screen.getByTestId("theme-light"))).toBe(true);
    act(() => { fireEvent.click(screen.getByTestId("data-mobile-wifi")); });
    expect(set).toEqual(["wifi"]);
  });

  it("back closes it to the More tab: the ‹ and the system back, the same layer", () => {
    const out: { back?: Back } = {};
    render(<App out={out} />);
    pick("menu-item-settings");
    expect(screen.getByTestId("menu-page-settings")).toBeTruthy();
    let r = false;
    act(() => { r = out.back!.back(); });
    settle();
    expect([r, screen.queryByTestId("menu-page-settings")]).toEqual([true, null]);
    expect(screen.getByTestId("more-screen")).toBeTruthy();
  });
});

describe("a page", () => {
  it("About: what the app is, the authority disclaimer, the official synopsis and every version", () => {
    const out: { back?: Back } = {};
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    render(<App out={out} />);
    pick("menu-item-about");
    expect(text("about-not-official")).toBe(MENU_WORDS.about.notOfficial);
    expect(MENU_WORDS.about.notOfficial).not.toContain("affiliated");   // (T790 item 6) that sentence moved to the foot note
    // (T790 item 6) the quiet foot note, whole, and last on the page: after the versions
    expect(text("about-not-gov")).toBe("This app is not from the government. The Province of British Columbia and Fisheries and "
      + "Oceans Canada (DFO) did not make it, check it or pay for it.");
    const foot = screen.getByTestId("about-not-gov");
    expect(screen.getAllByTestId(/^about-version-/).every((e) => e.compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(screen.getAllByTestId(/^about-version-/).map((e) => e.textContent)).toEqual(
      ["1.2.0 (34)", "Development bundle", "d768d6e135e62b99.c9f9604f12bf", "Not stated"]);
    press("Open the official B.C. Synopsis");
    expect(open.mock.calls).toEqual([["https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-"
      + "recreation/fishing-and-hunting/freshwater-fishing/fishing_synopsis.pdf"]]);
  });

  it("(T232, T476) About in a development build: only the small data-source badge; the switch and Updates log moved to the Developer card", () => {
    const env = { about: { env: "staging" as const, built: "staging" as const,
                           origin: "https://data-staging.canifishthis.ca", switchable: true },
                  pending: null, pick: () => {} };
    render(<App out={{}} info={{ ...INFO, env }} />);
    pick("menu-item-about");
    expect(text("about-env-badge")).toBe("STAGING");
    expect([screen.queryByTestId("about-env"), screen.queryByTestId("about-env-local"), screen.queryByTestId("about-updates-log"),
            screen.queryByTestId("dev-env")]).toEqual([null, null, null, null]);
  });

  it("(T232) About in a production build says nothing about environments", () => {
    render(<App out={{}} />);
    pick("menu-item-about");
    expect([screen.queryByTestId("about-env-badge"), screen.queryByTestId("about-env")]).toEqual([null, null]);
  });

  it("back closes the page to the More tab", () => {
    const out: { back?: Back } = {};
    render(<App out={out} />);
    pick("menu-item-about");
    let r = false;
    act(() => { r = out.back!.back(); });
    settle();
    expect([r, screen.queryByTestId("menu-page-about"), screen.getAllByTestId(/^menu-item-/).length]).toEqual([true, null, 6]);
    act(() => { r = out.back!.back(); });
    expect(r).toBe(false);
  });

  it("(T167, T1380) Sources and credits: one list by publisher, the edition and the tile build, the open-source list — and no date or " +
     "freshness anywhere on it", () => {
    const loader = {
      release: "r-0efa5d05fc92",
      manifest: { data_release: "r-0efa5d05fc92", regulations: { valid_until: "2027-03-31", versions: null },
                  sources: { synopsis: { title: "2025–2027 BC Freshwater Fishing Regulations Synopsis", date: null },
                             fwa: { date: "2026-07-15" }, hydat: { date: "2026-07-17" } } },
    } as unknown as RegsLoader;
    render(<App out={{}} loader={loader} />);
    pick("menu-item-sources");
    const page = screen.getByTestId("menu-page-sources");
    expect(page.querySelector("[role=header], [role=heading]")?.textContent).toBe("Sources and licences");
    // (T1380) ONE list: a heading per publisher, the sources under it, the publisher not said again on a row
    const lists = screen.getAllByTestId(/^publisher-/);
    expect(lists[0]!.textContent!.startsWith("Province of British Columbia")).toBe(true);
    // plain publisher names: no "©", no citation (T1380)
    const heads = lists.map((l) => l.querySelector("[role=heading], [role=header]")!.textContent);
    expect(heads).toContain("OpenStreetMap contributors");
    expect(heads).toContain("Protomaps");
    expect(heads).toContain("J.D. Weller and others");
    expect(heads.filter((h) => /©|et al/.test(h ?? ""))).toEqual([]);
    expect(screen.getAllByTestId(/^licence-(?!words-|files-|also-|detail-)/)).toHaveLength(LICENCE_ROWS.length);
    expect(screen.getAllByText("Province of British Columbia")).toHaveLength(1);
    // the edition and the tile build sit under their own rows
    expect(screen.getByTestId("licence-detail-synopsis").textContent).toBe("2025–2027 BC Freshwater Fishing Regulations Synopsis");
    expect(screen.getByTestId("licence-detail-protomaps").textContent).toMatch(/^Map tiles version [0-9a-f]{16}\.[0-9a-f]{12}$/);
    expect(screen.getByTestId("licence-detail-imagery").textContent).toBe("Pictures you have viewed may be kept on this device so they load faster.");
    // (T1100) the open-source list: a row for each shipped package, its licence, and "Licence text ↗" to our own copy
    const notices = screen.getByTestId("sources-notices");
    expect(notices.querySelector("[role=heading], [role=header]")?.textContent).toBe("Open-source software and fonts");
    expect(screen.getByTestId("notice-maplibre-gl").textContent).toBe("maplibre-glLicence: BSD 3-clause licenceLicence text ↗");
    expect(screen.getAllByRole("link", { name: /^Licence text for / }).length).toBe(screen.getAllByTestId(/^notice-/).length);
    // references only: the More tab's dates and dots are not drawn a second time here
    expect([page.querySelectorAll("[data-testid^=fresh-]").length,
            /Up to date|out of date|Jul 15, 2026|Jul 17, 2026|Mar 31, 2027/.test(page.textContent ?? "")])
      .toEqual([0, false]);
    // (T43) the app's one list of fish picture credits, every line whole, after the sources
    const pics = screen.getByTestId("sources-fish-credits");
    expect([...pics.querySelectorAll("div[dir=auto]")].map((e) => e.textContent)).toEqual(["FISH PICTURES", ...FISH_CREDITS]);
    // (N1) the icon set's ISC notice, which every copy must carry: name, version, licence, then the copyright verbatim
    const icons = screen.getByTestId("sources-icon-credits");
    expect([...icons.querySelectorAll("div[dir=auto]")].map((e) => e.textContent)).toEqual(["ICONS",
      "Lucide v0.460.0 (https://lucide.dev), ISC licence.",
      "Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). "
      + "All other copyright (c) for Lucide are held by Lucide Contributors 2022."]);
  });

  it("(T167) a menu page on a tablet reads in a centred column; a phone's is the full width (desktop: a card, T859)", () => {
    const widths: (string | null)[] = [];
    for (const width of [390, 1279]) {
      render(<App out={{}} width={width} />);
      pick("menu-item-sources");
      const col = screen.getByTestId("licence-synopsis").parentElement!.parentElement!.parentElement!.parentElement as HTMLElement;
      widths.push(col.style.maxWidth || null);
      cleanup();
    }
    expect(widths).toEqual([null, "680px"]);
  });
});

describe("(T859) a menu page at desktop width is a card over the page", () => {
  const keyUp = (key: string) => { act(() => { fireEvent.keyUp(document, { key }); }); settle(); };

  it("1280 px: About opens as a card (✕, the scrim) with no ‹ Back; 1279 px: the full-window page as before", () => {
    const seen: Record<number, unknown> = {};
    for (const width of [390, 1279, 1280]) {
      render(<App out={{}} width={width} />);
      pick("menu-item-about");
      const page = screen.getByTestId("menu-page-about");
      seen[width] = {
        card: screen.queryByTestId("menu-card-close") !== null,
        scrim: screen.queryByTestId("menu-card-scrim") !== null,
        back: screen.queryByLabelText("Back to More") !== null,
        width: page.style.maxWidth || null,
        title: screen.getAllByRole("heading").map((e) => e.textContent).includes("About"),
      };
      cleanup();
    }
    expect(seen).toEqual({
      390: { card: false, scrim: false, back: true, width: null, title: true },
      1279: { card: false, scrim: false, back: true, width: null, title: true },
      1280: { card: true, scrim: true, back: false, width: "680px", title: true },
    });
  });

  it("the card's ✕, the scrim, Escape and the one back each close it", () => {
    const closes: Record<string, () => void> = {
      close: () => pick("menu-card-close"),
      scrim: () => pick("menu-card-scrim"),
      escape: () => keyUp("Escape"),
      back: () => { act(() => { out.back!.back(); }); settle(); },
    };
    const out: { back?: Back } = {};
    const shut: Record<string, boolean> = {};
    for (const [k, close] of Object.entries(closes)) {
      render(<App out={out} width={1280} />);
      pick("menu-item-about");
      expect(screen.getByTestId("menu-page-about")).toBeTruthy();
      close();
      shut[k] = screen.queryByTestId("menu-page-about") === null;
      // nothing left open: a further back has nothing to close
      let r = true;
      act(() => { r = out.back!.back(); });
      shut[`${k} then back`] = !r;
      cleanup();
    }
    expect(shut).toEqual({ close: true, "close then back": true, scrim: true, "scrim then back": true,
                           escape: true, "escape then back": true, back: true, "back then back": true });
  });

  it("the scrim is the card's last sibling, under it, with no tab stop: a press inside the card never reaches its close", () => {
    render(<App out={{}} width={1280} />);
    pick("menu-item-about");
    const scrim = screen.getByTestId("menu-card-scrim");
    const card = screen.getByTestId("menu-page-about");
    // a click bubbles to its ancestors only: the card is not inside the scrim, so the scrim's onPress never hears it
    expect([scrim.contains(card), card.contains(scrim), card.nextElementSibling === scrim,
            scrim.getAttribute("tabindex"), scrim.style.zIndex, card.style.zIndex]).toEqual([false, false, true, "-1", "0", "1"]);
    act(() => { fireEvent.click(within(card).getByText(/shows British Columbia's freshwater fishing regulations/)); });
    settle();
    expect(screen.getByTestId("menu-page-about")).toBeTruthy();
  });

  it("(T901) Report opened with an `ask` (Join the test, no contact address) starts with that text in What happened", () => {
    const out: { menu?: ReturnType<typeof useMenu> } = {};
    render(<App out={out} />);
    act(() => { out.menu!.report({ ask: "Join the Android test\n\nHi" }); }); settle();
    expect((screen.getByTestId("report-what") as HTMLTextAreaElement).value).toBe("Join the Android test\n\nHi");
  });

  it("(T558) What happened stops at the report endpoint's 4000 characters", () => {
    const out: { menu?: ReturnType<typeof useMenu> } = {};
    render(<App out={out} />);
    act(() => { out.menu!.report({}); }); settle();
    expect((screen.getByTestId("report-what") as HTMLTextAreaElement).maxLength).toBe(4000);
  });

  it("one tree across the breakpoint: a report's typed draft survives the window crossing 1280 px both ways", () => {
    const { rerender } = render(<App out={{}} width={1279} />);
    pick("menu-item-report");
    act(() => { fireEvent.change(screen.getByTestId("report-what"), { target: { value: "The closure is wrong." } }); });
    const field = screen.getByTestId("report-what");
    const seen: [boolean, string, boolean][] = [];
    for (const width of [1280, 1279, 1440]) {
      rerender(<App out={{}} width={width} />);
      settle();
      const now = screen.getByTestId("report-what") as HTMLTextAreaElement;
      seen.push([screen.queryByTestId("menu-card-close") !== null, now.value, now === field]);
    }
    expect(seen).toEqual([[true, "The closure is wrong.", true], [false, "The closure is wrong.", true],
                          [true, "The closure is wrong.", true]]);
  });

  it("a glossary term inside the card (the real MenuHost): Escape / back close the term, then the page; the ✕ closes " +
     "both at once", () => {
    const at = () => [screen.queryByTestId("menu-page-glossary") ? "glossary" : "closed",
                      screen.queryByTestId("glossary-term") ? "term" : "-"];
    const out: { back?: Back } = {};
    const openTerm = () => {
      render(<App out={out} width={1280} loader={GLOSSARY_LOADER} />);
      pick("menu-item-glossary");
      pick("glossary-row-bait");
    };
    const steps: string[][] = [];
    for (const close of [() => keyUp("Escape"), () => { act(() => { out.back!.back(); }); settle(); }]) {
      openTerm();
      steps.push(at()); close(); steps.push(at()); close(); steps.push(at());
      cleanup();
    }
    openTerm();
    pick("menu-card-close");
    steps.push(at());
    let r = true;
    act(() => { r = out.back!.back(); });
    expect([steps, r]).toEqual([[
      ["glossary", "term"], ["glossary", "-"], ["closed", "-"],
      ["glossary", "term"], ["glossary", "-"], ["closed", "-"],
      ["closed", "-"]], false]);
  });
});

describe("report a problem", () => {
  it("sends nothing until the reader writes and presses; shows exactly what will go, without what they switched off", () => {
    const share = vi.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    ERROR_LOG.record("map:", new Error("style failed"));
    const errorLine = ERROR_LOG.recent()[0]!;
    render(<App out={{}} />);
    pick("menu-item-report");
    // (T2144) folded under Send with their number; open, each is visible with its switch
    expect(screen.queryAllByTestId(/^report-diag-/)).toEqual([]);
    press("Details sent with your report (5)");
    expect(screen.getAllByTestId(/^report-diag-/).map((e) => e.getAttribute("data-testid"))).toEqual(
      ["report-diag-app", "report-diag-platform", "report-diag-tiles", "report-diag-where", "report-diag-errors"]);
    expect(screen.getByText("Tell me what is wrong. Nothing leaves this device until you send it. The report has only "
      + "what you see below.")).toBeTruthy();
    expect(text("report-empty")).toBe("Write a few words about the problem first.");
    press("Share…");                                   // inert while empty
    expect(share).not.toHaveBeenCalled();
    act(() => { fireEvent.change(screen.getByTestId("report-what"), { target: { value: "The closure is wrong." } }); });
    act(() => { fireEvent.click(screen.getByLabelText("Recent errors")); });        // the reader switches the log off
    const preview = text("report-preview")!;
    expect(preview).toBe("Can I Fish This? problem report\n\nThe closure is wrong.\n\n--\nApp version: 1.2.0 (34)\n"
      + `Platform: web\nMap tiles: d768d6e135e62b99.c9f9604f12bf\nWhere you were: Screen: map`);
    expect(preview.includes(errorLine)).toBe(false);
    press("Share…");
    expect(share.mock.calls).toEqual([[{ title: "Can I Fish This? problem report", message: preview }]]);
  });

  it("with a contact address, Send by email opens a mailto of the same message", () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    render(<App out={{}} info={{ appBuild: null, contact: "hello@example.org" }} />);
    pick("menu-item-report");
    act(() => { fireEvent.change(screen.getByTestId("report-what"), { target: { value: "Typo" } }); });
    press("Send by email");
    expect(open.mock.calls).toEqual([["mailto:hello@example.org?subject=Can%20I%20Fish%20This%3F%20problem%20report"
      + "&body=Typo%0D%0A%0D%0A--%0D%0APlatform%3A%20web%0D%0AMap%20tiles%3A%20d768d6e135e62b99.c9f9604f12bf%0D%0A"
      + "Where%20you%20were%3A%20Screen%3A%20map"]]);
  });

  it("a share sheet that fails says so, and the report stays on screen to copy", async () => {
    vi.spyOn(Share, "share").mockRejectedValue(new Error("not supported"));
    render(<App out={{}} />);
    pick("menu-item-report");
    act(() => { fireEvent.change(screen.getByTestId("report-what"), { target: { value: "x" } }); });
    await act(async () => { fireEvent.click(screen.getByLabelText("Share…")); });
    expect(text("report-noshare")).toBe("Sharing is not available here. Copy the report below and send it to me.");
  });
});

describe("the glossary page", () => {
  const terms: GlossaryTerm[] = [
    { id: "bait", term: "Bait", says: "Anything an angler offers a fish to eat.", pages: [80], quote: "", source: "" },
    { id: "barbless", term: "Barbless hook", says: "A hook with no barb, or one pinched flat.", pages: [80], quote: "",
      source: "" },
  ];
  const ready = { state: "ready", value: { terms, pdfPages: { 80: 82 } }, error: null } as const;

  it("lists every term, narrows as the reader types, and opens one", () => {
    const onTerm = vi.fn();
    render(<GlossaryPage glossary={ready} term={null} onTerm={onTerm} onCloseTerm={() => {}} palette={LIGHT} />);
    expect(screen.getAllByTestId(/^glossary-row-/).map((e) => e.textContent)).toEqual(
      ["Baitp. 80Anything an angler offers a fish to eat.", "Barbless hookp. 80A hook with no barb, or one pinched flat."]);
    // (T288) one sticky letter head, the rail with every letter, the empty ones disabled
    expect(screen.getAllByTestId(/^glossary-letter-[A-Z#]$/).map((e) => e.textContent)).toEqual(["B"]);
    expect(screen.getAllByTestId(/^glossary-rail-/).length).toBe(26);
    expect(screen.getByLabelText("Jump to B").getAttribute("aria-disabled")).not.toBe("true");
    expect(screen.getByLabelText("Jump to C").getAttribute("aria-disabled")).toBe("true");
    act(() => { fireEvent.change(screen.getByLabelText("Search the glossary"), { target: { value: "barbles" } }); });
    expect(screen.getAllByTestId(/^glossary-row-/).map((e) => e.getAttribute("data-testid"))).toEqual(["glossary-row-barbless"]);
    expect(screen.getAllByTestId("glossary-mark").map((e) => e.textContent)).toEqual(["Barbless"]);
    expect(screen.queryByTestId("glossary-rail")).toBeNull();      // a ranked list has no letters to jump to
    act(() => { fireEvent.change(screen.getByLabelText("Search the glossary"), { target: { value: "sturgeon" } }); });
    expect(screen.getByText("No term matches “sturgeon”.")).toBeTruthy();
    act(() => { fireEvent.change(screen.getByLabelText("Search the glossary"), { target: { value: "" } }); });
    act(() => { fireEvent.click(screen.getByTestId("glossary-row-bait")); });
    expect(onTerm.mock.calls).toEqual([["bait"]]);
  });

  it("(T2016) a fish size has its inches too where Imperial is chosen", () => {
    const steelhead = [{ id: "steelhead", term: "Steelhead", says: "A rainbow trout over 50 cm.", pages: [80], quote: "", source: "" }];
    const says = (units: "metric" | "imperial", term: string | null, testId: string) => {
      render(<UnitsRoot setting={{ get: () => units, set() {}, subscribe: () => () => {} }}>
               <GlossaryPage glossary={{ ...ready, value: { ...ready.value, terms: steelhead } }} term={term} onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />
             </UnitsRoot>);
      const out = text(testId);
      cleanup();
      return out;
    };
    const open = ["steelhead", "glossary-term"] as const, row = [null, "glossary-row-steelhead"] as const;
    expect([says("metric", ...open), says("imperial", ...open)])
      .toEqual(["A rainbow trout over 50 cm.B.C. Synopsis p.80 ↗", "A rainbow trout over 50 cm (19.7 in).B.C. Synopsis p.80 ↗"]);
    expect([says("metric", ...row), says("imperial", ...row)])
      .toEqual(["Steelheadp. 80A rainbow trout over 50 cm.", "Steelheadp. 80A rainbow trout over 50 cm (19.7 in)."]);
  });

  it("draws an open term from the release's own words, and is a back layer while open", () => {
    const log: string[] = [];
    const layers: BackLayers = { register: () => { log.push("register"); return () => { log.push("unregister"); }; },
                                 back: () => true };
    const page = (term: string | null) => (
      <BackLayerContext.Provider value={layers}>
        <GlossaryPage glossary={ready} term={term} onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />
      </BackLayerContext.Provider>);
    const { rerender } = render(page("bait"));
    expect(text("glossary-term")!.startsWith("Anything an angler offers a fish to eat.")).toBe(true);
    rerender(page(null));
    expect(log).toEqual(["register", "unregister"]);
  });

  it("(T2034) a second search on a page the browser translated: words that were plain and are marked now do not stop the page", () => {
    const { container } = render(<GlossaryPage glossary={ready} term={null} onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />);
    const search = (q: string) => fireEvent.change(container.querySelector("input")!, { target: { value: q } });
    search("bait");
    // a browser's translator: each text is taken out and a new one put in its place
    const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT), texts: ChildNode[] = [];
    while (walk.nextNode()) texts.push(walk.currentNode as ChildNode);
    for (const t of texts) t.replaceWith(Object.assign(document.createElement("font"), { textContent: `<${t.textContent}>` }));
    search("fish");   // the same row, its explanation marked now
    expect(screen.getAllByTestId(/^glossary-row-/).map((e) => e.getAttribute("data-testid"))).toEqual(["glossary-row-bait"]);
    expect(screen.getAllByTestId("glossary-mark").map((e) => e.textContent)).toEqual(["fish"]);
  });

  it("(T2061) an explanation in the list can be selected and copied, plain and with a search typed", () => {
    const { container } = render(<GlossaryPage glossary={ready} term={null} onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />);
    const pick = () => [...screen.getAllByTestId(/^glossary-row-/)[0]!.querySelectorAll("[dir='auto'], span")].filter((e) => e.children.length === 0)
      .map((e) => [e.textContent, getComputedStyle(e).userSelect]);
    expect(pick()).toEqual([["Bait", "none"], ["p. 80", "none"], ["Anything an angler offers a fish to eat.", "text"]]);
    fireEvent.change(container.querySelector("input")!, { target: { value: "fish" } });
    expect(pick()).toEqual([["Bait", "none"], ["p. 80", "none"], ["Anything an angler offers a ", "text"], ["fish", "text"], [" to eat.", "text"]]);
  });

  it("(T1673) Back from a term lands where the list was scrolled", () => {
    const page = (term: string | null) => <GlossaryPage glossary={ready} term={term} onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />;
    const { rerender } = render(page(null));
    const list = screen.getByTestId("glossary-list");
    list.scrollTop = 640;
    act(() => { fireEvent.scroll(list); });
    rerender(page("bait"));
    expect(screen.queryByTestId("glossary-list")).toBeNull();
    rerender(page(null));
    const again = screen.getByTestId("glossary-list");
    expect(again.scrollTop).toBe(0);
    // jsdom lays nothing out: the scroll view's own "the rows are laid out" call, as RegsScreen.test.tsx makes it
    type Fiber = { return: Fiber | null; memoizedProps?: Record<string, unknown> };
    let f = (again as unknown as Record<string, Fiber | null>)[Object.keys(again).find((k) => k.startsWith("__reactFiber"))!]!;
    while (typeof f.memoizedProps?.onContentSizeChange !== "function") f = f.return!;
    act(() => { (f.memoizedProps!.onContentSizeChange as (w: number, h: number) => void)(390, 3000); });
    expect(again.scrollTop).toBe(640);
  });

  it("(T1380) a term's Synopsis page line is one text step bigger than the sheets' (owner 2026-12-07), still the inline link", () => {
    render(<GlossaryPage glossary={ready} term="bait" onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />);
    const link = screen.getByRole("link", { name: /Synopsis|page|p\./i });
    const line = link.closest("div[dir=auto]") as HTMLElement;
    expect([line.textContent!.startsWith("B.C. Synopsis"), line.style.fontSize]).toEqual([true, "14.5px"]);
  });

  it("(T1981) a page link on a slow line asks at the foot of this page: the book's size, Download it, Not now", async () => {
    setSynopsisSource({ url: "https://r2.test/synopsis.pdf", sha256: "a".repeat(64), bytes: 25_041_728 });
    setSynopsisNet({ low: () => true, bps: () => 50_000 });
    render(
      <MenuPage open title="Bait" backLabel="Glossary" onBack={() => {}} palette={LIGHT} scroll={false}>
        <GlossaryPage glossary={ready} term="bait" onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />
      </MenuPage>);
    expect(screen.queryByTestId("synopsis-offer")).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole("link", { name: /Synopsis|page|p\./i })); });
    await waitFor(() => screen.getByTestId("synopsis-offer"));
    expect(screen.getByTestId("synopsis-offer").textContent)
      .toBe("The B.C. Synopsis is 25.0 MB — about 8 min on this connection.Download itNot now");
    act(() => { fireEvent.click(screen.getByTestId("synopsis-decline")); });
    expect(screen.queryByTestId("synopsis-offer")).toBeNull();
    setSynopsisNet(null);
    setSynopsisSource(null);
  });

  it("says no release holds a glossary rather than drawing an empty list", () => {
    render(<GlossaryPage glossary={{ state: "ready", value: null, error: null }} term={null} onTerm={() => {}}
                         onCloseTerm={() => {}} palette={LIGHT} />);
    expect(screen.getByText("The glossary comes with the regulations data, which this build does not hold.")).toBeTruthy();
  });
});

describe("the report link at the foot of the Regulations page", () => {
  const page = {
    target: { kind: "part", item: "gnis:3062", partIx: 1 },
    header: { name: "Vedder River", dayWord: "Today", date: "Oct 21", dateAria: "", dot: "open", action: null,
              place: { full: "Vedder Crossing → Fraser River", short: "→ Fraser" },
              tabs: [{ tab: "keep", label: "What you can keep" }, { tab: "gear", label: "Gear" },
                     { tab: "methods", label: "Methods" }, { tab: "licence", label: "Licence" }] },
  } as unknown as Pick<RegsPage, "target" | "header">;

  it("draws nothing without the Shell's menu (a Regs screen mounted alone is unchanged)", () => {
    render(<ReportLink page={page} palette={LIGHT} />);
    expect(screen.queryByTestId("report-link")).toBeNull();
  });

  it("opens Report a problem prefilled with the water, the part and the day — and NO tab: it reports the whole page", () => {
    // (T41 Q3 review) the link sits below Licence, so the tab in view at the press was always Licence — a wrong fact
    const report = vi.fn();
    const menu = { report } as unknown as MenuControls;
    render(<MenuContext.Provider value={menu}><ReportLink page={page} palette={LIGHT} /></MenuContext.Provider>);
    expect(text("report-link")).toBe("Report a problem with this page");
    press("Report a problem with this page");
    expect(report.mock.calls).toEqual([[{
      screen: "water · regulations", tab: null, place: "Vedder River", water: "gnis:3062", part: 1,
      partLabel: "Vedder Crossing → Fraser River", section: null, day: "Today, Oct 21" }]]);
    expect(report.mock.calls[0]![0]).toEqual(regsReportWhere(page, null));
  });

  it("(T569) the water's Conditions link opens the same form with the gauge, quantity, span and the feed's version", async () => {
    const report = vi.fn();
    const menu = { report } as unknown as MenuControls;
    const where = waterReportWhere({ view: "conditions", water: "gnis:3062", place: "Vedder River", day: "Nov 10", station: "08MH001",
                                     quantity: "Flow", span: "Last 72 hours" });
    render(<MenuContext.Provider value={menu}>
             <WaterReportLink where={where} feed={async () => "2026-11-10T18:05:00.000Z"} palette={LIGHT} /></MenuContext.Provider>);
    expect(text("report-link-water")).toBe("Report a problem with this water");
    press("Report a problem with this water");
    await waitFor(() => expect(report).toHaveBeenCalledTimes(1));
    expect(report.mock.calls[0]![0]).toEqual({ ...where, feed: "2026-11-10T18:05:00.000Z" });
  });

  it("(T569) a feed that cannot be read is reported, and the form still opens without that line", async () => {
    const report = vi.fn();
    const menu = { report } as unknown as MenuControls;
    const where = waterReportWhere({ view: "conditions", water: "gnis:3062", station: "08MH001" });
    render(<MenuContext.Provider value={menu}>
             <WaterReportLink where={where} feed={async () => { throw new Error("feed down"); }} palette={LIGHT} /></MenuContext.Provider>);
    press("Report a problem with this water");
    await waitFor(() => expect(report).toHaveBeenCalledTimes(1));
    expect(report.mock.calls[0]![0]).toEqual(where);
  });

  it("(T569) draws nothing without the Shell's menu", () => {
    render(<WaterReportLink where={waterReportWhere({ view: "map" })} palette={LIGHT} />);
    expect(screen.queryByTestId("report-link-water")).toBeNull();
  });

  it("the report it opens shows those facts as 'Where you were' lines", () => {
    function WithReport() {
      const [route, go] = useRoute();
      const b = useBack(route, go, null);
      const menu = useMenu();
      return (
        <BackLayerContext.Provider value={b.layers}>
          <MenuContext.Provider value={menu}>
            <ReportLink page={page} palette={LIGHT} />
            <MenuHost menu={menu} palette={LIGHT} loader={null} info={INFO} tiles={null}
                      route={route} day={null} />
          </MenuContext.Provider>
        </BackLayerContext.Provider>);
    }
    render(<WithReport />);
    press("Report a problem with this page");
    act(() => { fireEvent.click(screen.getByText(/^Details sent with your report/)); });
    expect(text("report-diag-where")).toBe("Where you wereScreen: water · regulationsWater: Vedder River "
      + "(gnis:3062)Part: 1 (Vedder Crossing → Fraser River)Day: Today, Oct 21");
  });
});

describe("the Regulations screen's report link (T41 Q3, Claude 2026-10-22: once, at the page's foot)", () => {
  it("is drawn ONCE, after the Licence section and before the picture credits — no tab section ends with one", () => {
    const report = vi.fn();
    const menu = { report } as unknown as MenuControls;
    const store = createTabStore();
    render(
      <MenuContext.Provider value={menu}>
        <RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={vedder1010 as unknown as RegsPage} palette={LIGHT} store={store}
                    actions={{ onSheet() {}, onBook() {} }} onDate={() => {}}
                    gear={<Text>gear section</Text>} methods={<Text>methods section</Text>}
                    licence={<Text>licence section</Text>} />
      </MenuContext.Provider>);
    expect([...screen.getByTestId("regs-content").children].map((e) => e.getAttribute("data-testid")))
      .toEqual(["keep-tab", "regs-gear", "regs-methods", "regs-licence", "regs-reference", "regs-legal", "regs-all-sources", "report-link"]);   // (owner 2026-10-29) no fish credits at the foot: Sources page only
    expect(screen.getAllByText("Report a problem with this page")).toHaveLength(1);
    // (T41 Q3 review) it reports the whole page: whichever tab the row has selected, the report names no tab
    for (const t of ["methods", "keep", "licence", "gear"] as const) {
      act(() => store.selectTab(t));
      act(() => { fireEvent.click(screen.getByTestId("report-link")); });
    }
    expect(report.mock.calls.map(([w]) => [w.tab, w.place, w.day])).toEqual(
      Array(4).fill([null, "Vedder River", "Today, Oct 10"]));
  });
});
