/**
 * T1397 (owner 2026-12-04, "A: a More setting") DEPTH IN METRES OR FEET, NEVER BOTH: the "Depth units" row on More > Settings > Display
 * (Metres | Feet), metres to begin with, kept on the device; a depth on the Facts view follows it.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DEPTH_UNIT_WORDS, setFailureSink, type DataInput } from "@app/core";
import { createDepthUnitSetting, DepthUnitRoot, LayoutWidthContext, useDepthUnit } from "@app/ui";
import { LIGHT } from "./theme";
import { MoreScreen } from "./menu/MoreScreen";

afterEach(cleanup);
const NOW = Date.now();
const DATA: DataInput = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
};
const mem = (v: string | null = null) => { const m = { v }; return { m, store: { read: () => m.v, write: (t: string) => { m.v = t; } } }; };

describe("(T1397) the Depth units setting", () => {
  it("an absent saved value reads as metres; a saved \"feet\" reads back as feet after a restart", () => {
    const { store } = mem();
    expect(createDepthUnitSetting(store).get()).toBe("metres");
    createDepthUnitSetting(store).set("feet");
    expect(createDepthUnitSetting(store).get()).toBe("feet");
    expect(createDepthUnitSetting(mem("garbage").store).get()).toBe("metres");
  });

  it("an unreadable store reads as metres and a refused write keeps the choice: both are reported, never silent (W46)", () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      expect(createDepthUnitSetting({ read: () => { throw new Error("unreadable"); }, write: () => {} }).get()).toBe("metres");
      const s = createDepthUnitSetting({ read: () => null, write: () => { throw new Error("refused"); } });
      s.set("feet");
      expect(s.get()).toBe("feet");
    } finally { undo(); }
    expect(got.map((e) => (e as Error).message)).toEqual(["unreadable", "refused"]);
  });

  it("More > Settings > Display holds the row, Metres chosen to begin with; Feet is one press, kept by the store", () => {
    const { m, store } = mem();
    const setting = createDepthUnitSetting(store);
    function Seen() { return <span data-testid="seen">{useDepthUnit()}</span>; }
    render(
      <LayoutWidthContext.Provider value={null}>
        <DepthUnitRoot setting={setting}>
          <Seen />
          <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
        </DepthUnitRoot>
      </LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    const row = screen.getByTestId("display-depth-unit");
    expect(screen.getByTestId("display-palette").contains(row)).toBe(true);
    expect(row.textContent).toBe(`${DEPTH_UNIT_WORDS.label}${DEPTH_UNIT_WORDS.hint}MetresFeet`);
    const radio = (name: string) => screen.getByRole("radio", { name: `${DEPTH_UNIT_WORDS.label}: ${name}` });
    expect([radio("Metres").getAttribute("aria-checked"), radio("Feet").getAttribute("aria-checked")]).toEqual(["true", "false"]);
    act(() => { fireEvent.click(radio("Feet")); });
    expect([radio("Metres").getAttribute("aria-checked"), radio("Feet").getAttribute("aria-checked"), m.v, screen.getByTestId("seen").textContent])
      .toEqual(["false", "true", "feet", "feet"]);
    act(() => { fireEvent.click(radio("Metres")); });
    expect([m.v, screen.getByTestId("seen").textContent]).toEqual(["metres", "metres"]);
  });

  it("no setting kept (a screen mounted alone): no row, and depths are metres", () => {
    function Seen() { return <span data-testid="seen">{useDepthUnit()}</span>; }
    render(<LayoutWidthContext.Provider value={null}><Seen />
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} /></LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    expect([screen.queryByTestId("display-depth-unit"), screen.getByTestId("seen").textContent]).toEqual([null, "metres"]);
  });
});
