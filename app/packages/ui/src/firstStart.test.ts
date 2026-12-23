/** (T1603) The first start's answer: who is asked, what is kept, and that an unreadable file never counts as a yes. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { createFirstStart } from "./firstStart";

const mem = (v: string | null, id = false) => ({ v, id, read() { return this.v; }, write(t: string) { this.v = t; }, hadInstall() { return this.id; } });
afterEach(() => { setFailureSink(null); });

describe("createFirstStart", () => {
  it("a new install is asked, still on the next start though it has an id by then, and never after its answer", () => {
    const store = mem(null);
    expect(createFirstStart(store).answered()).toBe(false);
    expect(store.v).toBe("pending");
    store.id = true;
    const second = createFirstStart(store), told = vi.fn();
    expect(second.answered()).toBe(false);
    second.subscribe(told);
    second.answer(); second.answer();
    expect([second.answered(), store.v, told.mock.calls.length]).toEqual([true, "yes", 1]);
    expect(createFirstStart(store).answered()).toBe(true);
  });
  it("an install from before the page, and the web, are never asked", () => {
    const store = mem(null, true);
    expect(createFirstStart(store).answered()).toBe(true);
    expect(store.v).toBe("yes");
    expect(createFirstStart(null).answered()).toBe(true);
  });
  it("an answer that could not be written is written once a release is open, so the install is not silent for good", () => {
    const store = mem("pending", true);
    const s = createFirstStart(store);
    expect(s.answered()).toBe(false);
    s.opened();
    expect([s.answered(), store.v]).toEqual([true, "yes"]);
  });
  it.each(["read", "hadInstall"] as const)("a %s that fails is not a yes, writes nothing, not even with a release open, and is reported once", (which) => {
    const seen: unknown[] = [];
    setFailureSink((e) => { seen.push(e); });
    const write = vi.fn();
    const s = createFirstStart({ ...mem(null, true), read: () => null, hadInstall: () => true, write, [which]: () => { throw new Error("disk"); } });
    s.opened();
    expect(s.answered()).toBe(false);
    expect(write).not.toHaveBeenCalled();
    s.reportLoadFailure(); s.reportLoadFailure();
    expect(seen.map((e) => (e as Error).message)).toEqual(["disk"]);
  });
});
