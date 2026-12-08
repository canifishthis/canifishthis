/**
 * (T1446) KEYED TILES: a tapped or coloured feature resolves to the SAME section as before, on both engines' paths.
 *
 * The tiles carry a tile key per section; the release's data speaks handles. One world, its features keyed
 * (311274 drawn as key 7, 1566515 as key 8), is driven through the web renderer (maplibre-gl's shapes: numbers) and
 * the phone's (the binding's: strings on Android, every call async): a tap, the sections on screen, a lit water's
 * shapes come back as HANDLES; a handle's state goes to its feature's KEY. The tile-id paths (the web's per-tile read,
 * the MVT decoder the route trace reads) do the same. Keyed tiles whose map was not read resolve nothing.
 */
import { afterEach, describe, expect, it } from "vitest";
import { baseAdapter, type MapRenderer } from "./contract";
import { nativeRenderer, type NativeRefs } from "./native/renderer";
import { webRenderer, type GlMapSlice } from "./web/renderer";
import { MAP_STYLE } from "./style";
import { HANDLES, featureOfSection, keyedBatch, sectionOfFeature, setTileKeys, tileSections, type TileKeys } from "./tile-keys";
import { tileIds } from "./web/tileIds";
import { decodeTile } from "./mvt";
import { encodeTile } from "./mvt.fixture";

const H_STREAM = 311274, H_LAKE = 1566515;
const KEYS: TileKeys = {
  id: "k",
  handle: (k) => ({ 7: H_STREAM, 8: H_LAKE } as Record<number, number>)[k] ?? null,
  key: (h) => ({ [H_STREAM]: 7, [H_LAKE]: 8 } as Record<number, number>)[h] ?? null,
};
const UNREAD: TileKeys = { id: "unread", handle: () => null, key: () => null };

type Hit = { id: number; geometry?: unknown };
/** The tiles as drawn: ids are KEYS. */
const RENDERED: Record<string, Hit[]> = { stream: [{ id: 7 }], lake: [{ id: 8 }] };
const SOURCE: Record<string, Hit[]> = {
  stream: [{ id: 7, geometry: { type: "LineString", coordinates: [[-122, 49], [-121.5, 49.2]] } }],
  lake: [{ id: 8, geometry: { type: "Point", coordinates: [-121.9, 49.4] } }],
};
const asked = (layers: readonly string[]) => layers.flatMap((l) => RENDERED[l] ?? []);

function gl(log: string[]): GlMapSlice {
  const layers = new Set(MAP_STYLE.layers.map((l) => l.id));
  return {
    getLayer: (id) => (layers.has(id) ? { id } : undefined),
    setFeatureState: (t, st) => log.push(`set ${t.source}/${t.sourceLayer} ${String(t.id)} ${JSON.stringify(st)}`),
    removeFeatureState: (t, key) => log.push(`remove ${t.source}/${t.sourceLayer} ${String(t.id)} ${key}`),
    queryRenderedFeatures: (...a: unknown[]) => asked(((Array.isArray(a[0]) ? a[1] : a[0]) as { layers: string[] }).layers),
    querySourceFeatures: (_s, o) => (SOURCE[o.sourceLayer] ?? []).map((h) => ({ ...h })),
    fitBounds: () => {}, easeTo: () => {},
    getBounds: () => ({ getWest: () => -123, getSouth: () => 48, getEast: () => -121, getNorth: () => 50 }),
  };
}

function binding(log: string[]): NativeRefs {
  return {
    map: () => ({
      // Android: ids as strings
      queryRenderedFeatures: async (...a: unknown[]) =>
        asked(((Array.isArray(a[0]) ? a[1] : a[0]) as { layers: string[] }).layers).map((h) => ({ id: String(h.id) })),
      getBounds: async () => [-123, 48, -121, 50],
    }),
    atlas: () => ({
      setFeatureState: async (f, st) => { log.push(`set atlas/${f.sourceLayer} ${String(f.id)} ${JSON.stringify(st)}`); },
      removeFeatureState: async (f, key) => { log.push(`remove atlas/${f.sourceLayer} ${String(f.id)} ${key}`); },
      querySourceFeatures: async (o) => {
        const ids = ((o.filter as unknown[])[2] as [string, number[]])[1];
        log.push(`filter ${o.sourceLayer} ${JSON.stringify(ids)}`);
        return (SOURCE[o.sourceLayer] ?? []).filter((h) => ids.includes(h.id)).map((h) => ({ ...h, id: String(h.id) }));
      },
    }),
    camera: () => null,
  };
}

const engines: [string, (log: string[]) => MapRenderer][] = [
  ["web (maplibre-gl)", (log) => webRenderer(gl(log), 18)],
  ["phone (Mapbox binding)", (log) => nativeRenderer(binding(log), (e) => { throw e; })],
];

afterEach(() => setTileKeys(null));

describe.each(engines)("keyed tiles on the %s path", (_name, make) => {
  it("a tap, the sections on screen and a lit water's shapes resolve to the same handles", async () => {
    setTileKeys(KEYS);
    const r = make([]);
    expect(await r.press(100, 200)).toEqual({ layer: "stream", id: H_STREAM });
    expect(await r.visible()).toEqual(expect.arrayContaining([H_STREAM, H_LAKE]));
    const lit = await r.litFeatures([H_STREAM, H_LAKE]);
    expect(lit.map((f) => [f.layer, f.id])).toEqual([["stream", H_STREAM], ["lake", H_LAKE]]);
  });

  it("a section's state and its highlight go to its feature's KEY", async () => {
    setTileKeys(KEYS);
    const log: string[] = [];
    const r = make(log);
    const a = baseAdapter();
    a.setData(r.states(() => []), "stream", { [String(H_STREAM)]: { status: "open" } });
    a.highlight(r.states(() => []), [H_LAKE]);
    await new Promise((res) => setTimeout(res, 0));
    const sets = log.filter((l) => l.startsWith("set "));
    expect(sets).toContain(`set atlas/stream 7 {"status":"open"}`);
    expect(sets.some((l) => l.startsWith("set atlas/lake 8 "))).toBe(true);
    expect(sets.some((l) => l.includes(` ${H_STREAM} `) || l.includes(` ${H_LAKE} `))).toBe(false);
  });

  it("keyed tiles whose map was not read resolve nothing and are sent nothing", async () => {
    setTileKeys(UNREAD);
    const log: string[] = [];
    const r = make(log);
    expect(await r.press(100, 200)).toBeNull();
    expect(await r.visible()).toEqual([]);
    baseAdapter().setData(r.states(() => []), "stream", { [String(H_STREAM)]: { status: "open" } });
    await new Promise((res) => setTimeout(res, 0));
    expect(log.filter((l) => l.startsWith("set "))).toEqual([]);
  });

  it("tiles whose ids are the handles (none given) are read as they are", async () => {
    setTileKeys(null);
    expect(await make([]).press(100, 200)).toEqual({ layer: "stream", id: 7 });
  });
});

describe("the tile-id paths", () => {
  it("the web's per-tile read gives handles", () => {
    setTileKeys(KEYS);
    const vt = { stream: { length: 3, feature: (i: number) => ({ id: [7, 99, 8][i] }) } };
    const tile = { latestFeatureIndex: { loadVTLayers: () => vt } };
    expect(tileIds(tile, ["stream"])).toEqual({ stream: [H_STREAM, H_LAKE] });
  });

  it("the MVT decoder (the route trace's) gives handles and asks `want` about handles", () => {
    setTileKeys(KEYS);
    const bytes = encodeTile({ stream: [{ id: 7, type: 2, parts: [[[0, 0], [10, 10]]] },
                                        { id: 8, type: 2, parts: [[[5, 5], [20, 20]]] }] });
    const got = decodeTile(bytes, new Set(["stream"]), (h) => h === H_STREAM);
    expect(got[0]!.features.map((f) => f.id)).toEqual([H_STREAM]);
  });

  it("the phone's colouring: a tile event's keys are held as handles, a batch by handle is sent by key", () => {
    setTileKeys(KEYS);
    expect(tileSections({ stream: [7, 99], lake: [8] })).toEqual({ stream: [H_STREAM], lake: [H_LAKE] });
    const b = keyedBatch([String(H_LAKE), "424242", String(H_STREAM)], [{ a: 1 }, { a: 2 }, { a: 3 }]);
    expect(b).toEqual({ ids: ["8", "7"], states: [{ a: 1 }, { a: 3 }], sent: [String(H_LAKE), String(H_STREAM)] });
  });

  it("featureOfSection / sectionOfFeature are inverse and pass an area id through", () => {
    setTileKeys(KEYS);
    expect(featureOfSection(H_STREAM)).toBe(7);
    expect(featureOfSection(String(H_LAKE))).toBe(8);
    expect(featureOfSection("X PARK")).toBe("X PARK");
    expect(sectionOfFeature("7")).toBe(H_STREAM);
    expect(sectionOfFeature(123)).toBeNull();
    setTileKeys(HANDLES);
    expect(sectionOfFeature(123)).toBe(123);
  });
});
