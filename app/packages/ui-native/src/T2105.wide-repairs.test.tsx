/** (T2105, owner 2026-12-28 "Yes, all") The small repairs of the website in a wide window. */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ZOOM_BUTTONS_WORDS } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext, NO_PICK, ZoomButtonsRoot, type SearchSession } from "@app/ui";
import { SettingsPage } from "./menu/SettingsPage";
import { RunSpeciesChips } from "./RunsControls";
import { SearchSheet } from "./SearchSheet";
import { AreaWidthContext, SIDE_PANEL, SidePanelContext } from "./sidePanel";
import { MapKeyChip } from "./shell/MapKey";
import { LIGHT } from "./theme";

afterEach(cleanup);
const at = (width: number, what: React.ReactNode, panel = false) => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: panel ? 390 : 1000 });
  window.dispatchEvent(new Event("resize"));
  render(<LayoutWidthContext.Provider value={width}><SidePanelContext.Provider value={panel}><AreaWidthContext.Provider value={panel ? SIDE_PANEL : null}>
    {what}</AreaWidthContext.Provider></SidePanelContext.Provider></LayoutWidthContext.Provider>);
};

it("the search list beside the map has no handle and no count of all waters; a phone's keeps both", () => {
  const seen = [1280, 820, 390].map((w) => {
    at(w, <SearchSheet open top={60} palette={LIGHT} session={{ size: "full", busy: false, text: "", hits: [] } as unknown as SearchSession} pick={NO_PICK}
                       onAct={() => {}} onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={makeFixtureSource()} total={19820} />);
    const got = [screen.queryByTestId("search-sheet-handle") !== null, screen.queryByText(/19,820/) !== null, screen.queryByTestId("search-panel-close") !== null];
    cleanup();
    return got;
  });
  expect(seen).toEqual([[false, false, true], [false, false, true], [true, true, false]]);
});

it("the fish buttons go on to a second line on an upright tablet and in the panel of a phone held sideways; an upright phone keeps its row", () => {
  const chips = <RunSpeciesChips species={[{ name: "Coho" }] as never} chosen={[]} onToggle={() => {}} palette={LIGHT} />;
  const wraps = ([w, panel]: readonly [number, boolean]) => {
    at(w, chips, panel);
    const got = [...document.querySelectorAll<HTMLElement>("div")].some((e) => e.style.flexWrap === "wrap");
    cleanup();
    return got;
  };
  expect(([[820, false], [844, true], [390, false]] as const).map(wraps)).toEqual([true, true, false]);
});

it("the Key button keeps its word in the panel of a phone held sideways", () => {
  at(844, <MapKeyChip palette={LIGHT} open={false} onToggle={() => {}} />, true);
  expect(screen.getByTestId("map-key-name").textContent).toBe("Key");
});

it("the Zoom buttons switch is not offered where the buttons always are", () => {
  const shown = [1280, 900, 390].map((w) => {
    at(w, <ZoomButtonsRoot setting={{ get: () => false, set: () => {}, subscribe: () => () => {}, reportLoadFailure: () => {} }}>
      <SettingsPage open onBack={() => {}} palette={LIGHT} theme="light" onTheme={() => {}} /></ZoomButtonsRoot>);
    const got = screen.queryAllByText(ZOOM_BUTTONS_WORDS.label).length > 0;
    cleanup();
    return got;
  });
  expect(shown).toEqual([false, false, true]);
});
