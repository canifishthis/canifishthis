/** (T1926) a full device: the room kept for a report is let go for it, then a cache; only when neither helps does the write throw. */
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import { ROOM_CHARS, withRoom, type SpareStore } from "./reportRoom";

/** a device with room for `size` characters over all its files */
function device(size: number) {
  const files = new Map<string, string>();
  const used = (but: string) => [...files].reduce((n, [k, v]) => n + (k === but ? 0 : v.length), 0);
  const file = (name: string): SpareStore => ({
    read: () => files.get(name) ?? null,
    write(t) { if (used(name) + t.length > size) throw new Error("QuotaExceededError"); files.set(name, t); },
    drop: () => { files.delete(name); },
  });
  return { files, file, left: () => size - used("") };
}
const said: string[] = [];
setFailureSink((e) => { said.push(e instanceof Error ? e.message : String(e)); });
afterEach(() => { said.length = 0; });
const REPORT = JSON.stringify([{ text: "x".repeat(4000) }]);

describe("room for a problem report", () => {
  it("a full device keeps the report: the room is let go, and laid down again once no report waits", () => {
    const d = device(ROOM_CHARS + 100);
    const s = withRoom(d.file("out"), d.file("room"));
    d.file("other").write("y".repeat(d.left()));
    s.write(REPORT);
    expect([s.read(), d.files.has("room"), said]).toEqual([REPORT, false,
      ["no room for a problem report: something else was let go for it (Error: QuotaExceededError)"]]);
    d.files.delete("other");
    s.write("[]");
    expect(d.files.get("room")!.length).toBe(ROOM_CHARS);
  });

  it("full before the room was ever laid: the cache is let go instead", () => {
    const d = device(5000);
    d.file("cache").write("c".repeat(5000));
    const s = withRoom(d.file("out"), d.file("room"), [d.file("cache")]);
    s.write(REPORT);
    expect([s.read(), d.files.has("cache")]).toEqual([REPORT, false]);
  });

  it("nothing helps: the write throws, so the form can say it", () => {
    const d = device(100);
    d.file("mine").write("m".repeat(100));
    expect(() => withRoom(d.file("out"), d.file("room"), [d.file("cache")]).write(REPORT)).toThrow("QuotaExceededError");
    expect(d.files.get("mine")!.length).toBe(100);
  });
});
