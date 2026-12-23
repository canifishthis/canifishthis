/**
 * (T1819) WHAT A BROWSER OF ABOUT 2021 LACKS AND THE WEB MAP CALLS: Chrome 87 to 99, Firefox 91 to 96, Safari 15.0 to 15.3.
 * pmtiles calls `signal.throwIfAborted()` on every tile it reads, so a browser without it drew no river and no lake (one live
 * report: "t.signal.throwIfAborted is not a function"). maplibre-gl calls `Object.hasOwn` and `.at()`.
 *
 * Plain script, no import: index.js loads it before the app, and gl-worker.js puts its text in front of the map's worker.
 * A browser that has them keeps its own. A phone is not touched.
 */
(function (g) {
  if (typeof g.document === "undefined" && typeof g.WorkerGlobalScope === "undefined") return;
  const add = (on, name, fn) => { if (!(name in on)) Object.defineProperty(on, name, { value: fn, writable: true, configurable: true }); };
  add(Object, "hasOwn", (o, k) => Object.prototype.hasOwnProperty.call(o, k));
  for (const C of [Array, String, Object.getPrototypeOf(Int8Array)])
    add(C.prototype, "at", function at(n) { const i = Math.trunc(n) || 0; return this[i < 0 ? this.length + i : i]; });
  if (g.AbortSignal) {
    // such a browser may give no `reason` either: the error it would have thrown itself
    add(g.AbortSignal.prototype, "throwIfAborted", function throwIfAborted() {
      if (this.aborted) throw this.reason ?? new DOMException("The operation was aborted.", "AbortError");
    });
  }
})(globalThis);
