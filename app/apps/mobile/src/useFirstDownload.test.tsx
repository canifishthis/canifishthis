/** (T1795) May the release be downloaded now: the first download's questions, by the real hook, and what each answer keeps. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ metered: false, watch: null as ((m: boolean) => void) | null, stopped: 0, allowed: false, asked: 0, leave: null as (() => void) | null }));
vi.mock("@app/ui-native", () => ({ connectivity: { meteredNow: async () => h.metered, watchMetered: (f: (m: boolean) => void) => { h.watch = f; return () => { h.stopped++; }; } } }));
vi.mock("./bgDownload", () => ({ backgroundDownloads: { notificationsAllowed: async () => h.allowed, askNotifications: () => { h.asked++; return new Promise<void>((r) => { h.leave = r; }); } } }));
const { useFirstDownload } = await import("./useFirstDownload");
const BYTES = 200 * 1024 * 1024;
afterEach(() => { cleanup(); Object.assign(h, { metered: false, watch: null, stopped: 0, allowed: false, asked: 0 }); });

function setup({ answered = false, setting = "ask", phone = true } = {}) {
  const kept: string[] = []; let yes = answered;
  const updates = { current: { snapshot: () => ({ mobileData: setting }), setMobileData: (m: string) => { kept.push(m); setting = m; } } } as never;
  const firstStart = { answered: () => yes, answer: () => { yes = true; kept.push("answered"); } };
  const { result } = renderHook(() => useFirstDownload({ phone, firstStart, updates }));
  let said: string | null = null;
  const decide = () => act(async () => { said = null; void result.current.gate!.decide(BYTES).then((a) => { said = a; }); });
  return { result, kept, decide, said: () => said };
}

describe("(T1603) a new install is asked on its own page, on Wi-Fi too", () => {
  it("on Wi-Fi: asked once, goes on, keeps no mobile-data setting; never asked again", async () => {
    const t = setup();
    await t.decide();
    expect([t.said(), t.result.current.asking, t.result.current.firstAsk]).toMatchObject([null, true, { bytes: BYTES, metered: false }]);
    await act(async () => t.result.current.firstAsk!.answer("now"));
    expect([t.said(), t.result.current.asking, t.kept, t.result.current.mobileSaved]).toEqual(["go", false, ["answered"], false]);
    await t.decide();
    expect([t.said(), t.result.current.firstAsk]).toEqual(["go", null]);
  });
  it.each([["now", "go", "always"], ["wifi", "wifi", "wifi"]] as const)("on mobile data its answer %s is the mobile-data setting too, said on the screen", async (a, says, keeps) => {
    h.metered = true;
    const t = setup();
    await t.decide();
    expect(t.result.current.firstAsk).toMatchObject({ metered: true });
    await act(async () => t.result.current.firstAsk!.answer(a));
    expect([t.said(), t.kept, t.result.current.mobileSaved]).toEqual([says, ["answered", keeps], true]);
  });
  it("asked on Wi-Fi, and the phone has left it since: the mobile-data question follows", async () => {
    const t = setup();
    await t.decide();
    h.metered = true;
    await act(async () => t.result.current.firstAsk!.answer("now"));
    expect([t.said(), t.result.current.firstAsk, t.result.current.asking]).toEqual([null, null, true]);
    await act(async () => t.result.current.mobileAsk!.answer("wifi"));
    expect([t.said(), t.kept]).toEqual(["wifi", ["answered", "wifi"]]);
  });
});

describe("(T298) a large download on mobile data after that", () => {
  it.each([["always", "go"], ["wifi", "wifi"]])("the setting %s decides, with no question", async (setting, says) => {
    h.metered = true;
    const t = setup({ answered: true, setting });
    await t.decide();
    expect([t.said(), t.result.current.asking, t.kept]).toEqual([says, false, []]);
  });
  it("on Ask it is asked once, and the answer is kept as the setting", async () => {
    h.metered = true;
    const t = setup({ answered: true });
    await t.decide();
    await act(async () => t.result.current.mobileAsk!.answer("now"));
    expect([t.said(), t.kept, t.result.current.mobileAsk, t.result.current.mobileSaved]).toEqual(["go", ["always"], null, true]);
    await t.decide();
    expect(t.said()).toBe("go");
  });
  it("held for Wi-Fi: it goes when Wi-Fi is up, or when the reader says now, and stops listening", async () => {
    const t = setup({ answered: true });
    expect(await t.result.current.gate!.untilAllowed()).toBe("wifi");      // on Wi-Fi already: at once
    h.metered = true;
    for (const [end, says] of [[() => h.watch!(false), "wifi"], [() => t.result.current.wifiWait!(), "now"]] as const) {
      let got: string | null = null; h.stopped = 0;
      await act(async () => { void t.result.current.gate!.untilAllowed().then((r) => { got = r; }); });
      await act(async () => h.watch!(true));
      expect([got, typeof t.result.current.wifiWait]).toEqual([null, "function"]);
      await act(async () => end());
      expect([got, t.result.current.wifiWait, h.stopped]).toEqual([says, null, 1]);
    }
  });
});

describe("the leave to notify, and the web", () => {
  it("Android 13+: asked with why on the screen while the system asks; not when it is given already", async () => {
    const t = setup();
    let done: Promise<void>;
    await act(async () => { done = t.result.current.beforeBackground(); });
    expect([h.asked, t.result.current.askingNotify, t.result.current.asking]).toEqual([1, true, true]);
    await act(async () => { h.leave!(); await done; });
    expect(t.result.current.asking).toBe(false);
    h.allowed = true;
    await act(async () => { await t.result.current.beforeBackground(); });
    expect(h.asked).toBe(1);
  });
  it("the web has no gate", () => { expect(setup({ phone: false }).result.current.gate).toBeNull(); });
});
