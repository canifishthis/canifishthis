/**
 * (T1266 A) The web opener's sql.js engine wasm goes through the net's fetch gate as an ANSWER (key `sql-wasm`), so the
 * extras the map adds (the Salmon colouring's files) wait behind it: a tap's card no longer shares its line with them.
 * sql.js is a stand-in that records the wasm bytes it was handed; the gate and the opener are the real ones.
 */
import { describe, expect, it, vi } from "vitest";

const engine = vi.hoisted(() => ({ wasm: null as Uint8Array | null }));
vi.mock("sql.js", () => ({
  default: async (o: { wasmBinary: ArrayBuffer }) => {
    engine.wasm = new Uint8Array(o.wasmBinary);
    return { Database: class { all() { return []; } close() {} } };
  },
}));

import { VerifyError } from "../../fetchVerified";
import { createNet, ENGINE_WASM_KEY, PRIORITY } from "../../net";
import { sha256Hex } from "../../sha256";
import { installedSqlJs } from "../../sql/drivers/sqljsEngine";
import { ENGINE_WASM } from "./engineWasm";
import { releaseOpener } from "./open.web";

/** (T1169 3) the real engine's bytes: the opener refuses any other */
const WASM = installedSqlJs(ENGINE_WASM.file).bytes;

describe("open.web: the engine's wasm through the gate (T1266 A)", () => {
  it("is asked as an answer, and an extra asked meanwhile waits until the engine is in", async () => {
    let send!: () => void;
    const held = new Promise<void>((r) => { send = r; });
    const urls: string[] = [];
    vi.stubGlobal("fetch", (async (u: string) => { urls.push(u); await held; return new Response(WASM); }) as typeof fetch);
    try {
      const net = createNet();
      const order: string[] = [];
      const open = releaseOpener({ wasmBase: "https://r2.test/", installed: () => null, net })("core-2", async () => new Uint8Array([1]));
      await new Promise((r) => setTimeout(r, 0));
      expect(net.gate.state().running).toEqual([{ key: ENGINE_WASM_KEY, priority: PRIORITY.answer }]);
      const extra = net.gate.run("salmon-2", PRIORITY.extra, async () => { order.push("salmon-2"); });
      expect(order).toEqual([]);                                  // the colouring waits behind the engine
      send();
      await open;
      await extra;
      expect(urls).toEqual(["https://r2.test/sql-wasm-browser.wasm"]);
      expect(order).toEqual(["salmon-2"]);
      expect(engine.wasm).toEqual(WASM);
    } finally { vi.unstubAllGlobals(); }
  });

  it("a wasm download that fails is thrown to the tap (W46), lets the waiting extra through, and the next tap tries again", async () => {
    const urls: string[] = [];
    let answer = 404;
    vi.stubGlobal("fetch", (async (u: string) => {
      urls.push(u);
      return answer === 404 ? new Response("gone", { status: 404 }) : new Response(WASM);
    }) as typeof fetch);
    try {
      const net = createNet();
      const order: string[] = [];
      const opener = releaseOpener({ wasmBase: "https://r2.fail.test/", installed: () => null, net });
      const first = opener("core-2", async () => new Uint8Array([1]));
      const extra = net.gate.run("salmon-2", PRIORITY.extra, async () => { order.push("salmon-2"); });
      await expect(first).rejects.toThrow("https://r2.fail.test/sql-wasm-browser.wasm: HTTP 404");
      await extra;
      expect(order).toEqual(["salmon-2"]);                        // a failed answer does not strand the colouring
      expect(net.gate.state().running).toEqual([]);
      answer = 200;
      await opener("core-2", async () => new Uint8Array([1]));     // the failed engine was not kept
      expect(urls).toEqual(["https://r2.fail.test/sql-wasm-browser.wasm", "https://r2.fail.test/sql-wasm-browser.wasm"]);
    } finally { vi.unstubAllGlobals(); }
  });

  it("(T1169 3) a wasm that is not the app's engine is refused, never handed to sql.js, and the next tap tries again", async () => {
    const swapped = WASM.slice();
    swapped[100] = swapped[100]! ^ 0xff;
    const short = WASM.slice(0, -1);
    let serve: Uint8Array<ArrayBuffer> = swapped;
    vi.stubGlobal("fetch", (async () => new Response(serve.slice())) as typeof fetch);
    engine.wasm = null;
    try {
      const opener = releaseOpener({ wasmBase: "https://r2.swap.test/", installed: () => null, net: createNet() });
      await expect(opener("core-2", async () => new Uint8Array([1]))).rejects.toBeInstanceOf(VerifyError);
      await expect(opener("core-2", async () => new Uint8Array([1]))).rejects.toThrow(
        `https://r2.swap.test/sql-wasm-browser.wasm: sha256 ${sha256Hex(swapped).slice(0, 12)}…, the app says 38c14f6e3792…`);
      serve = short;
      await expect(opener("core-2", async () => new Uint8Array([1]))).rejects.toThrow(
        `https://r2.swap.test/sql-wasm-browser.wasm: ${WASM.length - 1} bytes, the app says ${WASM.length}`);
      expect(engine.wasm).toBeNull();                              // sql.js never saw either
      serve = WASM;
      await opener("core-2", async () => new Uint8Array([1]));
      expect(engine.wasm).toEqual(WASM);
    } finally { vi.unstubAllGlobals(); }
  });
});
