// @vitest-environment node
/** (T1911) a region's depth charts saved on a phone: whole or not at all, held for Wi-Fi, stopped, gone on with, made new, removed. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setFailureSink, type ChartPack } from "@app/core";
import { sha256Hex } from "../sha256";
import { chartSaver, packPath, tablePath } from "./chartPacks";
import type { DownloadTo } from "./install";

const enc = (s: string) => new TextEncoder().encode(s);
const pack = (body: string, table = `{"files":"${body}"}`) => ({ body: enc(body), text: enc(table),
  p: { lakes: 3, bytes: body.length, sha256: sha256Hex(enc(body)), table: sha256Hex(enc(table)) } satisfies ChartPack });
const A = pack("charts of one"), A2 = pack("newer charts of one"), B = pack("charts of two");

let disk: Map<string, Uint8Array>;
let server: Map<string, ReturnType<typeof pack>>;
let metered: boolean, online: boolean, free: number, watcher: () => void, reported: string[];
/** a download that waits: let it end, or cut it */
let gate: { end: () => void; fail: (e: Error) => void }[];
let hold: boolean;
/** the server's list, and a file's removal, held back until let go */
let listed: Promise<void>, removed: Promise<void>;
beforeEach(() => { disk = new Map(); server = new Map([["1", A], ["2", B]]); metered = false; online = true; free = 1e9; watcher = () => {}; reported = []; gate = []; hold = false; listed = removed = Promise.resolve();
  undo = setFailureSink((e) => { reported.push((e as Error).message); }); });
let undo = () => {};
afterEach(() => undo());

const make = () => {
  const toDisk = (signal: AbortSignal): DownloadTo => async (url, path, e, onBytes) => {
    const from = server.get(url.split(" ")[0]!)!;
    disk.set(`${path}.part`, from.body.slice(0, 4)); onBytes?.(4);
    if (hold) await new Promise<void>((end, fail) => { gate.push({ end, fail }); signal.addEventListener("abort", () => fail(new Error("stopped"))); });
    if (sha256Hex(from.body) !== e.sha256) { disk.delete(`${path}.part`); throw new Error("not the index's bytes"); }
    disk.delete(`${path}.part`); disk.set(path, from.body);
  };
  return chartSaver({
    dev: { stoppable: toDisk, space: { free: async () => free, size: async (p) => disk.get(p)?.length ?? 0 },
           fs: { exists: async (p) => disk.has(p), read: async (p) => disk.get(p)!, write: async (p, b) => { disk.set(p, b); },
                 rename: async (a, b) => { disk.set(b, disk.get(a)!); disk.delete(a); }, remove: async (p) => { await removed; disk.delete(p); },
                 list: async (d) => [...disk.keys()].filter((k) => k.startsWith(`${d}/`)).map((k) => k.slice(d.length + 1)) } },
    fetchBytes: async (url) => server.get(url.split(" ")[0]!)!.text, url: (r, what) => `${r} ${what}`,
    offered: async () => { await listed; return new Map([...server].map(([r, x]) => [r, x.p])); }, tick: 0,
    net: { metered: () => metered, online: () => online, watch: (f) => { watcher = f; } },
  });
};
const files = () => [...disk.keys()].filter((k) => !k.endsWith("saved.json")).sort();
const both = (x: typeof A) => [packPath(x.p), tablePath(x.p)].sort();
const state = (s: ReturnType<typeof make>, r = "1") => s.get().get(r)?.state ?? null;
const begun = async () => { const s = make(); s.setWifiOnly(true); await s.start(); return s; };

it("a region is saved whole, and is there after a restart; removed, nothing of it is left", async () => {
  const s = await begun();
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  await vi.waitFor(() => expect(files()).toEqual(both(A)));
  const again = await begun();
  expect(again.get().get("1")).toEqual({ state: "kept", had: A.p, want: null, bytes: 0 });
  await again.act("1", "remove", A.p);
  expect([state(again), files(), reported]).toEqual([null, [], []]);
});

it("on mobile data it waits, and goes on when Wi-Fi is there or the setting is off; a running one is held", async () => {
  const s = await begun();
  metered = true;
  await s.act("1", "save", A.p);
  expect([state(s), files()]).toEqual(["waiting-wifi", []]);
  hold = true; metered = false; watcher();
  await vi.waitFor(() => expect(gate.length).toBe(1));
  metered = true; watcher();
  expect(state(s)).toBe("waiting-wifi");
  hold = false; s.setWifiOnly(false);
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  expect(reported).toEqual([]);
});

it("until the setting is known, nothing comes over mobile data", async () => {
  metered = true;
  const s = make(); await s.start();
  await s.act("1", "save", A.p);
  expect(state(s)).toBe("waiting-wifi");
});

it("Stop deletes what came and says nothing failed", async () => {
  const s = await begun(); hold = true;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  expect(s.get().get("1")).toMatchObject({ state: "downloading", bytes: 4 });
  await s.act("1", "stop", A.p);
  expect([state(s), files(), reported]).toEqual([null, [], []]);
});

it("the app closed in a download: it goes on at the next start, with the server's file of that day", async () => {
  const s = await begun(); hold = true;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  hold = false; server.set("1", A2);
  const next = await begun();
  await vi.waitFor(() => expect(state(next)).toBe("kept"));
  expect(next.get().get("1")!.had).toEqual(A2.p);
  await vi.waitFor(() => expect(files()).toEqual(both(A2)));
});

it("a newer copy: the one on the phone stays until it is whole, also when the new one fails or is stopped", async () => {
  const s = await begun();
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  hold = true; server.set("1", A2);
  await s.act("1", "update", A2.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  expect(s.get().get("1")!.had).toEqual(A.p);
  await s.act("1", "stop", A2.p);
  expect([s.get().get("1"), files()]).toEqual([{ state: "kept", had: A.p, want: null, bytes: 0 }, both(A)]);
  await s.act("1", "update", A2.p);
  await vi.waitFor(() => expect(gate.length).toBe(2));
  gate[1]!.fail(new Error("no line"));
  await vi.waitFor(() => expect(state(s)).toBe("failed"));
  expect([s.get().get("1")!.had, reported]).toEqual([A.p, ["no line"]]);
  hold = false; watcher();                                          // the line is back: it goes on by itself
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  await vi.waitFor(() => expect(files()).toEqual(both(A2)));
});

it("with no line a failed one is left until it is back; other bytes than the index names are refused", async () => {
  const s = await begun();
  server.set("1", { ...A, body: A2.body });
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("failed"));
  online = false; watcher();
  expect([state(s), reported]).toEqual(["failed", ["not the index's bytes"]]);
  server.set("1", { ...A, text: A2.text });
  disk.clear();
  await s.act("1", "retry", A.p);
  await vi.waitFor(() => expect(reported[1]).toBe("depth charts of region 1: the table is not the one the index names"));
});

it("the server's charts were changed after the list was read: the new file is what is saved, at once and at Try again", async () => {
  const s = await begun();
  server.set("1", A2);
  await s.act("1", "save", A.p);                                    // the list in hand still names the old one
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  await vi.waitFor(() => expect(files()).toEqual(both(A2)));
  expect([s.get().get("1")!.had, reported]).toEqual([A2.p, []]);

  hold = true;
  await s.act("2", "save", B.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  gate[0]!.fail(new Error("no line"));
  await vi.waitFor(() => expect(state(s, "2")).toBe("failed"));
  hold = false; server.set("2", A);
  await s.act("2", "retry", B.p);
  await vi.waitFor(() => expect(s.get().get("2")).toEqual({ state: "kept", had: A.p, want: null, bytes: 0 }));
  expect(reported).toEqual(["no line"]);
});

it("Stop while Try again asks the server: it stays stopped", async () => {
  const s = await begun(); hold = true;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  gate[0]!.fail(new Error("no line"));
  await vi.waitFor(() => expect(state(s)).toBe("failed"));
  const again = s.act("1", "retry", A.p);
  expect(state(s)).toBe("downloading");
  await s.act("1", "stop", A.p);
  await again;
  expect([state(s), files(), gate.length]).toEqual([null, [], 1]);
});

it("the line comes back while the server is still asked: the download goes on", async () => {
  const s = await begun(); hold = true;
  let answer = () => {}; listed = new Promise((r) => { answer = r; });
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  gate[0]!.fail(new Error("no line"));
  await vi.waitFor(() => expect(state(s)).toBe("failed"));
  hold = false; watcher(); answer();
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
});

it("Stop while a newer file takes the old one's place: it stays stopped", async () => {
  const s = await begun(); hold = true;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  let gone = () => {}; removed = new Promise((r) => { gone = r; });
  const update = s.act("1", "update", A2.p), stop = s.act("1", "stop", A2.p);
  gone();
  await Promise.all([update, stop]);
  expect([state(s), files(), gate.length]).toEqual([null, [], 1]);
});

it("too little room is said, and nothing is downloaded", async () => {
  const s = await begun(); free = 1000;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("no-room"));
  expect([files(), reported]).toEqual([[], []]);
});

it("a saved file that is gone is said and forgotten; what no record names is deleted", async () => {
  const s = await begun();
  for (const [r, x] of [["1", A], ["2", B]] as const) await s.act(r, "save", x.p);
  await vi.waitFor(() => expect([state(s), state(s, "2")]).toEqual(["kept", "kept"]));
  await vi.waitFor(() => expect(files().length).toBe(4));
  disk.delete(packPath(A.p)); disk.set("release/charts/left.pack", enc("x"));
  const again = await begun();
  expect([[...again.get().keys()], files(), reported]).toEqual([["2"], both(B), ["depth charts of region 1: the saved file is gone or cut short"]]);
});

it("after a restart nothing old is asked for before the server has said what it holds", async () => {
  const s = await begun(); hold = true;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  server.set("1", A2); hold = false;
  const next = make(), started = next.start();
  next.setWifiOnly(false);                                         // the setting is read in the middle of it
  await started;
  await vi.waitFor(() => expect(state(next)).toBe("kept"));
  expect([next.get().get("1")!.had, reported]).toEqual([A2.p, []]);
});

it("the app killed while the record was put in its place: the new one beside it is read", async () => {
  const s = await begun();
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  await vi.waitFor(() => expect(files()).toEqual(both(A)));
  disk.set("release/charts/saved.json.part", disk.get("release/charts/saved.json")!); disk.delete("release/charts/saved.json");
  expect([(await begun()).get().get("1")!.had, disk.has("release/charts/saved.json")]).toEqual([A.p, true]);
});

it("a record that will not read is reported, no file is deleted, and saving still works", async () => {
  disk.set("release/charts/saved.json", enc("{")); disk.set("release/charts/x.pack", enc("x"));
  const s = await begun();
  expect([reported.length, files()]).toEqual([1, ["release/charts/x.pack"]]);
  metered = true;
  await s.act("1", "save", A.p);
  metered = false; watcher();
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
});

it("says when files have been deleted, after the row has changed", async () => {
  const s = await begun();
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(state(s)).toBe("kept"));
  const was = s.freed();
  let left = -1; s.subscribe(() => { if (s.freed() > was) left = files().length; });
  await s.act("1", "remove", A.p);
  expect(left).toBe(0);
});

it("regions saved together are counted together for room", async () => {
  const s = await begun(); hold = true; free = 30_000_000 + A.p.bytes + 5;
  await s.act("1", "save", A.p);
  await vi.waitFor(() => expect(gate.length).toBe(1));
  await s.act("2", "save", B.p);
  await vi.waitFor(() => expect(state(s, "2")).toBe("no-room"));
  expect(state(s)).toBe("downloading");
});
