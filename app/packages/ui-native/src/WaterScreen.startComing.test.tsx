/**
 * (T1049 cold start) The water screen tells the Regulations page that its salmon card is still COMING (`coming`): on the
 * 0.9.0 device pass the card waited on its feed and landed ~200 dp above the sections after a start link's follow had
 * stopped, so Gear and Licence were left short. While the card is on its way the page's start keeps following; once it is
 * in (or said as failed), it may settle.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { INSEASON_LINKS_FORMAT, type SalmonFacts } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import { LIGHT } from "./theme";
import { InSeasonContext } from "@app/ui";
import type { RegsScreenProps } from "./regs/RegsScreen";

const coming: boolean[] = [];
vi.mock("./regs/RegsScreen", async (orig) => {
  const m = await orig<typeof import("./regs/RegsScreen")>();
  return { ...m, RegsScreen: (p: RegsScreenProps) => { coming.push(!!p.coming); return m.RegsScreen(p); } };
});
const { WaterScreen } = await import("./WaterScreen");

afterEach(() => { cleanup(); coming.length = 0; });
const LOADED = { timeout: 20_000 } as const;

/** Every water unlisted by DFO: the salmon files are in (T1747: the page waits for their closures), the card still waits for its gear file. */
const FACTS = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: {}, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }],
  chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;

/** The fixture release as one that ships salmon (its manifest names the file), the card's gear read as given. */
function withSalmon(method: () => Promise<null>): ReleaseLoader {
  const live = openRegsFixture();
  return Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
    manifest: { ...live.manifest, files: { ...live.manifest.files, salmon: { url: "salmon.bin.gz" } } },
    salmon: async () => FACTS, method, access: async () => null,
  });
}

describe("<WaterScreen> (T1049 cold start) the page is told its salmon card is still coming", () => {
  it("coming while the card waits on a file; not once it has landed (here: failed, said in its place)", async () => {
    let land: (e: Error) => void = () => {};
    const method = () => new Promise<null>((_, no) => { land = no; });
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} glance
                        loader={withSalmon(method)} day={new Date(2026, 9, 10, 12)} part={0} />);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), LOADED);
    const whileWaiting = coming.at(-1);
    land(new Error("method: damaged"));
    await waitFor(() => expect(coming.at(-1)).toBe(false), LOADED);
    expect({ whileWaiting, pending: !!screen.queryByTestId("salmon-pending") }).toEqual({ whileWaiting: true, pending: true });
  }, 30_000);

  it("(T1049 review) the in-season feed's first answer not in yet: coming (its notices are drawn first on the page); in: not", async () => {
    const base = { matched: [], unmatched: [], ended: [], data: null, release: null };
    const tree = (pending: boolean) => (
      <InSeasonContext.Provider value={{ ...base, pending }}>
        <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={0} />
      </InSeasonContext.Provider>);
    const r = render(tree(true));
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), LOADED);
    const whileWaiting = coming.at(-1);
    r.rerender(tree(false));
    await waitFor(() => expect(coming.at(-1)).toBe(false), LOADED);
    expect(whileWaiting).toBe(true);
  }, 30_000);

  it("(T1658) in-season changes whose links did not come: the page says it may miss one; with the links it says nothing", async () => {
    const feed = { format: "inseason-feed/1" as const, fetchedAt: "2026-10-09T12:00:00Z", source: "https://www2.gov.bc.ca/x", removed: [],
                   rows: [{ id: "is-a", region: "4", water: "W", effective: "", from: null, to: null, change: "No fishing" }] };
    const tree = (links: { format: string; notices: {} } | null) => (
      <InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], release: null, data: { feed, links } as never }}>
        <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={0} />
      </InSeasonContext.Provider>);
    const r = render(tree(null));
    await waitFor(() => expect(screen.getByTestId("inseason-missing").textContent).toBe(
      "⚠In-season changes did not loadThis page may miss a change or a closure. The app will try again soon.SourceB.C. in-season changes ↗"), LOADED);
    r.rerender(tree({ format: INSEASON_LINKS_FORMAT, notices: {} }));
    await waitFor(() => expect(screen.queryByTestId("inseason-missing")).toBeNull(), LOADED);
  }, 30_000);

  it("(T1960) no in-season changes on this device: the page says they are still loading, then that they did not load", async () => {
    const tree = (pending: boolean) => (
      <InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], release: null, data: null, pending }}>
        <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={0} />
      </InSeasonContext.Provider>);
    const r = render(tree(true));
    await waitFor(() => expect(screen.getByTestId("inseason-pending").textContent).toBe(
      "The app is still loading in-season changes (slow connection)"), LOADED);
    expect(screen.queryByTestId("inseason-missing")).toBeNull();
    r.rerender(tree(false));
    await waitFor(() => expect(screen.getByTestId("inseason-missing").textContent).toBe(
      "⚠In-season changes did not loadThis page may miss a change or a closure. The app will try again soon.SourceB.C. in-season changes ↗"), LOADED);
    expect(screen.queryByTestId("inseason-pending")).toBeNull();
  }, 30_000);

  it("a release that ships no salmon: never coming", async () => {
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={0} />);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), LOADED);
    expect(coming.includes(true)).toBe(false);
  }, 30_000);
});
