/** (T1415) The phone's satellite probe request: the native module's status, its "no answer", and its refusal, said. */
import { describe, expect, it, vi } from "vitest";

vi.mock("expo", () => ({ requireNativeModule: () => { throw new Error("not in a test"); } }));
const { imageryTileStatus } = await import("./imageryStatus");
const URL = "https://api.mapbox.com/v4/mapbox.satellite/0/0/0.jpg70";

describe("imageryTileStatus (T1415)", () => {
  it("hands the URL and timeout to the module and answers its status; 0 is no answer", async () => {
    const asked: string[] = [];
    const mod = (status: number) => () => ({ status: async (u: string, t: number) => { asked.push(`${u} ${t}`); return status; } });
    expect([await imageryTileStatus(URL, 8000, mod(200)), await imageryTileStatus(URL, 8000, mod(403)),
            await imageryTileStatus(URL, 8000, mod(0))]).toEqual([
      { status: 200, why: "HTTP 200" }, { status: 403, why: "HTTP 403" },
      { status: undefined, why: "no answer in 8000 ms or no network" }]);
    expect(asked).toEqual([`${URL} 8000`, `${URL} 8000`, `${URL} 8000`]);
  });
  it("a module that rejects (no token in the build) or is missing is a refusal (401), logged by name", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const rejects = () => ({ status: async () => { throw new Error("this build holds no Mapbox token"); } });
    expect([await imageryTileStatus(URL, 8000, rejects), await imageryTileStatus(URL, 8000)]).toEqual([
      { status: 401, why: "the native probe refused: this build holds no Mapbox token" },
      { status: 401, why: "the native probe refused: not in a test" }]);
    expect(err.mock.calls.map((c) => c[0])).toEqual([
      "[imagery] the native probe refused: this build holds no Mapbox token", "[imagery] the native probe refused: not in a test"]);
    err.mockRestore();
  });
  it("a module that never answers is no answer once the deadline (timeoutMs + 500 ms) has passed", async () => {
    vi.useFakeTimers();
    const hangs = () => ({ status: () => new Promise<number>(() => {}) });
    const r = imageryTileStatus(URL, 1000, hangs);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await r).toEqual({ status: undefined, why: "no answer in 1000 ms or no network" });
    vi.useRealTimers();
  });
});
