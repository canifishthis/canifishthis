/**
 * (T2215) A SAVED SPOT UNDER A NEW IN-SEASON CLOSURE, through the whole Shell: the notices come from the app's own feed source and reach the
 * spot's page, which then says no "Open today" and marks no day "Best". Every older test handed the page its notices itself, so none saw
 * that the app did not.
 * MUTATION: the spot's page outside `withInSeason` -> "Open today" under the closure; `useSpotRules` not given the notices -> "Best".
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { INSEASON_FEED_FORMAT, INSEASON_LINKS_FORMAT, pickSalmon, type SalmonFacts } from "@app/core";
import { httpInSeason } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { openRegsFixture } from "@app/data/release/node";
import { addVisit, spotOf, type Spot } from "@app/data/spots";
import { HOME, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text>map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./spotParts", async () => ({
  SpotHost: (await import("./shell/SpotHost")).SpotHost, SpotsScreen: () => null, SpotLinkSheet: () => null, SPOTS_HERE: true, AddSpot: () => null }));
const { Shell } = await import("./Shell");

const NOW = Date.parse("2026-12-29T20:00:00Z"), HOUR = 3600_000, VEDDER = "gnis:3062";   // open by the book until June
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: NOW }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

/** DFO read today: every salmon closed on every section, and no closure of all fishing */
const DFO = pickSalmon({ handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: { "2": { asof: "2026-12-29" } }, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }], chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts,
  { at: "2020-01-01T00:00:00Z" } as never);
const weather = (tempC: number) => ({ tempC, windKph: 8, windDir: 210, rain3h: 0, pressureHpa: 1014, code: 3, at: "x",
  window: { before: null, after: null, at: { at: "x", tempC, cloudPct: 40, pressureHpa: 1014, humidityPct: 70 } } });
const VISITED = NOW - 90 * 24 * HOUR;
/** two rated visits: a warm day was good, a cold one poor */
const SPOT: Spot = addVisit(spotOf({ id: "spot_a", visitId: "v1", createdAt: VISITED, visitedAt: VISITED, updatedAt: VISITED, lat: 49.0985, lon: -121.9585, item: VEDDER as never,
  waterName: "Vedder River", title: "Mine", about: "", folder: null, rating: 5, clarity: null, notes: "", photos: [], reading: null, weather: weather(14), trace: null, panel: null }),
  { id: "v2", createdAt: VISITED + HOUR, visitedAt: VISITED + HOUR, rating: 1, clarity: null, notes: "", photos: [], trace: null, panel: null, reading: null, weather: weather(0) }, NOW);
/** the coming days are cold, and the third is warm: the best one */
const days = Array.from({ length: 12 }, (_, i) => new Date(NOW + (i - 4) * 24 * HOUR).toISOString().slice(0, 10));
const ahead = async () => ({ days: days.map((date) => ({ date, precipMm: 0 })),
  hours: days.flatMap((date) => Array.from({ length: 24 }, (_, h) => ({ at: `${date}T${String(h).padStart(2, "0")}:00`, tempC: date === "2026-12-31" ? 14 : 0, windKph: 8, cloudPct: 40, pressureHpa: 1014 }))) });

const memory = (v: string | null = null) => ({ v, read() { return this.v; }, write(t: string) { this.v = t; } });
/** the open spot, its notices answered by the feed: the closure or none, read `hours` ago */
const open = async (closure: boolean, hours = 1) => {
  const real = openRegsFixture();
  const loader = { ...real, db: real.db.bind(real), manifest: { ...real.manifest, regulations: { ...real.manifest!.regulations, valid_until: null } }, salmon: async () => DFO, accessTags: async () => null };
  const row = { id: "is-x", region: "2", water: "Vedder River", effective: "", from: "2026-12-28", to: null, change: "No fishing" };
  const feed = { format: INSEASON_FEED_FORMAT, fetchedAt: new Date(NOW - hours * HOUR).toISOString(), source: "https://x.test", removed: [], rows: closure ? [row] : [] };
  const links = { format: INSEASON_LINKS_FORMAT, notices: closure ? { "is-x": { waters: { [VEDDER]: { all: true } } } } : {} };
  const serve = (async (u: string) => new Response(JSON.stringify(String(u).endsWith("index.json") ? feed : links))) as unknown as typeof fetch;
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} spots={[SPOT]} onSaveSpot={async () => {}} weather={{ ahead } as never}
             loader={loader as never} tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, { type: "savedSpot", id: SPOT.id })}
             inSeason={httpInSeason("http://x/feeds/inseason", memory(), serve)} inSeasonInbox={memory()} inSeasonSeen={null} />
    </GestureHandlerRootView>);
  await act(async () => {});
};
const said = () => ({ today: screen.queryByTestId("spot-today")?.textContent?.trim() ?? "", best: screen.queryAllByText("Best").length });
/** long enough for every read of the page to end: the first test sees them end in about a second */
const settled = () => act(async () => { await new Promise((r) => setTimeout(r, 4000)); });

it("no closure: open today, and the best day marked", async () => {
  await open(false);
  // 1: one day marked; 20000: how long the test waits, in ms; no number of the release
  await waitFor(() => expect(said()).toEqual({ today: "Open today", best: 1 }), { timeout: 20_000 });
}, 30_000);

it("a new closure on the river: nothing is said of today, and no day is the best", async () => {
  await open(true);
  await settled();
  expect(said()).toEqual({ today: "", best: 0 });
}, 30_000);

it("the in-season changes last read nine days ago: the same", async () => {
  await open(false, 24 * 9);
  await settled();
  expect(said()).toEqual({ today: "", best: 0 });
}, 30_000);
