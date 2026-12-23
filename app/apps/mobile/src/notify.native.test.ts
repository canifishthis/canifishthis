/**
 * (T1791) THE PHONE'S NOTIFICATIONS (notify.native.ts): the two background tasks, how a notice is raised, the permission,
 * and what a tap opens. What the check itself decides is @app/data's (its own tests); the phone's modules are stand-ins.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Task = (e: { data?: unknown; error?: unknown }) => Promise<unknown>;
const phone = vi.hoisted(() => ({
  os: "android" as "android" | "ios", push: true, permission: "granted",
  log: [] as string[], tasks: new Map<string, unknown>(), registered: new Set<string>(), channelFails: false,
  raised: [] as unknown[], lastTap: null as unknown, taps: [] as Array<(r: unknown) => void>, handler: null as unknown,
  app: { state: "active", on: [] as Array<(s: string) => void> },
  check: null as unknown, checkFails: false, wake: { fired: 0, told: false, downloading: null as string | null }, woke: null as unknown,
}));
const failed = vi.hoisted(() => vi.fn());
vi.mock("react-native", () => ({
  Platform: { get OS() { return phone.os; } },
  Linking: { openSettings: async () => { throw new Error("no settings page"); } },
  AppState: {
    get currentState() { return phone.app.state; },
    addEventListener: (_: "change", f: (s: string) => void) => { phone.app.on.push(f); return { remove: () => phone.app.on.splice(phone.app.on.indexOf(f), 1) }; },
  },
}));
vi.mock("expo-background-task", () => ({
  BackgroundTaskResult: { Success: "success", Failed: "failed" },
  registerTaskAsync: async (t: string, o: { minimumInterval: number }) => { phone.registered.add(t); phone.log.push(`every ${o.minimumInterval} min`); },
  unregisterTaskAsync: async (t: string) => { phone.registered.delete(t); phone.log.push("stopped"); },
}));
vi.mock("expo-task-manager", () => ({
  defineTask: (name: string, run: unknown) => { phone.tasks.set(name, run); },
  isTaskRegisteredAsync: async (t: string) => phone.registered.has(t),
}));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: "high", DEFAULT: "default" },
  BackgroundNotificationTaskResult: { NewData: "new", NoData: "none", Failed: "failed" },
  setNotificationChannelAsync: async (id: string) => { if (phone.channelFails) throw new Error("no channels"); phone.log.push(`channel ${id}`); },
  scheduleNotificationAsync: async (n: unknown) => { phone.raised.push(n); phone.log.push("raised"); },
  getPermissionsAsync: async () => ({ status: phone.permission }),
  requestPermissionsAsync: async () => { phone.log.push("asked"); return { status: phone.permission }; },
  registerTaskAsync: async (t: string) => { phone.registered.add(t); },
  setNotificationHandler: (h: unknown) => { phone.handler = h; },
  getLastNotificationResponse: () => phone.lastTap,
  clearLastNotificationResponse: () => { phone.lastTap = null; },
  addNotificationResponseReceivedListener: (f: (r: unknown) => void) => { phone.taps.push(f); return { remove: () => phone.taps.splice(phone.taps.indexOf(f), 1) }; },
}));
vi.mock("@app/ui-native", () => ({ platformLine: () => "a phone" }));
vi.mock("./config", () => ({ APP_VERSION: { version: "1.0.0" }, PUSH_URL: "https://worker.test",
  ENDPOINTS: { base: "https://data.test", alertFeed: "https://data.test/obs", manifest: "https://data.test/manifest", channel: "main" } }));
vi.mock("./pushToken", () => ({ get pushSeam() { return phone.push ? { platform: "ios", token: async () => "t" } : null; } }));
vi.mock("@app/data/spots", async (real) => {
  const text = () => { let t: string | null = null; return { read: () => t, write: (x: string) => { t = x; }, drop: () => { phone.log.push("dropped"); } }; };
  return { ...await real<object>(), openHeldCopyStore: text, openNotifyStore: text, openPushStore: text };
});
vi.mock("@app/core", async (real) => ({ ...await real<object>(), reportFailure: (e: unknown) => { failed(String(e)); } }));
vi.mock("@app/data", async (real) => ({
  ...await real<object>(),
  runBackgroundCheck: async (c: unknown) => { phone.check = c; if (phone.checkFails) throw new Error("a defect"); return {}; },
  runWake: async (c: { updates: unknown }) => { phone.woke = c.updates; if (phone.checkFails) throw new Error("a defect"); return phone.wake; },
}));

const flush = () => new Promise((r) => setTimeout(r, 0));
const load = async (o: Partial<typeof phone> = {}) => { Object.assign(phone, o); vi.resetModules(); const m = await import("./notify.native"); await flush(); return m; };
const task = (word: string) => phone.tasks.get([...phone.tasks.keys()].find((k) => k.endsWith(word))!) as Task;
type Check = { notify: (n: unknown) => Promise<void>; allowed: () => Promise<boolean>; makeRoom: () => void };
const NOTICE = { title: "River up", body: "Now", channel: "gauges", data: { kind: "gauge", water: "w" } };

beforeEach(() => {
  Object.assign(phone, { os: "android", push: true, permission: "granted", channelFails: false, lastTap: null, handler: null, check: null,
                         checkFails: false, wake: { fired: 0, told: false, downloading: null }, woke: null });
  for (const l of [phone.log, phone.raised, phone.taps, phone.app.on]) l.length = 0;
  phone.app.state = "active";
  phone.tasks.clear(); phone.registered.clear(); failed.mockClear();
});

describe("the periodic check", () => {
  it("is defined as the file loads (a start with the app closed mounts nothing), and says how it went", async () => {
    await load();
    expect(await task("check")({})).toBe("success");
    phone.checkFails = true;
    expect([await task("check")({}), failed.mock.calls]).toEqual(["failed", [["Error: a defect"]]]);
  });
  it("runs every 15 minutes while something is on: asked for once, stopped once", async () => {
    const { notifications } = await load();
    for (const on of [true, true, false, false]) await notifications!.platform.schedule(on);
    expect(phone.log).toEqual(["every 15 min", "stopped"]);
  });
  it("raises only while the phone allows it, and can drop its kept copies to make room", async () => {
    await load();
    await task("check")({});
    const c = phone.check as Check;
    expect(await c.allowed()).toBe(true);
    phone.permission = "denied";
    expect(await c.allowed()).toBe(false);
    c.makeRoom();
    expect(phone.log).toEqual(["dropped", "dropped", "dropped"]);
  });
});

describe("raising a notice", () => {
  const raise = async (n = 1) => { await task("check")({}); for (let i = 0; i < n; i++) await (phone.check as Check).notify(NOTICE); };
  const content = { title: "River up", body: "Now", data: NOTICE.data };
  it("Android: the three channels are made first, once, and the notice goes to its own", async () => {
    await load();
    await raise(2);
    expect(phone.log).toEqual(["channel gauges", "channel updates", "channel app", "raised", "raised"]);
    expect(phone.raised[0]).toEqual({ content, trigger: { channelId: "gauges" } });
  });
  it("Android: channels that could not be made are made at the next notice, not given up", async () => {
    await load({ channelFails: true });
    await expect(raise()).rejects.toThrow("no channels");
    phone.channelFails = false;
    await raise();
    expect(phone.raised.length).toBe(1);
  });
  it("iPhone: no channels, shown at once", async () => {
    await load({ os: "ios" });
    await raise();
    expect([phone.log, phone.raised]).toEqual([["raised"], [{ content, trigger: null }]]);
  });
  it("one raised while the app is open is shown too, without a sound", async () => {
    await load();
    expect(await (phone.handler as { handleNotification: () => Promise<unknown> }).handleNotification())
      .toEqual({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false });
  });
});

describe("the permission", () => {
  it("is read without asking; Android asks only once a channel exists", async () => {
    const { platform } = (await load({ permission: "undetermined" })).notifications!;
    expect([await platform.permission(), phone.log]).toEqual(["undetermined", []]);
    phone.permission = "denied";
    expect([await platform.ask(), phone.log]).toEqual(["denied", ["channel gauges", "channel updates", "channel app", "asked"]]);
  });
  it("is read again on each return to the front, not on each word from the phone", async () => {
    const { platform } = (await load()).notifications!;
    const back = vi.fn(), stop = platform.onResume!(back);
    for (const s of ["active", "background", "active", "active"]) phone.app.on[0]!(s);
    expect(back.mock.calls.length).toBe(1);
    stop();
    expect(phone.app.on).toEqual([]);
  });
  it("a settings page that does not open is reported", async () => {
    (await load()).notifications!.platform.openSettings();
    await flush();
    expect(failed.mock.calls).toEqual([["Error: no settings page"]]);
  });
});

describe("the push that wakes the app", () => {
  it("a build with no push defines no task and offers no push", async () => {
    const { notifications } = await load({ push: false });
    expect([phone.tasks.size, phone.registered.size, "push" in notifications!.platform]).toEqual([1, 0, false]);
  });
  it("checks through the app's own update service, and says whether anything was new", async () => {
    const { setWakeUpdates } = await load({ os: "ios" });
    expect(phone.registered.size).toBe(1);
    expect([await task("wake")({ data: {} }), phone.woke]).toEqual(["none", null]);
    const updates = { check: async () => {}, snapshot: () => ({}) } as unknown as Parameters<typeof setWakeUpdates>[0];
    setWakeUpdates(updates);
    phone.wake.downloading = "r-new";
    expect([await task("wake")({ data: {} }), phone.woke === updates]).toEqual(["new", true]);
  });
  it("a tap that reaches the same task is not a wake-up; a failure is reported and said", async () => {
    await load();
    phone.woke = "not asked";
    expect([await task("wake")({ data: { actionIdentifier: "tap" } }), phone.woke]).toEqual(["none", "not asked"]);
    expect(await task("wake")({ error: "refused" })).toBe("failed");
    phone.checkFails = true;
    expect(await task("wake")({ data: {} })).toBe("failed");
    expect(failed.mock.calls).toEqual([["refused"], ["Error: a defect"]]);
  });
});

describe("a tap on a notification", () => {
  const tap = (data: unknown) => ({ notification: { request: { content: { data } } } });
  it("the one that started the app comes first and once; later ones as they are tapped, until the app stops listening", async () => {
    const { onTap } = await load({ lastTap: tap({ kind: "gauge", water: "a" }) });
    const on = vi.fn(), stop = onTap(on);
    phone.taps[0]!(tap({ kind: "update" }));
    expect(on.mock.calls).toEqual([[{ kind: "gauge", water: "a" }], [{ kind: "update" }]]);
    stop();
    expect(phone.taps).toEqual([]);
  });
  it("the one that started the app is not opened again by a screen made anew", async () => {
    const { onTap } = await load({ lastTap: tap({ kind: "gauge", water: "a" }) });
    const on = vi.fn();
    onTap(on)();
    onTap(on);
    expect(on.mock.calls.length).toBe(1);
  });
  it("one that is not ours opens nothing", async () => {
    const { onTap } = await load({ lastTap: tap({ kind: "other" }) });
    const on = vi.fn();
    onTap(on);
    phone.taps[0]!(tap(null));
    expect(on.mock.calls).toEqual([]);
  });
});
