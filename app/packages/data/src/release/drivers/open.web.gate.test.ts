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

import { createNet, ENGINE_WASM_KEY, PRIORITY } from "../../net";
import { releaseOpener } from "./open.web";

describe("open.web: the engine's wasm through the gate (T1266 A)", () => {
  it("is asked as an answer, and an extra asked meanwhile waits until the engine is in", async () => {
    let send!: () => void;
    const held = new Promise<void>((r) => { send = r; });
    const urls: string[] = [];
    vi.stubGlobal("fetch", (async (u: string) => { urls.push(u); await held; return new Response(new Uint8Array([0, 97, 115, 109])); }) as typeof fetch);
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
      expect(engine.wasm).toEqual(new Uint8Array([0, 97, 115, 109]));
    } finally { vi.unstubAllGlobals(); }
  });
});
