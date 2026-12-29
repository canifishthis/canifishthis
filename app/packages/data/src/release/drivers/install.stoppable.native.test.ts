// @vitest-environment node
/** (T1911) a file the reader may stop, on a phone: in pieces, each kept; a stop pauses (a cancelled Android download may never answer). */
import { beforeEach, expect, it, vi } from "vitest";

const MB = 1 << 20;
const disk = new Map<string, Uint8Array>();
const asked: string[] = [];
/** what the next piece does instead of coming */
let next: (() => "hang" | Error)[] = [];
let BODY = new Uint8Array(0), whole = false;
vi.mock("expo-file-system", () => {
  class Directory { uri: string; constructor(...p: string[]) { this.uri = p.join("/"); } get exists() { return true; } }
  class File {
    uri: string; constructor(...p: string[]) { this.uri = p.join("/"); }
    get exists() { return disk.has(this.uri); }
    get size() { return disk.get(this.uri)?.length ?? 0; }
    delete() { disk.delete(this.uri); }
    // (T2112) as on a phone: the object moved is the new file from then on, and a file that is not there does not open
    async move(to: File) { disk.set(to.uri, disk.get(this.uri)!); disk.delete(this.uri); this.uri = to.uri; }
    open() {
      if (!disk.has(this.uri)) throw new Error(`No such file: ${this.uri}`);
      const uri = this.uri;
      return { offset: 0, get size() { return disk.get(uri)?.length ?? 0; }, close() {},
        readBytesSync(n: number) { const b = disk.get(uri)!.slice(this.offset, this.offset + n); this.offset += b.length; return b; },
        writeBytesSync(b: Uint8Array) { const had = disk.get(uri)!, x = new Uint8Array(had.length + b.length); x.set(had); x.set(b, had.length); disk.set(uri, x); } };
    }
  }
  class DownloadTask {
    state = "idle"; private stop = () => {};
    constructor(_u: string, private to: File, private o: { headers: { Range: string } }) {}
    async downloadAsync() {
      this.state = "active"; asked.push(this.o.headers.Range);
      const odd = next.shift()?.();
      if (odd === "hang") { await new Promise<void>((r) => { this.stop = r; }); this.state = "paused"; return null; }
      if (odd) throw odd;
      const [a, b] = this.o.headers.Range.slice(6).split("-").map(Number) as [number, number];
      disk.set(this.to.uri, whole ? BODY.slice() : BODY.slice(a, b + 1));
      return this.to;
    }
    pause() { this.stop(); }
    release() {}
  }
  return { Directory, File, DownloadTask, FileMode: { ReadOnly: 0, ReadWrite: 1 }, Paths: { document: "doc", availableDiskSpace: 1e9 } };
});
import { isEnvironment } from "@app/core";
import { sha256Hex } from "../../sha256";
import { device } from "./install.native";

BODY = new Uint8Array(20 * MB).map((_, i) => i % 251);
const SHA = sha256Hex(BODY), FILE = "doc/release/charts/x.pack";
const get = (signal = new AbortController().signal) => device(fetch)!.stoppable(signal)("https://x/1.pack", "release/charts/x.pack", { bytes: BODY.length, sha256: SHA });
beforeEach(() => { disk.clear(); asked.length = 0; next = []; whole = false; vi.spyOn(console, "info").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {}); });
const R1 = `bytes=0-${8 * MB - 1}`, R2 = `bytes=${8 * MB}-${16 * MB - 1}`, R3 = `bytes=${16 * MB}-${20 * MB - 1}`;

it("comes in pieces of 8 MB, is held to its sha256, and leaves nothing beside it", async () => {
  await get();
  expect(asked).toEqual([R1, R2, R3]);
  expect([sha256Hex(disk.get(FILE)!), [...disk.keys()]]).toEqual([SHA, [FILE]]);
});

it("stopped in the second piece: it ends, the first is kept, and the next ask goes on from there", async () => {
  const ctl = new AbortController();
  next = [() => undefined as never, () => "hang"];
  const p = get(ctl.signal).catch((e: Error) => e.message);
  await vi.waitFor(() => expect(asked).toEqual([R1, R2]));
  ctl.abort();
  expect(await p).toBe("https://x/1.pack: stopped");
  expect(disk.get(`${FILE}.part`)!.length).toBe(8 * MB);
  await get();
  expect(asked.slice(2)).toEqual([R2, R3]);
  expect(sha256Hex(disk.get(FILE)!)).toBe(SHA);
});

it("the server's refusal is a failure to report, at once; a server that sends the whole file is taken", async () => {
  next = [() => new Error("Unable to download a file: HTTP 404")];
  const e = await get().catch((x: unknown) => x);
  expect([(e as Error).message, isEnvironment(e), asked.length]).toEqual(["Unable to download a file: HTTP 404", false, 1]);
  disk.set(`${FILE}.part`, BODY.slice(0, 8 * MB)); whole = true;
  await get();
  expect(sha256Hex(disk.get(FILE)!)).toBe(SHA);
});

it("a line that stays down is the environment's, after four tries", async () => {
  vi.useFakeTimers();
  next = [1, 2, 3, 4].map(() => () => new Error("Unable to resolve host"));
  const p = get().catch((x: unknown) => x);
  await vi.advanceTimersByTimeAsync(20_000);
  expect([isEnvironment(await p), asked.length]).toEqual([true, 4]);
  vi.useRealTimers();
});
