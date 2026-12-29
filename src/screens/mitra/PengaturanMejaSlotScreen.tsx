import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EmptyState } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { COLORS, FONTS, SHADOW_SM } from '../../theme/tokens';
import { MejaManager } from './MejaManager';
import { MenuManager } from './MenuManager';
import { SlotManager } from './SlotManager';

type Segmen = 'meja' | 'slot' | 'menu';

interface PengaturanMejaSlotScreenProps {
  restoranId: string;
}

export function PengaturanMejaSlotScreen({
  restoranId,
}: PengaturanMejaSlotScreenProps): React.JSX.Element {
  const { snapshot } = useDineSpot();
  const [segmen, setSegmen] = useState<Segmen>('meja');

  const restoran = snapshot.tables.restoran.find(r => r.id === restoranId);

  if (!restoran) {
    return (
      <View style={styles.container}>
        <EmptyState
          title="Restoran tidak ditemukan"
          description="Akun Mitra Anda belum terhubung ke restoran yang valid."
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.headerCard}>
        <Text style={styles.title}>Kelola Restoran</Text>
        <Text style={styles.subtitle}>
          {restoran.nama} · Buka {restoran.jamBuka} – {restoran.jamTutup} WIB
        </Text>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            testID="segmen-meja"
            style={[styles.segmentBtn, segmen === 'meja' && styles.segmentActive]}
            onPress={() => setSegmen('meja')}>
            <Text
              style={[
                styles.segmentText,
                segmen === 'meja' && styles.segmentTextActive,
              ]}>
              Meja
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="segmen-slot"
            style={[styles.segmentBtn, segmen === 'slot' && styles.segmentActive]}
            onPress={() => setSegmen('slot')}>
            <Text
              style={[
                styles.segmentText,
                segmen === 'slot' && styles.segmentTextActive,
              ]}>
              Slot Waktu
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="segmen-menu"
            style={[styles.segmentBtn, segmen === 'menu' && styles.segmentActive]}
            onPress={() => setSegmen('menu')}>
            <Text
              style={[
                styles.segmentText,
                segmen === 'menu' && styles.segmentTextActive,
              ]}>
              Menu & Foto
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {segmen === 'meja' ? (
        <MejaManager restoranId={restoranId} />
      ) : segmen === 'slot' ? (
        <SlotManager restoranId={restoranId} />
      ) : (
        <MenuManager restoranId={restoranId} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 14,
    ...SHADOW_SM,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    marginTop: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: COLORS.surface,
    ...SHADOW_SM,
  },
  segmentText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primary,
    fontFamily: FONTS.extraBold,
  },
});
