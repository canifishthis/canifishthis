/**
 * (T1169 3) The engine fingerprint the web app is built with is the installed sql.js's own wasm, the file the deploy
 * scripts upload. A sql.js update fails here until `release/drivers/engineWasm.ts` names the new wasm.
 */
import { describe, expect, it } from "vitest";
import { ENGINE_WASM } from "../../release/drivers/engineWasm";
import { sha256Hex } from "../../sha256";
import { installedSqlJs } from "./sqljsEngine";

describe("engineWasm: the fingerprint is the installed sql.js's wasm", () => {
  it("names the file, its length and its sha256", () => {
    const { version, bytes } = installedSqlJs(ENGINE_WASM.file);
    expect({ version, bytes: bytes.length, sha256: sha256Hex(bytes) })
      .toEqual({ version: "1.14.2", bytes: ENGINE_WASM.bytes, sha256: ENGINE_WASM.sha256 });
  });
});
