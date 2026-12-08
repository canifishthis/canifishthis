/**
 * T1458 (owner 2026-12-08, "B: its own step") ONE UNITS CHOICE: "Choose your units" as the first-run sheet's second step
 * (after "I understand"; Metric already chosen; Continue), and the "Units" row on More > Settings > Display (Metric |
 * Imperial), which replaced T1397's "Depth units". Kept on the device; an older stored "feet" reads as Imperial; every
 * depth follows it (`useDepthUnit`).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { FIRST_RUN_VERSION, LEGAL_WORDS, setFailureSink, UNITS_WORDS, type DataInput } from "@app/core";
import { createUnitsSetting, UnitsRoot, LayoutWidthContext, useDepthUnit, useUnits, type UnitsSetting } from "@app/ui";
import { LIGHT } from "./theme";
import { MoreScreen } from "./menu/MoreScreen";
import { FirstRunNotice, useFirstRun, type FirstRunStore } from "./FirstRunNotice";

afterEach(cleanup);
const NOW = Date.now();
const DATA: DataInput = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
};
const mem = (v: string | null = null) => { const m = { v }; return { m, store: { read: () => m.v, write: (t: string) => { m.v = t; } } }; };
const radio = (name: string) => screen.getByRole("radio", { name: `${UNITS_WORDS.label}: ${name}` });
const checked = () => [radio(UNITS_WORDS.choices.metric), radio(UNITS_WORDS.choices.imperial)].map((r) => r.getAttribute("aria-checked"));
function Seen() { return <span data-testid="seen">{`${useUnits()} ${useDepthUnit()}`}</span>; }

describe("(T1458) the stored choice", () => {
  it("absent reads Metric; Imperial is kept across a restart; T1397's \"feet\" is Imperial, \"metres\" Metric", () => {
    const { store } = mem();
    expect(createUnitsSetting(store).get()).toBe("metric");
    createUnitsSetting(store).set("imperial");
    expect(createUnitsSetting(store).get()).toBe("imperial");
    expect([createUnitsSetting(mem("garbage").store).get(), createUnitsSetting(mem("feet").store).get(),
            createUnitsSetting(mem("metres").store).get()]).toEqual(["metric", "imperial", "metric"]);
  });

  it("an unreadable store reads as Metric and a refused write keeps the choice: both are reported, never silent (W46)", () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      expect(createUnitsSetting({ read: () => { throw new Error("unreadable"); }, write: () => {} }).get()).toBe("metric");
      const s = createUnitsSetting({ read: () => null, write: () => { throw new Error("refused"); } });
      s.set("imperial");
      expect(s.get()).toBe("imperial");
    } finally { undo(); }
    expect(got.map((e) => (e as Error).message)).toEqual(["unreadable", "refused"]);
  });
});

describe("(T1458) More > Settings > Display: one Units row", () => {
  it("replaces Depth units; Metric chosen to begin with; Imperial is one press, kept by the store, and depths follow", () => {
    const { m, store } = mem();
    render(
      <LayoutWidthContext.Provider value={null}>
        <UnitsRoot setting={createUnitsSetting(store)}>
          <Seen />
          <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
        </UnitsRoot>
      </LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    const row = screen.getByTestId("display-units");
    expect(screen.getByTestId("display-palette").contains(row)).toBe(true);
    expect(screen.queryByTestId("display-depth-unit")).toBeNull();
    expect(row.textContent).toBe(`${UNITS_WORDS.label}${UNITS_WORDS.hint}${UNITS_WORDS.choices.metric}${UNITS_WORDS.choices.imperial}`);
    expect(checked()).toEqual(["true", "false"]);
    act(() => { fireEvent.click(radio(UNITS_WORDS.choices.imperial)); });
    expect([...checked(), m.v, screen.getByTestId("seen").textContent]).toEqual(["false", "true", "imperial", "imperial feet"]);
    act(() => { fireEvent.click(radio(UNITS_WORDS.choices.metric)); });
    expect([m.v, screen.getByTestId("seen").textContent]).toEqual(["metric", "metric metres"]);
  });

  it("no setting kept (a screen mounted alone): no row, and everything is Metric", () => {
    render(<LayoutWidthContext.Provider value={null}><Seen />
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} /></LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("menu-item-settings"));
    expect([screen.queryByTestId("display-units"), screen.getByTestId("seen").textContent]).toEqual([null, "metric metres"]);
  });
});

describe("(T1458) first open: \"Choose your units\" after \"I understand\"", () => {
  const memory = (v: string | null = null): FirstRunStore & { v: string | null } => {
    const s = { v, read: () => s.v, write: (t: string) => { s.v = t; } };
    return s;
  };
  function Notice({ store }: { store: FirstRunStore }) {
    const state = useFirstRun(store);
    return <><FirstRunNotice state={state} palette={LIGHT} /><span data-testid="open">{String(state.open)}</span></>;
  }
  function App({ store, setting, children }: { store: FirstRunStore; setting: UnitsSetting | null; children?: ReactNode }) {
    return <UnitsRoot setting={setting}><Notice store={store} />{children}</UnitsRoot>;
  }

  it("I understand opens step 2, Metric already chosen; Imperial then Continue keeps Imperial and closes the sheet", () => {
    const store = memory(), units = mem();
    render(<App store={store} setting={createUnitsSetting(units.store)}><Seen /></App>);
    act(() => { fireEvent.click(screen.getByText(LEGAL_WORDS.firstRun.accept)); });
    expect(store.v).toBe(FIRST_RUN_VERSION);
    expect(screen.getByTestId("first-run-units").textContent).toBe(`${UNITS_WORDS.step.lead}${UNITS_WORDS.step.later}`
      + `${UNITS_WORDS.choices.metric}${UNITS_WORDS.choices.imperial}${UNITS_WORDS.step.done}`);
    expect(screen.getByText(UNITS_WORDS.step.title)).toBeTruthy();
    expect([...checked(), screen.getByTestId("open").textContent]).toEqual(["true", "false", "true"]);
    act(() => { fireEvent.click(radio(UNITS_WORDS.choices.imperial)); });
    act(() => { fireEvent.click(screen.getByTestId("first-run-units-done")); });
    expect([screen.getByTestId("open").textContent, units.m.v, screen.getByTestId("seen").textContent])
      .toEqual(["false", "imperial", "imperial feet"]);
  });

  it("Continue with nothing changed: Metric, the sheet down, the notice accepted", () => {
    const store = memory(), units = mem();
    render(<App store={store} setting={createUnitsSetting(units.store)}><Seen /></App>);
    act(() => { fireEvent.click(screen.getByText(LEGAL_WORDS.firstRun.accept)); });
    act(() => { fireEvent.click(screen.getByTestId("first-run-units-done")); });
    expect([screen.getByTestId("open").textContent, store.v, units.m.v, screen.getByTestId("seen").textContent])
      .toEqual(["false", FIRST_RUN_VERSION, null, "metric metres"]);
  });

  it("no units choice kept (a screen alone): I understand closes the sheet, as before", () => {
    render(<App store={memory()} setting={null} />);
    act(() => { fireEvent.click(screen.getByText(LEGAL_WORDS.firstRun.accept)); });
    expect([screen.getByTestId("open").textContent, screen.queryByTestId("first-run-units")]).toEqual(["false", null]);
  });
});
