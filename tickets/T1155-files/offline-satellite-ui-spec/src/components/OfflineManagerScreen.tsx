import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { offlineManager } from '@rnmapbox/maps';
import { BRUTALIST_THEME as T, MAX_DEVICE_PACKS } from '../utils/offlineCorridorUtils';

export interface SavedPackItem {
  name: string;
  riverName: string;
  lengthKm: number;
  zoomLabel: string;
  packsUsed: number;
  sizeMb: number;
  percentage: number;
}

export function OfflineManagerScreen({
  onBack,
  onViewOnMap,
}: {
  onBack: () => void;
  onViewOnMap: (pack: SavedPackItem) => void;
}) {
  const [packs, setPacks] = useState<SavedPackItem[]>([]);

  const loadPacks = async () => {
    const rawPacks = await offlineManager.getPacks();
    const formatted: SavedPackItem[] = rawPacks.map((p: any) => {
      let meta: any = {};
      try {
        meta = JSON.parse(p.metadata || '{}');
      } catch {}

      return {
        name: p.name,
        riverName: meta.riverName || p.name,
        lengthKm: meta.lengthKm || 0,
        zoomLabel: meta.zoomLabel || 'z11–16',
        packsUsed: meta.estimatedPacks || 1,
        sizeMb: Math.round((p.completedResourceSize || 0) / (1024 * 1024)),
        percentage: p.percentage ?? 100,
      };
    });
    setPacks(formatted);
  };

  useEffect(() => {
    loadPacks();
  }, []);

  const handleDelete = async (name: string) => {
    await offlineManager.deletePack(name);
    await loadPacks();
  };

  const totalPacksUsed = packs.reduce((acc, item) => acc + item.packsUsed, 0);
  const totalMbUsed = packs.reduce((acc, item) => acc + item.sizeMb, 0);
  const quotaPct = Math.min(100, (totalPacksUsed / MAX_DEVICE_PACKS) * 100);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header matching < Rules style */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>{'< More'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Offline Maps</Text>
        <View style={{ width: 52 }} />
      </View>

      {/* Quota Bar */}
      <View style={styles.quotaCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionLabel}>DEVICE QUOTA</Text>
          <Text style={styles.tabularValue}>
            {totalPacksUsed} / {MAX_DEVICE_PACKS} packs · {totalMbUsed} MB
          </Text>
        </View>
        <View style={styles.quotaTrack}>
          <View style={[styles.quotaFill, { width: `${quotaPct}%` }]} />
        </View>
      </View>

      <FlatList
        data={packs}
        keyExtractor={(item) => item.name}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No offline river corridors saved yet. Open any river Map tab to download satellite imagery.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.packCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.packTitle} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={styles.zoomBadge}>
                <Text style={styles.zoomBadgeText}>{item.zoomLabel}</Text>
              </View>
            </View>

            <Text style={styles.packMeta}>
              {item.lengthKm} km corridor · {item.sizeMb} MB · {item.packsUsed} packs
            </Text>

            <View style={styles.cardActions}>
              <TouchableOpacity
                style={styles.viewBtn}
                onPress={() => onViewOnMap(item)}
              >
                <Text style={styles.viewBtnText}>View</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDelete(item.name)}
              >
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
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
  backBtn: { paddingVertical: 4 },
  backText: { color: T.accent, fontSize: 13, fontWeight: '600' },
  headerTitle: { color: T.textPrimary, fontSize: 15, fontWeight: '700' },
  quotaCard: {
    padding: 14,
    borderBottomWidth: 1,
    borderColor: T.borderMuted,
    gap: 8,
  },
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
  tabularValue: {
    color: T.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  quotaTrack: {
    height: 6,
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.borderMuted,
  },
  quotaFill: { height: '100%', backgroundColor: T.accent },
  packCard: {
    borderWidth: 1,
    borderColor: T.borderMuted,
    backgroundColor: T.surface,
    padding: 12,
    gap: 8,
  },
  packTitle: {
    color: T.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  zoomBadge: {
    borderWidth: 1,
    borderColor: T.borderCrisp,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  zoomBadgeText: {
    color: T.textPrimary,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  packMeta: {
    color: T.textSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  viewBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: T.borderCrisp,
    paddingVertical: 8,
    alignItems: 'center',
  },
  viewBtnText: { color: T.textPrimary, fontSize: 12, fontWeight: '600' },
  deleteBtn: {
    borderWidth: 1,
    borderColor: T.danger,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
  },
  deleteBtnText: { color: T.danger, fontSize: 12, fontWeight: '600' },
  emptyText: {
    color: T.textMuted,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 13,
    lineHeight: 20,
  },
});
