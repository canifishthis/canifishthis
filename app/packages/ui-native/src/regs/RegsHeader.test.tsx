/**
 * T23 — the regs header drawn over the header of every frozen page (fixtures/<id>.json, written from buildRegsPage over
 * the parity store): the name, the date pill, the place label and the four tabs, on every frozen state; then the presses,
 * the label fit and the one-shape rule. (T439: it was drawn over golden.json's headers; the VM is now the app's own.)
 *
 * (Owner call 3) The header has no action: not a Map button (T71 — the water's one Map entry is the view strip) nor a
 * Parts button (T150 — the water's Map view lists the parts).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { WORDS, type HeaderVM } from "@app/core";
import { LIGHT } from "../theme";
import { pickPlace, RegsHeader, type TabSource } from "./RegsHeader";
import { createTabStore } from "./tabStore";
import { RegsSide } from "./RegsWide";
import bc1501 from "./fixtures/bc1_501.json";
import glenn501 from "./fixtures/glenn_501.json";
import glenn615 from "./fixtures/glenn_615.json";
import klwa1010 from "./fixtures/klwa_1010.json";
import klwa1012 from "./fixtures/klwa_1012.json";
import vedder1010 from "./fixtures/vedder_1010.json";
import vedder515 from "./fixtures/vedder_515.json";
import vedder615 from "./fixtures/vedder_615.json";
import x351010 from "./fixtures/x35p_1010.json";

afterEach(cleanup);

const PAGES: Record<string, unknown> = { bc1_501: bc1501, glenn_501: glenn501, glenn_615: glenn615, klwa_1010: klwa1010, klwa_1012: klwa1012,
  vedder_1010: vedder1010, vedder_515: vedder515, vedder_615: vedder615, x35p_1010: x351010 };

/** a frozen page's header (the app's HeaderVM) */
const headerOf = (id: string): HeaderVM => (PAGES[id] as { header: HeaderVM }).header;
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

function mount(h: HeaderVM, o: { tabs?: TabSource } = {}) {
  const calls: string[] = [];
  const r = render(<RegsHeader header={h} palette={LIGHT} tabs={o.tabs ?? createTabStore()}
                               onDate={() => calls.push("date")} onTab={(t) => calls.push(`tab:${t}`)} />);
  return { r, calls };
}
/** what the header draws, in reading order — `buttons`: every button in it but the date pill (none: no action) */
const drawn = () => {
  const root = screen.getByTestId("regs-header");
  return {
    name: within(root).getByRole("heading").textContent,
    pill: [screen.getByTestId("regs-date").getAttribute("aria-label"), screen.getByTestId("regs-date").textContent],
    buttons: within(root).queryAllByRole("button").filter((b) => b.getAttribute("data-testid") !== "regs-date").length,
    // (T878) no label: no place row at all (null), never an empty slot
    place: screen.queryByTestId("regs-place")?.textContent ?? null,
    tabs: screen.getAllByRole("tab").map((t) => [t.textContent, t.getAttribute("aria-selected")]),
  };
};

describe("<RegsHeader> over every frozen page's header", () => {
  it.each(Object.keys(PAGES))("%s: name, pill, no action button, place (full while unmeasured), tabs", (id) => {
    const h = headerOf(id);
    mount(h);
    expect(drawn()).toEqual({
      name: h.name,
      pill: [h.dateAria, WORDS.DAY_LINE(h.dayWord, h.date)],   // (T1494) one plain line: "Today, Oct 10"
      buttons: 0,
      place: h.place?.full ?? null,
      tabs: h.tabs.map((x, i) => [x.label, i === 0 ? "true" : "false"]),
    });
  });
});

describe("<RegsHeader>", () => {
  // (T2101, owner 2026-12-28, ui-read-11 "A: One row") the way to the other parts was a 24 px line right above the tabs
  it("the part's name and the way to the other parts are one large press under the river's name; the thin line is gone", () => {
    const h = { ...headerOf("vedder_1010"), others: "Other parts have different rules" }, calls: string[] = [];
    render(<RegsHeader header={h} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} onParts={() => calls.push("parts")} />);
    const row = screen.getByTestId("regs-parts-row"), all = [...screen.getByTestId("regs-header").querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"));
    expect([row.getAttribute("role"), row.getAttribute("aria-label"), row.contains(screen.getByTestId("regs-place")), Number.parseInt(row.style.minHeight, 10) >= 44])
      .toEqual(["button", `${h.place!.aria ?? h.place!.full}. Other parts have different rules`, true, true]);
    expect([screen.queryByTestId("regs-parts-others"), all.indexOf("regs-parts-row") < all.indexOf("regs-day-line")]).toEqual([null, true]);
    fireEvent.click(row);
    expect(calls).toEqual(["parts"]);
  });

  it("a river with no other rules has the name alone, not a press; with no map to open, the words are still said", () => {
    const h = headerOf("vedder_1010");
    render(<RegsHeader header={h} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} onParts={() => {}} />);
    expect([screen.queryByTestId("regs-parts-row"), screen.queryByTestId("regs-place") !== null]).toEqual([null, true]);
    cleanup();
    render(<RegsHeader header={{ ...h, others: "Other parts have different rules" }} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} />);
    expect([screen.queryByTestId("regs-parts-row"), screen.getByTestId("regs-parts-others").textContent]).toEqual([null, "Other parts have different rules"]);
  });

  it("vedder_1010: the heading, the pill, NO Map button (T71: the view strip's), the place, the tabs, the open dot", () => {
    mount(headerOf("vedder_1010"));
    expect(drawn()).toEqual({
      name: "Vedder River",
      pill: ["Today Oct 10, change date", "Today, Oct 10"],
      buttons: 0,
      // (T517) the page's part is the run's lower piece, named by its own two ends (the map joins it only on a live reading)
      place: "Mouth → Cable car crossing (200 m downstream of Vedder Crossing bridge)",
      tabs: [["Keep", "true"], ["Gear", "false"], ["Methods", "false"], ["Licence", "false"]],
    });
    expect(screen.getByTestId("regs-dot").style.backgroundColor).toBe(rgb(LIGHT.salmon.open));   // (owner 2026-11-25) the open dot is the salmon block's open
    expect(screen.getByRole("tablist", { name: "Section" })).toBeTruthy();
  });

  it("vedder_615: the weekday and the closed dot", () => {
    mount(headerOf("vedder_615"));
    expect(screen.getByTestId("regs-date").textContent).toBe("Mon, Jun 15");
    expect(screen.getByTestId("regs-dot").style.backgroundColor).toBe(rgb(LIGHT.closed));
  });

  it("(T150) bc1_501, a water of many parts: no Parts button; (T517) its side channels have no ends, so the part is said as its water — (T878) no place row", () => {
    mount(headerOf("bc1_501"));
    expect(drawn().place).toBeNull();
    expect([screen.queryByRole("button", { name: /parts/i }), drawn().buttons]).toEqual([null, 0]);
  });

  it("(T878, owner 2026-11-18) klwa_1010 (no label) has vedder_1010's rows and test ids but the place row: no empty slot under the name", () => {
    const shape = () => [...screen.getByTestId("regs-header").querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"));
    mount(headerOf("vedder_1010"));
    const vedder = { rows: screen.getByTestId("regs-header").children.length, ids: shape() };
    cleanup();
    mount(headerOf("klwa_1010"));
    expect({ rows: screen.getByTestId("regs-header").children.length, ids: shape() })
      .toEqual({ rows: vedder.rows - 1, ids: vedder.ids.filter((id) => id !== "regs-place") });
    expect(screen.queryByTestId("regs-place")).toBeNull();
  });

  it("(T71 / T150) no action slot on any water: the name row is the frame's title and the pill, so it never reflows", () => {
    const seen: string[][] = [];
    for (const id of ["bc1_501", "vedder_1010", "klwa_1010"]) {
      mount(headerOf(id));
      seen.push([id, String(!!screen.queryByTestId("regs-action-slot")), String(!!screen.queryByTestId("regs-action"))]);
      cleanup();
    }
    expect(seen).toEqual([["bc1_501", "false", "false"], ["vedder_1010", "false", "false"], ["klwa_1010", "false", "false"]]);
  });

  it("header-label-two-lines (prototype fitLabel): the full label when it lays out in two lines, else the short", () => {
    const cnr = { full: "From the CNR Mile 66 Trestle up to the CNR Bridge (mile 70.2)", short: "CNR Mile 66 Trestle → CNR Bridge (mile 70.2)" };
    expect([pickPlace(cnr, 33.44, 16.22), pickPlace(cnr, 48.66, 16.22), pickPlace(cnr, null, 16.22), pickPlace(cnr, 0, 16.22)])
      .toEqual([cnr.full, cnr.short, cnr.full, cnr.full]);
    // the edge: two lines + 1 px fits, a hair over does not
    expect([pickPlace(cnr, 16.22 * 2 + 1, 16.22), pickPlace(cnr, 16.22 * 2 + 1.01, 16.22)]).toEqual([cnr.full, cnr.short]);
  });

  it("presses: a tab, the pill; no Map button to press (T71)", () => {
    const { calls } = mount(headerOf("vedder_1010"));
    fireEvent.click(screen.getByRole("tab", { name: "Gear" }));
    fireEvent.click(screen.getByRole("button", { name: "Today Oct 10, change date" }));
    expect([calls, screen.queryAllByRole("button", { name: /map/i }).length]).toEqual([["tab:gear", "date"], 0]);
  });

  it("the selected tab is the tab source's (the pin store): a change re-renders the tabs", () => {
    const store = createTabStore();
    mount(headerOf("vedder_1010"), { tabs: store });
    expect(screen.getByRole("tab", { name: "Keep" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Gear" }));                 // the press only reports…
    expect(screen.getByRole("tab", { name: "Gear" }).getAttribute("aria-selected")).toBe("false");
    act(() => store.selectTab("methods"));                                     // …the store decides what is selected
    expect(screen.getAllByRole("tab").map((t) => t.getAttribute("aria-selected"))).toEqual(["false", "false", "true", "false"]);
  });
});

describe("(T878) the day's sun under the date pill", () => {
  const SUN = { text: "5:07–21:52", aria: "Sunrise 5:07, sunset 21:52 PT", rise: "5:07", set: "21:52" };
  // (T878 look round) the line's words in whichever look SUN_LOOK picks: the range, or the two times as two parts
  const WORDS_DRAWN = ["5:07–21:52", "5:0721:52"];
  const mountSun = (sun: typeof SUN | null, side = false) =>
    render(<RegsHeader header={headerOf("vedder_1010")} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}}
                       side={side} sun={sun} />);
  it("(T1494) on the day line, after the day (never in the name row: it takes no width from the name), the sun icon and the whole line, its label the whole sentence", () => {
    mountSun(SUN);
    const title = screen.getByTestId("water-title");
    expect(within(title).queryByTestId("regs-sun")).toBeNull();
    const sun = within(screen.getByTestId("regs-header")).getByTestId("regs-sun");
    expect(screen.getByTestId("regs-day-line").contains(sun)).toBe(true);
    expect(sun.getAttribute("aria-label")).toBe("Sunrise 5:07, sunset 21:52 PT");
    expect(WORDS_DRAWN).toContain(sun.textContent);
    expect(within(sun).queryAllByTestId(/^icon-sun/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("regs-date").compareDocumentPosition(sun) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // not inside the pill: the pill's own label stays the day's, a press on it still asks "Which day?"
    expect(screen.getByTestId("regs-date").contains(sun)).toBe(false);
    // (T1494 C) the place label is above the day line
    expect(screen.getByTestId("regs-place").compareDocumentPosition(sun) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("the desktop header has no pill, so no sun: it is the side column's (RegsSide)", () => {
    mountSun(SUN, true);
    expect(screen.queryByTestId("regs-sun")).toBeNull();
  });
  it("the desktop side column: the line right under its date pill", () => {
    render(<RegsSide header={headerOf("vedder_1010")} store={createTabStore()} palette={LIGHT} onDate={() => {}} onTab={() => {}} sun={SUN} />);
    const sun = screen.getByTestId("regs-sun");
    expect(sun.getAttribute("aria-label")).toBe("Sunrise 5:07, sunset 21:52 PT");
    expect(WORDS_DRAWN).toContain(sun.textContent);
    // after the pill, in the pill's own block (before the section list)
    expect(screen.getByTestId("regs-date").compareDocumentPosition(sun) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(sun.compareDocumentPosition(screen.getByTestId("regs-section-list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("null: the pill alone", () => {
    mountSun(null);
    expect(screen.queryByTestId("regs-sun")).toBeNull();
    expect(screen.getByTestId("regs-date")).toBeTruthy();
  });
});

describe("(T841, T1004) the classified-water line", () => {
  const base = headerOf("vedder_1010");
  const LINE = "Class II water · Classified Waters Licence";
  const A = { cls: "II", label: "Class II", period: null, inForce: true, term: "classified_waters", line: LINE, aria: LINE } as const;
  const B = { ...A, period: "Jul 1–Dec 31", line: `${LINE} · Jul 1–Dec 31`, aria: `${LINE} · Jul 1–Dec 31` } as const;
  const mountWith = (classed: HeaderVM["classed"], onTerm?: (id: string) => void, sun = false) =>
    render(<RegsHeader header={{ ...base, ...(classed ? { classed } : {}) }} palette={LIGHT} tabs={createTabStore()}
                       onDate={() => {}} onTab={() => {}} onTerm={onTerm}
                       sun={sun ? { rise: "9:01", set: "17:17", aria: "Sunrise 9:01, sunset 17:17" } as never : null} />);

  it("a classified header: the line UNDER the name and its place (not in the name row), named by its words; a press opens its term", () => {
    const got: string[] = [];
    mountWith(B, (id) => got.push(id));
    const b = screen.getByRole("button", { name: B.line });
    expect([b.textContent, within(screen.getByTestId("water-title")).queryByTestId("regs-class")]).toEqual([B.line, null]);
    // (T1494 C) under the name row and the place label, above the day line
    const order = (a: Element, c: Element) => a.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(order(screen.getByTestId("water-title"), b)).toBeTruthy();
    if (screen.queryByTestId("regs-place")) expect(order(screen.getByTestId("regs-place"), b)).toBeTruthy();
    expect(order(b, screen.getByTestId("regs-date"))).toBeTruthy();
    fireEvent.click(b);
    expect(got).toEqual(["classified_waters"]);
  });
  it("it is beside the sun times, in the same row, when the day's sun is drawn", () => {
    mountWith(B, () => {}, true);
    const row = screen.getByTestId("regs-class").parentElement!.parentElement!;
    expect(within(row).getByTestId("regs-sun")).toBeTruthy();
  });
  it("no line on a header without one (the frozen pages): nothing drawn", () => {
    mountWith(undefined);
    expect(screen.queryByTestId("regs-class")).toBeNull();
  });
  it("no term (or no press handler): drawn, named, not a button", () => {
    mountWith({ ...A, term: null }, () => {});
    expect([screen.getByTestId("regs-class").getAttribute("aria-label"), screen.queryByRole("button", { name: LINE })]).toEqual([LINE, null]);
  });
  it("no period (the Elk: whenever it is open): the words without dates", () => {
    mountWith(A, () => {});
    expect(screen.getByRole("button", { name: LINE }).textContent).toBe(LINE);
  });
  it("in force in the accent, out of period in the secondary colour", () => {
    mountWith(B, () => {});
    const colour = () => (screen.getByText(B.line) as HTMLElement).style.color;
    expect(colour()).toBe(rgb(LIGHT.accent));
    cleanup();
    mountWith({ ...B, inForce: false }, () => {});
    expect(colour()).toBe(rgb(LIGHT.sub));
  });
});

