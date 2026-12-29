/**
 * P15: the water's Map view on THE COMMITTED REGS FIXTURE RELEASE. The map renderer is stubbed (no WebGL in jsdom) and
 * records what it is handed — the lit sections (`highlight` = `selected`, `water`), the camera's box, the marks — so
 * this pins what the map is TOLD; the controls are the real component.
 */
import { PixelRatio } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ItemId, SectionId } from "@app/data";
import type { MapProps } from "@app/map";
import { openRegsFixture, openRegsFixtureWithLines, regsFixtureLines, sectionNames } from "@app/data/release/node";
import { loadWaterGroup, openRegsStore } from "@app/data/regs";
import { groupBounds, markLabel, partName, partWhere, placeLine, setFailureSink } from "@app/core";
import { BackLayerContext, HOME, openWater, parseStartLink, partAction, partOfTap, reduce, useBack, useRoute,
         waterFrame, withLabelRoom, type Route, type StartLink, type SystemBack } from "@app/ui";
import { linkSearch, placeReads, resolveStartLink } from "@app/ui/place";
import { LIGHT } from "../theme";
import { useWaterPlace } from "./waterPlace";

const seen: { props: MapProps | null } = { props: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: MapProps) => { seen.props = p; return null; },
}));
const { WaterMapView } = await import("./WaterMapView");

afterEach(() => { cleanup(); seen.props = null; });

/** (T1483) The part's place as the frame's top bar draws it (`water-place`): the view publishes it, the frame reads it; here this reads it. */
function Place() { const p = useWaterPlace(); return p === null ? null : <span data-testid="water-place">{p}</span>; }
const place = () => screen.getByTestId("water-place").textContent;

const loader = openRegsFixture();
/** (T441) a section is named by what it IS (stream key + start metre), never by id: a re-cut renumbers them */
const sections = sectionNames(openRegsFixtureWithLines());
// (T517) the Chilliwack's mouth part (part_ix 0: the 200 m below the DFO salmon chain's cut above the Vedder Crossing
// bridge) lights its one section; the rest of the river is every other part's (the same part's `highlight` and `water`)
// (T667) the parts the tests mount, NAMED by their ends (`part_ix` is river order: one more cut renumbers every part above it)
const PARTS = {
  chwUpper: ["gnis:8634", "chilliwack_vedder_rivers__vedder_crossing_bridge_200_m_upstream", "chilliwack_vedder_rivers__tamihi_rapids_bridge"],
  coqMouth: ["gnis:19986", "coquitlam_river__mary_hill_bypass_bridge", "coquitlam_river__lougheed_highway_bridge"],
  skeenaReserve: ["gnis:2936", "area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5",
    "area:SKEENA RIVER ECOLOGICAL RESERVE@near:skeena_river__exchamsiks_river_into_skeena_river"],
  vedderUpper: ["gnis:3062", "chilliwack_vedder_rivers__vedder_crossing_bridge_200_m_downstream", "chilliwack_vedder_rivers__vedder_crossing_bridge"],
  zymoetzLake: ["gnis:3137", "zymoetz__mcdonell_lake_3000_m_downstream", "lake_outlet:wbk:329682393"],
  zymoetzSource: ["gnis:3137", "lake_inlet:wbk:329682393", "source"],
  cowichanCnrGreendale: ["gnis:12227", "cowichan_river__cnr_bridge", "cowichan_river__greendale_trestle"],
} as const;
const partOf = (k: keyof typeof PARTS) => { const [item, lo, hi] = PARTS[k]; return sections.part(item, lo, hi); };
/** (T768) What the bar says for a named part, or for the entry `up` steps above it: read from the water's own group, so
 *  no test types "Part 2 of 21" (a new part end anywhere on the water moved every such line in seven files). */
const GROUPS = openRegsStore(openRegsFixtureWithLines());
async function said(k: keyof typeof PARTS, up = 0): Promise<{ where: string; name: string; partIx: number }> {
  const [item, lo, hi] = PARTS[k], g = await loadWaterGroup(await GROUPS, item);
  const at = g.parts.findIndex((p) => p.lo === lo && p.hi === hi), i = at + up;
  if (at < 0 || !g.parts[i]) throw new Error(`${item} has no part from ${lo} to ${hi} (+${up}) in its group`);
  return { where: partWhere(g, i), name: partName(g, i), partIx: g.parts[i]!.partIx };
}
/** (T768) The bar's lead for the group's part `i` of a water ("Part 2 of 5 · Chilliwack River"), `top` for its last. */
async function groupOf(item: string) { return loadWaterGroup(await GROUPS, item); }
/** (T1483) The place the top bar says for part `i` (`top` the last): "From A to B" by its ends, the water's own line for a water of one part. */
async function lead(item: string, i: number | "top") {
  const g = await groupOf(item), at = i === "top" ? g.parts.length - 1 : i;
  return g.parts.length === 1 ? partWhere(g, at) : placeLine(partName(g, at));
}
const CHW_ITEM = "gnis:8634", KLWA_ITEM = "wbk:-20";
const CHW0_LIT = [[380887781, 0]] as const;
const CHW0_WATER = [[355993454, 0], [355993455, 0], [355993456, 0], [355998527, 0], [355999283, 0], [355999620, 0],
                    [356000264, 0], [380887781, 200], [380887817, 0],
                    [380887781, 11988], [380887818, 0], [380887822, 0], [355992631, 0], [355992677, 0], [355995896, 0],
                    [356000359, 0], [380887781, 23325], [380887781, 28231], [380887781, 57967], [380887781, 58646]] as const;
/** the Chilliwack's top part (the source): 380887781 from 58646 m */
const CHW_SOURCE = [380887781, 58646] as const;
const MAP = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain" };

function mount(item: string, part: number | null, tapSid: number | null = null, withLoader = true) {
  const calls: string[] = [];
  // (T369 D7) ⤢ is the frame's: held here as the route holds it, and handed back down
  function Mounted() {
    const [whole, setWhole] = useState(false);
    return <><Place /><WaterMapView loader={withLoader ? loader : null} item={item as ItemId} part={part}
                         tapSid={tapSid as SectionId | null} palette={LIGHT} map={MAP} whole={whole}
                         onWhole={() => { calls.push("whole"); setWhole((w) => !w); }}
                         onOpenWater={(i, p) => calls.push(`open ${i} at ${p}`)}
                         onShowRegs={(i, p) => calls.push(`regs ${i} part ${p}`)}
                         onOtherSection={(s) => calls.push(`other ${s}`)}
                         onCross={(i, p) => calls.push(`cross ${i} at ${p}`)}
                         onPart={(i, p) => calls.push(`part ${i} ${p}`)} /></>;
  }
  render(<Mounted />);
  return calls;
}

const bar = () => {
  // (T1483) the bar is the two steps (the mouth's lower step reads "Flows into <water>"); the part's place is the top bar's
  const steps = (["down", "up"] as const).map((d) => screen.getByTestId(`water-map-step-${d}`).closest("[role=button]")!)
    .map((b) => `${b.textContent}${b.getAttribute("aria-disabled") === "true" ? " (off)" : ""}`);
  return `${place()} | ${steps.join(" | ")}`;
};
/** the bar's height: the same at every part (the steps stay put) */
const barShape = () => {
  const b = screen.getByTestId("water-map-bar");
  return { minHeight: b.style.minHeight, steps: (b.querySelector("[data-testid=water-map-steps]")?.children.length ?? 0),
           children: [...b.querySelectorAll("[data-testid]")].map((e) => (e as HTMLElement).dataset.testid)
             .filter((t) => t!.startsWith("water-map-") && !t!.startsWith("water-map-part-")) };
};
/** ▼ / ▲'s words as drawn: the text, how many lines before it is cut (RN `numberOfLines`), its alignment. */
const stepText = (dir: "up" | "down") => {
  const e = screen.getByTestId(`water-map-step-${dir}`);
  return { text: e.textContent, lines: Number(e.style.webkitLineClamp), align: e.style.textAlign };
};
const ready = () => waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });
const lit = () => ({ highlight: [...(seen.props?.highlight ?? [])], water: [...(seen.props?.water ?? [])] });

describe("<WaterMapView> (T150 / T151)", () => {
  it("T151: the map is told to mark the part by DIMMING the rest (cue \"dim\"), never the browse map's outline", async () => {
    mount("gnis:8634", await partOf("chwUpper"));
    await ready();
    expect([seen.props?.selection, lit().highlight.length > 0, lit().water.length > 0]).toEqual(["dim", true, true]);
  });

  it("(T858) ↓ in the open parts list moves the focus to the next part (the arrow keys are on the list)", async () => {
    mount("gnis:8634", 0);
    await ready();
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    const radios = within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio");
    expect(radios.length).toBeGreaterThan(1);
    radios[0]!.focus();
    fireEvent.keyDown(radios[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(radios[1]);
  });

  it("(T2120) a step with the list open moves the list just enough to show the new row, and not at all while the row is in view", async () => {
    const n = (await groupOf("gnis:8634")).parts.length;
    const view = (part: number) => <WaterMapView loader={loader} item={CHW_ITEM as ItemId} part={part} tapSid={null} palette={LIGHT} map={MAP} onOtherSection={() => {}} onCross={() => {}} onOpenWater={() => {}} onShowRegs={() => {}} onPart={() => {}} />;
    const r = render(view(0));
    await ready();
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    const list = screen.getByTestId("water-map-parts-list"), rows = within(list).getAllByRole("radio");
    const laidOut = (e: Element, y: number, height: number) => act(() => (e as unknown as { __reactLayoutHandler: (x: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y, width: 300, height } } }));
    rows.forEach((e, i) => laidOut(e, i * 44, 44));
    laidOut(list, 0, 176);                                   // four rows at a time
    const at = () => rows.findIndex((e) => e.getAttribute("aria-checked") === "true");
    let y = list.scrollTop, moves = 0;
    expect(at() * 44 >= y && at() * 44 + 44 <= y + 176).toBe(true);
    act(() => { fireEvent.scroll(list); });
    for (let part = 1; part < Math.min(n, 9); part++) {
      r.rerender(view(part));
      await waitFor(() => expect(at()).toBe(part));
      const top = at() * 44, want = top < y ? top : top + 44 > y + 176 ? top + 44 - 176 : y;   // just enough, or not at all
      expect(list.scrollTop).toBe(want);
      if (want !== y) moves++;
      y = want; act(() => { fireEvent.scroll(list); });
    }
    expect(moves).toBeGreaterThan(0);
  });

  describe("(T2120) the shown part stays in the list's view until the reader scrolls", () => {
    const HERE = 4, LOW = HERE + 1;                          // the shown row, and the rows down to its lower edge
    const laidOut = (e: Element, y: number, height: number) => act(() => (e as unknown as { __reactLayoutHandler: (x: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y, width: 300, height } } }));
    const scrolled = async (list: HTMLElement) => { act(() => { fireEvent.scroll(list); }); await act(() => new Promise((r) => setTimeout(r, 150))); };   // past the web's scroll throttle
    const mountHere = async () => {
      render(<WaterMapView loader={loader} item={CHW_ITEM as ItemId} part={HERE} tapSid={null} palette={LIGHT} map={MAP} onOtherSection={() => {}} onCross={() => {}} onOpenWater={() => {}} onShowRegs={() => {}} onPart={() => {}} />);
      await ready();
    };
    /** opened with rows of 44 px in a box of 176 px; the list's own move is reported back, as a browser does */
    const open = async () => {
      fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
      const list = screen.getByTestId("water-map-parts-list"), rows = within(list).getAllByRole("radio");
      expect(rows[HERE]!.getAttribute("aria-checked")).toBe("true");
      rows.forEach((e, i) => laidOut(e, i * 44, 44));
      laidOut(list, 0, 176);
      expect(list.scrollTop).toBe(LOW * 44 - 176);
      await scrolled(list);
      return { list, rows };
    };

    it("the box shrinks as the bar settles", async () => {
      await mountHere();
      const { list } = await open();
      laidOut(list, 0, 120);
      expect(list.scrollTop).toBe(LOW * 44 - 120);
      await scrolled(list);
      list.scrollTop = 20;                                   // the reader's own scroll
      await scrolled(list);
      laidOut(list, 0, 90);
      expect(list.scrollTop).toBe(20);
      fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
      const again = await open();                            // shut and opened: kept in view again
      laidOut(again.list, 0, 120);
      expect(again.list.scrollTop).toBe(LOW * 44 - 120);
    });

    it("the rows grow as their answers come in", async () => {
      await mountHere();
      const { list, rows } = await open();
      // the rows above grow; the shown one has no answer yet, so on the web it reports nothing itself
      for (let i = 0; i < HERE; i++) laidOut(rows[i]!, i * 64, 64);
      expect(list.scrollTop).toBe(HERE * 64 + 44 - 176);
      await scrolled(list);
      laidOut(rows[HERE]!, HERE * 64, 64);
      expect(list.scrollTop).toBe(LOW * 64 - 176);
      await scrolled(list);
      list.scrollTop = 20;
      await scrolled(list);
      laidOut(rows[HERE]!, HERE * 64, 84);
      expect(list.scrollTop).toBe(20);
    });
  });

  it("T150: the parts list — the toggle, the radio rows (normal weight), a pick handed to the frame, the list still open on it (T1833)", async () => {
    const calls = mount("gnis:8634", 0);
    await ready();
    const toggle = screen.getByTestId("water-map-parts-toggle");
    expect([toggle.getAttribute("aria-label"), toggle.getAttribute("aria-expanded"), screen.queryByTestId("water-map-parts-list")])
      .toEqual([`Show all ${(await groupOf("gnis:8634")).parts.length} parts`, "false", null]);
    fireEvent.click(toggle);
    const radios = within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio");
    const gc = await groupOf("gnis:8634");
    expect(radios.map((r) => [r.getAttribute("aria-checked"), r.textContent])).toEqual(
      gc.parts.map((_, k) => [String(k === 0), `${k === 0 ? "✓" : ""}${partName(gc, k)}`]));
    // T151: no bold in the list — every text in it is the regular face
    const faces = [...screen.getByTestId("water-map-parts").querySelectorAll("div[dir], span")]
      .map((e) => getComputedStyle(e).fontFamily).filter(Boolean);
    expect([...new Set(faces)]).toEqual(["Archivo_400Regular"]);
    fireEvent.click(radios[2]!);
    const third = await lead(CHW_ITEM, 2);
    await waitFor(() => expect(place()).toBe(third));
    const checked = () => within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio").map((r) => r.getAttribute("aria-checked"));
    expect([calls, checked()]).toEqual([[`part gnis:8634 ${gc.parts[2]!.partIx}`], gc.parts.map((_, k) => String(k === 2))]);
    // the same row is still there, so a keyboard or screen-reader reader stays on it; one more press is the next part
    expect(screen.getByTestId("water-map-part-2")).toBe(radios[2]);
    fireEvent.click(radios[1]!);
    await waitFor(() => expect(checked()).toEqual(gc.parts.map((_, k) => String(k === 1))));
    // only the reader closes it, and closed it stays closed at the next step
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    fireEvent.click(screen.getByTestId("water-map-step-up").closest("[role=button]")!);
    await waitFor(() => expect(place()).toBe(third));
    expect(screen.queryByTestId("water-map-parts-list")).toBeNull();
  });
});

describe("<WaterMapView>", () => {
  it("(T2125) at a larger text size the steps may take three lines, and their height keeps the room for them at every water", async () => {
    const scale = vi.spyOn(PixelRatio, "getFontScale"), high = async (at: number) => {
      scale.mockReturnValue(at);
      mount("gnis:8634", 0);
      await ready();
      const el = screen.getByTestId("water-map-step-up"), out = [el.style.getPropertyValue("-webkit-line-clamp"), parseFloat(getComputedStyle(el.closest("[role=button]")!).minHeight)];
      cleanup();
      return out;
    };
    const got = [await high(1), await high(1.2)];
    scale.mockRestore();
    expect(got).toEqual([["2", 53], ["3", expect.closeTo(3 * 21 * 1.2 + 11, 1)]]);
  });

  it("(T443, owner on 0.6.7) the bar's steps never run into each other: each wraps to two lines at most (three at a larger text, T2125), cut with an ellipsis, its full words on its label", async () => {
    mount("gnis:8634", 0);
    await ready();
    const down = screen.getByTestId("water-map-step-down"), up = screen.getByTestId("water-map-step-up");
    for (const el of [down, up]) expect(el.style.getPropertyValue("-webkit-line-clamp"), el.textContent ?? "").toBe("2");
    // each step's button holds its own words (a shrinkable column of half the bar), and names the whole way for a reader
    expect(down.closest("[role=button]")?.getAttribute("aria-label")).toBe("Downstream into Vedder River");
    // (T459) and the map is told to grey every other water, keeping the one it flows into (the Vedder's sections)
    await waitFor(() => expect((seen.props?.near ?? []).length).toBeGreaterThan(0));
    expect(seen.props?.focus).toBe(true);
  });

  it("the Chilliwack from its mouth part: lit, framed, ▲ to the top; the ends disabled", async () => {
    mount("gnis:8634", 0);
    await ready();
    expect(bar()).toBe(`${await lead("gnis:8634", 0)} | Downstream into Vedder River | Upstream`);
    expect(lit()).toEqual({
      highlight: await sections.streams(CHW0_LIT), water: await sections.streams(CHW0_WATER) });
    expect(seen.props?.fit).toEqual({ key: "gnis:8634:0", bbox: withLabelRoom([-121.96469, 49.096026, -121.962945, 49.097385], true), refine: false,
      maxZoom: 12 });
    // (T768) every mark's words are the group's (markLabel); only the part's own ends are labelled, the rest are rings
    const chw = await groupOf("gnis:8634");
    // (T1742) the line of every part is read in the whole water's box, whichever part is framed
    expect(seen.props?.waterLine).toEqual({ sections: [...lit().highlight, ...lit().water], box: groupBounds(chw) });
    // (T985 #2) the boundaries only: a release with the mouth's place adds the mouth mark last
    expect(seen.props?.marks?.filter((m) => !m.a11y.startsWith("Mouth: ")).map((m) => `${m.label ?? "(ring)"} ${m.a11y}`)).toEqual(chw.marks.map((m) => {
      const w = markLabel(chw, m);
      return `${m.down === 0 || m.up.includes(0) ? w ?? "(ring)" : "(ring)"} Boundary: ${w}`;
    }));
    expect(markLabel(chw, chw.marks[0]!)).toBeTruthy();   // not vacuous: the first mark is a named place
    for (let k = 0; k < chw.parts.length - 1; k += 1) fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect(bar()).toBe(`${await lead("gnis:8634", "top")}` + " | Downstream | Highest part (off)");
    // the committed regs fixture's handle of the Chilliwack's part 4 (frozen until `pnpm regs-fixture` re-cuts it; T206,
    // r-f6918815ca78: 380887781:58646; T220 re-cut it to 1236842; T222 r-445850b69ae1 to 1236847, handles +5; T289 r-ce76b4ed3624: handles -2, the Thomas / Angelo lake stubs re-joined)
    expect([lit().highlight, seen.props?.fit?.key]).toEqual([[await sections.stream(...CHW_SOURCE)], `gnis:8634:${chw.parts.length - 1}`]);
    // the disabled end does nothing
    fireEvent.click(screen.getByRole("button", { name: "Highest part" }));
    expect(place()).toBe(await lead("gnis:8634", "top"));
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    expect(place()).toBe(await lead("gnis:8634", (await groupOf("gnis:8634")).parts.length - 2));
  }, 30_000);

  it("(T345, T1483) a mouth on TIDAL water: the lower step reads 'Flows into the tidal Fraser River', is off, and nothing opens", async () => {
    const calls = mount("gnis:19986", await partOf("coqMouth"));   // (T517) its mouth part is part_ix 1 (river order; no part 0 on the map)
    await ready();
    const step = screen.getByTestId("water-map-step-down").closest("[role=button]")!;
    expect([step.textContent, step.getAttribute("aria-label"), step.getAttribute("aria-disabled"), screen.queryByRole("link", { name: /Flows into/ })])
      .toEqual(["Flows into the tidal Fraser River", "Flows into the tidal Fraser River", "true", null]);
    fireEvent.click(step);
    expect([screen.queryByTestId("water-map-leave"), calls]).toEqual([null, []]);
  }, 30_000);

  it("(T444) the frame moved to the water it flows into: the map never pairs the Vedder's part with the Chilliwack's group", async () => {
    const failures: unknown[] = [];
    const off = setFailureSink((e) => failures.push(e));
    try {
      let go: (() => void) | null = null;
      function Moved() {
        const [f, setF] = useState<{ item: string; part: number }>({ item: "gnis:8634", part: 1 });
        go = () => setF({ item: "gnis:3062", part: 0 });
        return <WaterMapView loader={loader} item={f.item as ItemId} part={f.part} tapSid={null} palette={LIGHT}
                             map={MAP} whole={false} onWhole={() => {}} onOpenWater={() => {}} onShowRegs={() => {}}
                             onOtherSection={() => {}} onCross={() => {}} onPart={() => {}} />;
      }
      render(<><Place /><Moved /></>);
      await ready();
      act(() => go!());
      await waitFor(() => expect(place()).toMatch(/Vedder/), { timeout: 20_000 });
      expect(failures.map(String)).toEqual([]);
    } finally { off(); }
  }, 30_000);

  it("(T1483) the mouth's lower step 'Flows into Sumas River' asks first: Stay hands on nothing, Go opens the receiving water at the part it meets", async () => {
    const calls = mount("gnis:3062", 0);
    await ready();
    const flows = () => screen.getByRole("button", { name: "Flows into Sumas River" });
    // pressed: the sheet asks, and nothing is handed on yet
    fireEvent.click(flows());
    expect([screen.getByRole("dialog", { name: "Go to Sumas River?" }) !== null, screen.getByTestId("water-map-leave").textContent, calls])
      .toEqual([true, "You will leave this water's map.StayGo", []]);
    // Stay closes it and calls nothing
    fireEvent.click(screen.getByTestId("water-map-leave-stay"));
    await waitFor(() => expect(screen.queryByTestId("water-map-leave")).toBeNull());
    expect(calls).toEqual([]);
    // Go leaves, once, at the part the group's exit names
    fireEvent.click(flows());
    fireEvent.click(screen.getByRole("button", { name: "Go to Sumas River" }));
    await waitFor(() => expect(screen.queryByTestId("water-map-leave")).toBeNull());
    const vedder = await groupOf("gnis:3062");
    expect(calls).toEqual([`open ${vedder.exit!.item} at ${vedder.exit!.part}`]);
  }, 30_000);

  it("the Chilliwack's mouth step 'Downstream into Vedder River' asks first, Go hands the Vedder on; Show regulations names this part", async () => {
    const calls = mount("gnis:8634", 0);
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Downstream into Vedder River" }));
    expect([screen.getByRole("dialog", { name: "Go to Vedder River?" }) !== null, calls]).toEqual([true, []]);
    fireEvent.click(screen.getByRole("button", { name: "Go to Vedder River" }));
    await waitFor(() => expect(screen.queryByTestId("water-map-leave")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect(screen.queryByRole("button", { name: /^Downstream into / })).toBeNull();   // only at the lowest part
    fireEvent.click(screen.getByRole("button", { name: "Show rules for this part" }));
    // the step is handed on as the frame's part (one water screen), before Show regulations names it
    // (T517) the mouth meets the part of the Vedder the group's exit names; ▲ is the part above the lowest (T768: the
    // group's numbers, never typed)
    const chw = await groupOf("gnis:8634"), up = chw.parts[1]!.partIx;
    expect(calls).toEqual([`cross gnis:3062 at ${chw.exit!.part}`, `part gnis:8634 ${up}`, `regs gnis:8634 part ${up}`]);
  }, 30_000);

  it("a mark tapped shows its words and the parts above and below; a tap on a part selects it; another water's is handed on", async () => {
    const calls = mount("gnis:8634", 0);
    await ready();
    act(() => seen.props!.onPressMark!(2));
    // (T517) a mark says the same words as the ends of the parts it joins
    const chw = await groupOf("gnis:8634"), mk = chw.marks[2]!, word = markLabel(chw, mk)!;
    const pop = within(screen.getByRole("dialog", { name: word }));
    expect(screen.getByTestId("water-map-mark").textContent).toBe(
      `${word}Upstream${partName(chw, mk.up[0]!)}Chilliwack River`
      + `Downstream${partName(chw, mk.down!)}Chilliwack River`);
    expect(seen.props?.marks?.[2]?.on).toBe(true);
    fireEvent.click(pop.getByRole("button", { name: "Close" }));
    expect(screen.queryByTestId("water-map-mark")).toBeNull();
    const SOURCE = await sections.stream(...CHW_SOURCE), VEDDER = await sections.stream(355999181, 0);   // the Vedder's stretch
    act(() => seen.props!.onPressFeature!("stream", SOURCE));
    expect(place()).toBe(await lead("gnis:8634", "top"));
    act(() => seen.props!.onPressFeature!("stream", VEDDER));
    expect([place(), calls]).toEqual([await lead("gnis:8634", "top"),
      [`part gnis:8634 ${(await groupOf("gnis:8634")).parts.at(-1)!.partIx}`, `other ${VEDDER}`]]);
  }, 30_000);

  // (T750, owner 2026-11-14: "navigating up the skeena it gives a branching option. we should only have up or downastream
  // that access all components") the Skeena's Ecological Reserve forks upstream in the marks (the main stem, and the
  // km-less side channel beside it): ▲ steps straight to the next part in the water's one line, the main stem, and the
  // next ▲ to the side channel. No dialog opens.
  it("(T750) no fork: ▲ on the Skeena's Ecological Reserve steps to the main stem, then the side channel; no chooser", async () => {
    mount("gnis:2936", await partOf("skeenaReserve"));
    await ready();
    // (T1483) the part's name is the top bar's place: "From A to B" by its ends, a name with no ends as it is
    const name = () => screen.getByTestId("water-place").textContent;
    // (T1191) the Reserve's main stem part is named by the area it lies wholly inside, whose rule binds it
    expect(name()).toBe("Inside Skeena River Eco Reserve");
    // (T768) what the bar says is the group's own for the Reserve and the entries one and two steps above it
    const [reserve, stem, side] = await Promise.all([said("skeenaReserve"), said("skeenaReserve", 1), said("skeenaReserve", 2)]);
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect([screen.queryByRole("dialog"), name()]).toEqual([null,
      "From Skeena River Eco Reserve boundary near the Exchamsiks River confluence to Exchamsiks River confluence"]);
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    // (T1140, owner 2026-11-25 17:31) the side channel, with no ends of its own, by the release's own words for it; since
    // T1199 (PR 391, the 0.10.0 cut) the cut puts it inside the Reserve, so it is named by that area; (T1191) as a side
    // channel, so it never reads like the main stem's "Inside …" part below it; its full name the label
    expect([screen.queryByRole("dialog"), name()]).toEqual([null, "Side channel inside Skeena River Eco Reserve"]);
    expect(side.name).toBe("Side channel inside Skeena River Eco Reserve");
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    expect([screen.queryByRole("dialog"), name()]).toEqual([null, "Inside Skeena River Eco Reserve"]);
    // three different parts, one per press — told apart by their NAMES (T1140: the line over them is the water's, no count)
    expect(new Set([reserve.name, stem.name, side.name]).size).toBe(3);
  }, 30_000);

  it("Android's back closes an open mark before it leaves the water (back, everywhere)", async () => {
    let press: (() => boolean) | null = null;
    const system: SystemBack = (b) => { press = b; return { sync: () => {}, dispose: () => { press = null; } }; };
    const routes: string[] = [];
    function Harness({ item, part }: { item: string; part: number }) {
      const [route, go] = useRoute({ mode: "water", from: HOME,
                                     stack: [{ item: item as ItemId, part, tapSid: null, at: null, view: "map" }] });
      routes.push(route.mode);
      const { layers } = useBack(route, go, system);
      return (
        <BackLayerContext.Provider value={layers}>
          <WaterMapView loader={loader} item={item as ItemId} part={part} tapSid={null} palette={LIGHT} map={MAP}
                        onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />
        </BackLayerContext.Provider>);
    }
    const back = () => { let h = false; act(() => { h = press!(); }); return h; };
    const open = () => [screen.queryByRole("dialog")?.getAttribute("aria-label") ?? "nothing open", routes.at(-1)].join(" · ");

    render(<Harness item="gnis:8634" part={1} />);
    await ready();
    act(() => seen.props!.onPressMark!(2));
    const seenMark = [open(), `${back()} -> ${open()}`, `${back()} -> ${open()}`];
    expect(seenMark).toEqual([
      `${markLabel(await groupOf("gnis:8634"), (await groupOf("gnis:8634")).marks[2]!)} · water`,
      "true -> nothing open · water",
      "true -> nothing open · browse",
    ]);
  });

  it("(T150 review) Android's back closes the open parts list before it leaves the water", async () => {
    let press: (() => boolean) | null = null;
    const system: SystemBack = (b) => { press = b; return { sync: () => {}, dispose: () => { press = null; } }; };
    const routes: string[] = [];
    function Harness() {
      const [route, go] = useRoute({ mode: "water", from: HOME,
                                     stack: [{ item: "gnis:8634" as ItemId, part: 1, tapSid: null, at: null, view: "map" }] });
      routes.push(route.mode);
      const { layers } = useBack(route, go, system);
      return (
        <BackLayerContext.Provider value={layers}>
          <WaterMapView loader={loader} item={"gnis:8634" as ItemId} part={1} tapSid={null} palette={LIGHT} map={MAP}
                        onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />
        </BackLayerContext.Provider>);
    }
    const back = () => { let h = false; act(() => { h = press!(); }); return h; };
    const open = () => [screen.queryByTestId("water-map-parts-list") ? "list open" : "list closed",
                        screen.getByTestId("water-map-parts-toggle").getAttribute("aria-expanded"), routes.at(-1)].join(" · ");
    render(<Harness />);
    await ready();
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    expect([open(), `${back()} -> ${open()}`, `${back()} -> ${routes.at(-1)}`]).toEqual([
      "list open · true · water",
      "true -> list closed · false · water",
      "true -> browse",
    ]);
  });

  it("across waters: ▲ on the Vedder's top part opens the Chilliwack at its lowest part; ▼ on the Chilliwack's mouth part the Vedder", async () => {
    // (T517) the Vedder is two parts of one run (the DFO salmon chain cuts it at the cable car crossing): its mouth part
    // flows into the Sumas River (the fixture's core names every water a kept water flows into), ▲ a step
    mount("gnis:3062", 0);
    await ready();
    expect(bar()).toBe(`${await lead("gnis:3062", 0)} | Flows into Sumas River | Upstream`);
    cleanup();
    const calls = mount("gnis:3062", await partOf("vedderUpper"));
    await ready();
    expect(bar()).toBe(`${await lead("gnis:3062", "top")} | Downstream | Upstream into Chilliwack River`);
    // the words wrap (two lines at most, then cut with an ellipsis) inside the half-width button at 390 px
    expect(stepText("up")).toEqual({ text: "Upstream into Chilliwack River", lines: 2, align: "center" });
    // (T1483) a step into another water asks first: nothing is handed on until Go
    fireEvent.click(screen.getByRole("button", { name: "Upstream into Chilliwack River" }));
    expect([screen.getByRole("dialog", { name: "Go to Chilliwack River?" }) !== null, calls]).toEqual([true, []]);
    fireEvent.click(screen.getByRole("button", { name: "Go to Chilliwack River" }));
    cleanup();
    const more = mount("gnis:8634", 0);
    await ready();
    expect(bar()).toBe(`${await lead("gnis:8634", 0)} | Downstream into Vedder River | Upstream`);
    fireEvent.click(screen.getByRole("button", { name: "Downstream into Vedder River" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Vedder River" }));
    // the map did not move inside the water: each is the caller's to open (through openWater, Map in front)
    expect([place(), [...calls, ...more]]).toEqual([
      await lead("gnis:8634", 0), ["cross gnis:8634 at 0", `cross gnis:3062 at ${await partOf("vedderUpper")}`]]);
  }, 30_000);

  it("(T517) ▲ from the Zymoetz's lake part steps onto the source part, a part of its own named by its own ends", async () => {
    const calls = mount("gnis:3137", await partOf("zymoetzLake"));
    await ready();
    expect(place()).toBe("From Bridge below McDonell Lake to McDonell Lake outlet");
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect([screen.queryByRole("dialog"), place(), calls]).toEqual([
      null, "From McDonell Lake to Source", [`part gnis:3137 ${await partOf("zymoetzSource")}`]]);
    expect((await said("zymoetzLake", 1)).partIx).toBe(await partOf("zymoetzSource"));   // the source part is the next entry up
  }, 30_000);

  it("opened by a tap: starts on the tapped section's part (the Regulations view's part)", async () => {
    const CNR_TO_GREENDALE = await sections.stream(354155148, 41391);
    mount("gnis:12227", null, CNR_TO_GREENDALE);   // (T289 r-ce76b4ed3624: -> 59247; T278 r-62e2f3a8c81e: same section, -> 59249) CNR Bridge -> Greendale (354155148:41391; T206, r-f6918815ca78; T185 r-ea426985a467: two cuts ahead, +2; T220 r-46be3c135e68: 59296 -> 59304; T222 r-445850b69ae1: -> 59305)
    await ready();
    // (T768) its place in the water is the group's (r-46e4355a7277 put a new part end, Skutz Falls, below it: 5 of 6)
    expect(bar()).toBe("From CNR Bridge (mile 70.2) to Greendale Trestle | Downstream | Upstream");
    expect(lit().highlight).toEqual([CNR_TO_GREENDALE]);   // the tapped section given to mount()
  }, 30_000);

  it("KLWA from the Main Body: the three closure areas; Show rules for another area names that water", async () => {
    const calls = mount("wbk:-20", 0);
    await ready();
    expect(bar()).toBe(`${await lead("wbk:-20", "top")} | Downstream | Highest part (off)`);
    expect(seen.props?.marks?.filter((m) => !m.a11y.startsWith("Mouth: "))).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    fireEvent.click(screen.getByRole("button", { name: "Show rules for this part" }));
    expect([bar(), calls]).toEqual([`${await lead(KLWA_ITEM, 1)} | Downstream | Upstream`,
                                    ["part wbk:-21 0", "regs wbk:-21 part 0"]]);
  }, 30_000);

  it("no release: no map of another place, and the bar says the parts are not available", async () => {
    mount("gnis:8634", null, null, false);
    await waitFor(() => expect(screen.getByTestId("water-map-status").textContent).toBe("The app cannot show the parts of this water"));
    expect([!!screen.queryByTestId("water-map-no-place"), screen.queryByTestId("water-map-retry")]).toEqual([true, null]);
  });

  // MUTATION (T2005, r82-lost-1): the map drawn with no place -> it stands where the app starts, under this water's name; no timer -> asked once only
  it("(T2005) one lost file: no map of another place, Try again, and it asks by itself; then the water's own map", async () => {
    let down = true;
    const weak = { ...loader, release: "weak-line", db: async (...a: Parameters<typeof loader.db>) => {
      if (down) throw Object.assign(new Error("https://data.example/geo-1.sqlite.gz: Failed to fetch"), { environment: true });
      return loader.db(...a);
    } } as typeof loader;
    render(<><Place /><WaterMapView loader={weak} item={"gnis:8634" as ItemId} part={1} tapSid={null} palette={LIGHT} map={MAP}
                         onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} /></>);
    await screen.findByTestId("water-map-retry", {}, { timeout: 20_000 });
    expect([screen.getByTestId("water-map-status").textContent, !!screen.queryByTestId("water-map-no-place"), screen.getByTestId("water-map-retry").textContent])
      .toEqual(["The app cannot show the parts of this water", true, "Try again"]);
    down = false;
    fireEvent.click(screen.getByTestId("water-map-retry"));
    await ready();
    expect([screen.queryByTestId("water-map-no-place"), screen.queryByTestId("water-map-retry"), !!seen.props?.fit]).toEqual([null, null, true]);
  }, 30_000);

  it("(T1483) the steps, then Show regulations: in that order, and Show regulations sits straight under the steps row at every part", async () => {
    mount("gnis:8634", 0);
    await ready();
    const order = (ids: string[]) => ids.map((id) => screen.getByTestId(id))
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)).map((e) => e.dataset.testid);
    expect(order(["water-map-regs", "water-map-step-down", "water-map-step-up"]))
      .toEqual(["water-map-step-down", "water-map-step-up", "water-map-regs"]);
    const under = () => screen.getByTestId("water-map-regs").previousElementSibling?.contains(screen.getByTestId("water-map-step-down"));
    expect(under()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect(under()).toBe(true);
  }, 30_000);

  it("(T1483) the bar is the same height and holds the same controls at every part: the steps stay put (the mouth part, the next one up, the top)", async () => {
    mount("gnis:8634", 0);
    await ready();
    const atMouth = barShape();
    // the name and where lines are gone from the bar: it is the parts row, the steps, Show regulations (and the report's foot)
    expect(atMouth.children).toEqual(expect.not.arrayContaining(["water-map-name", "water-map-where", "water-map-exit", "water-map-exit-slot", "water-map-whole"]));
    expect(atMouth.children).toEqual(expect.arrayContaining(["water-map-parts", "water-map-steps", "water-map-step-down", "water-map-step-up", "water-map-regs"]));
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect(barShape()).toEqual(atMouth);
    for (let k = 0; k < (await groupOf("gnis:8634")).parts.length - 2; k += 1) fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    expect(barShape()).toEqual(atMouth);
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    expect(barShape()).toEqual(atMouth);
  }, 30_000);

  it("(T1483) a step inside the water never opens the sheet; only a step that leaves for another water does", async () => {
    const calls = mount("gnis:8634", await partOf("chwUpper"));
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    fireEvent.click(screen.getByRole("button", { name: "Downstream" }));
    expect([screen.queryByTestId("water-map-leave"), screen.queryByRole("dialog"), calls.every((c) => c.startsWith("part "))]).toEqual([null, null, true]);
  }, 30_000);

  it("(T203, T369 D7) framed whole (the route's `whole`, a search result's frame): the camera frames the WHOLE water", async () => {
    render(<WaterMapView loader={loader} item={"gnis:8634" as ItemId} part={null} tapSid={null} palette={LIGHT} map={MAP} whole
                         onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />);
    await ready();
    expect([screen.queryByTestId("water-map-whole"), seen.props?.fit?.key]).toEqual([null, "gnis:8634:whole"]);
  }, 30_000);

  /*
   * (T345, T369, owner 2026-11-03) ONE LOAD PATH: the water map draws the same whatever way the frame was reached — a
   * reload of its URL, a search Open then a pick, a map tap (the frame holds `tapSid`), a ▼ step, a parts-list pick, and
   * the URL each of those leaves behind, reloaded. What is compared is everything the map is TOLD: the lit sections
   * (`selected`, `water`), the camera's key and box, the marks — and the bar. The frame is the one input (`useRoute`
   * here, as the Shell: every step is a route action), so a held ref, a stepped index or a tapped section cannot make one
   * way in draw what another does not. (What a phone and the web then drew from it: `@app/map`
   * the map's native/feature-state.test.ts and adapter-contract's mid-burst highlight.)
   */
  describe("(T345, T369) one load path: the same part by every way in draws the same", () => {
    // (T369) the fixture with its stream lines (`section_line`, which the committed fixture was cut before): a link's
    // PLACE is made and resolved in it, through the same functions the web's address bar and start use
    const lined = openRegsFixtureWithLines();
    const store = openRegsStore(lined);
    /** The tap's own resolver (`WaterSource.itemForSection`: the source's ITEM_FOR_SECTION, over this release's core). */
    const itemFor = { itemForSection: async (sid: SectionId) => {
      const r = await (await (await store).core()).get(
        "SELECT i.item_id FROM item_section s JOIN item i ON i.ord = s.ord WHERE s.sid = ? LIMIT 1", sid);
      return r ? (String(r.item_id) as ItemId) : null;
    } };
    /** A URL as the web opens it: parsed, then resolved in the release (`resolveStartLink`). */
    const places = store.then((st) => placeReads(st, lined));
    const opened = async (url: string): Promise<StartLink> => resolveStartLink(parseStartLink(url)!, await places, itemFor);
    const addressOf = async (r: Route) => linkSearch(await places, r);
    const routes: Route[] = [];
    function Harness({ init }: { init: Route }) {
      const [route, go] = useRoute(init);
      routes.push(route);
      const f = waterFrame(route);
      if (!f || f.item === null) return null;
      const item = f.item;
      return <><Place /><WaterMapView loader={lined} item={item} part={f.part} tapSid={f.tapSid} whole={f.whole}
                           palette={LIGHT} map={MAP} onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}}
                           onCross={() => {}} onPart={(i, p) => go(partAction(item, i, p))}
                           onWhole={() => go({ type: "whole" })} /></>;
    }
    const drawn = () => JSON.stringify({
      place: place(),
      highlight: lit().highlight, water: [...lit().water].sort((a, b) => Number(a) - Number(b)),
      fit: seen.props?.fit, marks: seen.props?.marks });
    const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));
    const open = (o: Parameters<typeof openWater>[0]) => reduce(HOME, openWater(o));
    /** (T369 D3) a TAP opens as the app's opener opens it: at the part the tapped section is in */
    const tap = async (item: ItemId, sid: number, view: "map" | "regs" | "conditions" = "map") =>
      open({ item, tapSid: sid as SectionId, view, ...(await partOfTap(await store, item, sid as SectionId)) });
    /**
     * What a frame's screens are drawn from: its water, part, view and ⤢, and its tap (T369 D5: the address
     * carries a tap as its place, `tap=1`, never a section id).
     */
    const drawnFrom = (r: Route) => {
      const f = waterFrame(r);
      return f && { item: f.item, part: f.part, view: f.view, whole: f.whole || undefined,
                    tapSid: f.tapSid };
    };
    /** Every URL a way in's routes made (the frame at every render): none may carry a section id (AGENTS rule 5). */
    const urls: string[] = [];
    /** Mount the frame, do `steps`: what is drawn — and the URL the route leaves, reloaded: what that draws. */
    async function wayIn(init: Route, steps: (() => void)[] = []): Promise<[string, string]> {
      routes.length = 0;
      render(<Harness init={init} />);
      await ready();
      for (const s of steps) { s(); await settle(); }
      await settle();
      const out = drawn(), live = routes.at(-1)!, url = await addressOf(live);
      urls.push(...await Promise.all(routes.map(addressOf)));
      cleanup(); seen.props = null;
      routes.length = 0;
      const link = await opened(url);
      // the reload's frame IS the live route's (one load path), and it says nothing (nothing was lost)
      expect({ url, frame: drawnFrom(link.route), notice: link.notice }).toEqual({ url, frame: drawnFrom(live), notice: null });
      render(<Harness init={link.route} />);
      await ready(); await settle();
      const again = drawn();
      urls.push(...await Promise.all(routes.map(addressOf)));
      cleanup(); seen.props = null;
      return [out, again];
    }
    const up = () => fireEvent.click(screen.getByTestId("water-map-step-up"));
    const down = () => fireEvent.click(screen.getByTestId("water-map-step-down"));
    const pick = (row: number) => () => {
      fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
      fireEvent.click(within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio")[row]!);
    };
    const C = "gnis:19986" as ItemId;

    it("the Coquitlam's Mary Hill → Lougheed part (part_ix 1, T517 river order): reload, search Open + pick, tap, ▼, list pick", async () => {
      const MARY_HILL = await sections.streams([[356364584, 312], [356364584, 6590]]);   // the part's two sections
      const ways: Record<string, [string, string]> = {
        // (T369) the part's own address — a place (its midpoint section's middle), never `part=1`
        reload: await wayIn((await opened(await addressOf(open({ item: C, part: 1, view: "map" })))).route),
        // (T747) a search Open frames the part its bar names at once: no pick needed
        "search Open": await wayIn(open({ item: C, view: "map", fromSearch: true })),
        "search Open, then the list": await wayIn(open({ item: C, view: "map", fromSearch: true }), [pick(0)]),
        "tap (356364584:312)": await wayIn(await tap(C, MARY_HILL[0]!)),
        "▼ from Lougheed → boundary": await wayIn(open({ item: C, part: 2, view: "map" }), [down]),
        "the list, from the top part": await wayIn(open({ item: C, part: 3, view: "map" }), [pick(0)]),
        "tap, ▲, the list's lowest (the owner's)": await wayIn(await tap(C, MARY_HILL[0]!), [up, pick(0)]),
      };
      const first = ways.reload![0];
            expect(JSON.parse(first)).toMatchObject({ place: await lead("gnis:19986", 0), highlight: MARY_HILL,
                                                fit: { key: "gnis:19986:1", bbox: withLabelRoom([-122.808104, 49.226226, -122.78, 49.269798], true) } });
      for (const [way, [drew, reloaded]] of Object.entries(ways)) expect({ way, drew, reloaded }).toEqual({ way, drew: first, reloaded: first });
      // the tapped frame OPENED at its part (T369 D3: no adopting); no URL ever held a section id
      const sids = new Set([...JSON.parse(first).highlight, ...JSON.parse(first).water].map(String));
      expect(urls.length).toBeGreaterThan(0);
      expect(urls.filter((u) => /(^|[?&])(sid|part)=/.test(u) || u.split(/[^0-9]+/).some((n) => sids.has(n)))).toEqual([]);
      expect([...new Set(urls)].filter((u) => u.includes("view=map") && !u.includes("blk="))).toEqual(
        // only a search Open's frame has no place before a pick (its part is the frame's, read as the Regulations view reads it)
        [`?regs=${C}&view=map`]);
      // the part's place: the Coquitlam's stream key, the middle of the part's run (T388 `part_line`: 312–7028 m; the
      // fixture re-cut on r-4230bc0c1dd5 carries it, the one before took the midpoint section's middle, 3451); the
      // other places are the frames the ways in started on (parts 2 and 3). A tap's is its part's too, said as a tap
      expect([...new Set(urls)].filter((u) => u.includes("blk=")).sort()).toEqual([
        `?regs=${C}&blk=356364584&m=11668&view=map`, `?regs=${C}&blk=356364584&m=3670&tap=1&view=map`,
        `?regs=${C}&blk=356364584&m=3670&view=map`,
        `?regs=${C}&blk=356364584&m=39450&view=map`]);
      // (T369 D7) the route's `whole` (a search result's frame): the frame says it, its address says it, and its reload draws it
      const [wholeDrew, wholeReloaded] = await wayIn(open({ item: C, part: 1, view: "map", whole: true }));
      expect([JSON.parse(wholeDrew).fit.key, wholeReloaded]).toEqual([`${C}:whole`, wholeDrew]);
    }, 60_000);

    it("(T369) an UNNAMED reach: its address is its place alone (no item, no section id); reloaded, the same reach", async () => {
      const { unnamed, lines } = regsFixtureLines();
      const [, blk, from, to] = lines.find(([h]) => h === unnamed)!;
      const m = Math.round((from + to) / 2);
      const out: unknown[] = [];
      for (const view of ["regs", "conditions"] as const) {
        const live = open({ item: null, tapSid: unnamed as SectionId, view });
        const url = await addressOf(live), link = await opened(url);
        out.push([url, drawnFrom(link.route), link.notice]);
        expect(drawnFrom(link.route)).toEqual(drawnFrom(live));
      }
      // the reach's stream key and its section's middle
      expect(out).toEqual([[`?blk=${blk}&m=${m}`, drawnFrom(open({ item: null, tapSid: unnamed as SectionId })), null],
                           [`?blk=${blk}&m=${m}&view=conditions`,
                            drawnFrom(open({ item: null, tapSid: unnamed as SectionId, view: "conditions" })), null]]);
      expect(String(unnamed).length > 0 && out.some((o) => String((o as string[])[0]).includes(String(unnamed)))).toBe(false);
    }, 30_000);

    it("(T369) a LAKE and a SPLIT LAKE's closure area: the item is the address (no place); its part and ⤢ reload the same", async () => {
      const TESLIN = "wbk:328961703" as ItemId, UPPER_WEST_ARM = "wbk:-21" as ItemId;
      const ways: Record<string, [string, string]> = {
        "Teslin Lake": await wayIn(open({ item: TESLIN, part: 0, view: "map" })),
        "Teslin Lake, whole": await wayIn(open({ item: TESLIN, view: "map", whole: true })),
        "Kootenay Lake — Upper West Arm": await wayIn(open({ item: UPPER_WEST_ARM, part: 0, view: "map" })),
        "the Main Body, ▼ to the Upper West Arm": await wayIn(open({ item: "wbk:-20" as ItemId, part: 0, view: "map" }), [down]),
      };
      for (const [way, [drew, reloaded]] of Object.entries(ways)) expect({ way, reloaded }).toEqual({ way, reloaded: drew });
      expect(JSON.parse(ways["the Main Body, ▼ to the Upper West Arm"]![0]).place).toBe(JSON.parse(ways["Kootenay Lake — Upper West Arm"]![0]).place);
      expect(await Promise.all([open({ item: TESLIN, part: 0, view: "map" }), open({ item: UPPER_WEST_ARM, part: 0 }),
                                open({ item: TESLIN, view: "map", whole: true })].map(addressOf)))
        .toEqual([`?regs=${TESLIN}&view=map`, `?regs=${UPPER_WEST_ARM}`, `?regs=${TESLIN}&view=map&whole=1`]);
      // the Regulations view of an area: the same frame back
      const regs = open({ item: UPPER_WEST_ARM, part: 0 });
      expect(drawnFrom((await opened(await addressOf(regs))).route)).toEqual(drawnFrom(regs));
    }, 60_000);

    it("(T517) the Zymoetz's source part above its lake part: ▲ into it and its URL reloaded draw the same", async () => {
      const Z = "gnis:3137" as ItemId;
      // the lake part is "McDonell Lake (3000 m downstream) → McDonell Lake outlet", by its ends; ▲ is the source part,
      // the highest: (T1140) the bar's line over its name is its water's, never a count
      const [stepped, reloaded] = await wayIn(open({ item: Z, part: await partOf("zymoetzLake"), view: "map" }), [up]);
      const source = await said("zymoetzSource");
      expect(source.where).toBe("Zymoetz River");
      expect(JSON.parse(stepped)).toMatchObject({ place: "From McDonell Lake to Source" });
      expect(reloaded).toEqual(stepped);
    }, 60_000);
  });
});

describe("(T508) a water's Map view held over the browse map is shown only once its map has drawn its part", () => {
  it("held while the part loads and while its map draws it; shown on the map's word, which it is never handed before " +
     "the part (a first draw of nothing does not count)", async () => {
    const { PaneReadyContext, usePaneHold } = await import("../shell/paneReveal");
    const handed: (MapProps["onDrawn"])[] = [];
    function Held({ open }: { open: boolean }) {
      // as the Shell: the hold derived from a browse → water change made over the map
      const pane = usePaneHold(open, true);
      return (
        <>
          <span data-testid="state">{!open ? "browse" : pane.holding ? "held" : "shown"}</span>
          {open && <PaneReadyContext.Provider value={pane.hold}>
            <WaterMapView loader={loader} item={"gnis:8634" as ItemId} part={1} tapSid={null} palette={LIGHT} map={MAP}
                          onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />
          </PaneReadyContext.Provider>}
        </>
      );
    }
    const r = render(<Held open={false} />);
    r.rerender(<Held open />);
    const state = () => screen.getByTestId("state").textContent;
    await waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });
    handed.push(seen.props?.onDrawn);
    expect(lit().highlight.length).toBeGreaterThan(0);
    expect(state()).toBe("held");                      // the bar is in; the map has not drawn the part
    expect(typeof handed[0]).toBe("function");
    await act(async () => { seen.props!.onDrawn!(); });
    expect(state()).toBe("shown");
  }, 30_000);

  it("the map is handed no `onDrawn` while the part is still loading", async () => {
    const { PaneReadyContext } = await import("../shell/paneReveal");
    const hold = { wait: () => () => {} };
    render(
      <PaneReadyContext.Provider value={hold}>
        <WaterMapView loader={loader} item={"gnis:8634" as ItemId} part={1} tapSid={null} palette={LIGHT} map={MAP}
                      onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />
      </PaneReadyContext.Provider>);
    // the first render of the view: no view model yet, nothing lit, no word to give
    expect(seen.props?.highlight ?? []).toEqual([]);
    expect(seen.props?.onDrawn).toBeUndefined();
    await waitFor(() => expect(seen.props?.onDrawn).toBeTypeOf("function"), { timeout: 20_000 });
    expect(lit().highlight.length).toBeGreaterThan(0);
  }, 30_000);
});
