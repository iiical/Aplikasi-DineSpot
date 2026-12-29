import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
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
  UserTabIcon,
} from '../../components/Icons';
import { SplashScreen } from '../../components/SplashScreen';
import { useDineSpot } from '../../context/DineSpotContext';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_DOCK } from '../../theme/tokens';
import { MitraNavigator } from '../mitra/MitraNavigator';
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

type RootTabName = 'jelajah' | 'riwayat' | 'akun';
type TransitionKind = 'push' | 'pop' | 'tab';

const ROOT_TABS: readonly { name: RootTabName; label: string; testID: string }[] = [
  { name: 'jelajah', label: 'Jelajah', testID: 'tab-jelajah' },
  { name: 'riwayat', label: 'Riwayat', testID: 'tab-riwayat' },
  { name: 'akun', label: 'Akun', testID: 'tab-akun' },
];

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
  const [dockWidth, setDockWidth] = useState(0);

  const transitionKindRef = useRef<TransitionKind>('tab');
  const prevAkunIdRef = useRef<string | undefined>(sesi?.akunId);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideXAnim = useRef(new Animated.Value(0)).current;
  const slideYAnim = useRef(new Animated.Value(0)).current;
  const indicatorX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const currentAkunId = sesi?.akunId;
    if (prevAkunIdRef.current !== currentAkunId) {
      prevAkunIdRef.current = currentAkunId;
      if (currentAkunId) {
        transitionKindRef.current = 'tab';
        setStack([{ name: 'jelajah' }]);
      }
    }
  }, [sesi?.akunId]);

  const currentRoute = stack[stack.length - 1];
  const routeKey = JSON.stringify(currentRoute);

  const hasActiveBooking = useMemo(() => {
    if (!sesi) {
      return false;
    }
    return snapshot.tables.reservasi.some(
      r =>
        r.akunId === sesi.akunId &&
        (r.status === 'DIKONFIRMASI' || r.status === 'MENUNGGU'),
    );
  }, [sesi, snapshot.tables.reservasi]);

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
      slideXAnim.setValue(0);
      slideYAnim.setValue(0);
      return;
    }

    const kind = transitionKindRef.current;
    const startX = kind === 'push' ? 22 : kind === 'pop' ? -16 : 0;
    const startY = kind === 'tab' ? 7 : 0;
    const duration = kind === 'tab' ? 180 : 240;

    fadeAnim.setValue(0.32);
    slideXAnim.setValue(startX);
    slideYAnim.setValue(startY);

    const anim = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideXAnim, {
        toValue: 0,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideYAnim, {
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
  }, [routeKey, isInitializing, disableAnimations, fadeAnim, slideXAnim, slideYAnim]);

  const activeTabIndex = ROOT_TABS.findIndex(t => t.name === currentRoute.name);
  const dockPadding = 5;
  const tabItemWidth =
    dockWidth > 0 ? Math.max(0, dockWidth - dockPadding * 2) / ROOT_TABS.length : 0;

  useEffect(() => {
    if (activeTabIndex < 0 || tabItemWidth <= 0) {
      return;
    }
    if (disableAnimations) {
      indicatorX.setValue(activeTabIndex * tabItemWidth);
      return;
    }
    const anim = Animated.spring(indicatorX, {
      toValue: activeTabIndex * tabItemWidth,
      speed: 24,
      bounciness: 5,
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [activeTabIndex, tabItemWidth, disableAnimations, indicatorX]);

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

  const switchRootTab = (tabName: RootTabName) => {
    if (stack.length === 1 && currentRoute.name === tabName) {
      return;
    }
    transitionKindRef.current = 'tab';
    setStack([{ name: tabName }]);
  };

  const handleDockLayout = (e: LayoutChangeEvent) => {
    setDockWidth(e.nativeEvent.layout.width);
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

  // Sambungkan langsung ke MitraNavigator saat akun Mitra aktif.
  if (sesi?.modeAktif === 'MITRA') {
    return <MitraNavigator />;
  }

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

  const renderScreen = () => {
    switch (currentRoute.name) {
      case 'jelajah':
        return (
          <JelajahScreen
            onSelectRestoran={restoranId =>
              pushRoute({ name: 'detailRestoran', restoranId })
            }
            onOpenReservasi={reservasiId =>
              pushRoute({ name: 'detailReservasi', reservasiId })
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
          <AkunScreen onAccountSwitched={() => switchRootTab('jelajah')} />
        );
    }
  };

  const renderTabIcon = (name: RootTabName, active: boolean) => {
    const color = active ? '#FAF6F0' : COLORS.textSecondary;
    if (name === 'jelajah') {
      return <CompassTabIcon color={color} />;
    }
    if (name === 'riwayat') {
      return (
        <View>
          <ReceiptTabIcon color={color} />
          {hasActiveBooking && !active ? (
            <View style={styles.tabBadgeDot} />
          ) : null}
        </View>
      );
    }
    return <UserTabIcon color={color} />;
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
        },
      ]}>
      {isRootTab ? (
        <View style={styles.appHeader}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>DineSpot</Text>
            <View style={styles.brandDivider} />
            <Text style={styles.cityText}>SOLO</Text>
          </View>

          <TouchableOpacity
            testID="header-account-btn"
            style={sesi ? styles.avatarRingBtn : styles.loginPill}
            onPress={() => switchRootTab('akun')}>
            {sesi ? (
              <View style={styles.avatarInner}>
                <Text style={styles.avatarBtnText}>{initials}</Text>
              </View>
            ) : (
              <Text style={styles.loginPillText}>Masuk</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      <Animated.View
        style={[
          styles.contentArea,
          {
            opacity: fadeAnim,
            transform: [
              { translateX: slideXAnim },
              { translateY: slideYAnim },
            ],
          },
        ]}>
        {renderScreen()}
      </Animated.View>

      {isRootTab ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.dockAnchor,
            { paddingBottom: Math.max(12, insets.bottom + 8) },
          ]}>
          <View style={styles.floatingDock} onLayout={handleDockLayout}>
            {tabItemWidth > 0 ? (
              <Animated.View
                style={[
                  styles.activePill,
                  {
                    width: tabItemWidth,
                    transform: [{ translateX: indicatorX }],
                  },
                ]}
              />
            ) : null}
            {ROOT_TABS.map(tab => {
              const active = currentRoute.name === tab.name;
              return (
                <TouchableOpacity
                  key={tab.name}
                  testID={tab.testID}
                  activeOpacity={0.85}
                  style={styles.tabItem}
                  onPress={() => switchRootTab(tab.name)}>
                  {renderTabIcon(tab.name, active)}
                  <Text
                    style={[
                      styles.tabLabel,
                      active && styles.tabLabelActive,
                    ]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={{ height: insets.bottom, backgroundColor: COLORS.surface }} />
      )}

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
    backgroundColor: COLORS.inkDeep,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 9,
    backgroundColor: COLORS.bgCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brand: {
    fontSize: 21,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    letterSpacing: 0.1,
  },
  brandDivider: {
    width: 1,
    height: 14,
    backgroundColor: COLORS.border,
  },
  cityText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.6,
  },
  avatarRingBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.brassBorder,
    padding: 2,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 15,
    backgroundColor: COLORS.inkDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtnText: {
    fontSize: 11,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
  },
  loginPill: {
    backgroundColor: COLORS.inkDeep,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 7,
  },
  loginPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: '#FAF6F0',
    letterSpacing: 0.2,
  },
  contentArea: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  dockAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
  },
  floatingDock: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 253, 250, 0.96)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 5,
    position: 'relative',
    ...SHADOW_DOCK,
  },
  activePill: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 5,
    borderRadius: 19,
    backgroundColor: COLORS.inkDeep,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    zIndex: 1,
  },
  tabBadgeDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: '#FAF6F0',
    fontFamily: FONTS.extraBold,
  },
});
