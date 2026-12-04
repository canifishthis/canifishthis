import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  SafeAreaView,
} from 'react-native';
import Mapbox, {
  MapView,
  Camera,
  ShapeSource,
  FillLayer,
  LineLayer,
  PointAnnotation,
  offlineManager,
} from '@rnmapbox/maps';
import * as turf from '@turf/turf';
import type { Feature, LineString } from 'geojson';
import {
  BRUTALIST_THEME as T,
  ZOOM_TIERS,
  ZoomTierId,
  MAX_DEVICE_PACKS,
  buildCorridorPolygon,
} from '../utils/offlineCorridorUtils';

interface OfflineCorridorSheetProps {
  visible: boolean;
  riverName: string;
  riverGeometry: Feature<LineString>;
  usedPacksOnDevice: number;
  onClose: () => void;
  onDownloadComplete: () => void;
}

export function OfflineCorridorSheet({
  visible,
  riverName,
  riverGeometry,
  usedPacksOnDevice,
  onClose,
  onDownloadComplete,
}: OfflineCorridorSheetProps) {
  const totalRiverKm = useMemo(
    () => Number(turf.length(riverGeometry, { units: 'kilometers' }).toFixed(1)),
    [riverGeometry]
  );

  const [mode, setMode] = useState<'whole' | 'custom'>('custom');
  const [startKm, setStartKm] = useState(0);
  const [endKm, setEndKm] = useState(Math.min(14.5, totalRiverKm));
  const [selectedTier, setSelectedTier] = useState<ZoomTierId>('high');
  const [isDownloading, setIsDownloading] = useState(false);

  const activeStartKm = mode === 'whole' ? 0 : startKm;
  const activeEndKm = mode === 'whole' ? totalRiverKm : endKm;

  const { corridorPolygon, lengthKm } = useMemo(
    () => buildCorridorPolygon(riverGeometry, activeStartKm, activeEndKm),
    [riverGeometry, activeStartKm, activeEndKm]
  );

  const startCoord = useMemo(
    () =>
      turf.along(riverGeometry, activeStartKm, { units: 'kilometers' }).geometry
        .coordinates,
    [riverGeometry, activeStartKm]
  );

  const endCoord = useMemo(
    () =>
      turf.along(riverGeometry, activeEndKm, { units: 'kilometers' }).geometry
        .coordinates,
    [riverGeometry, activeEndKm]
  );

  const handleDragEnd = (handle: 'start' | 'end', lngLat: number[]) => {
    setMode('custom');
    const snapped = turf.nearestPointOnLine(
      riverGeometry,
      turf.point(lngLat),
      { units: 'kilometers' }
    );
    const distKm = snapped.properties.location ?? 0;

    if (handle === 'start') {
      setStartKm(Math.min(distKm, activeEndKm - 1));
    } else {
      setEndKm(Math.max(distKm, activeStartKm + 1));
    }
  };

  const tier = ZOOM_TIERS[selectedTier];
  const estimatedPacks = Math.max(1, Math.ceil(lengthKm * tier.packsPerKm));
  const estimatedMb = Math.max(1, Math.round(lengthKm * tier.mbPerKm));
  const remainingPacks = Math.max(0, MAX_DEVICE_PACKS - usedPacksOnDevice);
  const quotaPct = Math.min(100, (usedPacksOnDevice / MAX_DEVICE_PACKS) * 100);
  const exceedsQuota = estimatedPacks > remainingPacks;

  const startDownload = async () => {
    if (exceedsQuota || isDownloading) return;
    setIsDownloading(true);

    const packName = `${riverName} (${activeStartKm.toFixed(1)}–${activeEndKm.toFixed(1)} km) · ${tier.zoomRangeLabel}`;
    const bbox = turf.bbox(corridorPolygon);

    try {
      await offlineManager.createPack(
        {
          name: packName,
          styleURL: Mapbox.StyleURL.Satellite,
          minZoom: tier.minZoom,
          maxZoom: tier.maxZoom,
          bounds: [
            [bbox[2], bbox[3]],
            [bbox[0], bbox[1]],
          ],
          metadata: JSON.stringify({
            riverName,
            startKm: activeStartKm,
            endKm: activeEndKm,
            lengthKm,
            zoomLabel: tier.zoomRangeLabel,
            maxZoom: tier.maxZoom,
            estimatedPacks,
            createdAt: new Date().toISOString(),
          }),
        },
        (_region, status) => {
          if (status.percentage >= 100) {
            setIsDownloading(false);
            onDownloadComplete();
            onClose();
          }
        },
        (_region, err) => {
          console.warn('Offline pack error:', err);
          setIsDownloading(false);
        }
      );
    } catch (e) {
      setIsDownloading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>SAVE OFFLINE SATELLITE</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Interactive Corridor Map */}
        <View style={styles.mapContainer}>
          <MapView style={styles.map} styleURL={Mapbox.StyleURL.Dark}>
            <Camera
              defaultSettings={{
                centerCoordinate: startCoord,
                zoomLevel: 11,
              }}
            />

            <ShapeSource id="full-river" shape={riverGeometry}>
              <LineLayer
                id="full-river-line"
                style={{ lineColor: '#52525B', lineWidth: 2 }}
              />
            </ShapeSource>

            <ShapeSource id="corridor-buffer" shape={corridorPolygon}>
              <FillLayer
                id="corridor-fill"
                style={{ fillColor: T.accent, fillOpacity: 0.25 }}
              />
              <LineLayer
                id="corridor-outline"
                style={{ lineColor: T.accent, lineWidth: 1.5 }}
              />
            </ShapeSource>

            <PointAnnotation
              id="handle-start"
              coordinate={startCoord}
              draggable
              onDragEnd={(e) => handleDragEnd('start', e.geometry.coordinates)}
            >
              <View style={styles.dragHandle}>
                <View style={styles.dragHandleInner} />
              </View>
            </PointAnnotation>

            <PointAnnotation
              id="handle-end"
              coordinate={endCoord}
              draggable
              onDragEnd={(e) => handleDragEnd('end', e.geometry.coordinates)}
            >
              <View style={styles.dragHandle}>
                <View style={styles.dragHandleInner} />
              </View>
            </PointAnnotation>
          </MapView>

          <View style={styles.mapHint}>
            <Text style={styles.mapHintText}>
              DRAG WHITE RINGS TO SET SECTION
            </Text>
          </View>
        </View>

        {/* Minimal 3-Control Bottom Panel */}
        <View style={styles.panel}>
          {/* Control 1: Section */}
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>
                1. SECTION · {riverName.toUpperCase()}
              </Text>
              <Text style={styles.tabularValue}>
                {activeStartKm.toFixed(1)} → {activeEndKm.toFixed(1)} km ({lengthKm} km)
              </Text>
            </View>

            <View style={styles.segmentedRow}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  mode === 'whole' && styles.segmentBtnActive,
                ]}
                onPress={() => setMode('whole')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'whole' && styles.segmentTextActive,
                  ]}
                >
                  Whole River ({totalRiverKm} km)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  mode === 'custom' && styles.segmentBtnActive,
                ]}
                onPress={() => setMode('custom')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'custom' && styles.segmentTextActive,
                  ]}
                >
                  Custom Section ({lengthKm} km)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Control 2: Detail Tier */}
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>2. IMAGERY DETAIL</Text>
              <Text style={styles.microNote}>
                Overzooms closer · Vector map covers wide
              </Text>
            </View>

            <View style={styles.tierRow}>
              {(['standard', 'high'] as ZoomTierId[]).map((id) => {
                const item = ZOOM_TIERS[id];
                const isSelected = selectedTier === id;
                const packs = Math.max(1, Math.ceil(lengthKm * item.packsPerKm));
                const mb = Math.max(1, Math.round(lengthKm * item.mbPerKm));

                return (
                  <TouchableOpacity
                    key={id}
                    style={[
                      styles.tierCard,
                      isSelected && styles.tierCardActive,
                    ]}
                    onPress={() => setSelectedTier(id)}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.tierTitle}>{item.label}</Text>
                      <View
                        style={[
                          styles.zoomBadge,
                          isSelected && styles.zoomBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.zoomBadgeText,
                            isSelected && styles.zoomBadgeTextActive,
                          ]}
                        >
                          {item.zoomRangeLabel}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.tierDesc}>{item.description}</Text>
                    <Text style={styles.tierEstimate}>
                      ~{mb} MB · {packs} packs
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Control 3: Quota & Download CTA */}
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>DEVICE CAPACITY</Text>
              <Text style={styles.tabularValue}>
                {usedPacksOnDevice} / {MAX_DEVICE_PACKS} packs
              </Text>
            </View>
            <View style={styles.quotaTrack}>
              <View style={[styles.quotaFill, { width: `${quotaPct}%` }]} />
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.downloadBtn,
              exceedsQuota && styles.downloadBtnDisabled,
            ]}
            disabled={exceedsQuota || isDownloading}
            onPress={startDownload}
          >
            <Text style={styles.downloadBtnText}>
              {exceedsQuota
                ? `Exceeds Quota by ${estimatedPacks - remainingPacks} packs`
                : isDownloading
                ? 'Downloading Corridor...'
                : `Download (${estimatedMb} MB · ${estimatedPacks} packs)`}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: T.borderMuted,
  },
  headerTitle: {
    color: T.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  closeBtn: { padding: 4 },
  closeBtnText: { color: T.textSecondary, fontSize: 16 },
  mapContainer: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  dragHandle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: T.bg,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandleInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: T.accent,
  },
  mapHint: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: T.bg,
    borderWidth: 1,
    borderColor: T.borderMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  mapHintText: {
    color: T.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  panel: {
    backgroundColor: T.bg,
    borderTopWidth: 1,
    borderColor: T.borderCrisp,
    padding: 14,
    gap: 12,
  },
  section: { gap: 6 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    color: T.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  microNote: { color: T.textMuted, fontSize: 10 },
  tabularValue: {
    color: T.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  segmentedRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: T.borderMuted,
    backgroundColor: T.surface,
    paddingVertical: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    borderColor: T.borderActive,
    backgroundColor: T.surfaceElevated,
  },
  segmentText: { color: T.textSecondary, fontSize: 12, fontWeight: '600' },
  segmentTextActive: { color: T.textPrimary },
  tierRow: { flexDirection: 'row', gap: 8 },
  tierCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: T.borderMuted,
    backgroundColor: T.surface,
    padding: 10,
    gap: 4,
  },
  tierCardActive: {
    borderColor: T.accent,
    backgroundColor: T.surfaceElevated,
  },
  tierTitle: {
    color: T.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  zoomBadge: {
    borderWidth: 1,
    borderColor: T.borderCrisp,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  zoomBadgeActive: {
    backgroundColor: T.accent,
    borderColor: T.accent,
  },
  zoomBadgeText: {
    color: T.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  zoomBadgeTextActive: { color: T.accentText },
  tierDesc: { color: T.textSecondary, fontSize: 11 },
  tierEstimate: {
    color: T.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  quotaTrack: {
    height: 6,
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.borderMuted,
  },
  quotaFill: { height: '100%', backgroundColor: T.accent },
  downloadBtn: {
    backgroundColor: T.accent,
    paddingVertical: 13,
    alignItems: 'center',
  },
  downloadBtnDisabled: {
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.borderMuted,
  },
  downloadBtnText: {
    color: T.accentText,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
