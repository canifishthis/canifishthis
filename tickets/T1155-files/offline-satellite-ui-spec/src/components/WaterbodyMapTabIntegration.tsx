import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { Feature, LineString } from 'geojson';
import { BRUTALIST_THEME as T } from '../utils/offlineCorridorUtils';
import { OfflineCorridorSheet } from './OfflineCorridorSheet';

/**
 * Drop-in integration snippet for the existing Waterbody -> Map sub-tab
 * (sits directly beneath the primary "Show regulations for this part" button).
 */
export function WaterbodyMapOfflineSection({
  riverName,
  riverGeometry,
  usedPacksOnDevice,
  savedZoomLabel,
  onRefreshPacks,
}: {
  riverName: string;
  riverGeometry: Feature<LineString>;
  usedPacksOnDevice: number;
  savedZoomLabel?: string; // e.g. "z11–16" if already cached
  onRefreshPacks: () => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <View style={styles.wrapper}>
      {/* Existing primary button */}
      <TouchableOpacity style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>Show regulations for this part</Text>
      </TouchableOpacity>

      {/* New minimalist offline satellite trigger */}
      <TouchableOpacity
        style={styles.offlineBtn}
        onPress={() => setSheetOpen(true)}
      >
        <Text style={styles.offlineBtnText}>Save offline satellite</Text>
        {savedZoomLabel ? (
          <View style={styles.savedBadge}>
            <Text style={styles.savedBadgeText}>SAVED · {savedZoomLabel}</Text>
          </View>
        ) : (
          <Text style={styles.offlineBtnHint}>Corridor</Text>
        )}
      </TouchableOpacity>

      <OfflineCorridorSheet
        visible={sheetOpen}
        riverName={riverName}
        riverGeometry={riverGeometry}
        usedPacksOnDevice={usedPacksOnDevice}
        onClose={() => setSheetOpen(false)}
        onDownloadComplete={onRefreshPacks}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  primaryBtn: {
    backgroundColor: T.accent,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: T.accentText,
    fontSize: 13,
    fontWeight: '700',
  },
  offlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: T.borderCrisp,
    backgroundColor: T.surface,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  offlineBtnText: {
    color: T.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  offlineBtnHint: {
    color: T.textMuted,
    fontSize: 11,
  },
  savedBadge: {
    borderWidth: 1,
    borderColor: T.success,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  savedBadgeText: {
    color: T.success,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
