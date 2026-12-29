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
import {
  CheckCircleIcon,
  GridTabIcon,
  ReceiptTabIcon,
} from '../../components/Icons';
import { EmptyState } from '../../components/StateViews';
import { useDineSpotSnapshot } from '../../context/DineSpotContext';
import { COLORS, FONTS } from '../../theme/tokens';
import { CheckinMitraScreen } from './CheckinMitraScreen';
import { PengaturanMejaSlotScreen } from './PengaturanMejaSlotScreen';
import { ReservasiMitraScreen } from './ReservasiMitraScreen';

type MitraTab = 'reservasi' | 'pengaturan' | 'checkin';

const TABS: { key: MitraTab; label: string }[] = [
  { key: 'reservasi', label: 'Reservasi' },
  { key: 'pengaturan', label: 'Kelola' },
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
  const [tab, setTab] = useState<MitraTab>('reservasi');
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
  const activeRestoran = daftarRestoran.find(r => r.id === restoranId);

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
        return <CheckinMitraScreen restoranId={restoranId} />;
    }
  };

  const renderTabIcon = (key: MitraTab, active: boolean) => {
    const color = active ? COLORS.primary : COLORS.textSecondary;
    switch (key) {
      case 'reservasi':
        return <ReceiptTabIcon color={color} />;
      case 'pengaturan':
        return <GridTabIcon color={color} />;
      case 'checkin':
        return <CheckCircleIcon color={color} />;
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
          <View style={styles.brandRow}>
            <Text style={styles.brand}>DineSpot</Text>
            <View style={styles.mitraTag}>
              <Text style={styles.mitraTagText}>Mitra</Text>
            </View>
          </View>
          <Text style={styles.brandSub} numberOfLines={1}>
            {activeRestoran ? activeRestoran.nama : 'Surakarta'}
          </Text>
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
              style={styles.tabItem}
              onPress={() => setTab(t.key)}>
              <View style={styles.tabIconWrap}>
                {renderTabIcon(t.key, active)}
                {badge > 0 ? (
                  <View testID="tab-mitra-reservasi-badge" style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {t.label}
              </Text>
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
    backgroundColor: COLORS.surface,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brand: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    color: COLORS.primary,
    letterSpacing: 0.2,
  },
  mitraTag: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  mitraTagText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10,
    color: COLORS.primary,
  },
  brandSub: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  accountPill: {
    maxWidth: 170,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  accountPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  restoBar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
  },
  restoChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  restoChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  restoChipTextActive: {
    color: '#FFFFFF',
  },
  contentArea: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  bottomTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabIconWrap: {
    position: 'relative',
  },
  tabLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontFamily: FONTS.extraBold,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FONTS.extraBold,
    fontSize: 9,
    color: '#FFFFFF',
  },
});
