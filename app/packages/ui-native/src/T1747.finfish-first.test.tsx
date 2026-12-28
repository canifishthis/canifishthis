/**
 * (T1747, owner 2026-12-22: "The page waits until it knows") A RIVER DFO CLOSES TO ALL FISHING NEVER SAYS "OPEN" FIRST, through the
 * water screen. The page is open by the rule book; DFO's "Finfish closure" is in the salmon files. The closure is read from those
 * files alone: the gear file (383 KB), which the Salmon card also waits for, never holds it, and losing it never opens the page.
 *
 * Mutations each test kills: the closure taken from the card again; no hold; the hold with no end; a hold on a page the book closes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, waitFor } from "@testing-library/react";
import type { RegsPage, SalmonFacts } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import type { RegsStore } from "@app/data/regs";
import { type FinfishClosure, FINFISH_FEED_MS, FINFISH_HOLD_MAX_MS, useFinfishClosure, useFinfishHold } from "@app/ui";
import { LIGHT } from "./theme";
import type { RegsScreenProps } from "./regs/RegsScreen";

const drawn: string[] = [], drawnDays: string[] = [];
vi.mock("./regs/RegsScreen", async (orig) => {
  const m = await orig<typeof import("./regs/RegsScreen")>();
  return { ...m, RegsScreen: (p: RegsScreenProps) => { drawn.push(p.page.status); drawnDays.push(`${p.page.day.day} ${p.page.status}`); return m.RegsScreen(p); } };
});
const { WaterScreen } = await import("./WaterScreen");

afterEach(() => { cleanup(); drawn.length = drawnDays.length = 0; vi.useRealTimers(); });
const LOADED = { timeout: 20_000 } as const;

/** One chain on every section: DFO closes it to all fishing on Oct 10 (day 283) alone. */
const FACTS = { handles: "0".repeat(16), chains: 1, chainOf: () => 0, loaded: [], payload: {
  format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO)", default: 0, regions: {}, scopes: {}, unmapped: [], gears: [],
  verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", f: 1 }],
  chains: [{ r: [], w: "", l: [], sp: [0, 1, 2, 3, 4].map(() => [0, 0, 283, 1, 284, 0]), g: [0, -1], m: [0, 3] }] } } as unknown as SalmonFacts;
/** the same closure over the book's year (January 1 to December 31, no February 29), for the year bars (T1784) */
const YEAR = [{ words: [], days: 282 }, { words: ["Finfish closure"], days: 1 }, { words: [], days: 82 }];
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
    let land!: (f: SalmonFacts) => void, asks = 0;
    const file = new Promise<SalmonFacts>((ok) => { land = ok; });
    render(page(release(() => { asks++; return file; }, async () => null), OCT_10));
    await waitFor(() => expect(asks).toBeGreaterThan(2), LOADED);   // ahead, the closure, the card
    await settle();
    const waiting = [...drawn];
    await act(async () => { land(FACTS); });
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    expect([waiting, [...new Set(drawn)]]).toEqual([[], ["closed"]]);
  }, 30_000);

  it("a lost gear file does not open it; a day DFO leaves open is open", async () => {
    render(page(release(async () => FACTS, async () => { throw new Error("method: damaged"); }), OCT_10));
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    await settle();
    const closed = [...new Set(drawn)];
    cleanup(); drawn.length = 0;
    render(page(release(async () => FACTS, async () => null), OCT_12));
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0), LOADED);
    expect([closed, [...new Set(drawn)]]).toEqual([["closed"], ["open"]]);
  }, 30_000);
});

describe("(T1747) a step to another day", () => {
  it("back on the closed day the page is closed in its first frame, and no frame puts one day's closure on the other day's page", async () => {
    const l = release(async () => FACTS, async () => null), r = render(page(l, OCT_10));
    await waitFor(() => expect(drawnDays).toContain("10 closed"), LOADED);
    r.rerender(page(l, OCT_12));
    await waitFor(() => expect(drawnDays).toContain("12 open"), LOADED);
    r.rerender(page(l, OCT_10));
    await settle();
    expect([...new Set(drawnDays)].sort()).toEqual(["10 closed", "12 open"]);
  }, 30_000);
});

describe("(T1747) useFinfishClosure", () => {
  const store = { navRows: async () => ({ sections: [{ partIx: 0, sid: 1 }, { partIx: 1, sid: 2 }] }) } as unknown as RegsStore;
  const part = (partIx: number) => ({ subject: { kind: "part" as const, ord: 7, partIx, item: "gnis:1", sids: null } as never, akey: partIx });
  const of = (loader: object) => renderHook(({ p }) => useFinfishClosure(loader as never, store, p, OCT_10), { initialProps: { p: part(0) } });
  const known = ({ words, year, coming, missing }: FinfishClosure) => ({ words, year, coming, missing });
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it("a slow DFO feed: the files on the device answer after three seconds, and the live answer takes over when it is in", async () => {
    vi.useFakeTimers();
    let live: (f: null) => void = () => {};
    const { result } = of({ salmon: () => new Promise((ok) => { live = ok; }), salmonOnDevice: async () => FACTS });
    await pass(FINFISH_FEED_MS - 1);
    const before = result.current;
    await pass(1);
    const device = result.current;
    await act(async () => { live(null); });
    expect([before, device, result.current].map(known)).toEqual([{ words: null, year: null, coming: true, missing: false },
      { words: ["Finfish closure"], year: YEAR, coming: false, missing: false }, { words: [], year: [], coming: false, missing: false }]);
  });

  it("one part's lost answer is not the next part's: that one is on its way, and the page waits for it", async () => {
    vi.useFakeTimers();
    const { result, rerender } = of({ regionsOf: async (a: number) => [String(a)],
      salmon: ([r]: string[]) => (r === "0" ? Promise.reject(Object.assign(new Error("cut"), { environment: true })) : new Promise(() => {})) });
    await pass(0);
    const lost = result.current;
    rerender({ p: part(1) });
    await pass(0);
    expect([lost, result.current].map(known)).toEqual([{ words: null, year: null, coming: false, missing: true }, { words: null, year: null, coming: true, missing: false }]);
  });
});

describe("(T1747) useFinfishHold", () => {
  it("a wait used up on one part is not used up on the next", () => {
    vi.useFakeTimers();
    const at = (partIx: number) => ({ status: "open", target: { kind: "part", item: "gnis:1", partIx } }) as unknown as RegsPage;
    const { result, rerender } = renderHook(({ p }) => useFinfishHold(p, { coming: true }), { initialProps: { p: at(0) } });
    act(() => { vi.advanceTimersByTime(FINFISH_HOLD_MAX_MS); });
    const over = result.current;
    rerender({ p: at(1) });
    expect([over, result.current]).toEqual([false, true]);
  });
  const of = (status: string) => ({ status, target: { kind: "section", handle: 1 } }) as unknown as RegsPage;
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
