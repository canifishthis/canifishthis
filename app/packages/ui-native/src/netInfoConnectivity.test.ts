/**
 * THE PHONE'S WORD ON BEING ONLINE (owner 2026-10-21 late: "Add network-status detection on phones (netinfo)"):
 * `@react-native-community/netinfo`'s state, read as `Connectivity`. NetInfo itself is replaced by a switch here (its
 * native module does not exist in jsdom); what is pinned is how its state is read, and the fallback when the module
 * is not linked (a dev client built before it was added): no source, the tile probe the only signal, as before.
 */
import { afterEach, describe, expect, it } from "vitest";
import { netInfoConnectivity, onlineFrom, type NetInfoLike, type NetInfoStateLike } from "./netInfoConnectivity";
import { setNetworkCost } from "./networkCost";

/** A NetInfo that reports what a test says, and records its listeners coming and going. */
function fakeNetInfo() {
  const log: string[] = [];
  let listener: ((s: NetInfoStateLike) => void) | null = null;
  const ni: NetInfoLike = {
    addEventListener(on) {
      log.push("listen");
      listener = on;
      return () => { log.push("unlisten"); listener = null; };
    },
  };
  return { ni, log, emit: (s: NetInfoStateLike) => listener?.(s) };
}

describe("onlineFrom: NetInfo's state as one yes/no", () => {
  it("offline only on a definite no; an unknown (null) is left to the tile probe", () => {
    const cases: NetInfoStateLike[] = [
      { isConnected: true, isInternetReachable: true }, { isConnected: true, isInternetReachable: null },
      { isConnected: null, isInternetReachable: null }, { isConnected: false, isInternetReachable: null },
      { isConnected: true, isInternetReachable: false }, { isConnected: false, isInternetReachable: false },
      { isConnected: true },
    ];
    expect(cases.map(onlineFrom)).toEqual([true, true, true, false, false, false, true]);
  });
});

describe("netInfoConnectivity", () => {
  it("watches; says each CHANGE once, starting from online; the subscription is NetInfo's listener", () => {
    const f = fakeNetInfo();
    const c = netInfoConnectivity(() => f.ni);
    const heard: string[] = [];
    const off = c.subscribe((on) => heard.push(`${on} (online() ${c.online()})`));
    f.emit({ isConnected: true, isInternetReachable: null });            // the first report: no change
    f.emit({ isConnected: true, isInternetReachable: false });           // wifi with no internet: offline
    f.emit({ isConnected: false, isInternetReachable: false });          // still offline: not said again
    f.emit({ isConnected: true, isInternetReachable: true });            // back
    off();
    f.emit({ isConnected: false, isInternetReachable: false });          // nobody listening: nothing heard
    expect([c.watches, c.probeWhileUp, heard, f.log]).toEqual([
      true, true, ["false (online() false)", "true (online() true)"], ["listen", "unlisten"]]);
  });

  it("the device already offline when the screen starts: online() says so from the first report", () => {
    const f = fakeNetInfo();
    const c = netInfoConnectivity(() => f.ni);
    const heard: boolean[] = [];
    c.subscribe((on) => heard.push(on));
    f.emit({ isConnected: false, isInternetReachable: false });
    expect([heard, c.online()]).toEqual([[false], false]);
  });

  it("(T255) every subscriber hears each change — not only the first to listen", () => {
    const subs = new Set<(s: NetInfoStateLike) => void>();
    const ni: NetInfoLike = { addEventListener(on) { subs.add(on); return () => { subs.delete(on); }; } };
    const emit = (s: NetInfoStateLike) => subs.forEach((f) => f(s));
    const c = netInfoConnectivity(() => ni);
    const a: boolean[] = [], b: boolean[] = [];
    c.subscribe((on) => a.push(on));
    c.subscribe((on) => b.push(on));
    emit({ isConnected: false, isInternetReachable: false });
    emit({ isConnected: true, isInternetReachable: true });
    expect([a, b, c.online()]).toEqual([[false, true], [false, true], true]);
  });

  it("NetInfo's module not linked (its import throws): no source — the tile probe is the phone's only signal", () => {
    const c = netInfoConnectivity(() => { throw new Error("NativeModule.RNCNetInfo is null"); });
    const heard: boolean[] = [];
    const off = c.subscribe((on) => heard.push(on));
    off();
    expect([c.watches, c.probeWhileUp, c.online(), heard]).toEqual([false, true, true, []]);
  });
});

describe("(T231) metered: cellular or an expensive connection holds a large download for Wi-Fi", () => {
  it("reads the type and the system's word; each change is told", async () => {
    const { meteredFrom } = await import("./netInfoConnectivity");
    expect([{ isConnected: true, type: "wifi" }, { isConnected: true, type: "cellular" },
            { isConnected: true, type: "wifi", details: { isConnectionExpensive: true } }].map(meteredFrom))
      .toEqual([false, true, true]);
    const listeners: ((s: NetInfoStateLike) => void)[] = [];
    const ni: NetInfoLike = { addEventListener(on) { listeners.push(on); return () => {}; } };
    const c = netInfoConnectivity(() => ni);
    expect(listeners.length).toBe(0);                       // nothing followed until it is asked
    expect(c.metered!()).toBe(false);
    const heard: boolean[] = [];
    c.watchMetered!((m) => heard.push(m));
    const emit = (s: NetInfoStateLike) => listeners.forEach((l) => l(s));
    emit({ isConnected: true, type: "cellular" });
    expect(c.metered!()).toBe(true);
    emit({ isConnected: true, type: "cellular" });
    emit({ isConnected: true, type: "wifi" });
    expect(heard).toEqual([true, false]);
  });

  it("(isbug-r64-two-1) no network at all says nothing of the next one: mobile data, a moment without signal, mobile data again is no change; Wi-Fi is", async () => {
    const f = fakeNetInfo(), listeners: ((s: NetInfoStateLike) => void)[] = [];
    let last: NetInfoStateLike = { isConnected: true, type: "cellular" };
    const ni: NetInfoLike = { ...f.ni, addEventListener(on) { listeners.push(on); on(last); return () => {}; } };   // NetInfo reports the state at once
    const c = netInfoConnectivity(() => ni);
    const emit = (s: NetInfoStateLike) => { last = s; listeners.forEach((l) => l(s)); };
    expect(await c.meteredNow!()).toBe(true);
    const heard: boolean[] = [];
    c.watchMetered!((m) => heard.push(m));
    emit({ isConnected: false, type: "none" });
    expect([c.metered!(), await c.meteredNow!(), heard]).toEqual([true, true, []]);
    emit({ isConnected: true, type: "cellular" });
    emit({ isConnected: false, type: "none" });
    expect(heard).toEqual([]);
    emit({ isConnected: true, type: "wifi" });
    expect([c.metered!(), heard]).toEqual([false, [false]]);
  });
});

describe("(T1765) the iPhone's own word: another phone's hotspot is mobile data", () => {
  afterEach(() => setNetworkCost(null));
  /** iOS as a test says it: the connection's cost, changed by `set` */
  function phone(costs: boolean) {
    const on = new Set<(c: boolean) => void>();
    setNetworkCost({ costsData: () => costs, watch: (f) => { on.add(f); return () => { on.delete(f); }; } });
    return { set: (c: boolean) => { costs = c; on.forEach((f) => f(c)); } };
  }
  const wifi: NetInfoStateLike = { isConnected: true, type: "wifi" };
  /** a NetInfo that says its present state to each new listener, as the real one does */
  function netInfo(state: NetInfoStateLike) {
    const on = new Set<(s: NetInfoStateLike) => void>();
    const ni: NetInfoLike = { addEventListener(f) { on.add(f); f(state); return () => { on.delete(f); }; } };
    return { ni, set: (s: NetInfoStateLike) => { state = s; on.forEach((f) => f(s)); } };
  }

  it("a hotspot, which NetInfo calls Wi-Fi, is metered; home Wi-Fi is not", async () => {
    const both = async (costs: boolean) => {
      phone(costs);
      const c = netInfoConnectivity(() => netInfo(wifi).ni);
      return [await c.meteredNow!(), c.metered!()];
    };
    expect([await both(true), await both(false)]).toEqual([[true, true], [false, false]]);
  });

  it("from home Wi-Fi to a hotspot and back, with no word from NetInfo: each change is told once", () => {
    const p = phone(false), c = netInfoConnectivity(() => netInfo(wifi).ni);
    const heard: boolean[] = [];
    const off = c.watchMetered!((m) => heard.push(m));
    p.set(true); p.set(true);
    expect(c.metered!()).toBe(true);
    p.set(false);
    off();
    p.set(true);
    expect(heard).toEqual([true, false]);
  });

  it("no network for a moment, on a hotspot or on mobile data: still metered, and nothing is told (T1109)", async () => {
    for (const [cost, state] of [[true, wifi], [false, { isConnected: true, type: "cellular" }]] as const) {
      const p = phone(cost), n = netInfo(state), c = netInfoConnectivity(() => n.ni);
      const heard: boolean[] = [];
      c.watchMetered!((m) => heard.push(m));
      n.set({ isConnected: false, type: "none" }); p.set(cost);      // the iPhone's half keeps its last word with no network (Swift)
      expect([c.metered!(), await c.meteredNow!(), heard]).toEqual([true, true, []]);
      n.set(wifi); p.set(false);                                     // home Wi-Fi
      expect([c.metered!(), heard]).toEqual([false, [false]]);
    }
  });

  it("the phone's own mobile data, said by both in either order, is one change", () => {
    const p = phone(false), n = netInfo(wifi), c = netInfoConnectivity(() => n.ni);
    const heard: boolean[] = [];
    c.watchMetered!((m) => heard.push(m));
    n.set({ isConnected: true, type: "cellular" }); p.set(true);
    p.set(false); n.set(wifi);
    expect(heard).toEqual([true, false]);
  });
});
