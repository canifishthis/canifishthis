/**
 * T11, MOUNTED (render project): the regs hooks over THE MINI RELEASE (T667: the real pipeline's release of an invented
 * world, which no re-cut or book changes). The store opens once and is paired; a refusal is a `failed` state with the store's reason; the day is the Shell's `mapDay`, read at call time;
 * a new day is a new question and a slower answer to the old one never overwrites it; who is fishing is shared.
 *
 * `useRegulations` / `useRegsTarget` are exercised through their T09 seam with a recording stand-in (the stand-in returns
 * a marker, never a regulation answer), and once by default over T09's own `targetFor` / `loadRegsInputs` (T21).
 */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { bcNow, type Day, type RegsInputs, type RegsTarget, type Weekday, type Who } from "@app/core";
import type { ItemId } from "@app/data";
import { openRegsStore, RegsStoreError, type RegsStore } from "@app/data/regs";
import { openMiniRelease, sectionNames } from "@app/data/release/node";
import {
  DEFAULT_WHO, loadRegsStore, setAnglerProfile, useAnglerProfile, useRegsPage, useRegsStore, useRegsTarget, useRegulations,
  type LoadRegsInputs,
} from "./regs";

afterEach(() => { cleanup(); act(() => setAnglerProfile(DEFAULT_WHO)); });

/** Mock Creek, from its mouth up to its falls */
const MOCK: RegsTarget = { kind: "part", item: "gnis:990002", partIx: 0 };

/** One loader for the seam tests (opening it decodes and verifies the water file: ~1 s), its store through the cache. */
const LOADER = openMiniRelease();
let STORE: RegsStore;
/** (T667) the mini world's unnamed reach (Mock Creek's tributary), by its stream key: the handle the stand-ins pass through */
let UNNAMED: number;
beforeAll(async () => {
  STORE = await loadRegsStore(LOADER);
  UNNAMED = await sectionNames(LOADER).stream(900000003, 0);
}, 30_000);
const miniStore = async (): Promise<RegsStore> => STORE;

/** A stand-in for T09's loader: records each ask, answers when the test says. */
function recorder() {
  const asks: { target: RegsTarget; day: Day; weekday: Weekday; year: number; resolve: (v: RegsInputs) => void }[] = [];
  const load: LoadRegsInputs = (_st, target, day, weekday, year) =>
    new Promise<RegsInputs>((resolve) => { asks.push({ target, day, weekday, year, resolve }); });
  const marker = (tag: string) => ({ marker: tag }) as unknown as RegsInputs;
  return { asks, load, marker };
}

describe("useRegsStore", () => {
  it("6. refused against another atlas: failed, with the store's reason", async () => {
    const tiles = "0000000000000000.000000000000";
    const { result } = renderHook(() => useRegsStore(openMiniRelease(), { tiles }));
    await waitFor(() => expect(result.current.state).toBe("failed"), { timeout: 10_000 });
    const e = result.current.error!;
    // the atlas the release was cut for, read from the release itself
    const atlas = (await openRegsStore(openMiniRelease())).meta.sectionHandles;
    expect([e instanceof RegsStoreError, (e as RegsStoreError).why, e.message])
      .toEqual([true, "digest", `regs store: built for atlas ${atlas}, the map is ${tiles} — refused`]);
  });

  /** The release as a phone holds it: without the region slices only the web fetches (`core-2`, `water-shared`, …). */
  const phone = () => openMiniRelease({ manifest: (m) => ({ ...m,
    files: Object.fromEntries(Object.entries(m.files).filter(([n]) => !/^(core|water)-/.test(n))) as typeof m.files }) });

  it.each([
    ["the web's release (cut by region): its small shared file", openMiniRelease, ["water-shared"]],
    ["a phone's release: its water file", phone, ["water"]],
  ] as const)("7. ready, the release's store, paired; re-rendering opens nothing again. %s", async (_name, open, opened) => {
    const loader = open();
    const { result, rerender } = renderHook(() => useRegsStore(loader));
    await waitFor(() => expect(result.current.state).toBe("ready"), { timeout: 10_000 });
    const st = result.current.value!;
    expect([st.meta.release, st.refused(), loader.opened()]).toEqual([loader.release, null, opened]);
    rerender();
    expect(result.current.value).toBe(st);
    // a second mount of the same loader shares the store
    const two = renderHook(() => useRegsStore(loader));
    await waitFor(() => expect(two.result.current.state).toBe("ready"));
    expect(two.result.current.value).toBe(st);
    expect(loader.opened()).toEqual(opened);
  });

  it("10. no loader (no release open): ready(null), nothing opened", async () => {
    const { result } = renderHook(() => useRegsStore(null));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.value).toBeNull();
  });
});

describe("useRegsTarget / useRegulations (through the T09 seam)", () => {
  it("by default the hooks ask T09 (T21): Mock Creek's part, then its inputs on Jun 15 — the store's answer, not a guess", async () => {
    const st = await miniStore();
    const t = renderHook(() => useRegsTarget(st, "gnis:990002" as ItemId, null));
    await waitFor(() => expect(t.result.current.state).toBe("ready"));
    expect(t.result.current.value).toEqual(MOCK);
    const r = renderHook(() => useRegulations(st, MOCK, new Date(2026, 5, 15)));
    await waitFor(() => expect(r.result.current.state).toBe("ready"), { timeout: 10_000 });
    expect([r.result.current.value!.target, r.result.current.value!.day, r.result.current.value!.item?.name])
      .toEqual([MOCK, { month: 6, day: 15 }, "Mock Creek"]);
  });

  it("(T1060 item 3) a frame moved to another water never holds the water before's target, not even for one render", async () => {
    const st = await miniStore();
    let arrive!: (t: RegsTarget) => void;
    const late = new Promise<RegsTarget>((res) => { arrive = res; });
    const targetFor = async (_s: RegsStore, item: string): Promise<RegsTarget> => (item === "gnis:1" ? { kind: "part", item, partIx: 0 } : late);
    const seen: ReturnType<typeof useRegsTarget>[] = [];
    const r = renderHook(({ item }) => { const v = useRegsTarget(st, item as ItemId, null, targetFor); seen.push(v); return v; },
                         { initialProps: { item: "gnis:1" } });
    await waitFor(() => expect(r.result.current.state).toBe("ready"));
    seen.length = 0;
    r.rerender({ item: "gnis:2" });
    const beforeB = seen.splice(0);
    await act(async () => { arrive({ kind: "part", item: "gnis:2", partIx: 0 }); });
    expect(beforeB.length).toBeGreaterThan(0);
    expect(beforeB.map((v) => v.state)).toEqual(beforeB.map(() => "loading"));
    expect(seen.at(-1)).toEqual({ state: "ready", error: null, value: { kind: "part", item: "gnis:2", partIx: 0 } });
  });

  it("(T1060 review) a target held from before is the SAME object on every render (T286: no new answer each render)", async () => {
    const st = await miniStore();
    const first = renderHook(() => useRegsTarget(st, "gnis:990002" as ItemId, null));
    await waitFor(() => expect(first.result.current.state).toBe("ready"));
    const seen: ReturnType<typeof useRegsTarget>[] = [];
    const again = renderHook(() => { const v = useRegsTarget(st, "gnis:990002" as ItemId, null); seen.push(v); return v; });
    again.rerender(); again.rerender(); again.rerender();
    expect(seen.length).toBeGreaterThan(2);
    expect(seen[0]!.state).toBe("ready");
    expect(new Set(seen).size).toBe(1);
  });

  it("useRegsTarget hands the store, item and tapped section to targetFor; disabled without a store or item", async () => {
    const st = await miniStore();
    const seen: unknown[] = [];
    const targetFor = async (s: RegsStore, item: string, section: number | null): Promise<RegsTarget> => {
      seen.push([s === st, item, section]);
      return { kind: "part", item, partIx: 0 };
    };
    const { result } = renderHook(() => useRegsTarget(st, "gnis:990002" as ItemId, null, targetFor));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect([result.current.value, seen]).toEqual([MOCK, [[true, "gnis:990002", null]]]);
    const off = renderHook(() => useRegsTarget(null, "gnis:990002" as ItemId, null, targetFor));
    await act(async () => { await Promise.resolve(); });
    expect([off.result.current.state, seen.length]).toEqual(["loading", 1]);
  });

  it("(T53) an unnamed reach (no item): the target is its tapped section, never a part; nothing without a section", async () => {
    const st = await miniStore();
    const seen: unknown[] = [];
    const targetFor = async (_s: RegsStore, item: string, section: number | null): Promise<RegsTarget> => {
      seen.push([item, section]);
      return { kind: "part", item, partIx: 0 };
    };
    const { result } = renderHook(() => useRegsTarget(st, null, UNNAMED as never, targetFor));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect([result.current.value, seen]).toEqual([{ kind: "section", handle: UNNAMED }, []]);   // the handle given above
    const none = renderHook(() => useRegsTarget(st, null, null, targetFor));
    await act(async () => { await Promise.resolve(); });
    expect([none.result.current.state, seen]).toEqual(["loading", []]);
  });

  it("7–8. asks for the Shell's day (local date, real weekday, its year); a new day is a new question; a stale answer never lands", async () => {
    const st = await miniStore();
    const { asks, load, marker } = recorder();
    let mapDay: Date | null = new Date(2026, 5, 15);
    const { result, rerender } = renderHook(() => useRegulations(st, MOCK, mapDay, load));
    await waitFor(() => expect(asks.length).toBe(1));
    expect(asks.map(({ target, day, weekday, year }) => ({ target, day, weekday, year })))
      .toEqual([{ target: MOCK, day: { month: 6, day: 15 }, weekday: "Monday", year: 2026 }]);

    mapDay = new Date(2026, 4, 15);
    rerender();
    await waitFor(() => expect(asks.length).toBe(2));
    expect(result.current.state).toBe("loading");
    expect({ day: asks[1]!.day, weekday: asks[1]!.weekday }).toEqual({ day: { month: 5, day: 15 }, weekday: "Friday" });

    await act(async () => { asks[1]!.resolve(marker("may15")); });
    await waitFor(() => expect(result.current.state).toBe("ready"));
    await act(async () => { asks[0]!.resolve(marker("jun15")); });       // the slower, older answer arrives last
    expect(result.current.value).toEqual(marker("may15"));

    rerender();                                                          // same day, same target: no new ask
    expect(asks.length).toBe(2);
  });

  it("mapDay null is today, read at call time", async () => {
    const st = await miniStore();
    const { asks, load } = recorder();
    renderHook(() => useRegulations(st, { kind: "section", handle: UNNAMED }, null, load));
    await waitFor(() => expect(asks.length).toBe(1));
    // today on the B.C. clock the app reads (UTC−7 all year, core clock.ts) — never the test runner's zone (vitest's
    // America/Vancouver tz data says UTC−8 in winter: 07:00–08:00 UTC it named yesterday, CI 2026-11-14)
    const now = bcNow();
    expect([asks[0]!.target, asks[0]!.day, asks[0]!.year])
      .toEqual([{ kind: "section", handle: UNNAMED }, { month: now.getMonth() + 1, day: now.getDate() }, now.getFullYear()]);   // as given
  });

  it("no store or no target: nothing asked", async () => {
    const { asks, load } = recorder();
    const a = renderHook(() => useRegulations(null, MOCK, null, load));
    const st = await miniStore();
    const b = renderHook(() => useRegulations(st, null, null, load));
    await act(async () => { await Promise.resolve(); });
    expect([a.result.current.state, b.result.current.state, asks.length]).toEqual(["loading", "loading", 0]);
  });
});

describe("useRegsPage", () => {
  it("no inputs: no page", () => {
    const { result } = renderHook(() => useRegsPage(null, DEFAULT_WHO, { month: 6, day: 15 }));
    expect(result.current).toBeNull();
  });
});

describe("useAnglerProfile", () => {
  it("9. starts as DEFAULT_WHO; a change in one mount is seen by another", () => {
    const a = renderHook(() => useAnglerProfile());
    const b = renderHook(() => useAnglerProfile());
    expect([a.result.current[0], b.result.current[0]]).toEqual([DEFAULT_WHO, DEFAULT_WHO]);
    const u16: Who = { age: "u16", residency: "non_resident" };
    act(() => a.result.current[1](u16));
    expect([a.result.current[0], b.result.current[0]]).toEqual([u16, u16]);
  });
});
