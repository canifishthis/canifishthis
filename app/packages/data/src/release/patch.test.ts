/**
 * (T1447) AN ATLAS UPDATE AS A PATCH. The applier is held to the pipeline's own patch (`app/fixtures/tile-patch`, written
 * by `pipeline/deliver/tiles/patch.py` and held to it by `pipeline/tests/test_tile_patch.py`): it rebuilds the new archive
 * byte for byte; a corrupt patch, a wrong old archive or a patch to another archive is refused with nothing left behind;
 * and an install with a patch for the held tiles downloads the patch, not the archive, and falls back to the whole
 * archive when the patch fails.
 */
import { describe, expect, it } from "vitest";
import { sha256Hex } from "../sha256";
import { parseManifest, type Manifest } from "../manifest";
import { tilePatchFixture } from "../sql/drivers/releaseDir";
import { bigFiles, install, type DownloadTo, type PartFs, type ReleaseFs } from "./install";
import { applyPatch, patchRebuild, PatchError, type PatchFs } from "./patch";
import { queueItems } from "./boot";

const { old: OLD, patch: PATCH, new: NEW } = tilePatchFixture();
const WANT = { bytes: NEW.length, sha256: sha256Hex(NEW) };

function memFs(hash = false): ReleaseFs & PatchFs & PartFs & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    exists: async (p) => files.has(p),
    read: async (p) => files.get(p)!,
    write: async (p, b) => { files.set(p, b); },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
    remove: async (p) => { files.delete(p); },
    size: async (p) => files.get(p)?.length ?? 0,
    append: async (p, b) => {
      const had = files.get(p) ?? new Uint8Array();
      const out = new Uint8Array(had.length + b.length);
      out.set(had); out.set(b, had.length);
      files.set(p, out);
    },
    chunks: async (p, each) => { each(files.get(p)!); },
    // a few bytes at a time at most: the reader's refills and the copies' pieces are exercised
    readAt: async (p, at, n) => (files.get(p) ?? new Uint8Array()).slice(at, at + Math.min(n, 7)),
    ...(hash ? { hash: async (p: string) => sha256Hex(files.get(p)!) } : {}),
  };
}

const withBytes = (b: Uint8Array, at: number, v: number) => { const c = b.slice(); c[at] = v; return c; };

describe("applyPatch (T1447): the pipeline's patch, rebuilt on the phone", () => {
  for (const hash of [false, true]) {
    it(`rebuilds the new archive byte for byte beside the old one (${hash ? "native" : "JS"} hash)`, async () => {
      const fs = memFs(hash);
      fs.files.set("old", OLD); fs.files.set("p", PATCH);
      await applyPatch(fs, "old", "p", "new", WANT);
      expect(fs.files.get("new")).toEqual(NEW);
      expect([...fs.files.keys()].sort()).toEqual(["new", "old", "p"]);
    });
  }

  it("a corrupt patch is refused and leaves nothing behind (cut short, bad magic, an unknown op)", async () => {
    for (const bad of [PATCH.slice(0, PATCH.length - 9), withBytes(PATCH, 0, 0x41), PATCH.slice(0, 40)]) {
      const fs = memFs();
      fs.files.set("old", OLD); fs.files.set("p", bad);
      await expect(applyPatch(fs, "old", "p", "new", WANT)).rejects.toBeInstanceOf(PatchError);
      expect([...fs.files.keys()].sort()).toEqual(["old", "p"]);
    }
  });

  it("THE SHA GATE: other bytes of the right size (a flipped inserted byte, a wrong old archive) are refused", async () => {
    // the last byte of the patch is inside its last INSERT (the archive's tail): the size still matches, the sha does not
    const flipped = withBytes(PATCH, PATCH.length - 1, PATCH[PATCH.length - 1]! ^ 0xff);
    for (const [old, patch] of [[OLD, flipped], [withBytes(OLD, OLD.length - 300, OLD[OLD.length - 300]! ^ 0xff), PATCH]] as const) {
      const fs = memFs();
      fs.files.set("old", old); fs.files.set("p", patch);
      await expect(applyPatch(fs, "old", "p", "new", WANT)).rejects.toThrow(/sha256/);
      expect(fs.files.has("new") || fs.files.has("new.part")).toBe(false);
    }
  });

  it("a patch to another archive than the manifest's is refused before a byte is written", async () => {
    const fs = memFs();
    fs.files.set("old", OLD); fs.files.set("p", PATCH);
    await expect(applyPatch(fs, "old", "p", "new", { ...WANT, sha256: sha256Hex(OLD) })).rejects.toThrow(/another archive/);
    await expect(applyPatch(fs, "old", "p", "new", { ...WANT, bytes: WANT.bytes + 1 })).rejects.toThrow(/manifest says/);
  });
});

// ---- the install: the patch in place of the archive, the archive when the patch fails ----

const H = "d768d6e135e62b99", A = `${H}.aaaaaaaaaaaa`, B = `${H}.bbbbbbbbbbbb`;
const enc = (s: string) => new TextEncoder().encode(s);
const CORE = enc("core");
const tileUrl = (id: string) => `tiles/${id}/atlas-${id}.pmtiles`;
const PATCH_URL = `tiles/patches/atlas-${A}-${B}.patch`;

function manifest(release: string, id: string, bytes: Uint8Array, patch: Uint8Array | null): Manifest {
  return parseManifest({
    format: "app-manifest/2", data_release: release,
    tiles: { compatible: [`${H}.*`], current: { id, url: tileUrl(id), bytes: bytes.length, sha256: sha256Hex(bytes) },
             assets: null, mask: null,
             ...(patch ? { patches: [{ from: A, url: PATCH_URL, bytes: patch.length, sha256: sha256Hex(patch) }] } : {}) },
    basemap: null,
    files: { core: { url: `${release}/core-x.sqlite.gz`, bytes: CORE.length, gz: 0, sha256: sha256Hex(CORE),
                     format: "core/1", section_handles: H } },
    regulations: { valid_until: null, versions: null },
  });
}

/** The server: the two archives and the patch (`served` stands in for what is on the host at the patch's url). */
function server(served: Uint8Array, log: string[]) {
  const body = (url: string) => url.endsWith(".patch") ? served : url.includes(A) ? OLD : url.includes(B) ? NEW : CORE;
  const dl = async (url: string) => { log.push(url.replace(/^.*\//, "")); return body(url); };
  // the bytes are reported as the phone's transfer does, so the bar's stages are exercised (T272, T1447)
  const toDisk = (fs: ReturnType<typeof memFs>): DownloadTo => async (url, path, e, onBytes) => {
    log.push(url.replace(/^.*\//, ""));
    const b = body(url);
    onBytes?.(Math.floor(b.length / 2));
    if (sha256Hex(b) !== e.sha256) throw new Error(`${url}: sha`);
    fs.files.set(path, b);
    onBytes?.(b.length);
  };
  return { dl, toDisk };
}

async function updated(served: Uint8Array, manifestPatch: Uint8Array = PATCH) {
  const fs = memFs(), log: string[] = [];
  const s = server(served, log);
  const m1 = manifest("r-1", A, OLD, null);
  const h1 = await install(m1, fs, s.dl, "https://r2.test/", null, () => {}, s.toDisk(fs));
  log.length = 0;
  const m2 = manifest("r-2", B, NEW, manifestPatch);
  const progress: { bytes?: number; of?: number; setup?: { step: string } }[] = [];
  const h2 = await install(m2, fs, s.dl, "https://r2.test/", h1, (p) => progress.push(p as never), s.toDisk(fs), undefined,
                           undefined, undefined, patchRebuild(fs));
  return { fs, log, h1, h2, m2, progress };
}

describe("install (T1447): an update downloads the patch for the tiles it holds", () => {
  it("names the patch, not the archive, for the system's downloader and the space it costs", () => {
    const m2 = manifest("r-2", B, NEW, PATCH);
    const h1 = { release: "r-1", tiles: A, basemap: null, files: { core: sha256Hex(CORE) } };
    expect(bigFiles(m2, h1).map((b) => b.patch?.url ?? null)).toEqual([PATCH_URL]);
    expect(queueItems(m2, h1, "https://r2.test/").filter((q) => q.file === "tiles").map((q) => [q.url, q.bytes, q.instead]))
      .toEqual([[`https://r2.test/${PATCH_URL}`, PATCH.length, `https://r2.test/${tileUrl(B)}`]]);
    // another tile version held (or none): the whole archive, as before
    expect(bigFiles(m2, { ...h1, tiles: `${H}.cccccccccccc` }).map((b) => b.patch ?? null)).toEqual([null]);
    expect(bigFiles(m2, null).map((b) => b.patch ?? null)).toEqual([null]);
  });

  it("downloads only the patch, rebuilds the new archive beside the old one, and drops the patch", async () => {
    const { fs, log, h2 } = await updated(PATCH);
    expect(log.filter((u) => u.includes("atlas-"))).toEqual([PATCH_URL.split("/").pop()]);
    expect(fs.files.get(`release/${tileUrl(B)}`)).toEqual(NEW);
    expect(fs.files.get(`release/${tileUrl(A)}`)).toEqual(OLD);            // the old set stays until it is pruned
    expect(fs.files.has(`release/${PATCH_URL}`)).toBe(false);
    expect(h2.tiles).toBe(B);
  });

  it("a corrupt patch on the host falls back to the whole archive (the manifest's sha refused it)", async () => {
    const bad = withBytes(PATCH, PATCH.length - 1, PATCH[PATCH.length - 1]! ^ 0xff);
    // the host serves `bad` under a manifest that names it: the download passes, the rebuild's sha gate refuses it
    const { fs, log, h2 } = await updated(bad, bad);
    expect(log.filter((u) => u.includes("atlas-"))).toEqual([PATCH_URL.split("/").pop(), `atlas-${B}.pmtiles`]);
    expect(fs.files.get(`release/${tileUrl(B)}`)).toEqual(NEW);
    expect([...fs.files.keys()].filter((k) => k.endsWith(".part") || k.endsWith(".patch"))).toEqual([]);
    expect(h2.tiles).toBe(B);
  });

  it("the bar never goes back from the second stage to the download line when a downloaded patch will not rebuild", async () => {
    const bad = withBytes(PATCH, PATCH.length - 1, PATCH[PATCH.length - 1]! ^ 0xff);
    const { progress } = await updated(bad, bad);
    const verifyAt = progress.findIndex((p) => p.setup?.step === "verify");
    expect(verifyAt).toBeGreaterThanOrEqual(0);
    expect(progress.slice(verifyAt).filter((p) => p.setup === undefined)).toEqual([]);
  });

  it("a patch download that fails (bytes not the manifest's) falls back to the whole archive", async () => {
    const { fs, log, progress } = await updated(enc("not the patch"));
    expect(log.filter((u) => u.includes("atlas-"))).toEqual([PATCH_URL.split("/").pop(), `atlas-${B}.pmtiles`]);
    expect(fs.files.get(`release/${tileUrl(B)}`)).toEqual(NEW);
    // the bar follows the archive that came instead: never past its figure, and that figure is the archive's
    const counted = progress.filter((p) => p.bytes !== undefined && p.of !== undefined);
    expect(counted.filter((p) => p.bytes! > p.of!)).toEqual([]);
    expect(counted.at(-1)!.of).toBeGreaterThanOrEqual(NEW.length);
  });

  it("without a rebuild (the web, an old device) the whole archive downloads", async () => {
    const fs = memFs(), log: string[] = [];
    const s = server(PATCH, log);
    const h1 = await install(manifest("r-1", A, OLD, null), fs, s.dl, "https://r2.test/", null, () => {}, s.toDisk(fs));
    log.length = 0;
    await install(manifest("r-2", B, NEW, PATCH), fs, s.dl, "https://r2.test/", h1, () => {}, s.toDisk(fs));
    expect(log.filter((u) => u.includes("atlas-"))).toEqual([`atlas-${B}.pmtiles`]);
  });
});
