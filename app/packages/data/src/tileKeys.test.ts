/**
 * (T1446) The app's tile-keys decoder against the pipeline's bytes (`app/fixtures/tile-keys/`, written and held by
 * `pipeline/tests/test_tile_keys.py`), and the exact pairing: tiles by this release's own tile-keys, else its handles.
 */
import { describe, expect, it } from "vitest";
import { tileKeysFixture } from "./sql/drivers/releaseDir";
import { decodeTileKeys, tilesHandles, tilesPaired, TileKeysError } from "./tileKeys";
import { pair, type Manifest } from "./manifest";

const { bin, expected: want } = tileKeysFixture();

describe("decodeTileKeys", () => {
  it("reads every key as the pipeline wrote it, and every handle back to its key", () => {
    const k = decodeTileKeys(bin, { handles: want.section_handles, id: want.keys16 });
    want.handle_by_key.forEach((h, key) => {
      expect(k.handle(key)).toBe(key === 0 || h === 0 ? null : h);
      if (h) expect(k.key(h)).toBe(key);
    });
    expect(k.handle(want.handle_by_key.length)).toBeNull();
    expect(k.key(0)).toBeNull();
    expect(k.id).toBe(want.keys16);
  });

  it("refuses another release's handles, a handle named twice, trailing bytes", () => {
    expect(() => decodeTileKeys(bin, { handles: "f".repeat(16), id: "x" })).toThrow(TileKeysError);
    const twice = bin.slice();
    twice[twice.length - 1] = twice[twice.length - 3]!;          // the last run starts on an earlier run's handle
    expect(() => decodeTileKeys(twice, { handles: want.section_handles, id: "x" })).toThrow(TileKeysError);
    const longer = new Uint8Array([...bin, 0]);
    expect(() => decodeTileKeys(longer, { handles: want.section_handles, id: "x" })).toThrow(/trailing/);
  });
});

describe("tilesPaired (the pairing check)", () => {
  const H = want.section_handles;
  const m = (files: Record<string, { sha256: string }>, compatible: string[]) => ({
    format: "app-manifest/2", data_release: "r-1", tiles: { compatible, current: null, assets: null, mask: null },
    files: Object.fromEntries(Object.entries(files).map(([n, f]) => [n, { url: n, bytes: 1, gz: 1, format: "x", section_handles: H, ...f }])),
  }) as unknown as Manifest;
  const sha = `${want.keys16}${"0".repeat(48)}`;

  it("keyed tiles pair only with the tile-keys they were cut with", () => {
    const keyed = m({ core: { sha256: "a" }, "tile-keys": { sha256: sha } }, [`${want.keys16}.*`]);
    expect(tilesPaired(keyed, `${want.keys16}.abcdefabcdef`)).toBeNull();
    expect(tilesPaired(keyed, `${H}.abcdefabcdef`)).toMatch(/tile-keys/);
    expect(pair(keyed, { tiles: `${want.keys16}.abcdefabcdef`, basemap: null, files: {} }).ok).toBe(true);
    // a manifest that says the tiles are compatible is still refused when its tile-keys are not theirs
    const wrong = m({ core: { sha256: "a" }, "tile-keys": { sha256: "1".repeat(64) } }, [`${want.keys16}.*`]);
    expect(pair(wrong, { tiles: `${want.keys16}.abcdefabcdef`, basemap: null, files: {} }).ok).toBe(false);
  });

  it("(T1446) tilesHandles: keyed tiles stand for the release's handles; unkeyed tiles for their prefix", () => {
    const keyed = m({ core: { sha256: "a" }, "tile-keys": { sha256: sha } }, [`${want.keys16}.*`]);
    expect(tilesHandles(keyed, `${want.keys16}.abcdefabcdef`)).toBe(H);
    expect(tilesHandles(keyed, `${H}.abcdefabcdef`)).toBe(H);
    const plain = m({ core: { sha256: "a" } }, [`${H}.*`]);
    expect(tilesHandles(plain, `${H}.abcdefabcdef`)).toBe(H);
    // keys not cut by this release: the prefix, which pairs with nothing (never the release's handles)
    expect(tilesHandles(plain, `${want.keys16}.abcdefabcdef`)).toBe(want.keys16);
    expect(tilesHandles(null, `${want.keys16}.abcdefabcdef`)).toBe(want.keys16);
  });

  it("a release with no tile-keys pairs only with tiles whose ids are its handles", () => {
    const plain = m({ core: { sha256: "a" } }, [`${want.keys16}.*`]);
    expect(tilesPaired(plain, `${H}.abcdefabcdef`)).toBeNull();
    // keyed tiles (another prefix) with no key map: a key would be read as a handle — refused
    expect(pair(plain, { tiles: `${want.keys16}.abcdefabcdef`, basemap: null, files: {} }).ok).toBe(false);
  });
});
