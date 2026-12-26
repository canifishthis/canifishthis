/**
 * (T1976, r81-twin-5) "ACCESS INFORMATION COULD NOT LOAD" ASKS AGAIN: by the reader's Try again, and by itself 15 seconds after a failure.
 * The line stays until the answer is in. A file that is here and holds no row for the page is a defect of the release: asking
 * again would say the same, so it has no Try again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { AccessDraw } from "@app/core";
import { useAccessNotices } from "./regs";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const FRAME = { tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: [] }], text: "No public access here." };
const FILE = { part: () => FRAME, section: () => FRAME };
const store = { navRows: async () => ({ sections: [] }) as never, partLengths: async () => new Map() };
const subject = { kind: "part", item: "gnis:1", ord: 1, partIx: 0, parts: 1 } as never;
/** a release whose access file is lost while `lost()`; counts the asks */
const release = (lost: () => boolean, file: unknown = FILE) => {
  const asks = { n: 0 };
  return { asks, loader: { accessTags: async () => { asks.n++; if (lost()) throw new Error("lost"); return file; } } as never };
};
const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const said = (v: AccessDraw | null | undefined) => (v?.kind === "failed" ? `failed${v.again ? ", Try again" : ""}` : v?.kind === "tags" ? v.frame.text : v?.kind);

describe("(T1976) the access line asks again", () => {
  it("Try again brings the tags; the line stays until they are in", async () => {
    let lost = true;
    const { loader } = release(() => lost), seen: (string | undefined)[] = [];
    const r = renderHook(() => { const a = useAccessNotices(loader, store, subject); seen.push(said(a.value)); return a; });
    await settle();
    expect(said(r.result.current.value)).toBe("failed, Try again");
    lost = false;
    const from = seen.length;
    act(() => { (r.result.current.value as Extract<AccessDraw, { kind: "failed" }>).again!(); });
    await settle();
    expect(said(r.result.current.value)).toBe("No public access here.");
    expect([...new Set(seen.slice(from))]).toEqual(["failed, Try again", "No public access here."]);
  });
  it("by itself after 15 seconds, then after 30 more; no more asks once the answer is in", async () => {
    let lost = true;
    const { loader, asks } = release(() => lost);
    const r = renderHook(() => useAccessNotices(loader, store, subject));
    await settle();
    const first = asks.n;
    await settle(14_000);
    expect(asks.n).toBe(first);
    await settle(2_000);
    expect([asks.n, said(r.result.current.value)]).toEqual([first + 1, "failed, Try again"]);
    lost = false;
    await settle(31_000);
    expect([asks.n, said(r.result.current.value)]).toEqual([first + 2, "No public access here."]);
    await settle(600_000);
    expect(asks.n).toBe(first + 2);
  });
  it("a file with no row for the page: the line alone, not asked again", async () => {
    const { loader, asks } = release(() => false, { part: () => { throw new Error("no row"); }, section: () => FRAME });
    const r = renderHook(() => useAccessNotices(loader, store, subject));
    await settle();
    const first = asks.n;
    await settle(600_000);
    expect([asks.n, said(r.result.current.value)]).toEqual([first, "failed"]);
  });
});
