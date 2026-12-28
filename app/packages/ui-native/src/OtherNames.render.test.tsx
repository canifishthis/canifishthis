/**
 * (T1923) "Also called Jones Lake" beside a water's name, and the list a tap opens. The heights are the browser's: jsdom lays
 * nothing out, so here the words always stand; which look fits is core's (`alsoLook`), and its sizes were tried in a browser.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { OtherName } from "@app/core";

const opened: string[] = [];
vi.mock("./openLink", () => ({ openLink: async (url: string) => { opened.push(url); } }));

import { OtherNamesContext } from "./otherNamesContext";
import { MapNameChip } from "./info/MapNameChip";
import { WaterTitle } from "./WaterFrame";
import { LIGHT } from "./theme";

afterEach(() => { cleanup(); opened.length = 0; });

const CHART = "https://a100.gov.bc.ca/pub/fidq/downloadBathymetricMap.do?filename=99999901.pdf";
const SURVEY = "https://a100.gov.bc.ca/pub/acat/documents/r1/pretend.pdf";
const NAMES: readonly OtherName[] = [{ name: "Jones Lake", sources: ["regulation", "stocking"], chart: null, survey: null },
                                     { name: "Pretend Lake", sources: ["lake_survey", "bathymetry"], chart: CHART, survey: SURVEY }];
const title = (name: string | null, names: readonly OtherName[]) => (
  <OtherNamesContext.Provider value={names}><WaterTitle name={name} palette={LIGHT} /></OtherNamesContext.Provider>);

// MUTATION (run 2026-12-25): the context read replaced by [] -> the first and second fail; `&& name` dropped in `WaterTitle` -> the third fails
describe("(T1923) a water's other names beside its name", () => {
  it("says the first one; a water with none has its name alone", () => {
    const r = render(title("Wahleach Lake", NAMES));
    expect(screen.getByTestId("water-title").textContent).toBe("Wahleach LakeAlso called Jones Lake");
    expect(screen.getByTestId("other-names-open").getAttribute("aria-label")).toBe("Also called Jones Lake. Open the list of other names");
    r.rerender(title("Wahleach Lake", []));
    expect(screen.getByTestId("water-title").textContent).toBe("Wahleach Lake");
  });
  it("a tap lists every name, where it is written, and opens B.C.'s lake survey and chart", () => {
    render(title("Wahleach Lake", NAMES));
    fireEvent.click(screen.getByTestId("other-names-open"));
    expect(screen.getByText("Other names of Wahleach Lake")).toBeTruthy();
    expect(screen.getByTestId("other-names").textContent).toBe("Jones LakeIn the B.C. Synopsis and in the fish stocking records"
      + "Pretend LakeIn the B.C. lake survey and on the B.C. government’s depth chartOpen the lake survey (PDF)Open the depth chart (PDF)");
    fireEvent.click(screen.getByTestId("other-name-survey"));
    fireEvent.click(screen.getByTestId("other-name-chart"));
    expect(opened).toEqual([SURVEY, CHART]);
  });
  it("nothing beside a name that is not read yet", () => {
    render(title(null, NAMES));
    expect(screen.getByTestId("water-title").textContent).toBe("");
  });
  it("on the Facts map, where the name is a chip on the map: the same words and the same list", () => {
    render(<OtherNamesContext.Provider value={NAMES}><MapNameChip name="Wahleach Lake" palette={LIGHT} testID="chip" room={36} /></OtherNamesContext.Provider>);
    expect(screen.getByTestId("chip").textContent).toBe("Wahleach LakeAlso called Jones Lake");
    fireEvent.click(screen.getByTestId("other-names-open"));
    expect(screen.getByText("Other names of Wahleach Lake")).toBeTruthy();
  });
});
