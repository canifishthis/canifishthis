/**
 * (T390) useAppUpdate: asked on every opening and every return to the app, never offline; the answer is kept (shown at
 * once on the next opening); a failed check or
 * start is said and reported (the connection's never reported); the button is immediate for the strong prompt.
 * (T888) the popup on opening: once per version (Not now kept in the same file), the bell keeps the update, held while
 * the Shell says so, never without a platform way (the web); the strong prompt every opening.
 * Mounted (jsdom) because it is a hook.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { APP_UPDATE_WORDS, duringExternalFlow, EXTERNAL_FLOW_GRACE_MS, environmentError, setFailureSink, wallIso } from "@app/core";
import { RESTART_LOOK_MS, useAppUpdate, type AppUpdateControl, type AppUpdateNews, type AppUpdatePort } from "./appUpdate";
import { useDraft } from "./drafts";
import { holdLink } from "./linkHold";

afterEach(cleanup);
const mem = (t: string | null = null) => ({ read: () => t, write: (x: string) => { t = x; } });
const today = wallIso(new Date());
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function port(o: { check?: () => Promise<{ available: boolean; version: string | null; resuming?: boolean }>;
                   start?: (x: { immediate: boolean }) => Promise<"downloading" | "opened" | "listing" | "none">;
                   installed?: string; channel?: AppUpdatePort["channel"] } = {}) {
  const calls = { check: 0, start: [] as boolean[] };
  const p: AppUpdatePort = {
    channel: o.channel ?? "play", installed: o.installed ?? "0.5.0",
    check: () => { calls.check++; return o.check ? o.check() : Promise.resolve({ available: true, version: "0.6.0" }); },
    start: (x) => { calls.start.push(x.immediate); return o.start ? o.start(x) : Promise.resolve("downloading"); },
  };
  return { p, calls };
}

function Probe({ p, store, offline = false, tooOld = false, needs = null, resume = 0, held = false, bell = false, onStarted, out }: {
  p: AppUpdatePort | null; store: ReturnType<typeof mem>; offline?: boolean; tooOld?: boolean; needs?: string | null; resume?: number;
  held?: boolean; bell?: boolean; onStarted?: () => void; out: { c?: AppUpdateControl | null } }) {
  out.c = useAppUpdate(p, store, { offline, tooOld, needs, resume, held, bell, onStarted });
  return null;
}

describe("useAppUpdate", () => {
  it("asks on opening and keeps the answer: the next opening shows it at once and asks again", async () => {
    const store = mem(), { p, calls } = port(), out: { c?: AppUpdateControl | null } = {};
    const first = render(<Probe p={p} store={store} out={out} />);
    await flush();
    expect(calls.check).toBe(1);
    expect(out.c!.vm).toMatchObject({ strength: "gentle", text: "Version 0.6.0 of the app is available." });
    expect(JSON.parse(store.read()!)).toEqual({ day: today, available: true, version: "0.6.0", notes: null, popped: null, installed: "0.5.0" });
    first.unmount();
    const second = render(<Probe p={p} store={store} out={out} />);
    expect(out.c!.vm?.strength).toBe("gentle");   // the kept answer, before the new ask lands
    await flush();
    expect(calls.check).toBe(2);
    // (T390 11-05) each return to the app asks again, the same day: 0.6.0 missed 0.6.1 behind a daily cap
    second.rerender(<Probe p={p} store={store} resume={1} out={out} />);
    await flush();
    expect(calls.check).toBe(3);
  });
  it("offline: never asked, nothing said; back online it asks", async () => {
    const store = mem(JSON.stringify({ day: "2020-01-01", available: true, version: "0.6.0", installed: "0.5.0" })), { p, calls } = port();
    const out: { c?: AppUpdateControl | null } = {};
    const r = render(<Probe p={p} store={store} offline out={out} />);
    await flush();
    expect([calls.check, out.c!.vm]).toEqual([0, null]);
    r.rerender(<Probe p={p} store={store} out={out} />);
    await flush();
    expect(calls.check).toBe(1);
  });
  it("a failed check shows no notice and is reported once; a dropped line is neither; nothing is kept for either", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const store = mem(), out: { c?: AppUpdateControl | null } = {};
      const { p } = port({ check: () => Promise.reject(new Error("ERR_CHECK_FOR_UPDATE")) });
      render(<Probe p={p} store={store} out={out} />);
      await flush();
      expect(out.c!.vm).toBeNull();
      expect(out.c!.popup).toBeNull();
      expect(got).toHaveLength(1);
      expect(store.read()).toBeNull();
      cleanup();
      const store2 = mem(), out2: { c?: AppUpdateControl | null } = {};
      const off = port({ check: () => Promise.reject(environmentError(new Error("Network request failed"))) });
      render(<Probe p={off.p} store={store2} out={out2} />);
      await flush();
      expect([out2.c!.vm, store2.read(), got.length]).toEqual([null, null, 1]);
    } finally { undo(); }
  });
  it("(T595) a phone with no Play service: a known state, said as one and never reported", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const out: { c?: AppUpdateControl | null } = {};
      const { p } = port({ check: () => Promise.reject(new Error("Failed to bind to the service")) });
      render(<Probe p={p} store={mem()} out={out} />);
      await flush();
      expect(out.c!.vm).toMatchObject({ text: "This phone has no Google Play to ask, so the app cannot check for a newer version.",
                                       failed: false, button: null });
      expect(got).toEqual([]);
    } finally { undo(); }
  });
  it("(T1763) Play's own no to this phone (-10, -6) says nothing and is not reported; another Play error is", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const says = (n: number, words: string) => new Error(`Failed to check for updates: ${n}: Install Error(${n}): ${words}`);
      for (const e of [says(-10, "The app is not owned by any user on this device."), says(-6, "The download/install is not allowed, due to the current device state")]) {
        const out: { c?: AppUpdateControl | null } = {};
        const r = render(<Probe p={port({ check: () => Promise.reject(e) }).p} store={mem()} out={out} />);
        await flush();
        expect([out.c!.vm, got]).toEqual([null, []]);
        r.unmount();
      }
      render(<Probe p={port({ check: () => Promise.reject(says(-100, "An internal error occurred.")) }).p} store={mem()} out={{}} />);
      await flush();
      expect(got).toHaveLength(1);
      // the same no to the button: said, and not reported
      const out: { c?: AppUpdateControl | null } = {};
      render(<Probe p={port({ check: () => Promise.resolve({ available: true, version: null }),
        start: () => Promise.reject(says(-6, "The download/install is not allowed, due to the current device state")) }).p} store={mem()} out={out} />);
      await flush();
      act(() => out.c!.update());
      await flush();
      expect(out.c!.vm).toMatchObject({ said: "The update could not start.", failed: true });
      expect(got).toHaveLength(1);
    } finally { undo(); }
  });
  it("the strong prompt: Update starts the immediate flow; a failed start is said and reported", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const store = mem(), out: { c?: AppUpdateControl | null } = {};
      const ok = port({ check: () => Promise.resolve({ available: true, version: null }) });
      const r = render(<Probe p={ok.p} store={store} tooOld out={out} />);
      await flush();
      expect(out.c!.vm).toMatchObject({ strength: "strong", button: { immediate: true } });
      act(() => out.c!.update());
      await flush();
      expect(ok.calls.start).toEqual([true]);
      expect(out.c!.vm).toMatchObject({ said: "Downloading the update. The app restarts when it is ready.", button: null });
      r.unmount();
      const bad = port({ start: () => Promise.reject(new Error("ERR_START_UPDATE")) });
      render(<Probe p={bad.p} store={store} tooOld out={out} />);
      act(() => out.c!.update());
      await flush();
      expect(out.c!.vm).toMatchObject({ said: "The update could not start.", failed: true, button: { label: "Update" } });
      expect(got).toHaveLength(1);
    } finally { undo(); }
  });
  it("(T1073) the strong prompt, the store not offering the app, or its check failing: no Update button; the failure reported once", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const no = port({ check: () => Promise.resolve({ available: false, version: null }) });
      const out: { c?: AppUpdateControl | null } = {};
      const r = render(<Probe p={no.p} store={mem()} tooOld out={out} />);
      await flush();
      expect(out.c!.vm).toMatchObject({ strength: "strong", button: null, offered: false });
      expect(got).toEqual([]);
      r.unmount();
      const bad = port({ check: () => Promise.reject(new Error("ERR_CHECK_FOR_UPDATE")) });
      render(<Probe p={bad.p} store={mem()} tooOld out={out} />);
      await flush();
      expect(out.c!.vm).toMatchObject({ strength: "strong", button: null, offered: false });
      expect(got).toHaveLength(1);
    } finally { undo(); }
  });
  it("no platform way (the web): only the strong prompt, with no button", async () => {
    const out: { c?: AppUpdateControl | null } = {};
    const r = render(<Probe p={null} store={mem()} out={out} />);
    expect(out.c).toBeNull();
    r.rerender(<Probe p={null} store={mem()} tooOld out={out} />);
    expect(out.c!.vm).toMatchObject({ strength: "strong", button: null });
  });
});

describe("(T888) the popup on opening", () => {
  const versions = (v: string, installed?: string) =>
    port({ check: () => Promise.resolve({ available: true, version: v }), ...(installed ? { installed } : {}) });
  it("shows once per version: Not now keeps it answered across openings, and the bell keeps the update", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const { p } = versions("0.8.2");
    const first = render(<Probe p={p} store={store} out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "0.8.2", title: "Version 0.8.2 is out", strength: "gentle" });
    act(() => out.c!.dismiss());
    expect(out.c!.popup).toBeNull();
    // the bell keeps it, counted, with its one button
    expect(out.c!.vm).toMatchObject({ strength: "gentle", counts: true, button: { label: "Update" } });
    expect(JSON.parse(store.read()!).popped).toBe("0.8.2");
    first.unmount();
    // the next opening: the same version, asked again: no popup, the bell still has it
    render(<Probe p={p} store={store} out={out} />);
    expect(out.c!.popup).toBeNull();
    await flush();
    expect([out.c!.popup, out.c!.vm?.counts]).toEqual([null, true]);
    expect(JSON.parse(store.read()!).popped).toBe("0.8.2");   // a new check keeps the answer
    cleanup();
    // a newer version later: the popup again
    render(<Probe p={versions("0.8.3").p} store={store} out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "0.8.3", title: "Version 0.8.3 is out" });
  });
  it("its Update starts the store's flow and, once under way, answers the version", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const { p, calls } = versions("0.8.2");
    render(<Probe p={p} store={store} out={out} />);
    await flush();
    act(() => out.c!.popupUpdate());
    expect(out.c!.popup).toMatchObject({ said: "Starting the update…", button: null });
    await flush();
    expect(calls.start).toEqual([false]);
    expect(out.c!.popup).toBeNull();
    expect(out.c!.vm).toMatchObject({ said: "Downloading the update. The app restarts when it is ready." });
    expect(JSON.parse(store.read()!).popped).toBe("0.8.2");
  });
  it("a start that fails stays up and says so; the version is not answered", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const bad = port({ check: () => Promise.resolve({ available: true, version: "0.8.2" }),
                       start: () => Promise.reject(environmentError(new Error("Network request failed"))) });
    render(<Probe p={bad.p} store={store} out={out} />);
    await flush();
    act(() => out.c!.popupUpdate());
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "0.8.2", said: "No connection. Try again when you are online.", failed: true });
    expect(JSON.parse(store.read()!).popped).toBeNull();
  });
  it("waits while held (the first-run notice, the walkthrough) and comes up once it is not", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const { p } = versions("0.8.2");
    const r = render(<Probe p={p} store={store} held out={out} />);
    await flush();
    expect([out.c!.popup, out.c!.vm?.counts]).toEqual([null, true]);   // held: the bell has it already
    r.rerender(<Probe p={p} store={store} out={out} />);
    expect(out.c!.popup).toMatchObject({ key: "0.8.2" });
  });
  it("not when the app is current, nor on the web (no platform way)", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={port({ check: () => Promise.resolve({ available: false, version: null }) }).p} store={store} out={out} />);
    await flush();
    expect([out.c!.popup, out.c!.vm]).toEqual([null, null]);
    cleanup();
    render(<Probe p={null} store={mem(JSON.stringify({ day: today, available: true, version: "0.8.2" }))} tooOld out={out} />);
    expect(out.c!.popup).toBeNull();
  });
  it("the strong prompt (new data needs this app) comes up on every opening; Not now hides it for this run only", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const { p } = port({ check: () => Promise.resolve({ available: true, version: null }) });
    const first = render(<Probe p={p} store={store} tooOld out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ strength: "strong", title: "New data needs the latest app",
                                         sub: "The app keeps using the data it has until it is updated." });
    act(() => out.c!.dismiss());
    expect(out.c!.popup).toBeNull();
    expect(out.c!.vm?.strength).toBe("strong");
    first.unmount();
    render(<Probe p={p} store={store} tooOld out={out} />);
    expect(out.c!.popup?.strength).toBe("strong");
  });
  it("(finding 2) a kept check for the version now installed never pops, before or after the new check", async () => {
    // 0.8.2 was kept as available (no popup answered: updated from the bell, or by the store itself); 0.8.2 is installed now
    const store = mem(JSON.stringify({ day: today, available: true, version: "0.8.2", notes: null, popped: null }));
    const out: { c?: AppUpdateControl | null } = {};
    let done!: (r: { available: boolean; version: string | null }) => void;
    const { p } = port({ installed: "0.8.2", check: () => new Promise((r) => { done = r; }) });
    render(<Probe p={p} store={store} out={out} />);
    await flush();
    // the check has not answered yet: the kept 0.8.2 is dropped, neither the popup nor the bell says it
    expect([out.c!.popup, out.c!.vm]).toEqual([null, null]);
    await act(async () => { done({ available: false, version: null }); });
    expect([out.c!.popup, out.c!.vm]).toEqual([null, null]);
    // a kept check for a version still above the installed one is shown at once, as before
    cleanup();
    render(<Probe p={port({ installed: "0.8.1", check: () => new Promise(() => {}) }).p}
                  store={mem(JSON.stringify({ day: today, available: true, version: "0.8.2", installed: "0.8.1" }))} out={out} />);
    expect(out.c!.popup).toMatchObject({ key: "0.8.2", title: "Version 0.8.2 is out" });
  });
  it("(T1073) a kept 'available' from version X, now running Y: nothing shows before the fresh check, even with no version named", async () => {
    // updated through the Play Store app: the kept answer named no version, so only the asking version can say it is stale
    const store = mem(JSON.stringify({ day: today, available: true, version: null, notes: null, popped: null, installed: "0.8.1" }));
    const out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={port({ installed: "0.8.2", check: () => new Promise(() => {}) }).p} store={store} out={out} />);
    await flush();
    expect([out.c!.vm, out.c!.popup]).toEqual([null, null]);
    cleanup();
    // the same file on the version that asked is shown at once
    render(<Probe p={port({ installed: "0.8.1", check: () => new Promise(() => {}) }).p} store={store} out={out} />);
    expect(out.c!.vm).toMatchObject({ strength: "gentle", text: "A new version of the app is available." });
  });
  it("(T1073) the strong prompt: no popup while the check is pending; Not now once the store said no does not hide the popup with Update when it offers it", async () => {
    const out: { c?: AppUpdateControl | null } = {};
    let answer: { available: boolean; version: string | null } = { available: false, version: null };
    // pending: nothing to say yet, so no popup (and so nothing to dismiss)
    const pending = port({ check: () => new Promise(() => {}) });
    const r0 = render(<Probe p={pending.p} store={mem()} tooOld out={out} />);
    await flush();
    expect(out.c!.popup).toBeNull();
    expect(out.c!.vm).toMatchObject({ strength: "strong", text: "New data needs a newer app.", button: null });
    r0.unmount();
    // the store says no: the not-offered popup; Not now
    const { p } = port({ check: () => Promise.resolve(answer) });
    const store = mem();
    const r = render(<Probe p={p} store={store} tooOld out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "needed-wait", title: "New data needs a newer app", button: null });
    act(() => out.c!.dismiss());
    expect(out.c!.popup).toBeNull();
    // the app is shown again later in the same run and Play now offers it: the popup with Update is there
    answer = { available: true, version: null };
    r.rerender(<Probe p={p} store={store} tooOld resume={1} out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "needed", title: "New data needs the latest app", button: { label: "Update", immediate: true } });
  });
  it("(T1175) a kept 'current' from version X, now running Y: never 'not available for your phone yet' before the fresh check", async () => {
    const kept = JSON.stringify({ day: today, available: false, version: null, notes: null, popped: null, installed: "0.8.1" });
    const waiting = (installed: string) => port({ installed, check: () => new Promise(() => {}) }).p;
    const out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={waiting("0.8.2")} store={mem(kept)} tooOld needs="0.8.3" out={out} />);
    await flush();
    expect([out.c!.vm?.text, out.c!.popup]).toEqual(["New data needs a newer app.", null]);
    cleanup();
    // a failed first start: the way to update comes after the first render, and the old answer is still dropped
    const store = mem(kept), late = waiting("0.8.2");
    const r = render(<Probe p={null} store={store} out={out} />);
    r.rerender(<Probe p={late} store={store} tooOld needs="0.8.3" out={out} />);
    expect(out.c!.vm?.text).toBe("New data needs a newer app.");
    cleanup();
    // the same file on the version that asked is shown at once
    render(<Probe p={waiting("0.8.1")} store={mem(kept)} tooOld needs="0.8.3" out={out} />);
    expect(out.c!.vm?.text).toBe("New data needs a newer app. It is not available for your phone yet.");
  });
  it("(T1175) Update waits for the store build that reads the data; Not now before it does not hide it", async () => {
    let version = "0.8.2";
    const { p } = port({ installed: "0.8.1", check: () => Promise.resolve({ available: true, version }) });
    const out: { c?: AppUpdateControl | null } = {}, store = mem();
    const r = render(<Probe p={p} store={store} tooOld needs="0.8.3" out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "needed-wait", button: null, whatsNew: null });
    act(() => out.c!.dismiss());
    version = "0.8.3";
    r.rerender(<Probe p={p} store={store} tooOld needs="0.8.3" resume={1} out={out} />);
    await flush();
    expect(out.c!.popup).toMatchObject({ key: "needed", button: { label: "Update", immediate: true } });
  });
  it("(T1175) an interrupted update keeps its button, now and from the kept answer on the next opening", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={port({ check: () => Promise.resolve({ available: true, version: null, resuming: true }) }).p}
                  store={store} tooOld needs="0.8.3" out={out} />);
    await flush();
    expect(out.c!.vm?.button).toEqual({ label: "Update", immediate: true });
    cleanup();
    render(<Probe p={port({ check: () => new Promise(() => {}) }).p} store={store} tooOld needs="0.8.3" out={out} />);
    expect(out.c!.vm?.button).toEqual({ label: "Update", immediate: true });
  });
  it("(T1073) the staging APK's failed check is still said and reported; a store's is not said", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const out: { c?: AppUpdateControl | null } = {};
      const { p } = port({ channel: "apk-page", check: () => Promise.reject(new Error("HTTP 404 for latest.json")) });
      render(<Probe p={p} store={mem()} out={out} />);
      await flush();
      expect(out.c!.vm).toMatchObject({ text: "Could not check for a newer version of the app.", failed: true, button: null });
      expect(got).toHaveLength(1);
    } finally { undo(); }
  });
  it("(finding 3) the bell's sheet shown while the version is due answers it: closing the bell pops nothing", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    const { p, calls } = versions("0.8.2");
    // opened from the new-version notification: the bell is up (the popup is held behind it) and shows the update
    const r = render(<Probe p={p} store={store} held bell out={out} />);
    await flush();
    expect(out.c!.popup).toBeNull();
    expect(JSON.parse(store.read()!).popped).toBe("0.8.2");
    // the bell's Update, then the bell closes: no popup (it would say "Downloading…" with no button)
    act(() => out.c!.update());
    await flush();
    expect(calls.start).toEqual([false]);
    r.rerender(<Probe p={p} store={store} out={out} />);
    expect(out.c!.popup).toBeNull();
    expect(out.c!.vm).toMatchObject({ said: "Downloading the update. The app restarts when it is ready." });
  });
  it("(finding 5) a newer build of the SAME version: the bell says it, the popup never (its title is the version)", async () => {
    const store = mem(), out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={versions("0.8.2", "0.8.2").p} store={store} out={out} />);
    await flush();
    expect(out.c!.popup).toBeNull();
    expect(out.c!.vm).toMatchObject({ counts: true, text: "Version 0.8.2 of the app is available." });
    expect(JSON.parse(store.read()!).popped).toBeNull();
  });
});

describe("(T2046) the popup's Update says what comes next, once the popup has gone", () => {
  afterEach(cleanup);
  const pressed = async (press: (c: AppUpdateControl) => void, answer: "downloading" | "opened") => {
    const onStarted = vi.fn(), out: { c?: AppUpdateControl | null } = {};
    const p: AppUpdatePort = { channel: "play", installed: "0.5.0", check: async () => ({ available: true, version: "0.6.0" }), start: async () => answer };
    render(<Probe p={p} store={mem()} onStarted={onStarted} out={out} />);
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    await act(async () => { press(out.c!); await new Promise((r) => setTimeout(r, 0)); });
    const got = [out.c!.popup === null, onStarted.mock.calls.length];
    cleanup();
    return got;
  };
  it("a download from the popup; not a store page, and not the bell's own button, which says it under itself", async () => {
    expect([await pressed((c) => c.popupUpdate(), "downloading"), await pressed((c) => c.popupUpdate(), "opened"),
            await pressed((c) => c.update(), "downloading")]).toEqual([[true, 1], [true, 0], [false, 0]]);
  });
});

describe("(T1765) what Play tells after the button", () => {
  // each test an hour after the one before: a phone's own flow is over for the next (`EXTERNAL_FLOW_GRACE_MS`)
  let clock = Date.now();
  beforeEach(() => { vi.useFakeTimers({ now: clock += 3_600_000 }); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  /** the Play port with a store that a test speaks for; `finished` counts the restarts */
  function followed(o: { finish?: () => Promise<void> } = {}) {
    let tell: ((n: AppUpdateNews) => void) | null = null;
    const n = { finished: 0 };
    const p: AppUpdatePort = {
      channel: "play", installed: "0.5.0",
      check: () => Promise.resolve({ available: true, version: "0.6.0" }),
      start: () => Promise.resolve("downloading"),
      follow: (on) => { tell = on; return () => { tell = null; }; },
      finish: () => { n.finished++; return o.finish ? o.finish() : Promise.resolve(); },
    };
    return { p, n, tell: (x: AppUpdateNews) => act(() => { tell?.(x); }), heard: () => tell !== null };
  }
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  function Writing({ on }: { on: boolean }) { useDraft(on); return null; }

  it("'No thanks' on Google's screen, or a failed download: the Update button comes back, and nothing is said to download", async () => {
    const f = followed(), store = mem(), out: { c?: AppUpdateControl | null } = {};
    const r = render(<Probe p={f.p} store={store} out={out} />);
    await pass(0);
    act(() => out.c!.update());
    await pass(0);
    expect([out.c!.vm!.said, out.c!.vm!.button]).toEqual([APP_UPDATE_WORDS.downloading, null]);
    f.tell("stopped");
    expect([out.c!.vm!.said, out.c!.vm!.button?.label, f.n.finished]).toEqual([null, "Update", 0]);
    r.unmount();
    expect(f.heard()).toBe(false);
  });

  it("downloaded while nothing is being written: installed at once, one time", async () => {
    const f = followed();
    render(<Probe p={f.p} store={mem()} out={{}} />);
    await pass(0);
    f.tell("downloaded");
    expect(f.n.finished).toBe(1);
    await pass(10 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(1);
  });

  it("(T2090) downloaded while a tapped link is being read: waits until it has opened", async () => {
    const f = followed(), opened = holdLink();
    render(<Probe p={f.p} store={mem()} out={{}} />);
    await pass(0);
    f.tell("downloaded");
    await pass(5 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(0);
    opened();
    await pass(3 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(1);
  });

  it("downloaded while a visit is typed: waits for as long as that takes, then a moment more for the save", async () => {
    const f = followed();
    const page = (on: boolean) => <><Probe p={f.p} store={store} out={out} /><Writing on={on} /></>;
    const store = mem(), out = {};
    const r = render(page(true));
    await pass(0);
    f.tell("downloaded");
    await pass(600 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(0);
    r.rerender(page(false));
    await pass(RESTART_LOOK_MS);
    expect(f.n.finished).toBe(0);
    await pass(2 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(1);
  });

  it("nor from under one of the phone's own flows (the camera, a permission)", async () => {
    const f = followed();
    render(<Probe p={f.p} store={mem()} out={{}} />);
    await pass(0);
    let end = () => {};
    const flow = duringExternalFlow(() => new Promise<void>((res) => { end = res; }));
    f.tell("downloaded");
    await pass(60 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(0);
    end(); await flow;
    await pass(EXTERNAL_FLOW_GRACE_MS + 4 * RESTART_LOOK_MS);
    expect(f.n.finished).toBe(1);
  });

  it("Play took the install and the app still stands: the button is back, not 'Downloading' for good", async () => {
    const f = followed(), out: { c?: AppUpdateControl | null } = {};
    render(<Probe p={f.p} store={mem()} out={out} />);
    await pass(0);
    act(() => out.c!.update());
    await pass(0);
    f.tell("downloaded");
    await pass(0);
    expect([out.c!.vm!.said, out.c!.vm!.button?.label, f.n.finished]).toEqual([null, "Update", 1]);
  });

  it("an install Play refuses now (a low battery) is said, and is no error report", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const f = followed({ finish: () => Promise.reject(new Error("-6: Install Error(-6): not allowed")) });
      const out: { c?: AppUpdateControl | null } = {};
      render(<Probe p={f.p} store={mem()} out={out} />);
      await pass(0);
      f.tell("downloaded");
      await pass(0);
      expect([out.c!.vm!.said, got.length]).toEqual([APP_UPDATE_WORDS.startFailed, 0]);
    } finally { undo(); }
  });

  it("an install that fails is said and reported, and the button is back", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const f = followed({ finish: () => Promise.reject(new Error("no")) }), out: { c?: AppUpdateControl | null } = {};
      render(<Probe p={f.p} store={mem()} out={out} />);
      await pass(0);
      f.tell("downloaded");
      await pass(5 * RESTART_LOOK_MS);
      expect([out.c!.vm!.said, out.c!.vm!.button?.label, got.length, f.n.finished]).toEqual([APP_UPDATE_WORDS.startFailed, "Update", 1, 1]);
    } finally { undo(); }
  });
});
