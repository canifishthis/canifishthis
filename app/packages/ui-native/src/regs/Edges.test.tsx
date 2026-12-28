/**
 * T42 (C): the edge states on screen. Outside B.C. is core `buildRegsPage` over a place with no key (no store needed);
 * tidal water (x31p_1010), the hours window (x15p2_1010) and an unnamed section (taps.json's first sampled unnamed stream on
 * its region's base, conformance golden.ts `baseUnnamedStream`) are the frozen pages (fixtures/edge_*.json, buildRegsPage
 * over the parity store — conformance/src/regs/fixtures.ts, never hand-edited).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Text } from "react-native";
import { WORDS, buildRegsPage, daylightAt, type CaveatItemVM, type CaveatVM, type RegsInputs, type RegsPage, type SheetKey } from "@app/core";
import { DARK, LIGHT } from "../theme";
import { KeepTab } from "./KeepTab";
import { CaveatBlock, TimedLines } from "./KeepBlocks";
import { RegsHeader } from "./RegsHeader";
import { RegsScreen } from "./RegsScreen";
import { createTabStore } from "./tabStore";
import type { KeepActions } from "./LineText";
import x31p from "./fixtures/edge_x31p_1010.json";
import x15p2 from "./fixtures/edge_x15p2_1010.json";
import unnamed from "./fixtures/edge_unnamed.json";
import glenn501 from "./fixtures/glenn_501.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(cleanup);

const OCT10 = { month: 10, day: 10 };
const asPage = (f: unknown) => ({ ...(f as RegsPage), sheet: () => null }) as RegsPage;
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const NOOP = { onSheet() {}, onBook() {} };

/** A handle outside B.C.: what T09 `loadRegsInputs` gives (no key, place, item or frames). */
const outsidePage = (): RegsPage => buildRegsPage({
  target: { kind: "section", handle: 2_000_000_000 }, day: OCT10, weekday: "Saturday", calendarYear: 2026,
  item: null, partIx: 0, place: null, key: null, s: null, cell: null, frames: null, year: null, ruleset: null,
  rules: { get: (rix: number) => ({ rix, missing: true }), has: () => false, size: 0 }, lics: new Map(), mergedParts: null,
  statics: { exportSpecies: { fish: {}, groups: {} }, fish: [], glossary: { terms: [] } },
} as unknown as RegsInputs, { today: OCT10, who: { age: "adult", residency: "resident" } });

function mountKeep(page: RegsPage) {
  const sheets: SheetKey[] = [], books: number[] = [];
  const actions: KeepActions = { onSheet: (k) => sheets.push(k), onTab() {}, onBook: (p) => books.push(p) };
  render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={LIGHT} actions={actions} />);
  return { sheets, books };
}

describe("8. outside B.C.", () => {
  it("one line, the outside foot; no section below the Keep content; only the Keep tab listed", () => {
    const page = outsidePage();
    // RegsScreen handed no Gear / Methods / Licence slot (WaterScreen.tsx does this outside B.C.: WaterScreen.outside.test.tsx)
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}}
                       gear={page.gear ? <Text>gear</Text> : undefined} methods={page.methods ? <Text>methods</Text> : undefined}
                       licence={page.licence ? <Text>licence</Text> : undefined} />);
    expect(screen.getByTestId("keep-tab").textContent).toBe("This part of the water is outside B.C. B.C. rules do not apply here.");
    expect(screen.getByTestId("keep-outside").textContent).toBe("This part of the water is outside B.C. B.C. rules do not apply here.");
    expect([...screen.getByTestId("regs-content").children].map((e) => e.getAttribute("data-testid"))).toEqual(["keep-tab", "regs-legal", "regs-all-sources"]);
    expect(screen.queryByTestId("regs-licence")).toBeNull();
    expect(within(screen.getByRole("tablist", { name: "Section" })).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Keep"]);
  });
});

describe("9. tidal water (x31p_1010)", () => {
  it("the banner's words alone: no year strip, no group, no Other fish, possession or where-not", () => {
    const page = asPage(x31p);
    mountKeep(page);
    expect([...screen.getByTestId("keep-tab").querySelectorAll("[data-testid^='keep-']")].map((e) => e.getAttribute("data-testid")))
      .toEqual(["keep-banner"]);
    expect(screen.getByTestId("keep-banner").textContent).toBe("Tidal water" + "Tidal water: a different regulation system. The B.C. freshwater fishing regulations do not apply here: no provincial rule, quota, closure, gear rule, licence or stamp. See the federal (DFO) tidal waters sport fishing regulations or the Fishing BC app; a federal Tidal Waters Sport Fishing Licence is required.");
    expect([screen.queryByTestId("keep-strip"), screen.queryByTestId("keep-group"), screen.queryByRole("heading", { name: /trout/i })]).toEqual([null, null, null]);
  });
  it("the header dot is faint (the sub grey), not a status colour", () => {
    render(<RegsHeader header={asPage(x31p).header} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} />);
    expect(getComputedStyle(screen.getByTestId("regs-dot")).backgroundColor).toBe(rgb(LIGHT.sub));
  });
});

describe("10. an unnamed section (D11 a)", () => {
  const h = asPage(unnamed).header;
  it("the store's place name as the heading; no Map or Parts button", () => {
    render(<RegsHeader header={h} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} />);
    expect(h.name).toMatch(/^Unnamed stream · Regions? \d/);
    expect(within(screen.getByTestId("regs-header")).getByRole("heading").textContent).toBe(h.name);
    expect(screen.queryByRole("button", { name: /map|parts/i })).toBeNull();
    expect(screen.queryByTestId("regs-action")).toBeNull();
    // (T878) no label: no place row
    expect(screen.queryByTestId("regs-place")).toBeNull();
  });
  it("(T878, owner 2026-11-18: \"a ton of space\") no empty label slot: a named water's row, none for the unnamed one", () => {
    const style = (header: RegsPage["header"]) => {
      render(<RegsHeader header={header} palette={LIGHT} tabs={createTabStore()} onDate={() => {}} onTab={() => {}} />);
      const p = screen.queryByTestId("regs-place");
      const s = p ? getComputedStyle(p).height : null;
      cleanup();
      return s;
    };
    // a named water whose place fits one line: its one line. (T1191) no fixture page has one now (a one-part water such as
    // the Glenn has no place line, the Vedder's part name wraps: T517), so the Glenn's head is given a short one
    const place = { full: "Mouth → Tamihi Rapids Bridge", short: "Mouth → Tamihi Rapids Bridge" };
    const named = style({ ...asPage(glenn501).header, place }), none = style(h);
    expect([named, none]).toEqual(["16.22px", null]);
  });
});

describe("(T1750) a water closed to adults: the red warning (Youth/Disabled Accompanied Water)", () => {
  const page = asPage(glenn501), title = WORDS.ANGLER_TITLE;
  const says = "Angling closed to anglers 16 and over, except disabled B.C. residents and companions of an authorized angler";
  const keepWith = (hot: boolean) => ({ ...page.keep, order: ["strip", { caveat: 0 }, "otherFish"] as const, trout: null,
    caveats: [{ kind: "angler", hot, title, calm: null, later: null, items: [{ what: [{ t: "text", s: says }], where: null, rule: null, fish: null, book: [] }] }] }) as unknown as RegsPage["keep"];
  const draw = (hot: boolean) => {
    render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={keepWith(hot)} palette={LIGHT} glance={{ salmon: null }} actions={{ ...NOOP, onTab() {} }} />);
    const block = screen.getByTestId("keep-caveat"), fish = screen.getByTestId("keep-otherfish");
    const out = { words: block.textContent, bar: getComputedStyle(block).borderLeftColor, head: getComputedStyle(screen.getByTestId("kicker:angler")).color,
      above: !!(block.compareDocumentPosition(fish) & Node.DOCUMENT_POSITION_FOLLOWING) };
    cleanup();
    return out;
  };
  // MUTATION: leave the hot note in its place of the order -> an adult reads "Open" and the limits before the closure
  it("stands above the fish list in the closed colour, once; a note on some other anglers stays below it and quiet", () => {
    expect(draw(true)).toEqual({ words: title + says, bar: rgb(LIGHT.closed), head: rgb(LIGHT.closed), above: true });
    expect(draw(false)).toEqual({ words: title + says, bar: rgb(LIGHT.restricted), head: rgb(LIGHT.sub), above: false });
  });
});

describe("11. the timed caveat (x15p2_1010, D10 a)", () => {
  const page = asPage(x15p2), caveat = page.keep.caveats[0]!;
  it("(T318) the timed closure is ONE line under the game-fish bar: no box, no heading, said in words", () => {
    for (const palette of [LIGHT, DARK]) {
      render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={palette} actions={{ ...NOOP, onTab() {} }} />);
      expect(screen.queryByTestId("keep-caveat")).toBeNull();
      expect(screen.queryByTestId("kicker:timed")).toBeNull();
      expect(screen.getByTestId("keep-timed-line").textContent).toBe("Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.");
      const strip = screen.getByTestId("keep-strip"), line = screen.getByTestId("keep-timed");
      expect(strip.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // directly under the calendar block: the bar, its axis and key (T1286), and nothing between the key and the line
      const axis = strip.nextElementSibling!;
      expect(axis.getAttribute("data-testid")).toBe("calendar-axis");
      expect(axis.nextElementSibling).toBe(line);
      cleanup();
    }
  });
  it("(T318) the line opens its rule's sheet; the B.C. Synopsis link sits inline after it", () => {
    const { sheets, books } = mountKeep(page);
    const items = screen.getAllByTestId("keep-timed-item");
    expect(items.map((e) => e.textContent)).toEqual(["Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.B.C. Synopsis p.23 ↗"]);
    fireEvent.click(screen.getByTestId("keep-timed-line"));
    expect(sheets).toEqual([`rule:${caveat.items[0]!.rule}`]);
    fireEvent.click(within(items[0]!).getByText("B.C. Synopsis p.23 ↗"));
    expect([sheets.length, books.length]).toEqual([1, 1]);
  });

  it("(T473) with the water's sun: the day's real hours under the status, the rule's words a small line after; no point, the plain rule", () => {
    // (T898) the offsets come from the item's stored window (`daylight`), not its words
    const range = { open: (a: number, b: number) => (a === 60 && b === 60 ? "7:04–18:37" : null), closed: () => null };
    render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} daylight={range} />);
    const strip = screen.getByTestId("keep-strip");
    expect(within(strip).getByTestId("keep-daylight").textContent).toBe("Daylight only · fishing 7:04–18:37");
    expect(screen.getByTestId("keep-timed-line").textContent).toBe("Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.");
    cleanup();
    render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} daylight={null} />);
    expect(screen.queryByTestId("keep-daylight")).toBeNull();
    expect(screen.getByTestId("keep-timed-line").textContent).toBe("Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.");
  });

  it("(T898) the day's times inside the rule line, from the water's sun on the picked day; a new day, its times", () => {
    expect(caveat.items[0]!.daylight).toEqual({ after: 60, before: 60 });   // the stored window's offsets, on the VM
    const MISSION = { lat: 49.133, lon: -122.31 };
    const keepOn = (day: { y: number; m: number; d: number }, date: string) =>
      <KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={LIGHT} actions={{ ...NOOP, onTab() {} }}
               daylight={daylightAt(MISSION.lat, MISSION.lon, day)} />;
    const { rerender } = render(keepOn({ y: 2026, m: 11, d: 19 }, "Nov 19"));
    const items = () => screen.getAllByTestId("keep-timed-item").map((e) => e.textContent);
    expect(items()).toEqual(["Open in daylight only. Closed from 1 h after sunset (18:24) to 1 h before sunrise (7:25).B.C. Synopsis p.23 ↗"]);
    expect(within(screen.getByTestId("keep-strip")).getByTestId("keep-daylight").textContent).toBe("Daylight only · fishing 7:25–18:24");
    rerender(keepOn({ y: 2026, m: 6, d: 21 }, "Jun 21"));
    expect(items()).toEqual(["Open in daylight only. Closed from 1 h after sunset (22:17) to 1 h before sunrise (4:04).B.C. Synopsis p.23 ↗"]);
    expect(screen.getByTestId("keep-daylight").textContent).toBe("Daylight only · fishing 4:04–22:17");
    // no point known: the rule's words alone, no hours line
    rerender(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={page.keep} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} daylight={null} />);
    expect(items()).toEqual(["Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.B.C. Synopsis p.23 ↗"]);
    expect(screen.queryByTestId("keep-daylight")).toBeNull();
  });

  it("(T898 review) each daylight item takes its OWN window's times, and a window shared by two rules is timed once", () => {
    const it_ = (after: number, before: number, s: string): CaveatItemVM => ({ what: [{ t: "text", s }], where: null, rule: null,
      fish: null, book: [], daylight: { after, before } });
    const cav: CaveatVM = { kind: "timed", hot: false, title: "", calm: null, later: null,
      items: [it_(60, 60, "No fishing"), it_(60, 60, "No fishing"), it_(30, 45, "No fishing"),
              { what: [{ t: "text", s: "No fishing for steelhead" }], where: "Sat, Sun", rule: null, fish: null, book: [] }] };
    render(<TimedLines caveat={cav} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} daylight={daylightAt(49.133, -122.31, { y: 2026, m: 11, d: 19 })} />);
    expect(screen.getAllByTestId("keep-timed-line").map((e) => e.textContent)).toEqual([
      "Open in daylight only. Closed from 1 h after sunset (18:24) to 1 h before sunrise (7:25).",
      "Open in daylight only. Closed from 1 h after sunset to 1 h before sunrise.",
      "Open in daylight only. Closed from 30 min after sunset (17:54) to 45 min before sunrise (7:40).",
      "No fishing for steelhead: Sat, Sun"]);
  });

  /*
   * T82 O3 (Q12: "the same caveat box as the other top caveats"). The prototype draws the timed caveat's hours in a grey
   * 56 px box; that box is its location-bar rule `.where{display:flex;min-height:56px;padding:8px 16px;background:var(--wash)}`
   * (regs-v11.html l.408, a bar no v38 page draws) leaking into `.caveats .where`, which overrides only font-size and
   * colour — x14p2's "On one side of the channel only" item gets the same box. The app draws ONE caveat look for every
   * top caveat. Mutations: a `kind === "timed"` branch with its own box style fails the first test (its styles differ
   * from the side / angler block's); a wash background or padding on the where line fails the second.
   */
  const KINDS = ["timed", "side", "angler"] as const;
  const styleOf = (kind: (typeof KINDS)[number]) => {
    render(<CaveatBlock caveat={{ ...caveat, kind }} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} />);
    const pick = (e: Element) => { const c = getComputedStyle(e);
      return [c.borderLeftWidth, c.borderLeftColor, c.paddingTop, c.paddingBottom, c.paddingLeft, c.marginTop, c.backgroundColor, c.color, c.fontSize, c.lineHeight].join(" "); };
    const block = screen.getByTestId("keep-caveat"), item = screen.getByTestId("keep-caveat-item");
    const where = within(item).getByText(caveat.items[0]!.where!);
    const out = { block: pick(block), kicker: pick(screen.getByTestId(`kicker:${kind}`)), item: pick(item), where: pick(where) };
    cleanup();
    return out;
  };
  it("O3: the timed caveat is drawn in the same box as the side, angler and check caveats — whole style, every part", () => {
    const timed = styleOf("timed");
    expect(timed.block).toContain(rgb(LIGHT.restricted));
    for (const k of KINDS.slice(1)) expect(styleOf(k)).toEqual(timed);
  });
  it("O3: its hours are a plain sub-grey line under the closure, no grey box (the prototype's leaked .where bar)", () => {
    render(<CaveatBlock caveat={caveat} palette={LIGHT} actions={{ ...NOOP, onTab() {} }} />);
    const where = within(screen.getByTestId("keep-caveat-item")).getByText("60 min after sunset–60 min before sunrise");
    const c = getComputedStyle(where), none = getComputedStyle(screen.getByTestId("keep-caveat")).backgroundColor;   // the block draws no fill
    expect([c.color, c.backgroundColor, c.paddingLeft, c.minHeight]).toEqual([rgb(LIGHT.sub), none, "0px", "auto"]);
    expect([rgb(LIGHT.wash), rgb(LIGHT.tint)]).not.toContain(none);
  });
});
