import * as turf from '@turf/turf';
import type { Feature, LineString, Polygon } from 'geojson';

export const BRUTALIST_THEME = {
  bg: '#121316',
  surface: '#181A1F',
  surfaceElevated: '#1E2026',
  borderMuted: '#2E3138',
  borderCrisp: '#71717A',
  borderActive: '#FFFFFF',
  accent: '#A78BFA',
  accentText: '#09090B',
  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  danger: '#F43F5E',
  success: '#4ADE80',
};

export type ZoomTierId = 'standard' | 'high';

export interface ZoomTier {
  id: ZoomTierId;
  label: string;
  zoomRangeLabel: string;
  minZoom: number;
  maxZoom: number;
  description: string;
  packsPerKm: number; // Approx Mapbox TileStore packs per km at ~49°N (800m corridor)
  mbPerKm: number;
}

export const ZOOM_TIERS: Record<ZoomTierId, ZoomTier> = {
  standard: {
    id: 'standard',
    label: 'STANDARD',
    zoomRangeLabel: 'z11–14',
    minZoom: 11,
    maxZoom: 14,
    description: 'Roads & major bends',
    packsPerKm: 0.45,
    mbPerKm: 1.9,
  },
  high: {
    id: 'high',
    label: 'HIGH DETAIL',
    zoomRangeLabel: 'z11–16',
    minZoom: 11,
    maxZoom: 16,
    description: 'Riffles & gravel bars',
    packsPerKm: 4.4,
    mbPerKm: 10.0,
  },
};

export const MAX_DEVICE_PACKS = 750; // Mapbox TileStore per-device ceiling

/**
 * Slices a river LineString between startKm and endKm and builds a fixed-width
 * geographic corridor polygon (default 400m radius per bank = 800m total width).
 */
export function buildCorridorPolygon(
  riverLine: Feature<LineString>,
  startKm: number,
  endKm: number,
  bufferRadiusKm = 0.4
): {
  slicedLine: Feature<LineString>;
  corridorPolygon: Feature<Polygon>;
  lengthKm: number;
} {
  const totalKm = turf.length(riverLine, { units: 'kilometers' });
  const safeStart = Math.max(0, Math.min(startKm, totalKm - 0.5));
  const safeEnd = Math.min(totalKm, Math.max(endKm, safeStart + 0.5));

  const slicedLine = turf.lineSliceAlong(riverLine, safeStart, safeEnd, {
    units: 'kilometers',
  });
  const buffered = turf.buffer(slicedLine, bufferRadiusKm, {
    units: 'kilometers',
  }) as Feature<Polygon>;

  // Simplify slightly so TileStore region geometry stays lightweight
  const corridorPolygon = turf.simplify(buffered, {
    tolerance: 0.0005,
    highQuality: false,
  });

  return {
    slicedLine,
    corridorPolygon,
    lengthKm: Number((safeEnd - safeStart).toFixed(1)),
  };
}
