/** P01: a spot is never lost silently. The store core over an in-memory file system, so every rule is proved once
 *  for both platforms. */
import { describe, expect, it } from "vitest";
import { openSpotsWith, SpotsCorrupt, SpotsUnread, type SpotsFs } from "./core";
import { setFailureSink } from "@app/core";
import { serialised } from "./queue";
import type { Spot } from "./model";

function memFs(init: Record<string, string> = {}) {
  const files = new Map(Object.entries(init));
  const fs: SpotsFs & { files: Map<string, string>; failRename?: string } = {
    files,
    exists: (n) => files.has(n),
    read: (n) => { const t = files.get(n); if (t === undefined) throw new Error(`no ${n}`); return t; },
    write: (n, t) => { files.set(n, t); },
    rename: (a, b) => {
      if (fs.failRename === a) throw new Error("crash");
      const t = files.get(a); if (t === undefined) throw new Error(`no ${a}`);
      files.delete(a); files.set(b, t);
    },
    remove: (n) => { files.delete(n); },
  };
  return fs;
}

/** The least a stored spot is (T1317): an id and one visit, with a day and a photo list. */
const spot = (id: string, title = id) =>
  ({ id, title, about: "", folder: null, visits: [{ id, visitedAt: 1, notes: "", photos: [] }] } as unknown as Spot);
const ids = (s: Spot[]) => s.map((x) => x.id);

describe("the spots store core (P01)", () => {
  it("a corrupt file followed by put: the file is kept aside, SpotsCorrupt is raised, nothing is written", async () => {
    const fs = memFs({ "s.json": "{not json" });
    const store = openSpotsWith(fs, "s.json", () => 42);
    await expect(store.put(spot("a"))).rejects.toBeInstanceOf(SpotsCorrupt);
    expect([...fs.files.entries()]).toEqual([["s.json.corrupt-42", "{not json"], ["s.json.set-aside", "s.json.corrupt-42"]]);
  });

  it("(T307) an EMPTY recovery copy is not read as no spots: kept aside and SpotsCorrupt raised (T446 emptied files)", async () => {
    const fs = memFs({ "s.json.bak": "" });
    const store = openSpotsWith(fs, "s.json", () => 7);
    await expect(store.list()).rejects.toBeInstanceOf(SpotsCorrupt);
    expect([...fs.files.keys()]).toEqual(["s.json.bak.corrupt-7", "s.json.set-aside"]);
    await store.put(spot("a"));                         // the next save is not wedged
    expect(ids(await store.list())).toEqual(["a"]);
  });

  it("(T307) an unreadable recovery copy is kept aside and SpotsCorrupt is raised, not a raw parse error", async () => {
    const fs = memFs({ "s.json.bak": "{not json" });
    const store = openSpotsWith(fs, "s.json", () => 7);
    await expect(store.put(spot("a"))).rejects.toBeInstanceOf(SpotsCorrupt);
    expect([...fs.files.keys()]).toEqual(["s.json.bak.corrupt-7", "s.json.set-aside"]);
    await store.put(spot("a"));                         // the next save is not wedged
    expect(ids(await store.list())).toEqual(["a"]);
  });

  // MUTATION: read inside the parse's `try` -> the good file is set aside and the next open reads the older copy, one spot short
  it.each(["s.json", "s.json.bak", "s.json.writing"])("(T1730) a failed read of %s sets nothing aside: said, nothing written, and the next read has every spot", async (file) => {
    const fs = memFs({ [file]: JSON.stringify([spot("a"), spot("b")]), ...(file === "s.json" ? { "s.json.bak": JSON.stringify([spot("a")]) } : {}) });
    const store = openSpotsWith(fs, "s.json"), before = [...fs.files.entries()], read = fs.read;
    let fails = 2;
    fs.read = (n) => { if (n === file && fails-- > 0) throw new Error("I/O error"); return read(n); };
    const e = await store.put(spot("c")).catch((x: unknown) => x);
    expect([e instanceof SpotsUnread, (e as Error).message, [...fs.files.entries()]])
      .toEqual([true, "The saved spots could not be read. Nothing was overwritten.", before]);
    fails = 1;                                          // one failed read, then a good one: nobody is told
    expect(ids(await store.list())).toEqual(["a", "b"]);
  });

  // MUTATION: drop `notText` -> a file damaged so that it is no text fails every open and every save, for good
  it("(T1730) a file whose bytes are no text is damaged, not unread: set aside once, and the next save works", async () => {
    const fs = memFs({ "s.json": "bad bytes", "s.json.bak": JSON.stringify([spot("a")]) }), read = fs.read;
    fs.read = (n) => { if (fs.files.get(n) === "bad bytes") throw new Error("not UTF-8"); return read(n); };
    fs.notText = (n) => fs.files.get(n) === "bad bytes";
    const store = openSpotsWith(fs, "s.json", () => 42);
    await expect(store.list()).rejects.toBeInstanceOf(SpotsCorrupt);
    expect(fs.files.get("s.json.corrupt-42")).toBe("bad bytes");
    await store.put(spot("b"));
    expect(ids(await store.list())).toEqual(["b", "a"]);
  });

  // MUTATION: let the failed move throw again -> the reader is told "not saved" of a spot that is saved
  it("(T1700) the new list is written whole and the move after it fails: the save counts, the failure is reported, the next load finishes the move", async () => {
    const fs = memFs();
    const store = openSpotsWith(fs, "s.json");
    await store.put(spot("a"));
    fs.failRename = "s.json.writing";                    // the new list is written, never moved into place
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    await store.put(spot("b"));
    stop();
    expect(reported.map((e) => (e as Error).message)).toEqual(["crash"]);
    // still not movable: `.writing` is the only copy of "b", so the next save is refused, never written over it
    // MUTATION: drop the refusal -> a torn write here would lose "b"
    const kept = fs.files.get("s.json.writing");
    await expect(store.put(spot("c"))).rejects.toThrow("the spots file could not be replaced");
    expect(fs.files.get("s.json.writing")).toBe(kept);
    fs.failRename = undefined;
    expect(ids(await openSpotsWith(fs, "s.json").list())).toEqual(["b", "a"]);
    expect([...fs.files.keys()].sort()).toEqual(["s.json", "s.json.bak"]);
    expect(ids(JSON.parse(fs.files.get("s.json")!) as Spot[])).toEqual(["b", "a"]);
  });

  it("(T1700) a write that fails is still a save that failed: said, and the list is as it was", async () => {
    const fs = memFs();
    const store = openSpotsWith(fs, "s.json");
    await store.put(spot("a"));
    const { write } = fs;
    fs.write = () => { throw new Error("disk full"); };
    await expect(store.put(spot("b"))).rejects.toThrow("disk full");
    fs.write = write;
    expect(ids(await store.list())).toEqual(["a"]);
  });

  it("a torn .writing is dropped and the last good file is read", async () => {
    const fs = memFs({ "s.json": JSON.stringify([spot("a")]), "s.json.writing": "[{\"id\": \"b\"" });
    expect(ids(await openSpotsWith(fs, "s.json").list())).toEqual(["a"]);
  });

  it("two concurrent puts keep both spots", async () => {
    const store = openSpotsWith(memFs(), "s.json");
    await Promise.all([store.put(spot("a")), store.put(spot("b"))]);
    expect(ids(await store.list()).sort()).toEqual(["a", "b"]);
  });

  it("remove during a refresh never resurrects the spot", async () => {
    const store = openSpotsWith(memFs(), "s.json");
    await store.put(spot("a"));
    const [seen] = await store.list();                    // the refresh read it…
    await store.remove("a");                              // …the reader deleted it meanwhile…
    await store.patch(seen!.id, (s) => ({ ...s, title: "filled" }));   // …and the refresh writes back
    expect(await store.list()).toEqual([]);
  });

  it("patch changes the spot as it is NOW, not as the refresh read it", async () => {
    const store = openSpotsWith(memFs(), "s.json");
    await store.put(spot("a", "old"));
    await store.put(spot("a", "edited"));
    await store.patch("a", (s) => ({ ...s, updatedAt: 5 }));
    expect(await store.get("a")).toEqual({ ...spot("a", "edited"), updatedAt: 5 });
  });

  it("a save keeps the previous file as .bak", async () => {
    const fs = memFs();
    const store = openSpotsWith(fs, "s.json");
    await store.put(spot("a"));
    await store.put(spot("b"));
    expect(JSON.parse(fs.files.get("s.json.bak")!).map((s: Spot) => s.id)).toEqual(["a"]);
  });

  it("a storage that refuses the write rejects the put (a web quota error is not swallowed)", async () => {
    const fs = memFs();
    fs.write = () => { throw new DOMException("full", "QuotaExceededError"); };
    await expect(openSpotsWith(fs, "s.json").put(spot("a"))).rejects.toThrow("full");
  });
});

describe("a spot saved before section ids were removed (owner 2026-10-20)", () => {
  // Spots already on people's phones carry `section` and a trace `path` of section handles. (T1317) The conversion of the
  // older app's file drops them (AGENTS 5), and the new file never holds them.
  const legacy = {
    id: "old", title: "Tamihi run", item: "it_42", section: 4242, lat: 49.09, lon: -121.96, visitedAt: 5,
    trace: { station: "08MH001", stationName: "Vedder", trust: "good", path: [4242, 4243, 4244], metres: null,
             reachMagnitude: 40, gaugeMagnitude: 80, lon: -121.96, lat: 49.09 },
    panel: { answer: { ok: false, why: "offline" }, areaKm2: 50, routesReady: true,
             rows: [{ station: "08MH001", route: { station: "08MH001", path: [4242, 4243] } }] },
  };

  it("loads without the section, with the trace's reach count in place of its handles", async () => {
    const fs = memFs({ "old.json": JSON.stringify([legacy]) });
    expect(await openSpotsWith(fs, "s.json", Date.now, undefined, { name: "old.json", marker: "s.converted" }).get("old")).toEqual({
      id: "old", title: "Tamihi run", item: "it_42", lat: 49.09, lon: -121.96, about: "", folder: null,
      visits: [{ id: "old", visitedAt: 5, notes: "", photos: [], rating: null, clarity: null,
                 trace: { station: "08MH001", stationName: "Vedder", trust: "good", reaches: 3, metres: null,
                          reachMagnitude: 40, gaugeMagnitude: 80, lon: -121.96, lat: 49.09 },
                 panel: { answer: { ok: false, why: "offline" }, areaKm2: 50, routesReady: true, rows: [{ station: "08MH001" }] } }],
    });
  });

  it("writes no section handle to the new file", async () => {
    const fs = memFs({ "old.json": JSON.stringify([legacy]) });
    await openSpotsWith(fs, "s.json", Date.now, undefined, { name: "old.json", marker: "s.converted" }).put(spot("new"));
    expect(fs.files.get("s.json")).not.toMatch(/section|"path"|424[234]/);
  });
});

describe("serialised", () => {
  it("runs jobs one at a time, in order, and a failure does not stop the queue", async () => {
    const q = serialised(), log: string[] = [];
    const job = (n: string, ms: number, fail = false) => () => new Promise<string>((res, rej) =>
      setTimeout(() => { log.push(n); fail ? rej(new Error(n)) : res(n); }, ms));
    const got = await Promise.allSettled([q(job("a", 20)), q(job("b", 1, true)), q(job("c", 1))]);
    expect(log).toEqual(["a", "b", "c"]);
    expect(got.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  });
});
