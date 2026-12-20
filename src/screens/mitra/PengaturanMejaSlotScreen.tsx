import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EmptyState } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { MejaManager } from './MejaManager';
import { SlotManager } from './SlotManager';

type Segmen = 'meja' | 'slot';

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
        <Text style={styles.title}>Pengaturan Meja & Slot</Text>
        <Text style={styles.subtitle}>
          {restoran.nama} · Buka {restoran.jamBuka} - {restoran.jamTutup} WIB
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
        </View>
      </View>

      {segmen === 'meja' ? (
        <MejaManager restoranId={restoranId} />
      ) : (
        <SlotManager restoranId={restoranId} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1917',
  },
  subtitle: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F4',
    borderRadius: 10,
    padding: 4,
    marginTop: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#78716C',
  },
  segmentTextActive: {
    color: '#9A3412',
  },
});
