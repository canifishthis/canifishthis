/**
 * (T2095, owner 2026-12-28, picture B "one box for both") THE SAVED IN-SEASON CHANGES ARE OLD: the page says so above its answer, with the day
 * they were last read; with DFO's closures old too, one box says both and its one button asks for both.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { INSEASON_LINKS_FORMAT, pickSalmon, type SalmonFacts, type SalmonFeed } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import { handFeedChecker, InSeasonContext } from "@app/ui";
import { WaterScreen } from "./WaterScreen";
import { LIGHT } from "./theme";

const NOW = "2026-10-10T20:00:00Z", HOUR_AGO = "2026-10-10T19:00:00Z", SEP_26 = "2026-09-26T19:00:00Z", SEP_24 = "2026-09-24T19:00:00Z";
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOW) }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const LOADED = { timeout: 20_000 } as const;

const all = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
const FACTS = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, scopes: {}, unmapped: [], gears: [],
  regions: { "2": { name: "Lower Fraser", asof: "2026-08-28", url: "https://example/2", shared: [], sizes: [] } },
  verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }],
  chains: [{ r: ["2"], w: "", l: [], sp: all, g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;
/** The fixture release with DFO's list as it was last read at `at`. */
function withDfo(at: string): ReleaseLoader {
  const live = openRegsFixture();
  const feed = { format: "dfo-feed/3", at, verdicts: FACTS.payload.verdicts, gears: [], locs: {},
                 regions: { "2": { name: "Lower Fraser", url: "u", asof: null, checked: at, stale: false, held: null } } } as unknown as SalmonFeed;
  return Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
    manifest: { ...live.manifest, files: { ...live.manifest.files, salmon: { url: "salmon.bin.gz" } } },
    salmon: async () => pickSalmon(FACTS, feed), method: async () => null, access: async () => null,
  });
}
const inSeason = (fetchedAt: string) => ({ matched: [], unmatched: [], ended: [], release: null, pending: false, data: {
  feed: { format: "inseason-feed/1" as const, fetchedAt, source: "https://www2.gov.bc.ca/x", removed: [],
          rows: [{ id: "is-a", region: "4", water: "W", effective: "", from: null, to: null, change: "No fishing" }] },
  links: { format: INSEASON_LINKS_FORMAT, notices: {} } } as never });

const page = async (changesAt: string, dfoAt: string) => {
  render(
    <InSeasonContext.Provider value={inSeason(changesAt)}>
      <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={withDfo(dfoAt)} day={new Date(2026, 9, 10, 12)} part={0} />
    </InSeasonContext.Provider>);
  await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), LOADED);
  await waitFor(() => expect(screen.queryByTestId("salmon-pending")).toBeNull(), LOADED);
  return ["inseason-old", "dfo-gap"].map((id) => screen.queryByTestId(id)?.textContent ?? null);
};
const NOTE = "This page may miss a change or a closure. The app will check again soon.Try againSource";

describe("<WaterScreen> old in-season changes (T2095)", () => {
  it("only they are old: their own box, above the answer; nothing is said while they are fresh", async () => {
    expect(await page(SEP_26, HOUR_AGO)).toEqual([`⚠In-season changes last checked Sep 26${NOTE}B.C. in-season changes ↗`, null]);
    const box = screen.getByTestId("inseason-old");
    expect(box.compareDocumentPosition(screen.getByTestId("keep-tab")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    expect(await page(HOUR_AGO, HOUR_AGO)).toEqual([null, null]);
  }, 60_000);

  it("DFO's closures old too: one box for both, with the one day or each its own; only DFO's: its own box, as before", async () => {
    expect(await page(SEP_26, SEP_26)).toEqual([
      `⚠In-season changes and DFO closures last checked Sep 26${NOTE}B.C. in-season changes ↗DFO notices ↗`, null]);
    cleanup();
    expect((await page(SEP_26, SEP_24))[0]).toBe(
      `⚠In-season changes last checked Sep 26. DFO closures last checked Sep 24.${NOTE}B.C. in-season changes ↗DFO notices ↗`);
    cleanup();
    expect(await page(HOUR_AGO, SEP_24)).toEqual([
      null, "⚠DFO closures last checked Sep 24DFO may have closed this water. The app will check again soon.Try againSourceDFO notices ↗"]);
  }, 90_000);

  it("Try again asks the app's one checker, alone and with DFO's", async () => {
    for (const dfoAt of [HOUR_AGO, SEP_26]) {
      await page(SEP_26, dfoAt);
      const check = vi.fn(async () => {}), done = handFeedChecker(check);
      fireEvent.click(screen.getByTestId("inseason-old-retry"));
      await waitFor(() => expect(check).toHaveBeenCalledTimes(1));
      done();
      cleanup();
    }
  }, 60_000);
});
