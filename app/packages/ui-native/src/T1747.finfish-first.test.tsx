/**
 * (T1747, owner 2026-12-22: "The page waits until it knows") A RIVER DFO CLOSES TO ALL FISHING NEVER SAYS "OPEN" FIRST, through the
 * water screen. The page is open by the rule book; DFO's "Finfish closure" is in the salmon files. The closure is read from those
 * files alone: the gear file (383 KB), which the Salmon card also waits for, never holds it, and losing it never opens the page.
 *
 * Mutations each test kills: the closure taken from the card again; no hold; the hold with no end; a hold on a page the book closes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { RegsPage, SalmonFacts } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import { FINFISH_HOLD_MAX_MS, useFinfishHold } from "@app/ui";
import { LIGHT } from "./theme";
import type { RegsScreenProps } from "./regs/RegsScreen";

const drawn: string[] = [];
vi.mock("./regs/RegsScreen", async (orig) => {
  const m = await orig<typeof import("./regs/RegsScreen")>();
  return { ...m, RegsScreen: (p: RegsScreenProps) => { drawn.push(p.page.status); return m.RegsScreen(p); } };
});
const { WaterScreen } = await import("./WaterScreen");

afterEach(() => { cleanup(); drawn.length = 0; vi.useRealTimers(); });
const LOADED = { timeout: 20_000 } as const;

/** One chain on every section: DFO closes it to all fishing on Oct 10 (day 283) alone. */
const FACTS = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: {}, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", f: 1 }],
  chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0, 283, 1, 284, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;
const OCT_10 = new Date(2026, 9, 10, 12), OCT_12 = new Date(2026, 9, 12, 12);

function release(salmon: () => Promise<SalmonFacts | null>, method: () => Promise<null>): ReleaseLoader {
  const live = openRegsFixture();
  return Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
    manifest: { ...live.manifest, files: { ...live.manifest.files, salmon: { url: "salmon.bin.gz" } } },
    salmon, method, access: async () => null,
  });
}
const page = (loader: ReleaseLoader, day: Date) =>
  <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} glance loader={loader} day={day} part={0} />;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 300)); });

describe("(T1747) DFO's closure of all fishing on a page the rule book leaves open", () => {
  it("closed from its first frame while the gear file is still on its way", async () => {
    render(page(release(async () => FACTS, () => new Promise<null>(() => {})), OCT_10));
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    expect([...new Set(drawn)]).toEqual(["closed"]);
  }, 30_000);

  it("nothing is drawn while the salmon files are on their way, then closed: never open", async () => {
    const land: ((f: SalmonFacts) => void)[] = [];
    render(page(release(() => new Promise((ok) => { land.push(ok); }), async () => null), OCT_10));
    await waitFor(() => expect(land.length).toBeGreaterThan(1), LOADED);
    await settle();
    const waiting = [...drawn];
    await act(async () => { for (const ok of land) ok(FACTS); });
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    expect([waiting, [...new Set(drawn)]]).toEqual([[], ["closed"]]);
  }, 30_000);

  it("a lost gear file does not open it; a day DFO leaves open is open", async () => {
    render(page(release(async () => FACTS, async () => { throw new Error("method: damaged"); }), OCT_10));
    await waitFor(() => expect(screen.getAllByText(/could not load/).length).toBeGreaterThan(0), LOADED);
    const closed = [...new Set(drawn)];
    cleanup(); drawn.length = 0;
    render(page(release(async () => FACTS, async () => null), OCT_12));
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    expect([closed, [...new Set(drawn)]]).toEqual([["closed"], ["open"]]);
  }, 30_000);
});

describe("(T1747) useFinfishHold", () => {
  const of = (status: string) => ({ status }) as unknown as RegsPage;
  it("holds an open page while the answer is on its way, and lets go at the bound", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFinfishHold(of("open"), { coming: true }));
    act(() => { vi.advanceTimersByTime(FINFISH_HOLD_MAX_MS - 1); });
    const before = result.current;
    act(() => { vi.advanceTimersByTime(1); });
    expect([before, result.current]).toEqual([true, false]);
  });
  it("never a page DFO cannot change, nor once the answer is in or lost", () => {
    const hold = (status: string, coming: boolean) => renderHook(() => useFinfishHold(of(status), { coming })).result.current;
    expect([hold("closed", true), hold("tidal", true), hold("open", false)]).toEqual([false, false, false]);
  });
});
