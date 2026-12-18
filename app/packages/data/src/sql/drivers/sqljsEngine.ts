/**
 * (T1169 3) The installed sql.js's web engine, read from disk: tests and tools only (this folder is the node layer). The
 * web app never reads it: it downloads the wasm from the data host and checks it against `release/drivers/engineWasm.ts`.
 * The web opener's tests serve these bytes as that download, since the release drivers' own folder may not read files.
 */
import { readFileSync } from "node:fs";

const DIST = new URL("../../../../../node_modules/sql.js/", import.meta.url);

/** The installed sql.js's version and the named file of its `dist/`. */
export function installedSqlJs(file: string): { version: string; bytes: Uint8Array<ArrayBuffer> } {
  const version = (JSON.parse(readFileSync(new URL("package.json", DIST), "utf8")) as { version: string }).version;
  return { version, bytes: new Uint8Array(readFileSync(new URL(`dist/${file}`, DIST))) };
}
