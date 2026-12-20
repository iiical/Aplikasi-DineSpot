import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDineSpot } from '../context/DineSpotContext';
import { DEMO_DEFAULT_PASSWORD } from '../data/seedData';
import { COLORS, SHADOW_SM } from '../theme/tokens';
import { extractErrorMessage } from '../utils/formatters';
import { FeedbackBanner } from './StateViews';

interface AuthSheetContentProps {
  onSuccess?: () => void;
  compact?: boolean;
}

export const DEMO_ACCOUNTS = [
  {
    id: 'budi',
    initials: 'BS',
    nama: 'Budi Santoso',
    roleLabel: 'Pelanggan',
    email: 'budi@dinespot.id',
  },
  {
    id: 'siti',
    initials: 'SR',
    nama: 'Siti Rahmawati',
    roleLabel: 'Pelanggan',
    email: 'siti@dinespot.id',
  },
  {
    id: 'raka',
    initials: 'RP',
    nama: 'Raka Pratama',
    roleLabel: 'Mitra · Selat & Kopi',
    email: 'mitra@dinespot.id',
  },
  {
    id: 'bagus',
    initials: 'BW',
    nama: 'Bagus Wijaya',
    roleLabel: 'Mitra · Bakar & Sate',
    email: 'bagus@dinespot.id',
  },
];

export function AuthSheetContent({
  onSuccess,
  compact = false,
}: AuthSheetContentProps): React.JSX.Element {
  const { repo } = useDineSpot();

  const [tab, setTab] = useState<'login' | 'daftar'>('login');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemoList, setShowDemoList] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (targetEmail?: string, targetPass?: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.login(targetEmail ?? email, targetPass ?? password);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDaftar = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.daftarPelanggan({ nama, email, password, noTelepon });
      onSuccess?.();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View>
      {!compact ? (
        <View style={styles.heroHeader}>
          <Text style={styles.heroTitle}>Selamat Datang</Text>
          <Text style={styles.heroSub}>
            Masuk untuk reservasi meja dan memantau status pesanan.
          </Text>
        </View>
      ) : null}

      {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

      <View style={styles.segmented}>
        <TouchableOpacity
          testID="auth-tab-login"
          style={[styles.segItem, tab === 'login' && styles.segItemActive]}
          onPress={() => {
            setTab('login');
            setErrorMsg(null);
          }}>
          <Text
            style={[styles.segText, tab === 'login' && styles.segTextActive]}>
            Masuk
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="auth-tab-daftar"
          style={[styles.segItem, tab === 'daftar' && styles.segItemActive]}
          onPress={() => {
            setTab('daftar');
            setErrorMsg(null);
          }}>
          <Text
            style={[styles.segText, tab === 'daftar' && styles.segTextActive]}>
            Daftar
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'daftar' ? (
        <>
          <Text style={styles.fieldLabel}>Nama Lengkap</Text>
          <TextInput
            style={styles.input}
            value={nama}
            onChangeText={setNama}
            placeholder="Nama Anda"
            placeholderTextColor={COLORS.textMuted}
          />
          <Text style={styles.fieldLabel}>No. Telepon</Text>
          <TextInput
            style={styles.input}
            value={noTelepon}
            onChangeText={setNoTelepon}
            placeholder="0812xxxxxxxx"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
          />
        </>
      ) : null}

      <Text style={styles.fieldLabel}>Email</Text>
      <TextInput
        testID="auth-email-input"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="nama@email.com"
        placeholderTextColor={COLORS.textMuted}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <Text style={styles.fieldLabel}>Kata Sandi</Text>
      <View style={styles.passwordRow}>
        <TextInput
          testID="auth-password-input"
          style={styles.passwordInput}
          value={password}
          onChangeText={setPassword}
          placeholder="Minimal 6 karakter"
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry={!showPassword}
        />
        <TouchableOpacity
          onPress={() => setShowPassword(prev => !prev)}
          style={styles.eyeBtn}>
          <Text style={styles.eyeText}>
            {showPassword ? 'Sembunyi' : 'Lihat'}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        testID="auth-submit-btn"
        style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
        onPress={() => (tab === 'login' ? handleLogin() : handleDaftar())}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {tab === 'login' ? 'Masuk ke DineSpot' : 'Buat Akun Pelanggan'}
          </Text>
        )}
      </TouchableOpacity>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>atau</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        testID="toggle-demo-accounts-btn"
        style={styles.demoToggleBtn}
        onPress={() => setShowDemoList(prev => !prev)}>
        <Text style={styles.demoToggleText}>
          {showDemoList ? 'Tutup Akun Demo ▲' : 'Pilih Akun Demo Cepat ▼'}
        </Text>
      </TouchableOpacity>

      {showDemoList ? (
        <View style={styles.demoList} testID="demo-account-list">
          {DEMO_ACCOUNTS.map((acc, idx) => (
            <TouchableOpacity
              key={acc.email}
              testID={`demo-login-${acc.id}`}
              style={[
                styles.demoRow,
                idx === DEMO_ACCOUNTS.length - 1 && styles.demoRowLast,
              ]}
              disabled={loading}
              onPress={() => handleLogin(acc.email, DEMO_DEFAULT_PASSWORD)}>
              <View style={styles.demoAvatar}>
                <Text style={styles.demoAvatarText}>{acc.initials}</Text>
              </View>
              <View style={styles.demoInfo}>
                <Text style={styles.demoName}>{acc.nama}</Text>
                <Text style={styles.demoRole}>{acc.roleLabel}</Text>
              </View>
              <Text style={styles.demoChevron}>Masuk ›</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heroHeader: {
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  heroSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 19,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segItem: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 9,
  },
  segItemActive: {
    backgroundColor: COLORS.surface,
    ...SHADOW_SM,
  },
  segText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 12,
    backgroundColor: COLORS.surfaceSoft,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceSoft,
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  eyeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  eyeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  demoToggleBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  demoToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  demoList: {
    marginTop: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  demoRowLast: {
    borderBottomWidth: 0,
  },
  demoAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  demoInfo: {
    flex: 1,
  },
  demoName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  demoRole: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  demoChevron: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
