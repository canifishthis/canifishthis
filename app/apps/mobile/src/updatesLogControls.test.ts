/** (T1795) The Updates log's levers: what each does, and what it writes in the log. */
import { afterEach, expect, it, vi } from "vitest";
import { UPDATE_LOG_WORDS } from "@app/core";
vi.mock("@app/ui-native", () => ({ platformLine: () => "a phone" }));
const { updatesLogControls } = await import("./updatesLogControls");
afterEach(() => vi.unstubAllGlobals());

function setup(web = false) {
  const said: string[] = [], did: string[] = [], devOffline = { on: false }, apply = vi.fn();
  const c = updatesLogControls({ web, log: { append: (e: { note?: string }) => { said.push(e.note!); } } as never, release: () => "r2", devOffline, apply,
    updates: { forget: () => { did.push("forget"); }, check: async (o: unknown) => { did.push(`check ${JSON.stringify(o)}`); } } as never });
  return { c, said, did, devOffline, apply };
}
const AGAIN = ["forget", 'check {"manual":true}'];

it("simulate offline turns the service's network down, and says so", () => {
  const { c, said, devOffline } = setup();
  c.offline.set(true);
  expect([devOffline.on, c.offline.get(), said]).toEqual([true, true, [UPDATE_LOG_WORDS.notes.offline(true)]]);
});
it("download again forgets what is held and checks; the cache's drop is the web's alone, and the log says which", async () => {
  const a = setup();
  await a.c.forceRedownload();
  expect(a.did).toEqual(AGAIN);
  await a.c.clearCache();
  expect([a.did, a.said]).toEqual([[...AGAIN, ...AGAIN], [UPDATE_LOG_WORDS.notes.cache(false, false)]]);
  const dropped: string[] = [];
  vi.stubGlobal("caches", { delete: async (k: string) => { dropped.push(k); return true; } });
  const w = setup(true);
  await w.c.clearCache();
  expect([dropped, w.said]).toEqual([["release-v1"], [UPDATE_LOG_WORDS.notes.cache(true, true)]]);
});
it("the header names the release in use; apply is the app's own restart; copy says whether it copied", async () => {
  const { c, apply } = setup(true);
  expect(c.header()).toMatchObject({ platform: "a phone", release: "r2" });
  c.apply();
  expect(apply).toHaveBeenCalledTimes(1);
  const wrote: string[] = [];
  vi.stubGlobal("navigator", { clipboard: { writeText: async (t: string) => { if (t === "no") throw new Error("no leave"); wrote.push(t); } } });
  expect([await c.copy("log"), await c.copy("no"), wrote]).toEqual([true, false, ["log"]]);
});
