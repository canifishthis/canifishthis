/** (T1549) The binding: Android's module has the service calls; iOS's has none, so there is no service (resume on open). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mod = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));
vi.mock("expo", () => ({ requireOptionalNativeModule: () => mod.current }));

async function load() {
  vi.resetModules();
  return import("./corridorService.native");
}
const n = { title: "Downloading River 1", text: "42% · 18 of 43 MB", percent: 42, timeoutTitle: "t", timeoutText: "x" };

describe("corridorService binding (T1549)", () => {
  beforeEach(() => { mod.current = null; });

  it("no module, or the iPhone's module (no service calls): no service", async () => {
    expect((await load()).corridorService).toBeNull();
    mod.current = { jobs: vi.fn() };
    expect((await load()).corridorService).toBeNull();
  });

  it("Android: each call reaches the module with the channel's name and -1 for an unknown share", async () => {
    const m = { fgStart: vi.fn(async () => {}), fgUpdate: vi.fn(async () => {}), fgFinish: vi.fn(async () => {}),
                fgFail: vi.fn(async () => {}), fgHold: vi.fn(async () => {}), fgStop: vi.fn(async () => {}), askNotificationsOnce: vi.fn(async () => true) };
    mod.current = m;
    const s = (await load()).corridorService!;
    await s.start(n); await s.update({ ...n, percent: null }); await s.finish({ title: "a", text: "b" });
    await s.fail({ title: "c", text: "d" }); await s.stop(); await s.askNotifications();
    expect(m.fgStart).toHaveBeenCalledWith("Satellite map downloads", n.title, n.text, 42, "t", "x");
    expect(m.fgUpdate).toHaveBeenCalledWith(n.title, n.text, -1);
    expect(m.fgFinish).toHaveBeenCalledWith("a", "b");
    expect(m.fgFail).toHaveBeenCalledWith("c", "d");
    await s.hold({ title: "e", text: "f" });
    expect(m.fgHold).toHaveBeenCalledWith("e", "f");
    expect([m.fgStop.mock.calls.length, m.askNotificationsOnce.mock.calls.length]).toEqual([1, 1]);
  });
});
