/**
 * T45 — the Regulations view on a wide screen, through the component (the frozen golden pages, mounted in the water
 * frame as the app draws them). The arrangement differs; the words do not:
 *
 *   phone    nothing wraps the page, nothing is beside it (the design: golden parity, the existing render tests)
 *   tablet   the page in the reading column; the header as on a phone (T810 cutover: no pin bar)
 *   desktop  the reading column beside the side column (the date pill, the sections); the header
 *            keeps the name row and the place label
 *
 * The page's words, every class, every state: the same, in the same order. The view's words on a desktop: the phone's,
 * with the date pill read after the place label (it moved to the side column) — asserted as the whole string.
 * What jsdom cannot lay out (the line length, the left edge, no sideways scroll) is measured in Chrome by
 * tools/regs-wide-layout.test.ts.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Text } from "react-native";
import type { LayoutClass } from "@app/ui";
import { WORDS, type RegsPage } from "@app/core";
import { LIGHT } from "../theme";
import { WaterFrame } from "../WaterFrame";
import { RegsScreen, type RegsScreenProps } from "./RegsScreen";
import { createTabStore } from "./tabStore";
import vedder1010 from "./fixtures/vedder_1010.json";
import klwa1010 from "./fixtures/klwa_1010.json";
import bc1501 from "./fixtures/bc1_501.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(() => { cleanup(); vi.useRealTimers(); });

const PAGES = { vedder_1010: vedder1010, klwa_1010: klwa1010, bc1_501: bc1501 } as unknown as Record<string, RegsPage>;
const NOOP = { onSheet() {}, onBook() {} };
const CLASSES: LayoutClass[] = ["phone", "tablet", "desktop"];

function mount(id: string, layout: LayoutClass, p: Partial<RegsScreenProps> = {}) {
  return render(<WaterFrame palette={LIGHT} face="regulations">
                  <RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={PAGES[id]!} palette={LIGHT} actions={NOOP} onDate={() => {}} layout={layout}
                              gear={<Text>gear section</Text>} methods={<Text>methods section</Text>}
                              licence={<Text>licence section</Text>} {...p} />
                </WaterFrame>);
}
const text = (id: string) => screen.getByTestId(id).textContent ?? "";
const ids = (el: Element | null): (string | null)[] => {
  const out: (string | null)[] = [];
  for (let e = el?.parentElement ?? null; e && e.getAttribute("data-testid") !== "regs-view"; e = e.parentElement) {
    const t = e.getAttribute("data-testid");
    if (t) out.push(t);
  }
  return out;
};

describe("T45 the Regulations view on a wide screen: same words, another arrangement", () => {
  it.each(Object.keys(PAGES))("%s: the page draws the same words in the same order on a phone, a tablet and a desktop", (id) => {
    const seen: Record<string, string> = {};
    for (const c of CLASSES) { mount(id, c); seen[c] = text("regs-content"); cleanup(); }
    expect(seen.phone!.length).toBeGreaterThan(500);
    expect(seen).toEqual({ phone: seen.phone, tablet: seen.phone, desktop: seen.phone });
  });

  it.each(Object.keys(PAGES))("%s: the view's words — a tablet's are a phone's; a desktop's read the date pill after the place label", (id) => {
    const seen: Record<string, string> = {};
    for (const c of CLASSES) { mount(id, c); seen[c] = text("regs-view"); cleanup(); }
    const h = PAGES[id]!.header;
    // (T1494 C) the phone's day line is one plain line, "Today, Oct 10"; the desktop's side pill keeps its two words
    const date = `${h.dayWord}${h.date}`, dayLine = WORDS.DAY_LINE(h.dayWord, h.date), place = h.place ? `${h.place.full}${h.place.full}` : "";
    const tabs = h.tabs.map((t) => t.label).join("");   // (bc1_501 is frozen with the old first label)
    // (T1004, owner 2026-11-22 "right under the water body name") a classified water's line sits under the name row, before the
    // place, on every layout: "Class II water · Classified Waters Licence · <period>"
    const c = (h as { classed?: { line: string } }).classed;
    const badge = c ? c.line : "";
    // (owner call 3: T71 Map, T150 Parts) the header draws no action; (T1494 C) the name, the place, the class line, the day, the tabs
    const phoneHead = `${h.name}${place}${badge}${dayLine}${tabs}`;
    expect(seen.phone!.startsWith(phoneHead)).toBe(true);
    expect(seen).toEqual({
      phone: seen.phone,
      tablet: seen.phone,
      desktop: `${h.name}${badge}${place}${date}${tabs}${seen.phone!.slice(phoneHead.length)}`,
    });
  });

  it("vedder_1010 in words: the desktop header and side column, whole", () => {
    mount("vedder_1010", "desktop");
    expect([text("regs-header"), text("regs-side")]).toEqual([
      "Vedder RiverMouth → Cable car crossing (200 m downstream of Vedder Crossing bridge)Mouth → Cable car crossing (200 m downstream of Vedder Crossing bridge)",
      "TodayOct 10KeepGearMethodsLicence",
    ]);
  });

  it("where things are: a phone's reading column is the whole width; a tablet holds the page in the reading column; a desktop puts it beside the side column", () => {
    const where: Record<string, unknown> = {};
    for (const c of CLASSES) {
      mount("vedder_1010", c);
      where[c] = { content: ids(screen.getByTestId("regs-content")),
                   pill: ids(screen.getByTestId("regs-date")).includes("regs-side") ? "side" : "header",
                   sectionTabs: screen.getAllByRole("tablist", { name: "Section" }).map((t) => t.getAttribute("data-testid") ?? "header row") };
      cleanup();
    }
    expect(where).toEqual({
      phone: { content: ["regs-reading", "regs-scroll"], pill: "header", sectionTabs: ["regs-tabs"] },
      tablet: { content: ["regs-reading", "regs-scroll"], pill: "header", sectionTabs: ["regs-tabs"] },
      desktop: { content: ["regs-reading", "regs-scroll", "regs-columns"], pill: "side", sectionTabs: ["regs-section-list"] },
    });
  });

  it("the reading column is the token's measure, centred; the side column the token's width (computed styles)", () => {
    mount("vedder_1010", "phone");
    expect(screen.getByTestId("regs-reading").getAttribute("style")).toBeNull();
    cleanup();
    mount("vedder_1010", "desktop");
    const col = getComputedStyle(screen.getByTestId("regs-reading"));
    const side = getComputedStyle(screen.getByTestId("regs-side"));
    expect([col.maxWidth, col.alignSelf, side.width]).toEqual(["560px", "center", "264px"]);
  });

  it("one scroll on every class (the side column does not scroll; the page does)", () => {
    for (const c of CLASSES) {
      const { container } = mount("vedder_1010", c);
      const scrolls = [...container.querySelectorAll<HTMLElement>("*")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY));
      expect([c, scrolls.map((e) => e.getAttribute("data-testid"))]).toEqual([c, ["regs-scroll"]]);
      cleanup();
    }
  // (T250) ~1 s alone (getComputedStyle over every node, three layouts), past 5 s on a busy machine: load, not a regression
  }, 30_000);

  it("desktop: a section press in the side column selects it at once and scrolls the page's column to it (T29 tabScrollY)", () => {
    const store = createTabStore();
    mount("vedder_1010", "desktop", { store });
    const to = vi.fn();
    (screen.getByTestId("regs-scroll") as unknown as { scroll: typeof to }).scroll = to;
    act(() => store.setSections({ gear: 1500, methods: 2100, methodsHeight: 400, licence: 2700 }));
    const list = screen.getByTestId("regs-section-list");
    fireEvent.click(within(list).getByRole("tab", { name: "Licence" }));
    const sel = within(list).getAllByRole("tab").map((t) => `${t.textContent}:${t.getAttribute("aria-selected")}`);
    fireEvent.click(within(list).getByRole("tab", { name: "Keep" }));
    expect([sel, to.mock.calls]).toEqual([
      ["Keep:false", "Gear:false", "Methods:false", "Licence:true"],
      [[{ top: 2702, left: 0, behavior: "auto" }], [{ top: 0, left: 0, behavior: "auto" }]],
    ]);
  });

  it("desktop: the date pill in the side column asks 'Which day?' as the header's does", () => {
    const onDate = vi.fn();
    mount("vedder_1010", "desktop", { onDate });
    fireEvent.click(within(screen.getByTestId("regs-side")).getByRole("button", { name: "Today Oct 10, change date" }));
    expect(onDate).toHaveBeenCalledTimes(1);
  });
});

// (T810 cutover, owner 2026-11-17 23:29 "Remove it (Recommended)") retired: "T45 the pin bar on a wide screen" — the bar is
// gone (no Keep tab draws a group card since the cutover); no page draws one, on any class: RegsScreen.test
