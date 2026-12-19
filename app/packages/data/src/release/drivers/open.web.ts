/**
 * THE WEB OPENER (P11): sql.js over a release file's verified bytes. Plain wasm, no worker, no OPFS, no
 * SharedArrayBuffer: expo-sqlite's web build wants all three, and SharedArrayBuffer needs the page cross-origin isolated
 * (COOP + COEP), which would break every cross-origin resource that does not send CORP — starting with the basemap's
 * font and sprite CDN. The database may not impose a security posture on the rest of the app. Each file is small (MINIMAL-PACKAGING §3 A11: `new SQL.Database(bytes)` 0.4–1.3 ms), so opening per file
 * costs nothing next to its download.
 */
import initSqlJs, { type Database } from "sql.js";
import { ENGINE_WASM_KEY, fetchResilient, PRIORITY } from "../../net";
import type { Db, Row } from "../../sql/db";
import type { Opener } from "../loader";
import { ENGINE_WASM } from "./engineWasm";
import type { OpenAt } from "./open";
import { verifyWeb } from "./webCheck";

export type { OpenAt } from "./open";

let engine: { base: string; sql: ReturnType<typeof initSqlJs> } | null = null;

/** The wasm with no app `net` (one plain fetch): checked the same way; there is no unchecked way to load the engine. */
async function fetchOnce(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

function wrap(db: Database): Db {
  const run = (query: string, params: unknown[], first: boolean): Row[] => {
    const stmt = db.prepare(query);
    try {
      stmt.bind(params as never);
      const out: Row[] = [];
      while (stmt.step()) {
        out.push(stmt.getAsObject() as Row);
        if (first) break;
      }
      return out;
    } finally {
      stmt.free();
    }
  };
  return {
    all: async (q, ...p) => run(q, p, false),
    get: async (q, ...p) => run(q, p, true)[0],
    close: () => db.close(),
  };
}

export function releaseOpener(at: OpenAt): Opener {
  return async (_name, bytes) => {
    if (!engine || engine.base !== at.wasmBase) {
      const url = `${at.wasmBase}${ENGINE_WASM.file}`;
      // (T254) with the app's `net`, the wasm comes through `fetchResilient`: a tap made while offline waits for the line
      // (and opens by itself when it is back) instead of failing at once on a one-shot fetch
      const net = at.net ?? null;
      // (T256) its deadline is sized by the RAW wasm: a host that sends it uncompressed (the local data server) cut every
      // 2G try at the gzip size's deadline; a moving download is never cut either way
      const body = net
        // (T1266 A) through the fetch gate at the answer's turn: it is what the tap's card waits on, and the extras (the
        // Salmon colouring) wait behind it
        ? net.gate.run(ENGINE_WASM_KEY, PRIORITY.answer,
                       () => fetchResilient(url, { wireBytes: ENGINE_WASM.bytes, meter: net.meter,
                                                   isOnline: net.online, waitOnline: net.waitOnline }))
        : fetchOnce(url);
      // (T1169 3) the engine is code the page runs: only the bytes the app was built with (`ENGINE_WASM`) are handed to
      // sql.js; any other bytes are refused (`VerifyError`, thrown to the tap like a failed download), never run
      const sql = body
        .then((b) => verifyWeb(url, b, ENGINE_WASM, "the app"))
        .then((b) => initSqlJs({ wasmBinary: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }));
      const mine = { base: at.wasmBase, sql };
      // a failed load (the wasm is a network fetch) is NOT kept: the next open loads the engine again
      mine.sql.catch(() => { if (engine === mine) engine = null; });
      engine = mine;
    }
    const [SQL, b] = await Promise.all([engine.sql, bytes()]);
    return wrap(new SQL.Database(b));
  };
}
