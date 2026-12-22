/** (T1603) The first start's answer: who is asked, what is kept, and that an unreadable file never counts as a yes. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { createFirstStart } from "./firstStart";

const mem = (v: string | null) => ({ v, read() { return this.v; }, write(t: string) { this.v = t; } });
afterEach(() => { setFailureSink(null); });

describe("createFirstStart", () => {
  it("a new install is asked, still on the next start though it has an id by then, and never after its answer", () => {
    const store = mem(null), ids = mem(null);
    expect(createFirstStart(store, ids).answered()).toBe(false);
    expect(store.v).toBe("pending");
    ids.v = "0123456789abcdef";
    const second = createFirstStart(store, ids), told = vi.fn();
    expect(second.answered()).toBe(false);
    second.subscribe(told);
    second.answer(); second.answer();
    expect([second.answered(), store.v, told.mock.calls.length]).toEqual([true, "yes", 1]);
    expect(createFirstStart(store, ids).answered()).toBe(true);
  });
  it("an install from before the page, and the web, are never asked", () => {
    const store = mem(null);
    expect(createFirstStart(store, mem("0123456789abcdef")).answered()).toBe(true);
    expect(store.v).toBe("yes");
    expect(createFirstStart(null, mem(null)).answered()).toBe(true);
  });
  it("a file that cannot be read is not a yes, is not written over, and is reported once", () => {
    const seen: unknown[] = [];
    setFailureSink((e) => { seen.push(e); });
    const write = vi.fn();
    const s = createFirstStart({ read: () => { throw new Error("disk"); }, write }, mem("0123456789abcdef"));
    expect(s.answered()).toBe(false);
    expect(write).not.toHaveBeenCalled();
    s.reportLoadFailure(); s.reportLoadFailure();
    expect(seen.map((e) => (e as Error).message)).toEqual(["disk"]);
  });
});
