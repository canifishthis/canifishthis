/**
 * (T211, option A) THE SALMON CARD on the Regulations page: framed apart under the provincial rules, its own as-of line,
 * "Salmon — closed" when every species is closed (an unlisted water included), the species grouped otherwise, and a DFO
 * place not drawn yet tagged "Location not yet mapped". Words are core's (`salmonCard`, pinned whole there); this pins
 * where they land. And the map's Standard / Salmon toggle: a radio pair whose press only sets the choice.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { FISH, WORDS, salmonCard, salmonGlance, salmonRowTexts, salmonWithPdf, type RegsPage, type SalmonFacts , type CaveatItemVM } from "@app/core";
import { LIGHT } from "../theme";
import { SPINNER_TIMING } from "../LoadingState";
import { hitArea } from "./hit";
import { RegsScreen } from "./RegsScreen";
import { SalmonCard } from "./SalmonCard";
import { SpeciesRows } from "./KeepBlocks";
import { NO_ACTIONS } from "./LineText";
import { RegsLayerStrip } from "../shell/RegsLayerStrip";
import type { MapColouring } from "../shell/useMapColouring";
import vedder1010 from "./fixtures/vedder_1010.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(cleanup);

const all = (v: number) => [[0, v], [0, v], [0, v], [0, v], [0, v]];
const FACTS: SalmonFacts = {
  handles: "0".repeat(16), chains: 3,
  chainOf: (sid) => (sid === 101 ? 1 : 0),
  payload: {
    format: "salmon/1", credit: "Fisheries and Oceans Canada (DFO), freshwater salmon sport fishing regulations",
    default: 0,
    regions: { "6": { name: "Skeena", asof: "2026-08-28", url: "https://example/6", shared: [], sizes: [] } },
    verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 },
               { s: "closed", t: "No fishing for chinook (Apr 1–Mar 31)" },
               { s: "open", t: "4 per day, only 2 over 50 cm (Jul 15–Aug 23)" }],
    gears: [["No natural bait allowed (Jan 1–Dec 31)"]],
    chains: [
      { r: [], w: "", l: [], sp: all(0), g: [0, -1], m: [0, 3] },
      // (T668 fix 1) the section names the water's undrawn place (`u`), as the pipeline builds it; the place's own chain is it
      { r: ["6"], w: "Kispiox River", l: [], u: ["6:resort"], sp: [[0, 1], [0, 1, 196, 2, 236, 1], [0, 1], [0, 1], [0, 0]], g: [0, 0], m: [0, 3] },
      { r: ["6"], w: "Kispiox River — at the resort", l: ["6:resort"], sp: all(1), g: [0, -1], m: [0, 3], n: [0, 1] },
    ],
    unmapped: [{ items: ["gnis:4674"], r: "6", w: "Kispiox River — at the resort", chain: 2 }],
  },
};
const JUL20 = new Date(2026, 6, 20), SEP15 = new Date(2026, 8, 15);
const page = { ...(vedder1010 as unknown as RegsPage), sheet: () => null } as RegsPage;
const NOOP = { onSheet() {}, onBook() {} };
/** (T828) DFO's rows as printed, the region rules and DFO's words for the water sit in the source fold: open it */
const openSource = () => fireEvent.click(screen.getByTestId("salmon-source-summary"));
/** (T829) the species' names in one group of the trout-table look: the keep box, or the release / closed group */
const names = (id: string) => within(screen.getByTestId(id)).getAllByTestId("keep-name").map((e) => e.textContent);
const texts = (id: string) => screen.queryAllByTestId(id).map((e) => e.textContent);

describe("the Salmon card", () => {
  it("(T320, T332) the bucket total over the species rows, and each open species' numbers on its row — the quota tree", () => {
    const P = FACTS.payload;
    const tier = (t: string, n: number, says: string, more: object = {}) => ({ node: "tier", id: "t1", tier: t, n, says, by: 0, children: [], ...more });
    const facts = { ...FACTS, payload: { ...P,
      regions: { "6": { ...P.regions["6"]!, bucket: { tree: tier("total", 4, "Up to 4 salmon a day in total"), possession: 8,
                                                     t: "The daily limit for all species of Pacific salmon from tidal and fresh waters combined is 4." } } },
      verdicts: P.verdicts.map((v, i) => (i === 2 ? { ...v, tree: tier("count", 4, "4 a day", { species: ["CO"],
        children: [tier("size", 2, "only 2 over 50 cm", { over_cm: 50 })] }) } : v)) } } as SalmonFacts;
    render(<SalmonCard card={salmonCard(facts, { sids: [101], item: null }, JUL20)} palette={LIGHT} />);
    // (T829) the bucket is the keep box's head; each open species' numbers (the quota tree's words) its white box
    const box = screen.getByTestId("salmon-keep-box");
    expect(within(box).getByTestId("keep-head").textContent).toBe("Up to 4 salmon a day in total · 8 in possession");
    expect(within(box).getAllByTestId("keep-band-text").map((e) => e.textContent)).toEqual(["4 a day · only 2 over 50 cm"]);
    expect(within(box).getAllByTestId("keep-band-date").map((e) => e.textContent)).toEqual(["Jul 15–Aug 23"]);
    // nothing kept today: no keep box, so no bucket line
    cleanup();
    render(<SalmonCard card={salmonCard(facts, { sids: [101], item: null }, SEP15)} palette={LIGHT} />);
    expect([screen.queryByTestId("salmon-keep-box"), screen.queryByTestId("keep-head")]).toEqual([null, null]);
  });

  it("(T671 D3) the bucket's period limits are drawn under the total, each in the store's words, while a species it names may be kept", () => {
    const P = FACTS.payload;
    const tier = (t: string, n: number, says: string, more: object = {}) => ({ node: "tier", id: "t1", tier: t, n, says, by: 0, children: [], ...more });
    const annual = tier("size", 10, "The total annual limit for coho salmon over 50 cm is 10 fish from all fresh waters combined.",
                        { over_cm: 50, period: "annual", id: "a", species: ["CO"] });
    const chinook = tier("size", 10, "The total annual limit for chinook salmon over 50 cm is 10 fish.",
                         { over_cm: 50, period: "annual", id: "b", species: ["CH"] });
    const facts = { ...FACTS, payload: { ...P,
      regions: { "6": { ...P.regions["6"]!, bucket: { tree: tier("total", 4, "Up to 4 salmon a day in total", { children: [annual, chinook] }), possession: 8,
                                                     t: "The daily limit for all species of Pacific salmon from tidal and fresh waters combined is 4." } } },
      verdicts: P.verdicts.map((v, i) => (i === 2 ? { ...v, tree: tier("count", 4, "4 a day", { species: ["CO"] }) } : v)) } } as SalmonFacts;
    render(<SalmonCard card={salmonCard(facts, { sids: [101], item: null }, JUL20)} palette={LIGHT} />);
    // coho may be kept (the chinook limit names a species that may not: not drawn); the line is the whole sentence
    expect(screen.getAllByTestId("keep-strip-note").map((e) => (e.textContent ?? "").replace(/\u00a0/g, " ")))
      .toEqual(["The total annual limit for coho salmon over 50 cm is 10 fish from all fresh waters combined."]);
    // the total stays first
    expect(screen.getByTestId("keep-head").textContent).toBe("Up to 4 salmon a day in total · 8 in possession");
    expect(screen.getByTestId("keep-head").compareDocumentPosition(screen.getByTestId("keep-strip-note")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws under the provincial rules, framed, with its own source and as-of line", () => {
    const card = salmonCard(FACTS, { sids: [101], item: null }, JUL20);
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}}
                       salmon={<SalmonCard card={card} palette={LIGHT} />} />);
    const el = screen.getByTestId("salmon-card");
    // ABOVE the Keep tab (owner 2026-10-28)
    expect(screen.getByTestId("keep-tab").compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(el.getAttribute("aria-label")).toBe("Salmon, DFO: Open today");
    // (T318) ONE row per species; (T829) the open one in the keep box, the closed ones under one "✕ Closed" word; ONE
    // picture each (T394: the spawning look)
    expect([names("salmon-keep-box"), names("salmon-closed-group")]).toEqual([["Coho"], ["Chinook", "Sockeye", "Pink", "Chum"]]);
    expect(texts("keep-col-word")).toEqual(["✕ Closed"]);
    // (T828) DFO's words for the rows are in the source fold, closed by default
    expect(screen.queryAllByTestId("salmon-says-line")).toEqual([]);
    // (T810 cutover) the card's own pictures (the page's trout table draws its own), and a row is its press: the picture
    // opens the species sheet through it, the row's one label its name; (T2144) no arrow in the picture
    expect(within(el).getAllByTestId("keep-look").length).toBe(5);
    const co = within(el).getByTestId("pic:CO").closest("[data-testid='keep-row']")!;
    expect([co.getAttribute("role"), co.getAttribute("aria-label")!.split(". ")[0], within(el).getByTestId("pic:CO").textContent])
      .toEqual(["button", "Coho", ""]);
    // (T870 item 2) DFO's gear line names whose it is
    expect(screen.getByTestId("salmon-card-block-gear").textContent).toBe("No natural bait allowed (Jan 1–Dec 31) — DFO");
    // (T482) DFO's source block is a fold, closed by default: its summary only, then everything on a press
    const summary = screen.getByTestId("salmon-source-summary");
    expect([summary.textContent, summary.getAttribute("aria-expanded"), screen.queryByTestId("salmon-source")])
      .toEqual(["Source (DFO)", "false", null]);
    expect(screen.queryByTestId("salmon-note")).toBeNull();
    fireEvent.click(summary);
    expect(screen.getAllByTestId("salmon-says-line").map((e) => e.textContent)).toContain("4 per day, only 2 over 50 cm (Jul 15–Aug 23)");
    expect(screen.getByTestId("salmon-note").textContent).toBe("DFO sets the salmon rules. The B.C. rules above also apply. Follow both.");
    // (T1031 item 3) DFO's region page as the one Source line, a link that leaves the app to that page
    expect([screen.getByTestId("salmon-source").textContent, screen.getByTestId("salmon-asof").textContent])
      .toEqual(["SourceDFO notices, Region 6 Skeena ↗", "DFO page dated Aug 28, 2026"]);
    expect(within(screen.getByTestId("salmon-source")).getByRole("link").textContent).toBe("DFO notices, Region 6 Skeena ↗");
    expect(screen.getByTestId("salmon-credit").textContent).toContain("Fisheries and Oceans Canada (DFO)");
    // the release's own file: no feed line
    expect(screen.queryByTestId("salmon-checked")).toBeNull();
  });

  it("(T1674) the rule book's closed hours stand under DFO's, with their page; none given, none drawn", () => {
    const at = salmonCard(FACTS, { sids: [101], item: null }, JUL20);
    const hours = [{ what: [{ t: "text", s: "No fishing 21:00–05:00, salmon too" }], where: null, rule: "r2:campbell_river::r4", fish: null,
                     book: [{ t: "book", printed: 22, pdf: 24, box: [] }] }] as unknown as readonly CaveatItemVM[];
    render(<SalmonCard card={at} bookHours={hours} palette={LIGHT} />);
    expect(screen.getByTestId("salmon-book-hours-line").textContent).toBe("No fishing 21:00–05:00, salmon too");
    expect(screen.getByTestId("salmon-book-hours").textContent).toBe("No fishing 21:00–05:00, salmon tooB.C. Synopsis p.22 ↗");
    cleanup();
    render(<SalmonCard card={at} palette={LIGHT} />);
    expect(screen.queryByTestId("salmon-book-hours")).toBeNull();
  });

  it("(T482) the page's salmon hours are one line in the section (the daylight note folds into it)", () => {
    const hours = "Salmon fishing in daylight only: one hour before sunrise to one hour after sunset";
    render(<SalmonCard card={{ ...salmonCard(FACTS, { sids: [101], item: null }, JUL20), hours }} palette={LIGHT} />);
    expect(screen.getByTestId("salmon-hours").textContent).toBe(hours);
    cleanup();
    render(<SalmonCard card={{ ...salmonCard(FACTS, { sids: [101], item: null }, JUL20), hours: null }} palette={LIGHT} />);
    expect(screen.queryByTestId("salmon-hours")).toBeNull();
  });

  it("(T211 part 2) read through the live feed: the capture's time under the page date", () => {
    const card = { ...salmonCard(FACTS, { sids: [101], item: null }, JUL20), checked: "Checked with DFO Oct 27, 2026, 11:04 am PT" };
    render(<SalmonCard card={card} palette={LIGHT} />);
    fireEvent.click(screen.getByTestId("salmon-source-summary"));
    expect(screen.getByTestId("salmon-checked").textContent).toBe("Checked with DFO Oct 27, 2026, 11:04 am PT");
  });

  it("(T394) each species row wears its SPAWNING look (owner 2026-10-31, T343 item 6), never the ocean one", () => {
    const images = Object.fromEntries(Object.entries(FISH).map(([code, looks]) => [code, looks.map((l) => ({ thumb: { uri: `thumbs/${l.file}` }, full: { uri: l.file } }))]));
    render(<SalmonCard card={salmonCard(FACTS, { sids: [101], item: null }, JUL20)} palette={LIGHT} images={images as never} />);
    const looks = screen.getAllByTestId("keep-look").map((e) => e.outerHTML);
    expect(looks.length).toBe(5);
    expect(looks.every((h) => h.includes("-spawning-phase.webp") && !h.includes("-ocean-phase.webp"))).toBe(true);
    // (T405) a row draws the thumbnail, never the full picture
    expect(looks.every((h) => h.includes("thumbs/"))).toBe(true);
  });

  it("every species closed: five closed species rows and DFO's closed words said ONCE (not per picture)", () => {
    render(<SalmonCard card={salmonCard(FACTS, { sids: [101], item: null }, SEP15)} palette={LIGHT} />);
    expect([names("salmon-closed-group"), texts("keep-col-word"), screen.queryByTestId("salmon-keep-box")])
      .toEqual([["Chinook", "Coho", "Sockeye", "Pink", "Chum"], ["✕ Closed"], null]);
    expect(screen.getAllByTestId("salmon-says-line").length).toBe(2);               // the chinook line and the not-opened line, once
    expect(screen.getByTestId("salmon-card").getAttribute("aria-label")).toBe("Salmon, DFO: Closed today");
  });

  it("A WATER DFO DOES NOT LIST reads 'Salmon — closed', and says why (owner 2026-10-27)", () => {
    render(<SalmonCard card={salmonCard(FACTS, { sids: [7], item: "gnis:1" }, JUL20)} palette={LIGHT} />);
    expect([names("salmon-closed-group"), texts("keep-col-word")]).toEqual([["Chinook", "Coho", "Sockeye", "Pink", "Chum"], ["✕ Closed"]]);
    // (T502) DFO's "not opened" words repeat the five Closed rows: not said under the table; the line below says why
    expect(screen.queryAllByTestId("salmon-says-line")).toEqual([]);
    expect(screen.getByTestId("salmon-not-listed").textContent)
      .toBe("DFO does not list this water for salmon. It is closed to salmon fishing.");
  });

  it("(T372) a DFO place on this water not drawn yet: the trout card's caveat block on the card — never on the map", () => {
    render(<SalmonCard card={salmonCard(FACTS, { sids: [101], item: "gnis:4674" }, JUL20)} palette={LIGHT} />);
    // folded to its head; opened, the place and its day ("Closed to salmon fishing": every species closed, said once)
    expect(screen.queryByTestId("keep-caveat-item")).toBeNull();
    fireEvent.click(screen.getByTestId("caveat-fold"));
    const item = screen.getByTestId("keep-caveat-item").textContent!;
    expect([item.includes("Closed to salmon fishing"), item.includes("Where: Kispiox River — at the resort")]).toEqual([true, true]);
  });
});

// T1189 (owner 2026-11-28): the switch is the floating line's picker "Trout & char | Salmon", one strip at every width (it was the rail's two
// stacked buttons, T425, "Trout" | "Salmon"; the rail's fish art went with them)
describe("(T425, T1189) the Trout & char / Salmon switch (the floating line's picker)", () => {
  it("a radio pair of fish and words; a press sets the choice and nothing else; no Bait & fly (marks on Standard)", () => {
    const set: string[] = [];
    const col = { regsLayer: "standard", setRegsLayer: (p: string) => set.push(p) } as unknown as MapColouring;
    render(<RegsLayerStrip col={col} palette={LIGHT} />);
    const [std, sal] = [screen.getByTestId("regs-paint-standard"), screen.getByTestId("regs-paint-salmon")];
    expect([std, sal].map((e) => [e!.getAttribute("aria-checked"), e!.textContent]))
      .toEqual([["true", "Game fish"], ["false", "Salmon"]]);
    expect(screen.getByTestId("regs-paint").getAttribute("role")).toBe("radiogroup");
    expect([std, sal].map((e) => e!.getAttribute("role"))).toEqual(["radio", "radio"]);
    // named aloud (unchanged words)
    expect([std, sal].map((e) => e!.getAttribute("aria-label")))
      .toEqual(["Colour by game fish rules", "Colour by salmon openings"]);
    // a press of at least 44 px each way, the tabs alike
    expect([std, sal].map((e) => hitArea(e!.getAttribute("data-hitslop")!))).toEqual([{ w: 126, h: 47 }, { w: 126, h: 47 }]);
    expect(screen.queryByTestId("regs-paint-method")).toBeNull();
    expect([screen.getByTestId("regs-paint-standard-fish"), screen.getByTestId("regs-paint-salmon-fish")]).toHaveLength(2);
    fireEvent.click(sal!);
    expect(set).toEqual(["salmon"]);
  });

  it("T1495: while the salmon file loads the switch keeps its fish and its shape (no spinner); the wait is said (aria-busy)", () => {
    vi.useFakeTimers();
    try {
      const strip = (salmonLoading: boolean) => {
        const col = { regsLayer: "salmon", salmonLoading, setRegsLayer: () => {} } as unknown as MapColouring;
        return <RegsLayerStrip col={col} palette={LIGHT} />;
      };
      const shape = () => ["standard", "salmon"].map((k) => screen.getByTestId(`regs-paint-${k}`).innerHTML.replace(/aria-busy="[^"]*"/g, ""));
      const { rerender } = render(strip(false));
      const done = shape();
      rerender(strip(true));
      act(() => { vi.advanceTimersByTime(SPINNER_TIMING.showAfterMs * 3); });
      const sal = screen.getByTestId("regs-paint-salmon");
      expect([sal.getAttribute("aria-checked"), sal.textContent]).toEqual(["true", "Salmon"]);
      expect(screen.queryByRole("progressbar")).toBeNull();
      expect(screen.getByTestId("regs-paint-salmon-fish")).toBeTruthy();
      expect(shape()).toEqual(done);   // the same cells, fish and words while loading and after
      expect(screen.getByTestId("regs-paint").getAttribute("aria-busy")).toBe("true");
      rerender(strip(false));
      expect(screen.getByTestId("regs-paint").getAttribute("aria-busy")).toBe("false");
    } finally { vi.useRealTimers(); }
  });
});

describe("(T318) every DFO rule on a water is still reachable in the table layout", () => {
  it("each row word, size, species note, place word, region rule and water rule is on the card (the caveat once opened)", () => {
    const n = (id: string, k: string, t: string, extra: object = {}) => ({ id, k, t, ...extra });
    const f: SalmonFacts = { ...FACTS, payload: { ...FACTS.payload, regions: { "6": { ...FACTS.payload.regions["6"]!, notes: [
      n("6:daylight:a", "daylight", "You can only fish for salmon in Region 6 during daylight hours."),
      n("6:min_size:b", "min_size", "All retained coho must measure 25 cm or more.", { sp: ["CO"], lengths: [{ min_cm: 25 }] }),
      n("6:annual:c", "annual", "The annual coho limit is 10.", { sp: ["CO"], n: 10 }),
    ], sizes: [{ sp: ["CO"], min: { min_cm: 25 } }] } } } };
    for (const [day, item] of [[JUL20, "gnis:4674"], [SEP15, "gnis:4674"], [JUL20, null]] as const) {
      const card = salmonCard(f, { sids: [101], item }, day);
      render(<SalmonCard card={card} palette={LIGHT} />);
      screen.queryAllByTestId("caveat-fold").forEach((b) => fireEvent.click(b));
      openSource();
      const text = screen.getByTestId("salmon-card").textContent!;
      // (T502) a row's words its species rows already say (`repeats`) are said by those rows, not under the table
      for (const t of salmonRowTexts(card)) if (!card.rows.some((r) => r.repeats?.includes(t))) expect(text, t).toContain(t);
      for (const x of [...(card.caveat?.items ?? []), ...(card.caveat?.later ?? [])]) for (const t of [x.where!, ...(x.detail ?? [])]) expect(text, t).toContain(t);
      for (const g of card.regionRules) for (const r of g.rules) expect(text, r.id).toContain(r.line);
      for (const t of card.waterRules) expect(text, t).toContain(t);
      cleanup();
    }
  });
});

describe("a species' picture opens its fish sheet", () => {
  it("sp:CO on a press; (T1031) the row beside it, the same sheet on Sources (sp:CO|src)", () => {
    const opened: string[] = [];
    const card = salmonCard(FACTS, { sids: [101], item: null }, JUL20);
    render(<SalmonCard card={card} palette={LIGHT} actions={{ onSheet: (k: string) => opened.push(k) } as never} />);
    fireEvent.click(screen.getByTestId("pic:CO"));
    const row = screen.getByTestId("pic:CO").closest("[data-testid='keep-row:line']")!.querySelector<HTMLElement>("[data-testid='keep-row']")!;
    fireEvent.click(row);
    expect(opened).toEqual(["sp:CO", "sp:CO|src"]);
    // two presses, two names: the picture's ("what it looks like"), the row's (its one label)
    const pic = screen.getByTestId("pic:CO").closest("[data-testid='keep-row:id']")!;
    expect([pic.getAttribute("role"), pic.getAttribute("aria-label"), row.getAttribute("role"), row.getAttribute("aria-label")!.startsWith("Coho")])
      .toEqual(["button", WORDS.LOOKS_LIKE((FISH.CO!.find((l) => l.phase === "spawning") ?? FISH.CO![0]!).caption), "button", true]);
  });
});

describe("(owner 2026-10-28) the region header and the provincial gear on the card", () => {
  const n = (id: string, k: string, t: string, extra: object = {}) => ({ id, k, t, ...extra });
  const WITH_HEADER: SalmonFacts = { ...FACTS, payload: { ...FACTS.payload,
    regions: { "6": { ...FACTS.payload.regions["6"]!, notes: [
      n("6:daylight:a", "daylight", "You can only fish for salmon in Region 6 during daylight hours."),
      n("6:min_size:b", "min_size", "All retained coho must measure 25 cm or more.", { sp: ["CO"], lengths: [{ min_cm: 25 }] }),
      n("6:aggregate:c", "aggregate", "Kispiox watershed: the aggregate daily limit of hatchery-marked coho is one (1).",
        { sp: ["CO"], n: 1, w: [{ n: "Kispiox River", ws: true, key: "kispiox river+ws" }] }),
    ], sizes: [{ sp: ["CO"], min: { min_cm: 25 } }],
    // (T356) the pipeline's `quota.shared_buckets` for the aggregate note
    shared: [{ id: "6:aggregate:c", t: "Kispiox watershed: the aggregate daily limit of hatchery-marked coho is one (1).",
               w: ["kispiox river+ws"], tree: { node: "tier", id: "t0", tier: "total", n: 1, by: 0, children: [], species: ["CO"],
               whose: "the Kispiox River watershed", origin: "hatchery",
               says: "Up to 1 hatchery-marked coho a day in total across the Kispiox River watershed" } as never }] } },
    scopes: { "6": { "kispiox river+ws": ["gnis:77"] } } } };   // gnis:77: a Kispiox trib (gnis:4674 has an undrawn place)

  it("region rules in their own block, the water's coho note and sizes on the open coho row, the gear line", () => {
    render(<SalmonCard card={salmonCard(WITH_HEADER, { sids: [101], item: "gnis:77", gear: ["bait"] }, JUL20)} palette={LIGHT} />);
    openSource();
    const block = screen.getByTestId("salmon-region-rules");
    expect(within(block).getByText("Region rules (DFO) · Region 6 Skeena")).toBeTruthy();
    expect(within(block).getByText("You can only fish for salmon in Region 6 during daylight hours.")).toBeTruthy();
    expect(screen.getByText(/Kispiox watershed: the aggregate daily limit/)).toBeTruthy();
    expect(within(screen.getByTestId("salmon-keep-box")).getAllByTestId("keep-quiet").map((e) => e.textContent))
      .toContain("Sizes (DFO): coho 25 cm or more to keep");
    expect(screen.getByTestId("salmon-gear-provincial").textContent).toBe("B.C. rules, also for salmon: Bait ban: no bait of any kind.");
  });

  it("(T309) region rules are rows: kind chip, species tag, one line; the whole wording folds; Copy", () => {
    const long = "Region 6 Skeena: all retained coho must measure 25 cm or more. Measure from the tip of the snout to the fork of the tail.";
    const f: SalmonFacts = { ...WITH_HEADER, payload: { ...WITH_HEADER.payload, regions: { "6": { ...WITH_HEADER.payload.regions["6"]!,
      notes: [n("6:other:z", "other", long, { sp: ["CH"] })] } } } };
    render(<SalmonCard card={salmonCard(f, { sids: [101], item: "gnis:77" }, JUL20)} palette={LIGHT} />);
    openSource();
    const row = screen.getByTestId("salmon-rule");
    expect(within(row).getByTestId("salmon-rule-kind").textContent).toBe("Rule");
    expect(within(row).getByText("Chinook")).toBeTruthy();
    expect(within(row).getByTestId("salmon-rule-line").textContent).toBe("Region 6 Skeena: all retained coho must measure 25 cm or more.");
    expect(within(row).queryByTestId("salmon-rule-full")).toBeNull();
    fireEvent.click(within(row).getByTestId("salmon-rule-fold"));
    expect(within(row).getByTestId("salmon-rule-full").textContent).toBe(long);
    // (T342) no Copy button: the words copy with the phone's own long-press
    expect(within(row).queryByTestId("salmon-rule-copy")).toBeNull();
  });

  it("(T227) a region note about the coho sits on the coho row, not in the region block", () => {
    const f: SalmonFacts = { ...WITH_HEADER, payload: { ...WITH_HEADER.payload, regions: { "6": { ...WITH_HEADER.payload.regions["6"]!,
      notes: [...WITH_HEADER.payload.regions["6"]!.notes!, n("6:annual:d", "annual", "The annual coho limit is 10.", { sp: ["CO"], n: 10 })] } } } };
    render(<SalmonCard card={salmonCard(f, { sids: [101], item: "gnis:9" }, JUL20)} palette={LIGHT} />);
    openSource();
    expect(screen.getAllByTestId("salmon-says-line").map((e) => e.textContent)).toContain("The annual coho limit is 10.");
    expect(screen.getByTestId("salmon-region-rules").textContent).not.toContain("annual coho");
    expect(screen.getByTestId("salmon-region-rules").textContent).not.toContain("25 cm");
  });

  it("another water in the region: the region block only; a closed water: no gear line", () => {
    render(<SalmonCard card={salmonCard(WITH_HEADER, { sids: [7], item: "gnis:1", gear: ["bait"] }, JUL20)} palette={LIGHT} />);
    openSource();
    expect(screen.queryByTestId("salmon-region-rules")).toBeNull();                // unlisted: no DFO region
    expect(screen.queryByTestId("salmon-gear-provincial")).toBeNull();
    cleanup();
    render(<SalmonCard card={salmonCard(WITH_HEADER, { sids: [101], item: "gnis:9", gear: [] }, JUL20)} palette={LIGHT} />);
    openSource();
    expect(screen.getByTestId("salmon-region-rules")).toBeTruthy();
    expect(screen.queryByText(/Kispiox watershed/)).toBeNull();
  });
});

describe("(T321) DFO's words on the card", () => {
  it("a water with an unparsed DFO row shows the 'wording changed' block: species, dates, DFO's words", () => {
    const facts = { ...FACTS, payload: { ...FACTS.payload,
      chains: FACTS.payload.chains.map((c, i) => (i === 1 ? { ...c, l: ["6:k"] } : c)),
      x: { "6:k": [{ k: "new", sp: "Coho", d: "Jul 15 to Aug 23", t: "4 per day, fish from shore on Sundays" },
                   { k: "note", sp: "Chinook", d: "", t: "No fishing for chinook. (see exception below)" }] } } } as SalmonFacts;
    render(<SalmonCard card={salmonCard(facts, { sids: [101], item: null }, JUL20)} palette={LIGHT} />);
    const box = screen.getByTestId("salmon-wording-changed");
    expect(box.textContent).toContain("DFO changed the words here. Read DFO's text.");
    expect(box.textContent).toContain("Coho · Jul 15 to Aug 23");
    expect(within(box).getByTestId("salmon-words-text").textContent).toBe("4 per day, fish from shore on Sundays");
    // (T828) the rows whose words matter as printed are in the source fold, closed by default; the warning is not
    expect(screen.queryByTestId("salmon-wording-notes")).toBeNull();
    openSource();
    expect(screen.getByTestId("salmon-wording-notes").textContent).toContain("Chinook · All year");
    expect(within(screen.getByTestId("salmon-source-body")).queryByTestId("salmon-wording-changed")).toBeNull();
    cleanup();
    render(<SalmonCard card={salmonCard(FACTS, { sids: [101], item: null }, JUL20)} palette={LIGHT} />);
    expect(screen.queryByTestId("salmon-wording-changed")).toBeNull();
  });
});

describe("(T796, owner 2026-11-16 15:19) a book closure on the card says where it is from: the B.C. Synopsis, its page, line, dates", () => {
  // the Skeena below the CNR bridge at Terrace, in an ecological reserve: the book's closure first in the chain, all year
  // (`with_book_closures`), DFO's 4 a day behind it; core pins the words whole (`salmonBook.test.ts`), this where they land
  const B = "book:zp:superior_closures::superior_closures.r3";
  const BOOK = "Closed to all fishing by the B.C. Synopsis (p.9): Fishing is prohibited in Ecological Reserves in B.C.";
  const facts: SalmonFacts = { handles: "0".repeat(16), chains: 2, chainOf: () => 1, payload: {
    ...FACTS.payload, gears: [], unmapped: [],
    verdicts: [FACTS.payload.verdicts[0]!, { s: "open", t: "4 per day (Jul 29–Aug 16)" }, { s: "closed", t: BOOK }],
    chains: [FACTS.payload.chains[0]!, { r: ["6"], w: "Skeena River", l: [B, "6:skeena:cnr"], sp: all(2), g: [0, -1], m: [0, 3], a: all(0) }],
    p: { "6:skeena:cnr": { r: "6", water: "Skeena River" },
         [B]: { water: "National Parks and Ecological Reserves", static: 1, book: { rule: "zp:superior_closures::superior_closures.r3", pages: [9] } } },
    static: { [B]: { sp: all(2), g: [0, -1] } },
  } as unknown as SalmonFacts["payload"] };

  it("the head names the B.C. Synopsis, the row its words and dates, the fold the book first — never DFO's alone", () => {
    render(<SalmonCard card={salmonCard(facts, { sids: [1], item: null }, new Date(2026, 7, 15))} palette={LIGHT} />);
    const el = screen.getByTestId("salmon-card");
    expect(el.getAttribute("aria-label")).toBe("Salmon, B.C. Synopsis: Closed today");
    expect(screen.getAllByTestId("salmon-says-line").map((e) => e.textContent)).toEqual([`${BOOK} (all year)`]);
    expect([...new Set(screen.getAllByTestId("keep-quiet").map((e) => e.textContent))]).toEqual(["B.C. Synopsis p.9 · National Parks and Ecological Reserves"]);
    const summary = screen.getByTestId("salmon-source-summary");
    expect(summary.textContent).toBe("Sources (B.C. Synopsis and DFO)");
    fireEvent.click(summary);
    // (T1031 item 3) the closure's row, its words, then its page as the one Source line (unlinked: no PDF map handed in)
    expect([screen.getByTestId("salmon-book-from").textContent, screen.getByTestId("salmon-book-words").textContent,
            screen.getByTestId("salmon-book-pages").textContent,
            screen.getByTestId("salmon-source").textContent, screen.getByTestId("salmon-note").textContent]).toEqual([
      "National Parks and Ecological Reserves", `${BOOK} (all year)`, "SourceB.C. Synopsis p.9", "SourceDFO notices, Region 6 Skeena ↗",
      "Where the B.C. Synopsis closes a water to all fishing, salmon are closed there too (B.C. Synopsis p.77). "
        + "Elsewhere, DFO sets the salmon rules. The B.C. rules above also apply. Follow both."]);
    // the book's lines come before DFO's source in the fold
    expect(screen.getByTestId("salmon-book-source").compareDocumentPosition(screen.getByTestId("salmon-source")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("(T1031 item 3) with the page's PDF map, the closure's page is a link to the book at that PDF page", () => {
    const books: number[] = [];
    render(<SalmonCard card={salmonWithPdf(salmonCard(facts, { sids: [1], item: null }, new Date(2026, 7, 15)), { 9: 11 })} palette={LIGHT}
                       actions={{ ...NO_ACTIONS, onBook: (pdf) => { books.push(pdf); } }} />);
    fireEvent.click(screen.getByTestId("salmon-source-summary"));
    const link = within(screen.getByTestId("salmon-book-pages")).getByRole("link");
    expect([link.textContent, link.getAttribute("aria-label")]).toEqual(["B.C. Synopsis p.9 ↗", "B.C. Synopsis page 9, opens the PDF"]);
    fireEvent.click(link);
    expect(books).toEqual([11]);
  });

  it("(follow-up) closed all year, the Keep tab's plain Salmon row (no Details, no card) says the book's words and place", () => {
    const card = salmonCard(facts, { sids: [1], item: null }, new Date(2026, 7, 15));
    render(<SpeciesRows rows={[]} keys={[]} palette={LIGHT} actions={NO_ACTIONS}
                        folds={[{ key: "salmon", row: salmonGlance(card), body: () => <SalmonCard card={card} palette={LIGHT} /> }]} />);
    const row = screen.getByTestId("glance:salmon");
    expect([within(row).queryByTestId("glance-toggle"), screen.queryByTestId("salmon-card")]).toEqual([null, null]);
    expect([within(row).getByTestId("glance-book-words").textContent, within(row).getByTestId("glance-book-from").textContent])
      .toEqual([`${BOOK} (all year)`, "B.C. Synopsis p.9 · National Parks and Ecological Reserves"]);
  });
});
