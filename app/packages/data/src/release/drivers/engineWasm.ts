/**
 * (T1169 3) THE SQL.JS ENGINE THE WEB RUNS, pinned by its fingerprint. The web opener downloads the wasm from the data
 * host (`deploy/staging/upload.sh` and `deploy/prod/upload.sh` copy it there from `node_modules/sql.js/dist/`) and
 * refuses any other bytes: before this, whoever could write the data bucket could hand every web visitor their own code
 * to run. The release manifest does not name the engine (it is not a release file), so the app carries the fingerprint.
 *
 * `sql/drivers/sqljsEngine.test.ts` holds this to the installed sql.js: a sql.js update fails it until the new wasm's length and
 * sha256 are written here, in the same change. `bytes` also sizes the download's deadline (T256: the RAW size, as the
 * local data server sends it uncompressed).
 */
export const ENGINE_WASM = {
  file: "sql-wasm-browser.wasm",
  /** sql.js 1.14.2 */
  bytes: 658_410,
  sha256: "38c14f6e379210bc942bdc4ebca44e7bfdb4318ecc1c72ca666a28fdce96670a",
} as const;
