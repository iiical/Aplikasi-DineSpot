import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountModal } from '../../components/AccountModal';
import { useDineSpotSnapshot } from '../../context/DineSpotContext';
import { DetailReservasiScreen } from './DetailReservasiScreen';
import { DetailRestoranScreen } from './DetailRestoranScreen';
import { FormReservasiScreen } from './FormReservasiScreen';
import { JelajahScreen } from './JelajahScreen';
import { RiwayatReservasiScreen } from './RiwayatReservasiScreen';

type PelangganRoute =
  | { name: 'jelajah' }
  | { name: 'riwayat' }
  | { name: 'detailRestoran'; restoranId: string }
  | { name: 'formReservasi'; restoranId: string }
  | {
      name: 'detailReservasi';
      reservasiId: string;
      initialSuccessMessage?: string | null;
      returnTo: 'riwayat' | 'jelajah';
    };

export function PelangganNavigator(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snapshot = useDineSpotSnapshot();
  const sesi = snapshot.sesiAktif;

  const [route, setRoute] = useState<PelangganRoute>({ name: 'jelajah' });
  const [accountModalVisible, setAccountModalVisible] = useState(false);

  const isRootTab = route.name === 'jelajah' || route.name === 'riwayat';

  const renderScreen = () => {
    switch (route.name) {
      case 'jelajah':
        return (
          <JelajahScreen
            onSelectRestoran={restoranId =>
              setRoute({ name: 'detailRestoran', restoranId })
            }
          />
        );
      case 'detailRestoran':
        return (
          <DetailRestoranScreen
            restoranId={route.restoranId}
            onBack={() => setRoute({ name: 'jelajah' })}
            onAjukanReservasi={restoranId =>
              setRoute({ name: 'formReservasi', restoranId })
            }
          />
        );
      case 'formReservasi':
        return (
          <FormReservasiScreen
            restoranId={route.restoranId}
            onBack={() =>
              setRoute({ name: 'detailRestoran', restoranId: route.restoranId })
            }
            onRequestLogin={() => setAccountModalVisible(true)}
            onSuccess={reservasiId =>
              setRoute({
                name: 'detailReservasi',
                reservasiId,
                initialSuccessMessage:
                  'Pengajuan reservasi berhasil dikirim dan menunggu konfirmasi restoran.',
                returnTo: 'riwayat',
              })
            }
          />
        );
      case 'riwayat':
        return (
          <RiwayatReservasiScreen
            onSelectReservasi={reservasiId =>
              setRoute({
                name: 'detailReservasi',
                reservasiId,
                returnTo: 'riwayat',
              })
            }
            onRequestLogin={() => setAccountModalVisible(true)}
            onExploreRestoran={() => setRoute({ name: 'jelajah' })}
          />
        );
      case 'detailReservasi':
        return (
          <DetailReservasiScreen
            reservasiId={route.reservasiId}
            initialSuccessMessage={route.initialSuccessMessage}
            onBack={() =>
              setRoute(
                route.returnTo === 'jelajah'
                  ? { name: 'jelajah' }
                  : { name: 'riwayat' },
              )
            }
          />
        );
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}>
      <View style={styles.appHeader}>
        <View>
          <Text style={styles.brand}>DineSpot</Text>
          <Text style={styles.brandSub}>Mode Pelanggan · Surakarta</Text>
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

      <View style={styles.contentArea}>{renderScreen()}</View>

      {isRootTab ? (
        <View style={styles.bottomTabs}>
          <TouchableOpacity
            testID="tab-jelajah"
            style={[
              styles.tabItem,
              route.name === 'jelajah' && styles.tabItemActive,
            ]}
            onPress={() => setRoute({ name: 'jelajah' })}>
            <Text
              style={[
                styles.tabLabel,
                route.name === 'jelajah' && styles.tabLabelActive,
              ]}>
              Jelajah
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="tab-riwayat"
            style={[
              styles.tabItem,
              route.name === 'riwayat' && styles.tabItemActive,
            ]}
            onPress={() => setRoute({ name: 'riwayat' })}>
            <Text
              style={[
                styles.tabLabel,
                route.name === 'riwayat' && styles.tabLabelActive,
              ]}>
              Riwayat Reservasi
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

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
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#57534E',
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
});
