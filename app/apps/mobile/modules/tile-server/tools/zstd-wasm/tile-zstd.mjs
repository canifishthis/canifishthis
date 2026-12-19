// (T1445 zstd spike) JS side of tile_zstd.wasm: one dictionary per archive, decode(Uint8Array) -> Uint8Array.
// `wasm` is the module bytes (self-hosted; in the browser fetch it from our own origin, never a CDN).
export async function tileZstd(wasm, dict) {
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const x = instance.exports;
  const heap = () => new Uint8Array(x.memory.buffer); // memory.grow detaches the old buffer: take it fresh each use
  const dp = x.reserve(dict.length);
  if (!dp) throw new Error("zstd wasm: out of memory for the dictionary");
  heap().set(dict, dp);
  const dictId = x.init_dict(dp, dict.length);
  if (dictId < 0) throw new Error(`zstd wasm: dictionary refused (${dictId})`);
  let ip = 0, ic = 0, op = 0, oc = 0;
  return {
    dictId: dictId >>> 0,
    decode(src) {
      if (src.length === 0) return src;
      if (src.length > ic) { ic = Math.max(src.length, ic * 2); ip = x.reserve(ic); if (!ip) throw new Error("zstd wasm: out of memory"); }
      heap().set(src, ip);
      const n = x.content_size(ip, src.length);
      if (n < 0) throw new Error("zstd tile has no usable content size");
      if (n > oc) { oc = Math.max(n, oc * 2); op = x.reserve(oc); if (!op) throw new Error("zstd wasm: out of memory"); }
      const r = x.decode(op, n, ip, src.length);
      if (r < 0) throw new Error(`not valid zstd data for this archive's dictionary (zstd error code ${-r})`);
      return heap().slice(op, op + r);
    },
  };
}
