/**
 * (T1447) AN ATLAS UPDATE AS A PATCH: the new tile archive rebuilt beside the old one from the old archive plus a small
 * patch file (the changed tiles and the new directories), so an update downloads megabytes, not the whole map. The format
 * is `pipeline/deliver/tiles/patch.py`'s (BCTP/1), and this applier is held to its fixture (`app/fixtures/tile-patch`):
 *
 *   "BCTP" u8 1, 32 bytes sha256 of the OLD archive, 32 bytes sha256 of the NEW archive, then LEB128: the new archive's
 *   bytes, the number of ops, then each op: 0 = COPY (old offset, length), 1 = INSERT (length, then that many bytes).
 *
 * THE SHA GATE: the result is written to `<out>.part` and renamed onto `<out>` only when its sha256 is the manifest's
 * (`want`). A patch that names another archive, is cut short, copies past the old archive's end or rebuilds other bytes
 * throws `PatchError` and leaves nothing behind: the install then downloads the whole archive (`install.ts`). A wrong
 * patch can cost a download, never a wrong map.
 */
import { reportFailure } from "@app/core";
import { Sha256 } from "../sha256";
import type { PartFs } from "./install";

export class PatchError extends Error {}

/** What applying needs of a file system: bounded reads of the old archive and the patch, a `.part` it can grow. */
export type PatchFs = Pick<PartFs, "size" | "append" | "rename" | "remove" | "hash"> &
  { readAt(path: string, offset: number, length: number): Promise<Uint8Array> };

/** Rebuild `out` from the archive at `old` and the patch at `patch`, held to `want` (`applyPatch`). */
export type Rebuild = (old: string, patch: string, out: string, want: { bytes: number; sha256: string }) => Promise<void>;

const MAGIC = [0x42, 0x43, 0x54, 0x50];          // "BCTP"
const VERSION = 1;
const COPY = 0, INSERT = 1;
const CHUNK = 1 << 20;
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const nextTick = () => new Promise<void>((r) => setTimeout(r, 0));

/** The patch read forward, a chunk at a time (never the whole file in memory). */
class Reader {
  private buf: Uint8Array = new Uint8Array(0);
  private bufAt = 0;
  at = 0;
  constructor(private fs: PatchFs, private path: string, readonly size: number) {}

  private async fill(): Promise<void> {
    if (this.at >= this.size) throw new PatchError("the patch is cut short");
    this.buf = await this.fs.readAt(this.path, this.at, Math.min(CHUNK, this.size - this.at));
    this.bufAt = this.at;
    if (!this.buf.length) throw new PatchError("the patch is cut short");
  }

  async byte(): Promise<number> {
    if (this.at - this.bufAt >= this.buf.length || this.at < this.bufAt) await this.fill();
    return this.buf[this.at++ - this.bufAt]!;
  }

  async varint(): Promise<number> {
    let v = 0, mul = 1;
    for (let i = 0; i < 8; i++) {
      const b = await this.byte();
      v += (b & 0x7f) * mul;
      if (!(b & 0x80)) return v;
      mul *= 128;
    }
    throw new PatchError("a number in the patch is too long");
  }

  /** The next `n` bytes, handed to `each` a bounded piece at a time. */
  async bytes(n: number, each: (b: Uint8Array) => Promise<void>): Promise<void> {
    while (n > 0) {
      if (this.at - this.bufAt >= this.buf.length || this.at < this.bufAt) await this.fill();
      const off = this.at - this.bufAt;
      const take = Math.min(n, this.buf.length - off);
      await each(this.buf.subarray(off, off + take));
      this.at += take; n -= take;
    }
  }
}

/**
 * Write the archive the patch at `patch` rebuilds from the archive at `old` into `<out>.part`, check it against `want`
 * (its bytes and sha256: the manifest's `tiles.current`), then rename it onto `out`. Throws `PatchError` on anything else,
 * with the `.part` removed.
 */
export async function applyPatch(fs: PatchFs, old: string, patch: string, out: string,
                                 want: { bytes: number; sha256: string }): Promise<void> {
  const part = `${out}.part`;
  await fs.remove(part);
  try {
    await applyInto(fs, old, patch, part, want);
  } catch (e) {
    // (W46) a half-built archive that cannot be removed is said (the patch's own failure is thrown below)
    await fs.remove(part).catch((e: unknown) => { reportFailure(e); });
    throw e instanceof PatchError ? e : new PatchError(`the patch could not be applied: ${String(e)}`);
  }
  await fs.rename(part, out);
}

async function applyInto(fs: PatchFs, old: string, patch: string, part: string,
                         want: { bytes: number; sha256: string }): Promise<void> {
  const r = new Reader(fs, patch, await fs.size(patch));
  for (const m of MAGIC) if (await r.byte() !== m) throw new PatchError("not a BCTP patch");
  if (await r.byte() !== VERSION) throw new PatchError("not a BCTP/1 patch");
  const shas = new Uint8Array(64);
  let s = 0;
  await r.bytes(64, async (b) => { shas.set(b, s); s += b.length; });
  // a patch to another archive than the manifest's: refused before a byte is written
  if (hex(shas.subarray(32)) !== want.sha256) throw new PatchError("the patch builds another archive than the manifest's");
  const size = await r.varint();
  if (size !== want.bytes) throw new PatchError(`the patch builds ${size} bytes, the manifest says ${want.bytes}`);
  const oldSize = await fs.size(old);
  const nOps = await r.varint();
  const h = fs.hash ? null : new Sha256();
  let pending: Uint8Array[] = [], pendingN = 0, wrote = 0;
  const flush = async () => {
    if (!pendingN) return;
    const b = new Uint8Array(pendingN);
    let at = 0;
    for (const p of pending) { b.set(p, at); at += p.length; }
    pending = []; pendingN = 0;
    await fs.append(part, b);
    await nextTick();                              // the screen gets its turn between megabytes
  };
  const put = async (b: Uint8Array) => {
    wrote += b.length;
    if (wrote > size) throw new PatchError("the patch writes past the archive's end");
    h?.update(b);
    pending.push(b.slice()); pendingN += b.length;
    if (pendingN >= CHUNK) await flush();
  };
  for (let i = 0; i < nOps; i++) {
    const kind = await r.varint();
    if (kind === COPY) {
      let a = await r.varint(), n = await r.varint();
      if (a + n > oldSize) throw new PatchError(`a copy past the old archive's end (${a}+${n})`);
      while (n > 0) {
        const b = await fs.readAt(old, a, Math.min(CHUNK, n));
        if (!b.length) throw new PatchError("the old archive ended inside a copy");
        await put(b); a += b.length; n -= b.length;
      }
    } else if (kind === INSERT) {
      await r.bytes(await r.varint(), put);
    } else {
      throw new PatchError(`op ${kind}`);
    }
  }
  await flush();
  if (r.at !== r.size) throw new PatchError("the patch has bytes after its last op");
  if (wrote !== want.bytes) throw new PatchError(`the patch rebuilt ${wrote} bytes, the manifest says ${want.bytes}`);
  const got = h ? h.hex() : await fs.hash!(part);
  if (got !== want.sha256) throw new PatchError(`the rebuilt archive's sha256 is ${got.slice(0, 12)}…, the manifest says ${want.sha256.slice(0, 12)}…`);
}

/** The phone's `Rebuild` over its file system. */
export const patchRebuild = (fs: PatchFs): Rebuild => (old, patch, out, want) => applyPatch(fs, old, patch, out, want);
