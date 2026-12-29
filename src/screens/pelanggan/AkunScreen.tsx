import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AuthSheetContent,
  DEMO_ACCOUNTS,
} from '../../components/AuthSheetContent';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  StoreTabIcon,
  UsersIcon,
} from '../../components/Icons';
import {
  FadeSlideIn,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import { FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { DEMO_DEFAULT_PASSWORD } from '../../data/seedData';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_MD, SHADOW_SM } from '../../theme/tokens';
import { extractErrorMessage } from '../../utils/formatters';

interface AkunScreenProps {
  onAccountSwitched?: () => void;
}

export function AkunScreen({
  onAccountSwitched,
}: AkunScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [switchOpen, setSwitchOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const chevronRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.timing(chevronRotate, {
      toValue: switchOpen ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [switchOpen, chevronRotate]);

  const managedRestaurants = useMemo(() => {
    if (!sesi || sesi.modeAktif !== 'MITRA') {
      return [];
    }
    return sesi.restoranMitraIds
      .map(id => repo.getRestoranById(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, sesi, snapshot.version]);

  const reservationStats = useMemo(() => {
    if (!sesi) {
      return { aktif: 0, menunggu: 0, selesai: 0 };
    }
    const mine = snapshot.tables.reservasi.filter(
      r => r.akunId === sesi.akunId,
    );
    return {
      aktif: mine.filter(r => r.status === 'DIKONFIRMASI').length,
      menunggu: mine.filter(r => r.status === 'MENUNGGU').length,
      selesai: mine.filter(r => r.status === 'KUNJUNGAN_TERCATAT').length,
    };
  }, [sesi, snapshot.tables.reservasi]);

  const handleSwitchMode = async () => {
    if (!sesi) {
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const target = sesi.modeAktif === 'MITRA' ? 'PELANGGAN' : 'MITRA';
      await repo.pindahMode(target);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchDemoAccount = async (email: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.login(email, DEMO_DEFAULT_PASSWORD);
      setSwitchOpen(false);
      onAccountSwitched?.();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.logout();
      setSwitchOpen(false);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!sesi) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <FadeSlideIn offsetY={10} duration={260}>
          <Text style={styles.authEyebrow}>DINESPOT · SURAKARTA</Text>
          <View style={styles.authCard}>
            <AuthSheetContent onSuccess={onAccountSwitched} />
          </View>
        </FadeSlideIn>
      </ScrollView>
    );
  }

  const initials = sesi.nama
    .split(' ')
    .slice(0, 2)
    .map(part => part[0] ?? '')
    .join('')
    .toUpperCase();

  const isMitra = sesi.modeAktif === 'MITRA';
  const rotateStyle = {
    transform: [
      {
        rotate: chevronRotate.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '180deg'],
        }),
      },
    ],
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

      <FadeSlideIn offsetY={10} duration={260}>
        <View style={styles.pageHeader}>
          <Text style={styles.eyebrow}>KEANGGOTAAN</Text>
          <Text style={styles.pageTitle}>Akun Saya</Text>
        </View>

        <View style={styles.memberCard}>
          <View style={styles.memberTopRow}>
            <View style={styles.avatarRing}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.roleEyebrow}>
                {isMitra ? 'AKUN MITRA RESTORAN' : 'AKUN PELANGGAN'}
              </Text>
              <Text style={styles.profileName} numberOfLines={1}>
                {sesi.nama}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {sesi.email}
              </Text>
            </View>
          </View>

          {isMitra && managedRestaurants.length > 0 ? (
            <View style={styles.managedBar}>
              <StoreTabIcon color="#DFC7A0" />
              <Text style={styles.managedText} numberOfLines={1}>
                {managedRestaurants.map(r => r.nama).join(' · ')}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.statsStrip}>
          <View style={styles.statCell}>
            <Text style={styles.statNum}>{reservationStats.aktif}</Text>
            <Text style={styles.statLabel}>AKTIF</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCell}>
            <Text style={styles.statNum}>{reservationStats.menunggu}</Text>
            <Text style={styles.statLabel}>MENUNGGU</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCell}>
            <Text style={styles.statNum}>{reservationStats.selesai}</Text>
            <Text style={styles.statLabel}>KUNJUNGAN</Text>
          </View>
        </View>
      </FadeSlideIn>

      <FadeSlideIn delay={60} offsetY={10}>
        {sesi.peranTersedia.length > 1 ? (
          <View style={styles.groupCard} testID="akun-mode-switcher-card">
            <TouchableOpacity
              testID="akun-pindah-mode-btn"
              style={styles.menuRow}
              disabled={loading}
              onPress={handleSwitchMode}>
              <View style={styles.menuIconWrap}>
                <StoreTabIcon color={COLORS.primary} />
              </View>
              <View style={styles.menuBody}>
                <Text style={styles.menuTitle}>
                  {isMitra
                    ? 'Beralih ke Mode Pelanggan'
                    : 'Beralih ke Mode Mitra'}
                </Text>
                <Text style={styles.menuSub}>
                  {isMitra
                    ? 'Jelajahi dan pesan meja restoran'
                    : 'Kelola permintaan, meja, slot, dan menu'}
                </Text>
              </View>
              <ArrowRightIcon color={COLORS.primary} size={15} />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.groupCard}>
          <TouchableOpacity
            testID="akun-ganti-akun-toggle"
            style={styles.menuRow}
            onPress={() => setSwitchOpen(prev => !prev)}>
            <View style={styles.menuIconWrap}>
              <UsersIcon color={COLORS.primary} size={16} />
            </View>
            <View style={styles.menuBody}>
              <Text style={styles.menuTitle}>Akun Uji Coba (Demo)</Text>
              <Text style={styles.menuSub}>
                Berpindah cepat antara akun pelanggan &amp; mitra
              </Text>
            </View>
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Animated.View style={rotateStyle}>
                <ChevronDownIcon color={COLORS.textSecondary} size={16} />
              </Animated.View>
            )}
          </TouchableOpacity>

          {switchOpen ? (
            <View style={styles.switchList} testID="akun-switch-list">
              {DEMO_ACCOUNTS.map((acc, idx) => {
                const isCurrent = acc.email === sesi.email;
                const isLast = idx === DEMO_ACCOUNTS.length - 1;
                return (
                  <TouchableOpacity
                    key={acc.email}
                    testID={`switch-to-${acc.id}`}
                    style={[
                      styles.switchItem,
                      isCurrent && styles.switchItemCurrent,
                      !isLast && !isCurrent && styles.switchItemBorder,
                    ]}
                    disabled={loading || isCurrent}
                    onPress={() => handleSwitchDemoAccount(acc.email)}>
                    <View
                      style={[
                        styles.switchAvatar,
                        isCurrent && styles.switchAvatarCurrent,
                      ]}>
                      <Text
                        style={[
                          styles.switchAvatarText,
                          isCurrent && styles.switchAvatarTextCurrent,
                        ]}>
                        {acc.initials}
                      </Text>
                    </View>
                    <View style={styles.switchMeta}>
                      <Text style={styles.switchName}>{acc.nama}</Text>
                      <Text style={styles.switchRole}>{acc.roleLabel}</Text>
                    </View>
                    <Text
                      style={[
                        styles.switchAction,
                        isCurrent && styles.switchActionCurrent,
                      ]}>
                      {isCurrent ? 'Aktif' : 'Pilih'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>

        <TactilePressable
          targetTestID="akun-logout-btn"
          style={styles.logoutBtn}
          scaleTo={0.98}
          disabled={loading}
          onPress={handleLogout}>
          <Text style={styles.logoutText}>Keluar dari Akun</Text>
        </TactilePressable>
      </FadeSlideIn>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 108,
  },
  authEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  authCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 20,
    ...SHADOW_SM,
  },
  pageHeader: {
    marginBottom: 16,
  },
  eyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.5,
    marginBottom: 3,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  memberCard: {
    backgroundColor: COLORS.inkDeep,
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    ...SHADOW_MD,
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(223, 199, 160, 0.55)',
    padding: 3,
  },
  avatarCircle: {
    flex: 1,
    borderRadius: 28,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
  },
  profileInfo: {
    flex: 1,
  },
  roleEyebrow: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: '#DFC7A0',
    letterSpacing: 1.3,
  },
  profileName: {
    fontSize: 20,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
    marginTop: 2,
  },
  profileEmail: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: 'rgba(250, 246, 240, 0.72)',
    marginTop: 2,
  },
  managedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(223, 199, 160, 0.22)',
  },
  managedText: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: '#DFC7A0',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: 13,
    marginBottom: 16,
    ...SHADOW_SM,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 20,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: COLORS.borderLight,
  },
  groupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    marginBottom: 12,
    ...SHADOW_SM,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBody: {
    flex: 1,
  },
  menuTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.inkDeep,
  },
  menuSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  switchList: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 4,
  },
  switchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 10,
  },
  switchItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    borderRadius: 0,
  },
  switchItemCurrent: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  switchAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchAvatarCurrent: {
    backgroundColor: COLORS.primary,
  },
  switchAvatarText: {
    fontFamily: FONTS.extraBold,
    fontSize: 11,
    color: COLORS.textPrimary,
  },
  switchAvatarTextCurrent: {
    color: '#FAF6F0',
  },
  switchMeta: {
    flex: 1,
  },
  switchName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.inkDeep,
  },
  switchRole: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  switchAction: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  switchActionCurrent: {
    color: COLORS.successText,
  },
  logoutBtn: {
    marginTop: 4,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.errorText,
  },
});
