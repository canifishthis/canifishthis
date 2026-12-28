/**
 * (T1698) A NOTICE PRESSED IN THE BELL opens the part of its water that the notice covers, in the real Shell on the fixture's own
 * rivers: a notice on the last section of a river of several parts opens that section's part, never the first part (which does not
 * show the notice). The water host is a stub that says the frame it was given.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { INSEASON_LINKS_FORMAT } from "@app/core";
import { httpInSeason, type ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { openLineReads } from "@app/data/regs/place";
import { HOME, LayoutWidthContext, loadRegsStore } from "@app/ui";
import { LIGHT } from "./theme";

const seen: (number | null)[] = [];
vi.mock("./MapScreen", () => ({ MapScreen: () => null }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./BarControls", async () => await import("./BarControls.native"));
vi.mock("./shell/WaterModeHost", () => ({ WaterModeHost: (p: { frame: { part: number | null } }) => { seen.push(p.frame.part); return null; } }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");
afterEach(cleanup);

const CHIL = "gnis:8634" as ItemId;
const memory = (v: string | null = null) => ({ v, read() { return this.v; }, write(t: string) { this.v = t; } });

it("opens the last part's page for a notice on the last part", async () => {
  const loader = openRegsFixtureWithLines(), store = await loadRegsStore(loader), lines = openLineReads(loader);
  const nav = await store.navRows((await store.itemOrd(CHIL))!);
  const last = Math.max(...nav.sections.map((s) => s.partIx));
  const own = await Promise.all(nav.sections.filter((s) => s.partIx === last).map((s) => lines.sectionLine(s.sid)));
  const l = own.find((x) => x !== null)!;
  const mid = (l.from + l.to) / 2;
  const row = { id: "is-x", region: "2", water: "Chilliwack River", effective: "", from: null, to: null, change: "No fishing", status: "new",
                firstSeen: "2026-11-01T00:00:00Z", changedAt: "2026-11-01T00:00:00Z" };
  const feed = { format: "inseason-feed/1", fetchedAt: "2026-11-20T00:00:00Z", source: "https://x.test", removed: [], rows: [row] };
  const links = { format: INSEASON_LINKS_FORMAT, notices: { "is-x": { waters: { [CHIL]: { runs: [[l.blk, mid - 1, mid + 1]], ends: [] } } } } };
  const serve = (async (u: string) => new Response(JSON.stringify(String(u).endsWith("index.json") ? feed : links))) as unknown as typeof fetch;
  // this device's history from before the notice: the notice is new to it, so it is a row
  const inbox = memory(JSON.stringify({ format: "inseason-inbox/1", rev: 2, items: [], known: [], base: { release: loader.manifest!.data_release, app: null } }));
  render(<LayoutWidthContext.Provider value={390}><GestureHandlerRootView>
    <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
           tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} spots={[]} onSaveSpot={() => {}} locate={null} loader={loader}
           inSeason={httpInSeason("http://x/feeds/inseason", memory(), serve)} inSeasonInbox={inbox} inSeasonSeen={null} />
  </GestureHandlerRootView></LayoutWidthContext.Provider>);
  await waitFor(() => expect(inbox.v).toContain("is-x"), { timeout: 4000 });
  await act(async () => { fireEvent.click(screen.getByTestId("inseason-bell")); });
  await act(async () => { fireEvent.click(await screen.findByTestId("inbox-row", {}, { timeout: 4000 })); });
  await waitFor(() => expect(seen.at(-1)).toBe(last), { timeout: 4000 });
  expect(last).toBeGreaterThan(0);
}, 30_000);
