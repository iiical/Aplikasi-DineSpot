import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountModal } from '../../components/AccountModal';
import { EmptyState } from '../../components/StateViews';
import { useDineSpotSnapshot } from '../../context/DineSpotContext';
import { PengaturanMejaSlotScreen } from './PengaturanMejaSlotScreen';
import { ReservasiMitraScreen } from './ReservasiMitraScreen';

type MitraTab = 'reservasi' | 'pengaturan' | 'checkin';

const TABS: { key: MitraTab; label: string }[] = [
  { key: 'reservasi', label: 'Reservasi' },
  { key: 'pengaturan', label: 'Meja & Slot' },
  { key: 'checkin', label: 'Check-in' },
];

export function MitraNavigator(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snapshot = useDineSpotSnapshot();
  const sesi = snapshot.sesiAktif;

  const restoranIds = useMemo(
    () => sesi?.restoranMitraIds ?? [],
    [sesi?.restoranMitraIds],
  );
  const [tab, setTab] = useState<MitraTab>('pengaturan');
  const [restoranId, setRestoranId] = useState<string>(restoranIds[0] ?? '');
  const [accountModalVisible, setAccountModalVisible] = useState(false);

  // Pastikan restoran terpilih selalu salah satu restoran milik mitra.
  useEffect(() => {
    if (restoranIds.length > 0 && !restoranIds.includes(restoranId)) {
      setRestoranId(restoranIds[0]);
    }
  }, [restoranIds, restoranId]);

  const daftarRestoran = snapshot.tables.restoran.filter(r =>
    restoranIds.includes(r.id),
  );

  // Jumlah permintaan Menunggu pada restoran terpilih (badge tab Reservasi).
  const jumlahMenunggu = useMemo(
    () =>
      snapshot.tables.reservasi.filter(
        r => r.restoranId === restoranId && r.status === 'MENUNGGU',
      ).length,
    [snapshot.tables.reservasi, restoranId],
  );

  const renderTab = () => {
    if (!restoranId) {
      return (
        <EmptyState
          title="Belum ada restoran"
          description="Akun ini belum terhubung ke restoran mana pun sebagai Mitra."
        />
      );
    }
    switch (tab) {
      case 'pengaturan':
        return <PengaturanMejaSlotScreen restoranId={restoranId} />;
      case 'reservasi':
        return <ReservasiMitraScreen restoranId={restoranId} />;
      case 'checkin':
        return (
          <EmptyState
            testID="mitra-checkin-placeholder"
            title="Check-in segera hadir"
            description="Catat kunjungan pelanggan dengan memasukkan kode kedatangan."
          />
        );
    }
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}>
      <View style={styles.appHeader}>
        <View>
          <Text style={styles.brand}>DineSpot</Text>
          <Text style={styles.brandSub}>Mode Mitra · Surakarta</Text>
        </View>
        <TouchableOpacity
          testID="header-account-btn"
          style={styles.accountPill}
          onPress={() => setAccountModalVisible(true)}>
          <Text style={styles.accountPillText} numberOfLines={1}>
            {sesi ? sesi.nama : 'Masuk Akun'}
          </Text>
        </TouchableOpacity>
      </View>

      {daftarRestoran.length > 1 ? (
        <View style={styles.restoBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.restoBarContent}>
            {daftarRestoran.map(r => {
              const active = r.id === restoranId;
              return (
                <TouchableOpacity
                  key={r.id}
                  testID={`mitra-resto-${r.id}`}
                  style={[styles.restoChip, active && styles.restoChipActive]}
                  onPress={() => setRestoranId(r.id)}>
                  <Text
                    style={[
                      styles.restoChipText,
                      active && styles.restoChipTextActive,
                    ]}>
                    {r.nama}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.contentArea}>{renderTab()}</View>

      <View style={styles.bottomTabs}>
        {TABS.map(t => {
          const active = tab === t.key;
          const badge = t.key === 'reservasi' ? jumlahMenunggu : 0;
          return (
            <TouchableOpacity
              key={t.key}
              testID={`tab-mitra-${t.key}`}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => setTab(t.key)}>
              <View style={styles.tabLabelRow}>
                <Text
                  style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {t.label}
                </Text>
                {badge > 0 ? (
                  <View
                    testID="tab-mitra-reservasi-badge"
                    style={[styles.badge, active && styles.badgeActive]}>
                    <Text
                      style={[
                        styles.badgeText,
                        active && styles.badgeTextActive,
                      ]}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <AccountModal
        visible={accountModalVisible}
        onClose={() => setAccountModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E7E5E4',
  },
  brand: {
    fontSize: 19,
    fontWeight: '900',
    color: '#9A3412',
    letterSpacing: 0.3,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#78716C',
  },
  accountPill: {
    maxWidth: 170,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FDBA74',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  accountPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A3412',
  },
  restoBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E7E5E4',
  },
  restoBarContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  restoChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FAF5F0',
  },
  restoChipActive: {
    backgroundColor: '#7C2D12',
    borderColor: '#7C2D12',
  },
  restoChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#44403C',
  },
  restoChipTextActive: {
    color: '#FFFFFF',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  bottomTabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E7E5E4',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#FAF5F0',
  },
  tabItemActive: {
    backgroundColor: '#9A3412',
  },
  tabLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#57534E',
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: '#9A3412',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeActive: {
    backgroundColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  badgeTextActive: {
    color: '#9A3412',
  },
});
