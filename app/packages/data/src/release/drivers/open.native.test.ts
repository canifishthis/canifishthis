/** (P11, T264, T360) The phone's opener: the installed file in place, else the bytes; one call at a time; a failure names its file. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const sqlite = vi.hoisted(() => ({ opened: [] as unknown[][], running: 0, most: 0, ran: [] as string[], fail: null as string | null }));
vi.mock("expo-sqlite", () => {
  const call = async <T>(what: string, answer: T): Promise<T> => {
    sqlite.most = Math.max(sqlite.most, ++sqlite.running);
    await new Promise((r) => setTimeout(r, 1));
    sqlite.running--;
    sqlite.ran.push(what);
    if (sqlite.fail && what.startsWith(sqlite.fail)) throw new Error("disk I/O error");
    return answer;
  };
  const db = {
    getAllAsync: (sql: string, p: unknown[]) => call([sql, ...p].join(" | "), [{ n: 1 }]), getFirstAsync: (sql: string, p: unknown[]) => call([sql, ...p].join(" | "), null),
    closeAsync: () => call("close", undefined), execAsync: (sql: string) => call(sql, undefined),
  };
  return {
    openDatabaseAsync: async (...a: unknown[]) => { sqlite.opened.push(["file", ...a]); return call("open", db); },
    deserializeDatabaseAsync: async (...a: unknown[]) => { sqlite.opened.push(["bytes", ...a]); return db; },
  };
});
import { releaseOpener } from "./open.native";

type At = Parameters<typeof releaseOpener>[0];
const at = { installed: (name: string) => (name === "core" ? { file: "core.sqlite", dir: "file:///release" } : null) } as unknown as At;

describe("releaseOpener (native)", () => {
  beforeEach(() => { sqlite.opened.length = 0; sqlite.ran.length = 0; sqlite.most = 0; sqlite.fail = null; });
  it("an installed file is opened where it is, on its own connection, and its bytes are never read", async () => {
    const bytes = vi.fn();
    await releaseOpener(at)("core", bytes);
    expect([sqlite.opened, bytes.mock.calls]).toEqual([[["file", "core.sqlite", { useNewConnection: true }, "file:///release"]], []]);
  });
  it("a file that is not installed is opened from its verified bytes", async () => {
    const data = new Uint8Array([1, 2]);
    await releaseOpener(at)("water", async () => data);
    expect(sqlite.opened).toEqual([["bytes", data]]);
  });
  it("calls that arrive together run one at a time, over every open file", async () => {
    const open = releaseOpener(at);
    const [a, b] = [await open("core", vi.fn()), await open("water", async () => new Uint8Array())];
    await Promise.all([a.all("select 1"), b.all("select 2"), a.get("select 3"), b.shrink!(), a.close!()]);
    expect([sqlite.most, sqlite.ran]).toEqual([1, ["open", "select 1", "select 2", "select 3", "PRAGMA shrink_memory", "close"]]);
  });
  it("a query's values reach the database, in order", async () => {
    const db = await releaseOpener(at)("core", vi.fn());
    await db.all("select ? , ?", 1, "b");
    await db.get("select ?", 2);
    expect(sqlite.ran).toEqual(["open", "select ? , ? | 1 | b", "select ? | 2"]);
  });
  it("files opened together are opened one at a time", async () => {
    await Promise.all((["core", "core", "core"] as const).map((n) => releaseOpener(at)(n, vi.fn())));
    expect([sqlite.most, sqlite.ran.length]).toEqual([1, 3]);
  });
  it("a row that is not there is undefined", async () => {
    expect(await (await releaseOpener(at)("core", vi.fn())).get("select 1")).toBeUndefined();
  });
  it("a failed read names its file and its query, and the next call still runs", async () => {
    const db = await releaseOpener(at)("core", vi.fn());
    sqlite.fail = "select bad";
    await expect(db.all("select bad\n   from t")).rejects.toThrow("core: select bad from t: Error: disk I/O error");
    expect(await db.all("select 1")).toEqual([{ n: 1 }]);
    sqlite.fail = "close";
    await expect(db.close!()).rejects.toThrow("core: close: Error: disk I/O error");
  });
});
