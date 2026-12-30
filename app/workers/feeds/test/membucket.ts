// An R2 bucket in memory that fails on cue (`failPut`, `failList`), with etags as R2 gives them.
import type { R2BucketLike } from "../src/io";

export class MemBucket implements R2BucketLike {
  m = new Map<string, string>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  ver = new Map<string, number>();
  failPut = new Set<string>();
  failList = new Set<string>();
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => v, etag: `e${this.ver.get(k)}` }; }
  async put(k: string, b: string, o?: { onlyIf?: { etagMatches: string } }) {
    if (this.failPut.has(k)) throw new Error(`R2 PUT ${k} 500`);
    if (o?.onlyIf && (!this.m.has(k) || `e${this.ver.get(k)}` !== o.onlyIf.etagMatches)) return null;
    this.m.set(k, b); this.ver.set(k, (this.ver.get(k) ?? 0) + 1); return {};
  }
  async delete(k: string | string[]) { for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) {
    if (this.failList.has(o.prefix)) throw new Error(`R2 LIST ${o.prefix} 500`);
    return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort().map((key) => ({ key })), truncated: false };
  }
}
