/** (T277, T1415) The satellite probe: a "down" is asked once more before it is said; a refusal is said at once. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { imageryProbe } from "./imageryProbe";

const T = "https://example.test/tile/{z}/{y}/{x}";
afterEach(() => { vi.unstubAllGlobals(); });

describe("imageryProbe (T277, T1415)", () => {
  it("one failed request is asked again: a second answer is up", async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error("dropped")).mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal("fetch", f);
    expect(await imageryProbe(T, 1000, 1)()).toBe("up");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("two failures are down, and the log says why", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await imageryProbe(T, 1000, 1)()).toBe("down");
    expect(warn).toHaveBeenCalledWith("[imagery] satellite tile probe: down (HTTP 503), twice");
    warn.mockRestore();
  });
  it("a first up asks nothing more", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", f);
    expect(await imageryProbe(T)()).toBe("up");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("(T1415) 401 / 403 are refused and 429 limited, each said after ONE request; a network error is down", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    const seen: string[] = [];
    for (const status of [401, 403, 429]) {
      const f = vi.fn().mockResolvedValue({ ok: false, status });
      vi.stubGlobal("fetch", f);
      seen.push(`${status} ${await imageryProbe(T, 1000, 1)()} ${f.mock.calls.length}`);
    }
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    seen.push(`none ${await imageryProbe(T, 1000, 1)()}`);
    expect(seen).toEqual(["401 refused 1", "403 refused 1", "429 limited 1", "none down"]);
    expect(warn.mock.calls.map((c) => c[0])).toEqual([
      "[imagery] satellite tile probe: refused (HTTP 401)", "[imagery] satellite tile probe: refused (HTTP 403)",
      "[imagery] satellite tile probe: limited (HTTP 429)", "[imagery] satellite tile probe: down (offline), twice"]);
    warn.mockRestore();
  });
});
