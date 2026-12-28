/** (T1603) A new install sends no install id until it has answered the first download's page; an answered one asks at its start. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { createFirstStart } from "@app/ui";
import { MapGuardRoot } from "./mapGuardRoot";

// its own device storage, empty for each test: test files share one page, and another file's stand-in may be there
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const URL_ = "https://feeds.invalid/map/start";
const mem = (id: boolean) => ({ v: null as string | null, read() { return this.v; }, write(t: string) { this.v = t; }, hadInstall: () => id });
const stub = () => {
  const f = vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify({ ok: true, step: 0, admitted: true })));
  vi.stubGlobal("fetch", f);
  return f;
};

describe("MapGuardRoot and the first download's page", () => {
  it("a new install asks nothing until it answers, then asks once", async () => {
    const f = stub(), first = createFirstStart(mem(false));
    render(<MapGuardRoot url={URL_} firstStart={first}>{null}</MapGuardRoot>);
    await act(async () => { await Promise.resolve(); });
    expect(f).not.toHaveBeenCalled();
    await act(async () => { first.answer(); });
    expect(f.mock.calls.map((c) => c[0])).toEqual([URL_]);
  });
  it("an install from before the page asks at its start, as before", async () => {
    const f = stub();
    await act(async () => { render(<MapGuardRoot url={URL_} firstStart={createFirstStart(mem(true))}>{null}</MapGuardRoot>); });
    expect(f).toHaveBeenCalledTimes(1);
  });
});
