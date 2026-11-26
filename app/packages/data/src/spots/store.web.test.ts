/**
 * (T633 item 6, T585 F14 the web half) THE GAUGES' KEPT WEEK IN A BROWSER: one record of whole text in IndexedDB, read
 * later than a phone's file (`load`), so a page opened again holds the week the last visit kept. The fake IndexedDB is
 * only the calls the store makes.
 */
import { describe, expect, it } from "vitest";
import { isEnvironment, setFailureSink } from "@app/core";
import { gaugeHistory } from "../feed/history";
import { openGaugeHistoryStore } from "./store.web";

function fakeIdb(o: { refusePut?: boolean; clearedOnce?: boolean } = {}) {
  let opens = 0;
  const data = new Map<string, Map<IDBValidKey, unknown>>();
  const later = (f: () => void) => queueMicrotask(f);
  const request = <T>(fn: () => T) => {
    const r = {} as { result?: T; onsuccess?: () => void; onerror?: () => void; error?: unknown };
    later(() => { try { r.result = fn(); r.onsuccess?.(); } catch (e) { r.error = e; r.onerror?.(); } });
    return r;
  };
  const db = {
    objectStoreNames: { contains: (s: string) => data.has(s) },
    createObjectStore: (s: string) => { data.set(s, new Map()); },
    transaction: () => ({ objectStore: (n: string) => ({
      get: (k: IDBValidKey) => request(() => data.get(n)!.get(k)),
      put: (v: unknown, k: IDBValidKey) => request(() => { if (o.clearedOnce && opens === 1) { o.clearedOnce = false; throw Object.assign(new Error("Database deleted by request of the user"), { name: "UnknownError" }); } if (o.refusePut) throw new Error("QuotaExceededError"); data.get(n)!.set(k, v); return k; }),
    }) }),
  };
  const factory = { open: () => {
    opens++;
    const r = {} as { result?: unknown; onupgradeneeded?: () => void; onsuccess?: () => void };
    later(() => { r.result = db; r.onupgradeneeded?.(); r.onsuccess?.(); });
    return r;
  } };
  return { factory: factory as unknown as IDBFactory, data, opens: () => opens };
}
const settle = () => new Promise((r) => setTimeout(r, 5));
const NOW = Date.parse("2026-10-30T21:00:00Z");
const ROWS: [string, number, number][] = [["2026-10-30T20:00:00Z", 1.1, 20], ["2026-10-30T20:30:00Z", 1.2, 21]];

describe("the gauges' kept week in a browser (T633 item 6)", () => {
  it("nothing kept reads as nothing; what one visit keeps, the next page load holds", async () => {
    const { factory, data } = fakeIdb();
    const first = openGaugeHistoryStore(factory);
    expect([first.read(), await first.load!()]).toEqual([null, null]);
    const h = gaugeHistory(first, { now: () => NOW });
    await h.ready();
    h.noteObs({ fetchedAt: "2026-10-30T20:35:00Z", stations: { "08MH001": ROWS } });
    h.flush();
    await settle();
    expect(typeof data.get("kept")!.get("week")).toBe("string");
    // the next page load: a new store over the same IndexedDB
    const again = gaugeHistory(openGaugeHistoryStore(factory), { now: () => NOW });
    await again.ready();
    const f = again.file("08MH001")!;
    expect([f.kept, f.recent, f.fetchedAt]).toEqual([true, ROWS, "2026-10-30T20:35:00.000Z"]);
  });

  it("a browser with no IndexedDB: said as the environment's (not reported), the session keeps its own week", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    const store = openGaugeHistoryStore(undefined);
    const why = await store.load!().then(() => null, (e: unknown) => e);
    const h = gaugeHistory(store, { now: () => NOW });
    await h.ready();
    h.noteObs({ fetchedAt: "2026-10-30T20:35:00Z", stations: { "08MH001": ROWS } });
    h.flush();
    await settle();
    undo();
    expect([(why as Error).message, isEnvironment(why), seen, h.file("08MH001")!.recent!.length])
      .toEqual(["This browser is not letting the app keep the gauges' week.", true, [], 2]);
  });

  it("a write the browser refuses is reported (once), never thrown into the feed", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    const store = openGaugeHistoryStore(fakeIdb({ refusePut: true }).factory);
    store.write("a"); store.write("b");
    await settle();
    undo();
    expect(seen.map((e) => (e as Error).message)).toEqual(["QuotaExceededError"]);
  });

  it("the browser clearing its saved data mid-session (T1092): said plainly, not reported, and the next write opens afresh and works", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    const { factory, data, opens } = fakeIdb({ clearedOnce: true });
    const store = openGaugeHistoryStore(factory);
    store.write("first");        // the connection is the browser's to clear: this write meets "Database deleted by request of the user"
    await settle();
    store.write("second");
    await settle();
    undo();
    expect([seen, opens(), data.get("kept")!.get("week")]).toEqual([[], 2, "second"]);
  });
});

describe("(T1317, T1334) spots and folders in a browser", () => {
  const fakeStorage = () => {
    const m = new Map<string, string>();
    return { m, s: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); },
                     removeItem: (k: string) => { m.delete(k); } } as unknown as Storage };
  };

  it("the key every older app wrote is converted into the new key and never changed; folders have a key of their own", async () => {
    const { m, s } = fakeStorage();
    const was = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", { value: s, configurable: true });
    try {
      const { openSpots, openFolders } = await import("./store.web");
      const old = JSON.stringify([{ id: "o", title: "t", notes: "Park here.", visitedAt: 3, photos: [] }]);
      m.set("canifishthis.spots.v1", old);
      expect((await openSpots().list()).map((x) => [x.id, x.about])).toEqual([["o", "Park here."]]);
      expect(m.get("canifishthis.spots.v1")).toBe(old);
      expect(JSON.parse(m.get("canifishthis.spots.v2")!)[0].visits[0].id).toBe("o");
      expect(m.has("canifishthis.spots.v2.converted")).toBe(true);
      expect(openFolders().load()).toEqual([]);
      openFolders().save([{ id: "f", name: "Lakes" }]);
      expect(m.get("canifishthis.folders.v1")).toBe("[{\"id\":\"f\",\"name\":\"Lakes\"}]");
      m.set("canifishthis.folders.v1", "{torn");
      expect(() => openFolders().load()).toThrow(/The spot folders could not be read/);
      // (T1317 review) converted, then the new key gone with nothing set aside: the old key read again, and said
      const said: unknown[] = [];
      const stop = setFailureSink((e) => { said.push(e); });
      m.delete("canifishthis.spots.v2");
      m.delete("canifishthis.spots.v2.bak");
      expect((await openSpots().list()).map((x) => x.id)).toEqual(["o"]);
      expect(said.map((e) => (e as Error).message)).toEqual(["Spots: canifishthis.spots.v2 was gone after the conversion, "
        + "with nothing set aside; the older app's file (canifishthis.spots.v1) is read again"]);
      // set aside (unreadable, said then): no spots, the old key not read
      m.set("canifishthis.spots.v2", "{torn");
      await expect(openSpots().list()).rejects.toThrow(/kept as canifishthis\.spots\.v2\.corrupt-/);
      m.delete("canifishthis.spots.v2.bak");
      expect(await openSpots().list()).toEqual([]);
      expect(said).toHaveLength(1);
      stop();
    } finally {
      Object.defineProperty(globalThis, "localStorage", { value: was, configurable: true });
    }
  });

  it("an old list too big for the browser to store again: said whole, the old key untouched, nothing half written", async () => {
    const { m, s } = fakeStorage();
    const set = s.setItem.bind(s);
    (s as { setItem: Storage["setItem"] }).setItem = (k, v) => {
      if (k.startsWith("canifishthis.spots.v2")) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      set(k, v);
    };
    const was = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", { value: s, configurable: true });
    try {
      const { openSpots } = await import("./store.web");
      const old = JSON.stringify([{ id: "o", title: "t", notes: "", visitedAt: 3, photos: [] }]);
      m.set("canifishthis.spots.v1", old);
      await expect(openSpots().list()).rejects.toThrow("Your saved spots could not be moved to this version's file: this "
        + "device would not store them (The quota has been exceeded.). Nothing was changed; they are still in canifishthis.spots.v1.");
      expect([...m.entries()]).toEqual([["canifishthis.spots.v1", old]]);
    } finally {
      Object.defineProperty(globalThis, "localStorage", { value: was, configurable: true });
    }
  });
});
