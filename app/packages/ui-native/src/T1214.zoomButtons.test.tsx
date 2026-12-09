/**
 * T1214 (owner 2026-11-27: option 1) the "Zoom buttons" switch, More > Settings > Display: off by default; on, a phone-wide
 * map draws + / − (44 px) at the top of its rail, each asking the map to step one level; kept on the device.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Platform, PixelRatio } from "react-native";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setFailureSink, ZOOM_BUTTONS_WORDS, type DataInput } from "@app/core";
import { createZoomButtonsSetting, LayoutWidthContext, ZoomButtonsRoot } from "@app/ui";
import { LIGHT } from "./theme";
import { MapRail } from "./MapRail";
import { MoreScreen } from "./menu/MoreScreen";

const asked: number[] = [];
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), requestMapZoom: (d: number) => { asked.push(d); return Promise.resolve(); } }));
const OS = Platform.OS;
afterEach(() => { cleanup(); vi.restoreAllMocks(); (Platform as { OS: string }).OS = OS; });
const NOW = Date.now();
const DATA: DataInput = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
};
const mem = (v: string | null = null) => { const m = { v }; return { m, store: { read: () => m.v, write: (t: string) => { m.v = t; } } }; };
const rail = (width: number, setting: ReturnType<typeof createZoomButtonsSetting> | null) => (
  <LayoutWidthContext.Provider value={width}>
    <ZoomButtonsRoot setting={setting}><MapRail palette={LIGHT} onLayers={() => {}} /></ZoomButtonsRoot>
  </LayoutWidthContext.Provider>
);

describe("the Zoom buttons switch", () => {
  it("is off by default: a phone's rail has no + / −", () => {
    render(rail(390, createZoomButtonsSetting(mem().store)));
    expect(screen.queryByTestId("map-rail-zoom")).toBeNull();
    expect(screen.getByRole("button", { name: /Choose layers/ })).toBeTruthy();
  });

  it("on: + / − stand at the top of the phone rail, 44 px, named aloud, one level a press; wide windows draw none of ours", async () => {
    const setting = createZoomButtonsSetting(mem("on").store);
    render(rail(390, setting));
    const col = screen.getByTestId("map-rail-column");
    expect(col.firstElementChild).toBe(screen.getByTestId("map-rail-zoom"));
    const plus = screen.getByRole("button", { name: ZOOM_BUTTONS_WORDS.zoomIn }), minus = screen.getByRole("button", { name: ZOOM_BUTTONS_WORDS.zoomOut });
    expect([plus, minus].map((b) => [b.style.width, b.style.height])).toEqual([["44px", "44px"], ["44px", "44px"]]);
    // a press asks for one level; where it is pressed is measured from the rail (jsdom has no window position: the ask goes once measured)
    asked.length = 0;
    fireEvent.click(plus); fireEvent.click(minus);
    await waitFor(() => expect(asked).toEqual([1, -1]));
    cleanup();
    render(rail(1200, setting));
    expect(screen.queryByTestId("map-rail-zoom")).toBeNull();
  });

  it("(T1292) a phone app on a tablet-wide window draws no MapLibre stack, so the switch holds there too", () => {
    vi.spyOn(Platform, "select").mockImplementation(((o: Record<string, unknown>) => ("android" in o ? o.android : o.default)) as typeof Platform.select);
    render(rail(1200, createZoomButtonsSetting(mem("on").store)));
    expect(screen.getByTestId("map-rail-zoom")).toBeTruthy();
  });

  it("with no setting kept (a screen mounted alone) nothing is drawn", () => {
    render(rail(390, null));
    expect(screen.queryByTestId("map-rail-zoom")).toBeNull();
  });

  it("More > Settings > Display holds the switch, off to begin with; a press turns it on and the store keeps it; a reload reads it back", () => {
    const { m, store } = mem();
    const setting = createZoomButtonsSetting(store);
    const more = (s: typeof setting) => (
      <LayoutWidthContext.Provider value={null}>
        <ZoomButtonsRoot setting={s}>
          <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
        </ZoomButtonsRoot>
      </LayoutWidthContext.Provider>
    );
    render(more(setting));
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    let sw = screen.getByRole("switch", { name: ZOOM_BUTTONS_WORDS.label });
    expect([sw.getAttribute("aria-checked"), sw.textContent]).toEqual(["false", `${ZOOM_BUTTONS_WORDS.label}Off`]);
    expect(screen.getByTestId("display-palette").contains(screen.getByTestId("display-zoom"))).toBe(true);
    act(() => { fireEvent.click(sw); });
    sw = screen.getByRole("switch", { name: ZOOM_BUTTONS_WORDS.label });
    expect([sw.getAttribute("aria-checked"), setting.get(), m.v]).toEqual(["true", true, "on"]);
    // a reload: a new setting over the same store
    expect(createZoomButtonsSetting(store).get()).toBe(true);
    act(() => { fireEvent.click(sw); });
    expect([m.v, createZoomButtonsSetting(store).get()]).toEqual(["off", false]);
  });

  it("a store that cannot be read or written is reported, not hidden", () => {
    const said: unknown[] = [];
    const undo = setFailureSink((e) => said.push(e));
    const broken = { read: () => { throw new Error("no disk"); }, write: () => { throw new Error("full"); } };
    const s = createZoomButtonsSetting(broken);
    s.set(true);
    s.reportLoadFailure();
    expect(said.map((e) => (e as Error).message)).toEqual(["full", "no disk"]);
    expect(s.get()).toBe(true);
    undo();
  });

  it("a read that failed BEFORE the app's failure sink existed is still said, once the root mounts (the app builds the setting at module scope)", () => {
    const broken = { read: () => { throw new Error("no disk"); }, write: () => {} };
    const s = createZoomButtonsSetting(broken);          // no sink installed: nothing to hear it yet
    const said: unknown[] = [];
    const undo = setFailureSink((e) => said.push(e));     // the crash reporter installs it afterwards, as App.tsx does
    expect(said).toEqual([]);
    const r = render(<ZoomButtonsRoot setting={s}><span /></ZoomButtonsRoot>);
    expect(said.map((e) => (e as Error).message)).toEqual(["no disk"]);
    r.rerender(<ZoomButtonsRoot setting={s}><span /></ZoomButtonsRoot>);
    expect(said).toHaveLength(1);                          // once
    undo();
  });
});

describe.each(["web", "android"] as const)("the Zoom buttons at text size 1.3, 320 and 412 wide (%s build)", (os) => {
  it("stay 44 px, the glyphs and the switch's words are not clipped, and the rail still holds Locate / Layers beneath", () => {
    (Platform as { OS: string }).OS = os;
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(1.3);
    for (const w of [320, 412]) {
      render(rail(w, createZoomButtonsSetting(mem("on").store)));
      const col = screen.getByTestId("map-rail-column");
      for (const name of [ZOOM_BUTTONS_WORDS.zoomIn, ZOOM_BUTTONS_WORDS.zoomOut]) {
        const b = screen.getByRole("button", { name });
        expect([w, b.style.width, b.style.height, b.getAttribute("data-hitslop")]).toEqual([w, "44px", "44px", expect.stringContaining("44")]);
      }
      // the glyph is whole: no line clamp, no ellipsis, inside a 44 px cell with room to spare at 1.3 (22 px x 1.3 < 44)
      const glyphs = Array.from(screen.getByTestId("map-rail-zoom").querySelectorAll("[aria-hidden=true]")) as HTMLElement[];
      expect(glyphs.map((g) => [g.textContent, g.style.textOverflow, g.style.webkitLineClamp ?? ""])).toEqual([["+", "", ""], ["\u2212", "", ""]]);
      expect(col.firstElementChild).toBe(screen.getByTestId("map-rail-zoom"));
      expect(screen.getByRole("button", { name: /Choose layers/ })).toBeTruthy();
      cleanup();
    }
  });

  it("the Display row's words wrap whole: no clamp on the label or the hint, a 44 px switch", () => {
    (Platform as { OS: string }).OS = os;
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(1.3);
    const setting = createZoomButtonsSetting(mem().store);
    render(
      <LayoutWidthContext.Provider value={null}>
        <ZoomButtonsRoot setting={setting}>
          <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
        </ZoomButtonsRoot>
      </LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    const row = screen.getByTestId("display-zoom");
    const sw = screen.getByRole("switch", { name: ZOOM_BUTTONS_WORDS.label });
    expect([sw.style.minHeight, row.textContent]).toEqual(["44px", `${ZOOM_BUTTONS_WORDS.label}Off${ZOOM_BUTTONS_WORDS.hint}`]);
    expect(Array.from(row.querySelectorAll("*")).some((e) => (e as HTMLElement).style.overflow === "hidden" || (e as HTMLElement).style.textOverflow === "ellipsis")).toBe(false);
  });
});
