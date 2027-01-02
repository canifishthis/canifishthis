/**
 * (T235 / T236) The legal surfaces: the regs page's foot (not legal advice + how current its sources are), the
 * first-run notice (once per device until accepted), and the licences list on Sources and licences.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Text } from "react-native";
import { FIRST_RUN_VERSION, LEGAL_WORDS, LICENCE_ROWS, licencesVM, type RegsPage } from "@app/core";
import { FirstRunNotice, useFirstRun, type FirstRunStore } from "./FirstRunNotice";
import { LicencesList } from "./menu/Licences";
import { RegsScreen } from "./regs/RegsScreen";
import vedder1010 from "./regs/fixtures/vedder_1010.json";
import { LIGHT } from "./theme";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./regs/testing/sources";

afterEach(cleanup);
const NOOP = { onSheet() {}, onBook() {} };
const memory = (v: string | null = null): FirstRunStore & { v: string | null } => {
  const s = { v, read: () => s.v, write: (t: string) => { s.v = t; } };
  return s;
};

describe("the regs page's foot (T236)", () => {
  it("says it is not legal advice, then how current the page's sources are", () => {
    const asOf = "Regulations as of Oct 27, 2026 · salmon rules checked 3h ago · in-season 1h ago";
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={vedder1010 as unknown as RegsPage} palette={LIGHT} actions={NOOP} onDate={() => {}}
                       licence={<Text>licence</Text>} asOf={asOf} />);
    expect(screen.getByTestId("regs-legal").textContent).toBe(LEGAL_WORDS.footer + asOf);
  });
  it("with no as-of line, the disclaimer alone", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={vedder1010 as unknown as RegsPage} palette={LIGHT} actions={NOOP} onDate={() => {}} />);
    expect(screen.getByTestId("regs-legal").textContent).toBe(LEGAL_WORDS.footer);
    expect(screen.queryByTestId("regs-as-of")).toBeNull();
  });
});

describe("the first-run notice (T236)", () => {
  it("opens on a device that has not accepted it; I understand stores the version and closes it", () => {
    const store = memory();
    const { result } = renderHook(() => useFirstRun(store));
    render(<FirstRunNotice state={result.current} palette={LIGHT} />);
    expect(screen.getByTestId("first-run-notice").textContent).toContain("not legal advice");
    act(() => { fireEvent.click(screen.getByText(LEGAL_WORDS.firstRun.accept)); });
    expect(store.v).toBe(FIRST_RUN_VERSION);
    expect(result.current.open).toBe(false);
  });
  it("(T257) three numbered points, I understand, and the way to Sources and licences", () => {
    const { result } = renderHook(() => useFirstRun(memory()));
    let sources = 0;
    render(<FirstRunNotice state={result.current} palette={LIGHT} onSources={() => { sources++; }} />);
    expect(["first-run-point-1", "first-run-point-2", "first-run-point-3"].map((id) => screen.getByTestId(id).textContent))
      .toEqual(LEGAL_WORDS.firstRun.points.map((p, i) => `${i + 1}${p.title}${p.body}`));
    fireEvent.click(screen.getByText(LEGAL_WORDS.firstRun.sources));
    expect(sources).toBe(1);
  });
  it("(T1152, owner 2027-01-01) on the website the notice links to the list of regions", () => {
    const { result } = renderHook(() => useFirstRun(memory()));
    render(<FirstRunNotice state={result.current} palette={LIGHT} />);
    const link = screen.getByTestId("first-run-regions");
    expect([link.tagName, link.getAttribute("href"), link.textContent]).toEqual(["A", "/regions", "Waters by region"]);
  });
  it("stays down once accepted, and with no store (a test, a screen alone)", () => {
    expect(renderHook(() => useFirstRun(memory(FIRST_RUN_VERSION))).result.current.open).toBe(false);
    expect(renderHook(() => useFirstRun(null)).result.current.open).toBe(false);
  });
  it("closed without accepting: down for this run, stored nothing", () => {
    const store = memory("disclaimer-0");
    const { result } = renderHook(() => useFirstRun(store));
    expect(result.current.open).toBe(true);
    act(() => result.current.close());
    expect([result.current.open, store.v]).toEqual([false, "disclaimer-0"]);
  });
});

describe("Sources and licences (T235)", () => {
  it("lists every dataset with its licence and the words it asks for", () => {
    render(<LicencesList vm={licencesVM()} palette={LIGHT} />);
    expect(screen.getAllByTestId(/^licence-(?!words-|files-|also-|detail-)/).map((e) => e.getAttribute("data-testid")))
      .toEqual(licencesVM().groups.flatMap((g) => g.rows.map((r) => `licence-${r.k}`)));   // (T1380) by publisher
    expect(screen.getAllByTestId(/^licence-(?!words-|files-|also-|detail-)/)).toHaveLength(LICENCE_ROWS.length);
    expect(screen.getByTestId("licence-words-osm").textContent).toBe("© OpenStreetMap contributors");
    expect(screen.queryByTestId("sources-odbl")).toBeNull();
    // (owner 2026-10-28) the ODbL rows link their files in the public repository
    const files = screen.getByTestId("licence-files-osm");
    expect(files.textContent).toContain("LICENSE-ODbL.md");
    expect(files.textContent).toContain("found_names.json");
    expect(screen.getByTestId("licence-files-osmland").textContent).toContain("fetch_data.py");
    expect(screen.queryByTestId("licence-files-fwa")).toBeNull();
    // (T1333) a row spanning a further licence shows it, linked, with its words unless the row's own words hold them
    expect(screen.getByTestId("licence-also-dfo").textContent).toBe("Licence: Open Government Licence – Canada ↗"
      + "Contains information licensed under the Open Government Licence – Canada.");
    expect(screen.getByTestId("licence-also-runs").textContent).toBe("Licence: Open Government Licence – Canada ↗");
    // (T1647) the parks and land row holds the federal map of the reserves
    expect(screen.getByTestId("licence-also-access").textContent).toBe("Licence: Open Government Licence – Canada ↗"
      + "Contains information licensed under the Open Government Licence – Canada.");
    // (T2172) the insect hatches stand on three licences: the sightings' own, and these two
    expect(screen.getAllByTestId("licence-also-hatches").map((e) => e.textContent)).toEqual(["Licence: Open Government Licence – Canada ↗", "Licence: Public domain (a work of the United States federal government) ↗"]);
    // (T2190) our own forecast and clarity: one row, its first licence and six more, each with its words
    expect(screen.getAllByTestId("licence-also-own_models")).toHaveLength(6);
    expect(screen.getAllByTestId(/^licence-also-/)).toHaveLength(12);   // (T2192) and one under the gauges' row
  });
});
