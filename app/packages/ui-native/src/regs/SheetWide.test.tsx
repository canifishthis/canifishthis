/**
 * T45 — a regs sheet on a wide screen is a centred dialog sized to its content, not a phone-height bottom sheet stretched
 * across the window (owner: "on desktop the sheet spans the whole 1280 px window … capped?"). The layout class comes the
 * way the app gives it: the shell's width through `LayoutWidthContext` (no provider: a phone). Back and Escape close it
 * (G1: the one back; Escape reaches the Modal's onRequestClose, which is the back layer's close).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { dayRange, type RegsPage, type SheetKey, type SheetVM } from "@app/core";
import { BackLayerContext, LayoutWidthContext, type BackLayers } from "@app/ui";
import { Text } from "react-native";
import { SheetHost } from "./SheetHost";
import { Sheet } from "../Sheet";
import { DaySheet } from "./DaySheet";
import { LIGHT } from "../theme";
import vedder1010 from "./fixtures/vedder_1010.json";

afterEach(cleanup);

type Frozen = Omit<RegsPage, "sheet"> & { sheets: Record<string, SheetVM | null> };
const sheetPage = (f: unknown): RegsPage => { const p = f as Frozen; return { ...p, sheet: (k: SheetKey) => p.sheets[k] ?? null } as RegsPage; };
const VEDDER = sheetPage(vedder1010);

function host(width: number | null, open: SheetKey = "pos:pos", layers: BackLayers | null = null) {
  const onClose = vi.fn();
  const sheet = <SheetHost page={VEDDER} open={open} onOpen={() => {}} onClose={onClose} palette={LIGHT} />;
  const inner = width === null ? sheet : <LayoutWidthContext.Provider value={width}>{sheet}</LayoutWidthContext.Provider>;
  render(layers ? <BackLayerContext.Provider value={layers}>{inner}</BackLayerContext.Provider> : inner);
  shown();
  return { onClose };
}
/**
 * react-native-web's Modal turns active (role dialog, Escape heard) when its opening animation ends; jsdom runs no
 * animation, so the end is sent by hand to the Modal's animated box (the portal's first child, under document.body).
 */
function shown() {
  const modal = document.querySelector('[aria-modal="true"]');
  const portal = [...document.body.children].find((c) => modal && c.contains(modal));
  const box = portal?.firstElementChild;
  // React listens for the prefixed name where the DOM has no AnimationEvent (jsdom): send both
  if (box) act(() => { for (const t of ["animationend", "webkitAnimationEnd"]) box.dispatchEvent(new Event(t, { bubbles: true })); });
}
/** what the open sheet is drawn as: the bottom sheet (its grabber and drag) or the dialog, with its measure */
function shape() {
  const dialog = screen.queryByTestId("sheet-dialog");
  const s = dialog ? getComputedStyle(dialog) : null;
  return { dialog: !!dialog, maxWidth: s?.maxWidth ?? null, border: s?.borderTopWidth ?? null,
           title: screen.getByRole("heading").textContent, done: screen.getAllByLabelText("Done").length };
}

describe("T45 a sheet on a wide screen", () => {
  it("a phone (no width, 390, 899): the bottom sheet as before; a tablet (900, 1024): the dialog, 640 at most; a desktop (1280, 1440): the right-hand panel, 400 wide (T1607)", () => {
    const seen: Record<string, unknown> = {};
    for (const w of [null, 390, 899, 900, 1024, 1280, 1440]) { host(w); seen[String(w)] = shape(); cleanup(); }
    const sheet = { dialog: false, maxWidth: null, border: null, title: "Possession", done: 1 };
    const dialog = { dialog: true, maxWidth: "640px", border: "1.5px", title: "Possession", done: 1 };
    const panel = { ...dialog, maxWidth: "400px" };
    expect(seen).toEqual({ null: sheet, 390: sheet, 899: sheet, 900: dialog, 1024: dialog, 1280: panel, 1440: panel });
  });

  it("the dialog's words are the sheet's words, in order", () => {
    host(390, "src:r0");
    const phone = document.body.textContent;
    cleanup();
    host(1440, "src:r0");
    expect(document.body.textContent).toBe(phone);
  });

  it("Escape, Done and the scrim each close the dialog once", () => {
    const h = host(1440);
    act(() => { fireEvent.keyUp(document, { key: "Escape" }); });
    act(() => { screen.getByLabelText("Done").click(); screen.getByLabelText("Close").click(); });
    expect(h.onClose).toHaveBeenCalledTimes(3);
  });

  it("G1: the dialog is a back layer while open; the one back (the browser's, Escape) closes it, not the water", () => {
    const log: string[] = [];
    let close: (() => void) | null = null;
    const layers: BackLayers = { register: (c) => { log.push("register"); close = c; return () => { log.push("unregister"); }; },
      back: () => { log.push("back"); close?.(); return true; } };
    const h = host(1440, "pos:pos", layers);
    act(() => { fireEvent.keyUp(document, { key: "Escape" }); });
    // the host here keeps the key open (its onClose is a spy), so the layer registers again: still open afterwards
    expect([log, h.onClose.mock.calls.length]).toEqual([["register", "back", "unregister", "register"], 1]);
  });

  it("no drag on the dialog (a window has no bottom edge to pull it to): the grabber is the bottom sheet's alone", () => {
    host(390);
    const phoneBars = screen.getByTestId("sheet-handle").children.length;
    cleanup();
    host(1440);
    expect([phoneBars, screen.getByTestId("sheet-handle").children.length]).toEqual([2, 1]);
  });
});

/**
 * (T45 review) The dialog is the regs sheets' alone (SheetHost opts in). Every other Sheet — Layers, Spots, SpotDrop, the
 * Day sheet — changes what the map shows, so it stays a bottom sheet at every width: a centred dialog's scrim would cover
 * the middle of the map the control is recolouring (Sheet's header: "not a modal dialog").
 */
describe("T45 review: the map's sheets stay bottom sheets on a tablet, and are the right-hand panel on a desktop (T1607)", () => {
  const RANGE = dayRange(new Date(2026, 9, 22), null);
  // (T915) the Day sheet keeps the bottom sheet below the desktop class; at 1440 it is a popover (DaySheet.test.tsx)
  it("a plain Sheet (Layers / Spots / SpotDrop) and the Day sheet at 900, 1024: no dialog, the grabber is there; at 1440 Layers is the panel (no grabber: the title row alone) and the Day sheet the popover", () => {
    const seen: Record<string, [boolean, number | null][]> = {};
    for (const w of [900, 1024, 1440]) {
      const row: [boolean, number | null][] = [];
      render(<LayoutWidthContext.Provider value={w}>
        <Sheet open onClose={() => {}} title="Layers" palette={LIGHT}><Text>choices</Text></Sheet></LayoutWidthContext.Provider>);
      row.push([!!screen.queryByTestId("sheet-dialog"), screen.getByTestId("sheet-handle").children.length]);
      cleanup();
      render(<LayoutWidthContext.Provider value={w}>
        <DaySheet open onClose={() => {}} palette={LIGHT} day={null} onDay={() => {}} range={RANGE} now={new Date(2026, 9, 22)} anchor="regs-date" /></LayoutWidthContext.Provider>);
      row.push([!!screen.queryByTestId("sheet-dialog"), screen.queryByTestId("sheet-handle")?.children.length ?? null]);
      cleanup();
      seen[w] = row;
    }
    const bottom: [boolean, number | null][] = [[false, 2], [false, 2]];
    expect(seen).toEqual({ 900: bottom, 1024: bottom, 1440: [[true, 1], [false, null]] });
  });
});

/**
 * (T1613, owner 2026-12-16 "B: centred dialog") WHICH SHEETS ARE DIALOGS ON A DESKTOP: the fish sheets (the ones with
 * Identification | Sources tabs) only, 640 wide over the dimmed page; every other sheet (the rule sheets, Layers) is the
 * 400 px right panel (T1607); below the desktop class nothing changes (phone: bottom sheet; tablet: dialog).
 */
describe("T1613 the fish sheets are a centred dialog on a desktop; the other sheets keep the right panel", () => {
  const FISH = { key: "sp:whitefish", title: "Whitefish", sub: null, blocks: [],
    tabs: [{ open: "sp:whitefish", label: "Identification", on: false }, { open: "src:whitefish", label: "Sources", on: true }] } as unknown as SheetVM;
  const PAGE = sheetPage({ sheets: { "src:whitefish": FISH, "pos:pos": { key: "pos:pos", title: "Possession", sub: null, blocks: [] } } });
  const form = (width: number, key: SheetKey) => {
    render(<LayoutWidthContext.Provider value={width}><SheetHost page={PAGE} open={key} onOpen={() => {}} onClose={() => {}} palette={LIGHT} /></LayoutWidthContext.Provider>);
    shown();
    const d = screen.queryByTestId("sheet-dialog");
    const out = d ? { maxWidth: getComputedStyle(d).maxWidth, full: getComputedStyle(d).height === "100%" } : null;
    cleanup();
    return out;
  };
  it("1280 and 1440: a fish sheet 640 and not full height; a rule sheet and a plain Layers sheet 400, full height", () => {
    const seen: Record<string, unknown> = {};
    for (const w of [1280, 1440]) {
      seen[`fish ${w}`] = form(w, "src:whitefish" as SheetKey);
      seen[`rule ${w}`] = form(w, "pos:pos");
      render(<LayoutWidthContext.Provider value={w}><Sheet open onClose={() => {}} title="Layers" palette={LIGHT}><Text>x</Text></Sheet></LayoutWidthContext.Provider>);
      const d = screen.getByTestId("sheet-dialog");
      seen[`layers ${w}`] = { maxWidth: getComputedStyle(d).maxWidth, full: getComputedStyle(d).height === "100%" };
      cleanup();
    }
    const dialog = { maxWidth: "640px", full: false }, panel = { maxWidth: "400px", full: true };
    expect(seen).toEqual({ "fish 1280": dialog, "rule 1280": panel, "layers 1280": panel, "fish 1440": dialog, "rule 1440": panel, "layers 1440": panel });
  });
  it("below the desktop class a fish sheet is as before: the bottom sheet on a phone, the dialog on a tablet", () => {
    expect([form(390, "src:whitefish" as SheetKey), form(1024, "src:whitefish" as SheetKey)]).toEqual([null, { maxWidth: "640px", full: false }]);
  });
});
