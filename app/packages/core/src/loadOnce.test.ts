import { describe, expect, it, vi } from "vitest";
import { loadOnce, loadOnceBy, loadOnceFor } from "./loadOnce";

/** A read the test ends by hand. */
function slow<T>() {
  let ok!: (v: T) => void, no!: (e: unknown) => void;
  const p = new Promise<T>((a, b) => { ok = a; no = b; });
  return { p, ok, no };
}
const said = (p: Promise<unknown>) => p.then((v) => `answer ${String(v)}`, (e: unknown) => `failed: ${(e as Error).message}`);

describe("(T1792) loadOnce: one thing, read once", () => {
  it("reads at the first ask, shares the read under way, and keeps the answer", async () => {
    const r = slow<string>(), load = vi.fn(() => r.p);
    const once = loadOnce(load);
    expect(load).toHaveBeenCalledTimes(0);
    const a = once(), b = once();
    expect(b).toBe(a);
    r.ok("paint");
    expect(await Promise.all([a, b, once()])).toEqual(["paint", "paint", "paint"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps no failure: the ask after a failed read reads again", async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("no signal")).mockResolvedValueOnce("paint");
    const once = loadOnce(load);
    expect(await Promise.all([said(once()), said(once())])).toEqual(["failed: no signal", "failed: no signal"]);
    expect(await said(once())).toBe("answer paint");
    expect(await said(once())).toBe("answer paint");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("has let the failure go when an asker hears of it, and has told `failed` first", async () => {
    const heard: string[] = [];
    let n = 0;
    const once = loadOnce(() => (n++ === 0 ? Promise.reject(new Error("no signal")) : Promise.resolve("paint")),
                          { failed: (e) => { heard.push(`failed ${(e as Error).message}`); } });
    const again = await once().catch(() => { heard.push("the asker"); return once(); });
    expect(again).toBe("paint");
    expect(heard).toEqual(["failed no signal", "the asker"]);
  });

  it("keeps a failure that is the answer (`keep`), and only that one", async () => {
    const errors = [new Error("no signal"), new Error("refused"), new Error("never asked")];
    const load = vi.fn(() => Promise.reject<string>(errors.shift()));
    const once = loadOnce(load, { keep: (e) => (e as Error).message === "refused" });
    expect([await said(once()), await said(once()), await said(once())]).toEqual(["failed: no signal", "failed: refused", "failed: refused"]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("gives the first ask's arguments to the read", async () => {
    const load = vi.fn((ms: number) => Promise.resolve(ms));
    const once = loadOnce(load);
    expect(await Promise.all([once(8), once(50)])).toEqual([8, 8]);
    expect(load.mock.calls).toEqual([[8]]);
  });

  it("reads again after `forget`, and a read forgotten under way answers its own askers without touching the new one", async () => {
    const first = slow<string>(), second = slow<string>();
    const reads = [first, second];
    const once = loadOnce(() => reads.shift()!.p);
    const a = once();
    once.forget();
    const b = once();
    first.no(new Error("old release"));
    expect(await said(a)).toBe("failed: old release");
    expect(once()).toBe(b);
    second.ok("new release");
    expect(await said(once())).toBe("answer new release");
  });
});

describe("(T1792) loadOnceBy: one thing per key", () => {
  it("reads each key once, says which it holds, and lets go of the one that failed", async () => {
    const failed: string[] = [];
    const by = loadOnceBy<string, string>({ failed: (k, e) => { failed.push(`${k}: ${(e as Error).message}`); } });
    const loadA = vi.fn(() => Promise.resolve("A"));
    expect(await Promise.all([by.get("a", loadA), by.get("a", loadA), said(by.get("b", () => Promise.reject(new Error("no signal"))))]))
      .toEqual(["A", "A", "failed: no signal"]);
    expect(loadA).toHaveBeenCalledTimes(1);
    expect(failed).toEqual(["b: no signal"]);
    expect([by.has("a"), by.has("b")]).toEqual([true, false]);
    by.clear();
    expect(by.has("a")).toBe(false);
  });

  it("holds the `newest` keys only", async () => {
    const by = loadOnceBy<number, number>({ newest: 2 });
    for (const k of [1, 2, 3]) await by.get(k, () => Promise.resolve(k));
    expect([by.has(1), by.has(2), by.has(3)]).toEqual([false, true, true]);
  });
});

describe("(T1792) loadOnceFor: one thing per object", () => {
  it("reads each object's once, and again after a failure", async () => {
    const by = loadOnceFor<object, string>();
    const river = {}, lake = {};
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("no signal")).mockResolvedValue("read");
    expect(await said(by.get(river, load))).toBe("failed: no signal");
    expect(await said(by.get(river, load))).toBe("answer read");
    expect(await said(by.get(river, load))).toBe("answer read");
    expect(load).toHaveBeenCalledTimes(2);
    expect(await said(by.get(lake, load))).toBe("answer read");
    expect(load).toHaveBeenCalledTimes(3);
  });
});
