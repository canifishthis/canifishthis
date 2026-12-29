/**
 * (T2101, owner 2026-12-28, ui-read-2 "A: Both answers") THE OPEN LIST OF PARTS SAYS EACH PART'S TWO ANSWERS for the map's day, under its name and to a
 * screen reader, over the committed mini release (it has the rule book's day index and DFO's salmon). That each is the answer of the part's own page:
 * `tools/both-answers.test.ts`. Here: the rows are drawn from it, and nothing is said while an answer is not known.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openMiniRelease } from "@app/data/release/node";
import { INSEASON_LINKS_FORMAT, joinInSeason, isoDayOf, pickSalmon, setFailureSink, type InSeasonWater, type SalmonFacts } from "@app/core";
import { InSeasonContext, type InSeasonNow } from "@app/ui";
import { openRegsStore } from "@app/data/regs";
import { openLineReads } from "@app/data/regs/place";
import { LIGHT } from "../theme";

// the mini release has no rule that closes a water to some anglers or on one side: `some` says one speaks on part 0
const some = vi.hoisted(() => ({ on: false }));
vi.mock("@app/core", async (orig) => {
  const core = await orig<typeof import("@app/core")>();
  return { ...core, mayNotBeForAll: (r: never) => some.on || core.mayNotBeForAll(r), openNotForAll: (i: never) => (some.on ? (i as { partIx: number }).partIx === 0 : core.openNotForAll(i)) };
});
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { WaterMapView } = await import("./WaterMapView");
afterEach(() => { some.on = false; cleanup(); setFailureSink(null); });

const JUL = new Date(2026, 6, 19, 12), NOV = new Date(2026, 10, 1, 12), CREEK = "gnis:990006";

async function list(day: Date, over: Partial<ReleaseLoader> = {}, book = true, season?: InSeasonNow) {
  const mini = openMiniRelease(), index = (await mini.paint()).status;
  const loader = Object.assign(Object.create(mini) as ReleaseLoader, over);
  const map = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain", status: book ? { index, day } : null } as const;
  const view = (<WaterMapView loader={loader} item={CREEK as ItemId} part={0} tapSid={null} palette={LIGHT} map={map} listOpen
                       onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />);
  render(season ? <InSeasonContext.Provider value={season}>{view}</InSeasonContext.Provider> : view);
  await waitFor(() => expect(screen.getByTestId("water-map-parts-list")).toBeTruthy(), { timeout: 20_000 });
}
const rows = () => within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio");
const drawn = () => rows().map((r) => r.querySelector("[data-testid^=water-map-part-answers]")?.textContent ?? "");

it("each part says game fish and salmon, for the day the map is on, and a screen reader hears them after the name", async () => {
  await list(JUL);
  await waitFor(() => expect(drawn()).toEqual(["Game fish ClosedSalmon Closed", "Game fish ClosedSalmon Closed"]), { timeout: 20_000 });
  cleanup();
  await list(NOV);
  await waitFor(() => expect(drawn()).toEqual(["Game fish OpenSalmon Closed", "Game fish ClosedSalmon Closed"]), { timeout: 20_000 });
  expect(rows().map((r) => r.getAttribute("aria-label")!.replace(/^.+?(?=, Game fish)/, "NAME")))
    .toEqual(["NAME, Game fish Open, Salmon Closed", "NAME, Game fish Closed, Salmon Closed"]);
});

it("says no answer while DFO's salmon is not known: a part DFO closes would say Open", async () => {
  setFailureSink(() => {});
  await list(JUL, { salmon: () => Promise.reject(new Error("the file did not load")) });
  await new Promise((r) => setTimeout(r, 300));
  expect([rows().length > 1, drawn().join("")]).toEqual([true, ""]);
  cleanup();
  await list(JUL, { salmon: () => new Promise<SalmonFacts>(() => {}) });
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
  cleanup();
  // the page's own notice then is "DFO closures not checked"
  await list(JUL, { salmon: async (regions) => pickSalmon((await openMiniRelease().salmon(regions))!, null) });
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
});

it("says no answer where the map has no rule book for the day", async () => {
  await list(JUL, {}, false);
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
});

it("an open part that is closed to some anglers, or on one side, has no answer; the others keep theirs", async () => {
  some.on = true;
  await list(NOV);
  await waitFor(() => expect(drawn()).toEqual(["", "Game fish ClosedSalmon Closed"]), { timeout: 20_000 });
});

/** the Province's list with one notice on the creek, or none (`on` null) */
function season(on: InSeasonWater | null, over: Partial<InSeasonNow> = {}, from: string | null = null, readAt = new Date().toISOString()): InSeasonNow {
  const feed = { format: "inseason-feed/1" as const, fetchedAt: readAt, source: "https://example.org", removed: [],
                 rows: on ? [{ id: "n", region: "2", water: "The creek", effective: "", from, to: from && "2026-11-30", change: "No fishing", status: "unchanged", firstSeen: readAt, changedAt: readAt }] : [] };
  const links = { format: INSEASON_LINKS_FORMAT, notices: on ? { n: { waters: { [CREEK]: on } } } : {} };
  return { ...joinInSeason(feed as never, links as never, isoDayOf(NOV)), data: { feed, links } as never, release: "r", failure: null, pending: false, ...over };
}
const OPEN = ["Game fish OpenSalmon Closed", "Game fish ClosedSalmon Closed"];

it("a part that an in-season notice in force covers has no answer; the others keep theirs", async () => {
  await list(NOV, {}, true, season(null));
  await waitFor(() => expect(drawn()).toEqual(OPEN), { timeout: 20_000 });
  cleanup();
  await list(NOV, {}, true, season({ all: true }));
  await new Promise((r) => setTimeout(r, 1500));
  expect(drawn()).toEqual(["", ""]);
  cleanup();
  // the lower part's own stretch alone
  const mini = openMiniRelease(), store = await openRegsStore(mini), nav = await store.navRows((await store.itemOrd(CREEK))!);
  const line = (await openLineReads(mini).sectionLine(nav.sections.find((s) => s.partIx === 0)!.sid))!;
  await list(NOV, {}, true, season({ runs: [[line.blk, line.from, line.to]] }));
  await waitFor(() => expect(drawn()).toEqual(["", OPEN[1]]), { timeout: 20_000 });
  cleanup();
  // not in force yet on the day: the page's answer stands beside its "Upcoming" notice
  await list(NOV, {}, true, season({ all: true }, {}, "2026-11-04"));
  await waitFor(() => expect(drawn()).toEqual(OPEN), { timeout: 20_000 });
}, 60_000);

it("says no answer while the in-season notices are being read, did not come, could not be read or are too old", async () => {
  const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
  for (const s of [season(null, { data: null, pending: true }), season(null, { data: null }), season(null, { failure: "unreadable" }), season(null, {}, null, old)]) {
    await list(NOV, {}, true, s);
    await new Promise((r) => setTimeout(r, 1200));
    expect([rows().length, drawn().join("")]).toEqual([2, ""]);
    cleanup();
  }
}, 60_000);
