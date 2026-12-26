import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { DEMO_DEFAULT_PASSWORD } from '../../data/seedData';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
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

  const managedRestaurants = useMemo(() => {
    if (!sesi || sesi.modeAktif !== 'MITRA') {
      return [];
    }
    return sesi.restoranMitraIds
      .map(id => repo.getRestoranById(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, sesi, snapshot.version]);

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
        keyboardShouldPersistTaps="handled">
        <View style={styles.authCard}>
          <AuthSheetContent onSuccess={onAccountSwitched} />
        </View>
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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}>
      {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{sesi.nama}</Text>
          <Text style={styles.profileEmail}>{sesi.email}</Text>
          <View style={styles.rolePill}>
            <Text style={styles.rolePillText}>
              {isMitra ? 'Akun Mitra Restoran' : 'Akun Pelanggan'}
            </Text>
          </View>
          {isMitra && managedRestaurants.length > 0 ? (
            <Text style={styles.managedText}>
              {managedRestaurants.map(r => r.nama).join(' · ')}
            </Text>
          ) : null}
        </View>
      </View>

      {sesi.peranTersedia.length > 1 ? (
        <View style={styles.card} testID="akun-mode-switcher-card">
          <TouchableOpacity
            testID="akun-pindah-mode-btn"
            style={styles.menuRow}
            disabled={loading}
            onPress={handleSwitchMode}>
            <View>
              <Text style={styles.menuTitle}>
                {isMitra
                  ? 'Beralih ke Mode Pelanggan'
                  : 'Beralih ke Mode Mitra'}
              </Text>
              <Text style={styles.menuSub}>
                {isMitra
                  ? 'Jelajahi dan pesan restoran sebagai pelanggan'
                  : 'Kelola permintaan, meja, slot, dan menu restoran'}
              </Text>
            </View>
            <Text style={styles.menuChevron}>Pindah ›</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.card}>
        <TouchableOpacity
          testID="akun-ganti-akun-toggle"
          style={styles.menuRow}
          onPress={() => setSwitchOpen(prev => !prev)}>
          <View>
            <Text style={styles.menuTitle}>Akun Uji Coba (Demo)</Text>
            <Text style={styles.menuSub}>Coba cepat akun pelanggan & mitra</Text>
          </View>
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={styles.menuChevron}>{switchOpen ? '▲' : '▼'}</Text>
          )}
        </TouchableOpacity>

        {switchOpen ? (
          <View style={styles.switchList} testID="akun-switch-list">
            {DEMO_ACCOUNTS.map(acc => {
              const isCurrent = acc.email === sesi.email;
              return (
                <TouchableOpacity
                  key={acc.email}
                  testID={`switch-to-${acc.id}`}
                  style={[
                    styles.switchItem,
                    isCurrent && styles.switchItemCurrent,
                  ]}
                  disabled={loading || isCurrent}
                  onPress={() => handleSwitchDemoAccount(acc.email)}>
                  <View style={styles.switchAvatar}>
                    <Text style={styles.switchAvatarText}>{acc.initials}</Text>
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

      <TouchableOpacity
        testID="akun-logout-btn"
        style={styles.logoutBtn}
        disabled={loading}
        onPress={handleLogout}>
        <Text style={styles.logoutText}>Keluar dari Akun</Text>
      </TouchableOpacity>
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
  authCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 20,
    ...SHADOW_SM,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
    marginBottom: 14,
    gap: 14,
    ...SHADOW_SM,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFEDD5',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  profileEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  managedText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 6,
    fontWeight: '500',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
    marginBottom: 14,
    ...SHADOW_SM,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  menuChevron: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  switchList: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  switchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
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
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
  },
  switchMeta: {
    flex: 1,
  },
  switchName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  switchRole: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  switchAction: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  switchActionCurrent: {
    color: COLORS.successText,
  },
  logoutBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.errorText,
  },
});
