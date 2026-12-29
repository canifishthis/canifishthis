/**
 * The maplibre-gl renderer behind the contract (`MapRenderer`). Rendering lives here; the style never does.
 *
 * Typed against the SLICE of a maplibre-gl `Map` it uses, not the SDK, so this file imports no map SDK (`useMapInstance.ts`
 * is the one that makes the map) and `parity.test.ts` can drive it with a recorder.
 */
import { bboxOfGeometry, unionBbox, type Bbox, type SectionKey } from "@app/core";
import type { MapRenderer } from "../contract";
import {
  NOT_FISHING_LAYERS, OBSTACLE_LAYERS, VISIBLE_LAYERS, WATER_SOURCE_LAYERS, firstNotFishing, firstObstacle, pickSection, onceSink, stateHandle, tapBox, visibleSections,
} from "../sections";
import { nearestSections, pointIn } from "../nearest";
import { featureOfSection, sectionOfFeature } from "../tile-keys";
import { mirrorSink, type CopyMirror, type LitFeature } from "../water-copy";

type Target = { source: string; sourceLayer: string; id: string | number };
type LayerTarget = { source: string; sourceLayer: string; id?: string | number };
type Feature = { id?: unknown; geometry?: unknown; properties?: unknown };
/** What `webRenderer` asks of a maplibre-gl `Map`. */
export interface GlMapSlice {
  getLayer(id: string): unknown;
  setFeatureState(t: Target, s: Record<string, unknown>): void;
  removeFeatureState(t: LayerTarget, key?: string): void;
  queryRenderedFeatures(...a: unknown[]): Feature[];
  querySourceFeatures(source: string, o: { sourceLayer: string }): Feature[];
  fitBounds(b: [[number, number], [number, number]], o: Record<string, unknown>): unknown;
  easeTo(o: { center: [number, number]; zoom: number; duration: number }): unknown;
  getBounds(): { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number };
}

/** The web renderer: the contract, plus the one call only the web's profile colouring makes. */
export interface WebRenderer extends MapRenderer {
  /**
   * Drop EVERY feature-state on one source-layer — the profile colouring's release swap (colour-latency AP). Through
   * the renderer, not past it: the sink must forget what it held there, or the highlight the swap puts back is taken
   * for "already set" and never sent (colour-ap review).
   */
  clearSourceLayer(source: string, sourceLayer: string): void;
  /** (T1681) The map was rebuilt and holds no feature-state (`webglcontextrestored`): the sink forgets it all. */
  forget(): void;
}

export function webRenderer(m: GlMapSlice, maxZoom: number, mirror?: CopyMirror): WebRenderer {
  const present = (ids: readonly string[]) => ids.filter((id) => m.getLayer(id) !== undefined);
  // GL JS keeps feature-state for the life of the map (the style is never replaced), until it rebuilds itself (`forget`)
  // (T1446) a section's state goes to its ATLAS feature's key (`tile-keys.ts`); a handle no feature has is not sent
  const feature = (t: { source: string }, id: string | number) => (t.source === "atlas" ? featureOfSection(id) : id);
  const raw = {
    set: (t: { source: string; sourceLayer: string }, id: string | number, s: Record<string, unknown>) => {
      const f = feature(t, id);
      if (f !== null) m.setFeatureState({ ...t, id: f }, s);
    },
    remove: (t: { source: string; sourceLayer: string }, id: string | number, key: string) => {
      const f = feature(t, id);
      if (f !== null) m.removeFeatureState({ ...t, id: f }, key);
    },
  };
  const sink = onceSink(mirror ? mirrorSink(raw, mirror.copy, mirror.target) : raw);
  const litFeatures = async (ids: readonly number[]): Promise<LitFeature[]> => {
    const want = new Set(ids);
    const out: LitFeature[] = [];
    if (!want.size) return out;
    for (const sourceLayer of WATER_SOURCE_LAYERS)
      for (const f of m.querySourceFeatures("atlas", { sourceLayer })) {
        const id = sectionOfFeature(f.id);
        if (id !== null && want.has(id))
          out.push({ id, layer: sourceLayer, geometry: (f.geometry ?? null) as LitFeature["geometry"],
                     properties: (f.properties ?? null) as LitFeature["properties"] });
      }
    return out;
  };
  return {
    clearSourceLayer: (source, sourceLayer) => {
      m.removeFeatureState({ source, sourceLayer });
      sink.forget({ source, sourceLayer });
    },
    forget: () => sink.forget(),
    states: (lit: () => readonly SectionKey[]) => stateHandle(sink, lit),
    fitBounds: (b, { padding, duration }) =>
      void m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding, maxZoom, duration }),
    easeTo: (c, { duration }) => void m.easeTo({ center: [c.lon, c.lat], zoom: c.zoom, duration }),
    press: (x, y) => pickSection(async (box, g) => {
      const layers = present(g.layers);
      return layers.length ? m.queryRenderedFeatures(box, { layers }) : [];
    }, x, y),
    pressObstacle: async (x, y) => {
      const layers = present(OBSTACLE_LAYERS);
      return layers.length ? firstObstacle(m.queryRenderedFeatures(tapBox(x, y), { layers })) : null;
    },
    pressNotFishing: async (x, y) => {
      const layers = present(NOT_FISHING_LAYERS);
      return layers.length ? firstNotFishing(m.queryRenderedFeatures(tapBox(x, y), { layers })) : null;
    },
    visible: async () => visibleSections(m.queryRenderedFeatures({ layers: present(VISIBLE_LAYERS) })),
    nearest: async (at) => {
      const b = m.getBounds();
      return pointIn([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], at)
        ? nearestSections(m.queryRenderedFeatures({ layers: present(VISIBLE_LAYERS) }), at) : [];
    },
    drawn: async (layers) => {
      const l = present(layers);
      return l.length > 0 && m.queryRenderedFeatures({ layers: l }).length > 0;
    },
    // the same pick as the copy's (T175), measured
    waterBox: async (ids) => {
      let found: Bbox | null = null;
      for (const f of await litFeatures(ids)) found = unionBbox(found, bboxOfGeometry(f.geometry as never));
      return found;
    },
    litFeatures,
    bounds: async () => {
      const b = m.getBounds();
      return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    },
  };
}
