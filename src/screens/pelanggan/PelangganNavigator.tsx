import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountModal } from '../../components/AccountModal';
import {
  CompassTabIcon,
  ReceiptTabIcon,
  StoreTabIcon,
  UserTabIcon,
} from '../../components/Icons';
import { SplashScreen } from '../../components/SplashScreen';
import { useDineSpot } from '../../context/DineSpotContext';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import { AkunScreen } from './AkunScreen';
import { DetailReservasiScreen } from './DetailReservasiScreen';
import { DetailRestoranScreen } from './DetailRestoranScreen';
import { FormReservasiScreen } from './FormReservasiScreen';
import { JelajahScreen } from './JelajahScreen';
import { RiwayatReservasiScreen } from './RiwayatReservasiScreen';

type PelangganRoute =
  | { name: 'jelajah' }
  | { name: 'riwayat' }
  | { name: 'akun' }
  | { name: 'detailRestoran'; restoranId: string }
  | { name: 'formReservasi'; restoranId: string }
  | {
      name: 'detailReservasi';
      reservasiId: string;
      initialSuccessMessage?: string | null;
      fromSubmission?: boolean;
    };

type TransitionKind = 'push' | 'pop' | 'tab';

interface PelangganNavigatorProps {
  initialSplashMs?: number;
  disableAnimations?: boolean;
}

export function PelangganNavigator({
  initialSplashMs = 900,
  disableAnimations = false,
}: PelangganNavigatorProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [isInitializing, setIsInitializing] = useState(initialSplashMs > 0);
  const [stack, setStack] = useState<PelangganRoute[]>([{ name: 'jelajah' }]);
  const [loginModalVisible, setLoginModalVisible] = useState(false);

  const transitionKindRef = useRef<TransitionKind>('tab');
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const currentRoute = stack[stack.length - 1];
  const routeKey = JSON.stringify(currentRoute);

  useEffect(() => {
    if (initialSplashMs <= 0) {
      setIsInitializing(false);
      return;
    }

    let cancelled = false;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const bootstrap = async () => {
      try {
        await repo.hydrateFromAdapter();
        await repo.prosesKedaluwarsa();
      } catch {
        // Fallback ke data seed in-memory bila belum ada storage adapter.
      }
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, initialSplashMs - elapsed);
      timer = setTimeout(() => {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }, remaining);
    };

    bootstrap();

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [initialSplashMs, repo]);

  useEffect(() => {
    if (isInitializing || disableAnimations) {
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
      return;
    }

    const kind = transitionKindRef.current;
    const startX = kind === 'push' ? 24 : kind === 'pop' ? -18 : 0;
    const duration = kind === 'tab' ? 160 : 220;

    fadeAnim.setValue(0.35);
    slideAnim.setValue(startX);

    const anim = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [routeKey, isInitializing, disableAnimations, fadeAnim, slideAnim]);

  const pushRoute = (next: PelangganRoute) => {
    transitionKindRef.current = 'push';
    setStack(prev => [...prev, next]);
  };

  const replaceTopRoute = (next: PelangganRoute) => {
    transitionKindRef.current = 'push';
    setStack(prev => [...prev.slice(0, -1), next]);
  };

  const popRoute = () => {
    transitionKindRef.current = 'pop';
    setStack(prev => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const switchRootTab = (tabName: 'jelajah' | 'riwayat' | 'akun') => {
    if (stack.length === 1 && currentRoute.name === tabName) {
      return;
    }
    transitionKindRef.current = 'tab';
    setStack([{ name: tabName }]);
  };

  if (isInitializing) {
    return (
      <View
        style={[
          styles.splashWrapper,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}>
        <SplashScreen />
      </View>
    );
  }

  const isMitraMode = sesi?.modeAktif === 'MITRA';
  const isRootTab =
    currentRoute.name === 'jelajah' ||
    currentRoute.name === 'riwayat' ||
    currentRoute.name === 'akun';

  const initials = sesi
    ? sesi.nama
        .split(' ')
        .slice(0, 2)
        .map(part => part[0] ?? '')
        .join('')
        .toUpperCase()
    : '';

  const renderMitraShell = () => {
    if (!sesi) {
      return null;
    }
    const managed = sesi.restoranMitraIds
      .map(id => {
        const resto = repo.getRestoranById(id);
        const menunggu = repo
          .getReservasiByRestoran(id)
          .filter(r => r.status === 'MENUNGGU').length;
        return { resto, menunggu };
      })
      .filter(item => Boolean(item.resto));

    return (
      <ScrollView
        style={styles.mitraContainer}
        contentContainerStyle={styles.mitraContent}
        testID="mitra-mode-shell">
        <View style={styles.mitraHero}>
          <Text style={styles.mitraBadge}>MODE MITRA AKTIF</Text>
          <Text style={styles.mitraTitle}>{sesi.nama}</Text>
          <Text style={styles.mitraSub}>
            Ringkasan permintaan reservasi restoran Anda.
          </Text>
        </View>

        {managed.map(({ resto, menunggu }) =>
          resto ? (
            <View key={resto.id} style={styles.mitraRestoCard}>
              <View style={styles.mitraRestoInfo}>
                <Text style={styles.mitraRestoName}>{resto.nama}</Text>
                <Text style={styles.mitraRestoMeta}>
                  {resto.kecamatan} · {resto.jamBuka}–{resto.jamTutup} WIB
                </Text>
              </View>
              <View style={styles.mitraCountBox}>
                <Text style={styles.mitraCountNum}>{menunggu}</Text>
                <Text style={styles.mitraCountLabel}>Menunggu</Text>
              </View>
            </View>
          ) : null,
        )}

        <View style={styles.mitraNoteCard}>
          <Text style={styles.mitraNoteTitle}>Layar Mitra Segera Hadir</Text>
          <Text style={styles.mitraNoteDesc}>
            Fitur kelola meja, slot, konfirmasi pesanan, dan check-in untuk
            akun Mitra sedang disiapkan oleh tim Mitra.
          </Text>
          <TouchableOpacity
            testID="mitra-manage-account-btn"
            style={styles.mitraSwitchBtn}
            onPress={() => switchRootTab('akun')}>
            <Text style={styles.mitraSwitchBtnText}>Kelola / Ganti Akun</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  const renderScreen = () => {
    if (isMitraMode && currentRoute.name !== 'akun') {
      return renderMitraShell();
    }

    switch (currentRoute.name) {
      case 'jelajah':
        return (
          <JelajahScreen
            onSelectRestoran={restoranId =>
              pushRoute({ name: 'detailRestoran', restoranId })
            }
          />
        );
      case 'detailRestoran':
        return (
          <DetailRestoranScreen
            restoranId={currentRoute.restoranId}
            onBack={popRoute}
            onAjukanReservasi={restoranId =>
              pushRoute({ name: 'formReservasi', restoranId })
            }
          />
        );
      case 'formReservasi':
        return (
          <FormReservasiScreen
            restoranId={currentRoute.restoranId}
            onBack={popRoute}
            onRequestLogin={() => setLoginModalVisible(true)}
            onSuccess={reservasiId =>
              replaceTopRoute({
                name: 'detailReservasi',
                reservasiId,
                initialSuccessMessage: 'Reservasi berhasil diajukan.',
                fromSubmission: true,
              })
            }
          />
        );
      case 'riwayat':
        return (
          <RiwayatReservasiScreen
            onSelectReservasi={reservasiId =>
              pushRoute({ name: 'detailReservasi', reservasiId })
            }
            onRequestLogin={() => switchRootTab('akun')}
            onExploreRestoran={() => switchRootTab('jelajah')}
          />
        );
      case 'detailReservasi':
        return (
          <DetailReservasiScreen
            reservasiId={currentRoute.reservasiId}
            initialSuccessMessage={currentRoute.initialSuccessMessage}
            onBack={popRoute}
            onViewAllRiwayat={
              currentRoute.fromSubmission
                ? () => switchRootTab('riwayat')
                : undefined
            }
          />
        );
      case 'akun':
        return (
          <AkunScreen
            onAccountSwitched={() => switchRootTab('jelajah')}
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
      {isRootTab ? (
        <View style={styles.appHeader}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>DineSpot</Text>
            <View
              style={[styles.cityTag, isMitraMode && styles.mitraHeaderTag]}>
              <Text
                style={[
                  styles.cityTagText,
                  isMitraMode && styles.mitraHeaderTagText,
                ]}>
                {isMitraMode ? 'Mitra' : 'Solo'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            testID="header-account-btn"
            style={sesi ? styles.avatarBtn : styles.loginPill}
            onPress={() => switchRootTab('akun')}>
            <Text style={sesi ? styles.avatarBtnText : styles.loginPillText}>
              {sesi ? initials : 'Masuk'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Animated.View
        style={[
          styles.contentArea,
          {
            opacity: fadeAnim,
            transform: [{ translateX: slideAnim }],
          },
        ]}>
        {renderScreen()}
      </Animated.View>

      {isRootTab ? (
        <View style={styles.bottomTabs}>
          {isMitraMode ? (
            <TouchableOpacity
              testID="tab-mitra"
              style={styles.tabItem}
              onPress={() => switchRootTab('jelajah')}>
              <StoreTabIcon
                color={
                  currentRoute.name !== 'akun'
                    ? COLORS.primary
                    : COLORS.textSecondary
                }
              />
              <Text
                style={[
                  styles.tabLabel,
                  currentRoute.name !== 'akun' && styles.tabLabelActive,
                ]}>
                Mitra
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                testID="tab-jelajah"
                style={styles.tabItem}
                onPress={() => switchRootTab('jelajah')}>
                <CompassTabIcon
                  color={
                    currentRoute.name === 'jelajah'
                      ? COLORS.primary
                      : COLORS.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.tabLabel,
                    currentRoute.name === 'jelajah' && styles.tabLabelActive,
                  ]}>
                  Jelajah
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                testID="tab-riwayat"
                style={styles.tabItem}
                onPress={() => switchRootTab('riwayat')}>
                <ReceiptTabIcon
                  color={
                    currentRoute.name === 'riwayat'
                      ? COLORS.primary
                      : COLORS.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.tabLabel,
                    currentRoute.name === 'riwayat' && styles.tabLabelActive,
                  ]}>
                  Riwayat
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            testID="tab-akun"
            style={styles.tabItem}
            onPress={() => switchRootTab('akun')}>
            <UserTabIcon
              color={
                currentRoute.name === 'akun'
                  ? COLORS.primary
                  : COLORS.textSecondary
              }
            />
            <Text
              style={[
                styles.tabLabel,
                currentRoute.name === 'akun' && styles.tabLabelActive,
              ]}>
              Akun
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <AccountModal
        visible={loginModalVisible}
        onClose={() => setLoginModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  splashWrapper: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
  },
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
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 0.2,
  },
  cityTag: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cityTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  mitraHeaderTag: {
    backgroundColor: COLORS.primaryLight,
  },
  mitraHeaderTagText: {
    color: COLORS.primary,
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFEDD5',
  },
  loginPill: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  loginPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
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
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  mitraContainer: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  mitraContent: {
    padding: 16,
    paddingBottom: 32,
  },
  mitraHero: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  mitraBadge: {
    alignSelf: 'flex-start',
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 8,
  },
  mitraTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  mitraSub: {
    fontSize: 13,
    color: '#FED7AA',
    marginTop: 4,
    lineHeight: 18,
  },
  mitraRestoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    ...SHADOW_SM,
  },
  mitraRestoInfo: {
    flex: 1,
  },
  mitraRestoName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  mitraRestoMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  mitraCountBox: {
    backgroundColor: COLORS.warningBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  mitraCountNum: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.warningText,
  },
  mitraCountLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.warningText,
  },
  mitraNoteCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
    marginTop: 4,
    ...SHADOW_SM,
  },
  mitraNoteTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  mitraNoteDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 14,
  },
  mitraSwitchBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  mitraSwitchBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
