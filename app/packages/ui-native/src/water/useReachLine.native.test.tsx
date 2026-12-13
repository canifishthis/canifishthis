/**
 * (T1545) A PHONE'S UNNAMED REACH LINE (`useReachLine.native.ts`, imported by its own name: the tests run as the web): a second
 * reach replaces the first reach's line (never drawn on the other's map), and nothing is read or applied after the screen goes.
 */
import { renderHook, waitFor, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Lines = [number, number][][];
const reads: { box: number[]; res: (l: Lines) => void; rej: (e: unknown) => void }[] = [];
vi.mock("@app/map/corridors", () => ({
  corridorLines: (_at: unknown, _s: unknown, box: number[]) => new Promise<Lines>((res, rej) => { reads.push({ box, res, rej }); }),
}));
const failures: unknown[] = [];
vi.mock("@app/core", async (orig) => ({ ...(await orig<Record<string, unknown>>()), reportFailure: (e: unknown) => { failures.push(e); } }));
const { useReachLine } = await import("./useReachLine.native");

afterEach(() => { reads.length = 0; failures.length = 0; });

const AT = {} as never;
const BOX = [0, 0, 10, 10] as const;
/** a line well inside the first box tried (4.5..5.5), clear of its edge, so the growing read ends on its first read */
const lineAt = (k: number): Lines => [[[4.9 + k * 0.05, 5], [5 + k * 0.05, 5.05]]];

describe("(T1545) useReachLine", () => {
  it("reads nothing for a named water (not on) or with nothing to read", () => {
    renderHook(() => useReachLine(false, "a", AT, [1], BOX));
    renderHook(() => useReachLine(true, "a", AT, [], BOX));
    renderHook(() => useReachLine(true, "a", AT, [1], null));
    expect(reads).toHaveLength(0);
  });

  it("a second reach replaces the first reach's line: the first's late answer is never shown for the second", async () => {
    const h = renderHook((p: { key: string }) => useReachLine(true, p.key, AT, [1], BOX), { initialProps: { key: "A" } });
    await waitFor(() => expect(reads).toHaveLength(1));
    await act(async () => { reads[0]!.res(lineAt(1)); });
    await waitFor(() => expect(h.result.current?.lines).toEqual(lineAt(1)));
    // another reach: its own line is not there yet (the first's is never held up for it)
    h.rerender({ key: "B" });
    expect(h.result.current).toBeNull();
    await waitFor(() => expect(reads).toHaveLength(2));
    await act(async () => { reads[1]!.res(lineAt(2)); });
    await waitFor(() => expect(h.result.current?.lines).toEqual(lineAt(2)));
    expect(h.result.current?.frame).toEqual([5, 5, 5.1, 5.05]);
  });

  it("an answer for the first reach that comes after the second is asked for is dropped", async () => {
    const h = renderHook((p: { key: string }) => useReachLine(true, p.key, AT, [1], BOX), { initialProps: { key: "A" } });
    await waitFor(() => expect(reads).toHaveLength(1));
    h.rerender({ key: "B" });
    await waitFor(() => expect(reads).toHaveLength(2));
    await act(async () => { reads[0]!.res(lineAt(1)); reads[1]!.res(lineAt(2)); });
    await waitFor(() => expect(h.result.current?.lines).toEqual(lineAt(2)));
  });

  it("reads nothing after unmount: no further box is tried and the answer in flight is dropped, with no failure said", async () => {
    // a line on the first box's edge: the growing read would go on to the next box
    const edge: Lines = [[[0, 5], [0.1, 5.1]]];
    const h = renderHook(() => useReachLine(true, "A", AT, [1], BOX));
    await waitFor(() => expect(reads).toHaveLength(1));
    h.unmount();
    await act(async () => { reads[0]!.res(edge); await new Promise((r) => setTimeout(r, 0)); });
    expect(reads).toHaveLength(1);
    expect(failures).toEqual([]);
  });
});
