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
import { PeranAkun } from '../data/models';
import { DEMO_DEFAULT_PASSWORD } from '../data/seedData';
import { COLORS, FONTS, SHADOW_SM } from '../theme/tokens';
import { extractErrorMessage } from '../utils/formatters';
import { FeedbackBanner } from './StateViews';

interface AuthSheetContentProps {
  onSuccess?: () => void;
  compact?: boolean;
}

const KATEGORI_POPULER = [
  'Masakan Jawa',
  'Sate & Bakaran',
  'Kafe & Pasta',
  'Nusantara',
];

const KECAMATAN_SOLO = [
  'Laweyan',
  'Banjarsari',
  'Pasar Kliwon',
  'Serengan',
  'Jebres',
];

export const DEMO_ACCOUNTS = [
  {
    id: 'budi',
    initials: 'BS',
    nama: 'Budi Santoso',
    roleLabel: 'Pelanggan Demo',
    email: 'budi@dinespot.id',
  },
  {
    id: 'siti',
    initials: 'SR',
    nama: 'Siti Rahmawati',
    roleLabel: 'Pelanggan Demo',
    email: 'siti@dinespot.id',
  },
  {
    id: 'raka',
    initials: 'RP',
    nama: 'Raka Pratama',
    roleLabel: 'Mitra Demo · Selat & Kopi',
    email: 'mitra@dinespot.id',
  },
  {
    id: 'bagus',
    initials: 'BW',
    nama: 'Bagus Wijaya',
    roleLabel: 'Mitra Demo · Bakar & Sate',
    email: 'bagus@dinespot.id',
  },
];

export function AuthSheetContent({
  onSuccess,
  compact = false,
}: AuthSheetContentProps): React.JSX.Element {
  const { repo } = useDineSpot();

  const [tab, setTab] = useState<'login' | 'daftar'>('login');
  const [peranDaftar, setPeranDaftar] = useState<PeranAkun>('PELANGGAN');

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [noTelepon, setNoTelepon] = useState('');

  // Field tambahan khusus pendaftaran Mitra Restoran
  const [namaRestoran, setNamaRestoran] = useState('');
  const [kategori, setKategori] = useState('Masakan Jawa');
  const [kecamatan, setKecamatan] = useState('Laweyan');
  const [alamat, setAlamat] = useState('');
  const [jamBuka, setJamBuka] = useState('10:00');
  const [jamTutup, setJamTutup] = useState('22:00');
  const [kisaranHarga, setKisaranHarga] = useState('Rp25.000 - Rp75.000');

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
      if (peranDaftar === 'MITRA') {
        await repo.daftarMitra({
          nama,
          email,
          password,
          noTelepon,
          namaRestoran,
          kategori,
          alamat,
          kecamatan,
          kota: 'Surakarta',
          jamBuka,
          jamTutup,
          kisaranHarga,
          teleponRestoran: noTelepon,
        });
      } else {
        await repo.daftarPelanggan({ nama, email, password, noTelepon });
      }
      onSuccess?.();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const isMitraRegister = tab === 'daftar' && peranDaftar === 'MITRA';

  return (
    <View>
      {!compact ? (
        <View style={styles.heroHeader}>
          <Text style={styles.heroTitle}>
            {tab === 'login' ? 'Masuk ke DineSpot' : 'Buat Akun DineSpot'}
          </Text>
          <Text style={styles.heroSub}>
            {tab === 'login'
              ? 'Reservasi meja restoran di Surakarta atau kelola restoran Anda.'
              : 'Pilih jenis akun sesuai kebutuhan Anda.'}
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
          <Text style={styles.fieldLabel}>Daftar Sebagai</Text>
          <View style={styles.roleRow}>
            <TouchableOpacity
              testID="register-role-pelanggan"
              style={[
                styles.roleCard,
                peranDaftar === 'PELANGGAN' && styles.roleCardActive,
              ]}
              onPress={() => {
                setPeranDaftar('PELANGGAN');
                setErrorMsg(null);
              }}>
              <Text
                style={[
                  styles.roleTitle,
                  peranDaftar === 'PELANGGAN' && styles.roleTitleActive,
                ]}>
                Pelanggan
              </Text>
              <Text style={styles.roleDesc}>Cari & reservasi meja</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="register-role-mitra"
              style={[
                styles.roleCard,
                peranDaftar === 'MITRA' && styles.roleCardActive,
              ]}
              onPress={() => {
                setPeranDaftar('MITRA');
                setErrorMsg(null);
              }}>
              <Text
                style={[
                  styles.roleTitle,
                  peranDaftar === 'MITRA' && styles.roleTitleActive,
                ]}>
                Mitra Restoran
              </Text>
              <Text style={styles.roleDesc}>Kelola restoran & tamu</Text>
            </TouchableOpacity>
          </View>

          {isMitraRegister ? (
            <Text style={styles.sectionHeader}>Data Pengelola</Text>
          ) : null}

          <Text style={styles.fieldLabel}>Nama Lengkap</Text>
          <TextInput
            testID="auth-nama-input"
            style={styles.input}
            value={nama}
            onChangeText={setNama}
            placeholder="Nama lengkap Anda"
            placeholderTextColor={COLORS.textMuted}
          />
          <Text style={styles.fieldLabel}>No. Telepon</Text>
          <TextInput
            testID="auth-telp-input"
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

      {isMitraRegister ? (
        <View style={styles.mitraSection}>
          <Text style={styles.sectionHeader}>Profil Restoran</Text>

          <Text style={styles.fieldLabel}>Nama Restoran</Text>
          <TextInput
            testID="mitra-reg-nama-resto"
            style={styles.input}
            value={namaRestoran}
            onChangeText={setNamaRestoran}
            placeholder="Contoh: Warung Selat Mbak Sari"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>Kategori Sajian</Text>
          <View style={styles.chipWrap}>
            {KATEGORI_POPULER.map(kat => {
              const active = kategori === kat;
              return (
                <TouchableOpacity
                  key={kat}
                  style={[styles.miniChip, active && styles.miniChipActive]}
                  onPress={() => setKategori(kat)}>
                  <Text
                    style={[
                      styles.miniChipText,
                      active && styles.miniChipTextActive,
                    ]}>
                    {kat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            testID="mitra-reg-kategori"
            style={styles.input}
            value={kategori}
            onChangeText={setKategori}
            placeholder="Kategori restoran"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>Kecamatan (Surakarta)</Text>
          <View style={styles.chipWrap}>
            {KECAMATAN_SOLO.map(kec => {
              const active = kecamatan === kec;
              return (
                <TouchableOpacity
                  key={kec}
                  style={[styles.miniChip, active && styles.miniChipActive]}
                  onPress={() => setKecamatan(kec)}>
                  <Text
                    style={[
                      styles.miniChipText,
                      active && styles.miniChipTextActive,
                    ]}>
                    {kec}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Alamat Lengkap</Text>
          <TextInput
            testID="mitra-reg-alamat"
            style={styles.input}
            value={alamat}
            onChangeText={setAlamat}
            placeholder="Jl. Slamet Riyadi No. 120"
            placeholderTextColor={COLORS.textMuted}
          />

          <View style={styles.timeRow}>
            <View style={styles.timeCol}>
              <Text style={styles.fieldLabel}>Jam Buka (WIB)</Text>
              <TextInput
                testID="mitra-reg-jam-buka"
                style={styles.input}
                value={jamBuka}
                onChangeText={setJamBuka}
                placeholder="10:00"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <View style={styles.timeCol}>
              <Text style={styles.fieldLabel}>Jam Tutup (WIB)</Text>
              <TextInput
                testID="mitra-reg-jam-tutup"
                style={styles.input}
                value={jamTutup}
                onChangeText={setJamTutup}
                placeholder="22:00"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Kisaran Harga (Opsional)</Text>
          <TextInput
            style={styles.input}
            value={kisaranHarga}
            onChangeText={setKisaranHarga}
            placeholder="Rp25.000 - Rp75.000"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>
      ) : null}

      <TouchableOpacity
        testID="auth-submit-btn"
        style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
        onPress={() => (tab === 'login' ? handleLogin() : handleDaftar())}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {tab === 'login'
              ? 'Masuk ke DineSpot'
              : isMitraRegister
              ? 'Daftarkan Restoran & Akun Mitra'
              : 'Buat Akun Pelanggan'}
          </Text>
        )}
      </TouchableOpacity>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>uji coba</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        testID="toggle-demo-accounts-btn"
        style={styles.demoToggleBtn}
        onPress={() => setShowDemoList(prev => !prev)}>
        <Text style={styles.demoToggleText}>
          {showDemoList
            ? 'Tutup Akun Demo ▲'
            : 'Masuk Cepat dengan Akun Demo ▼'}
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
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 19,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
  },
  segItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segItemActive: {
    backgroundColor: COLORS.surface,
    ...SHADOW_SM,
  },
  segText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  segTextActive: {
    color: COLORS.primary,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  roleCard: {
    flex: 1,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
  },
  roleCardActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  roleTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  roleTitleActive: {
    color: COLORS.primary,
  },
  roleDesc: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    color: COLORS.primary,
    marginTop: 14,
    marginBottom: 2,
  },
  mitraSection: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
  },
  miniChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  miniChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  miniChipTextActive: {
    color: '#FFFFFF',
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeCol: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  eyeText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.extraBold,
    fontSize: 15,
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
    backgroundColor: COLORS.borderLight,
  },
  dividerLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  demoToggleBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  demoToggleText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  demoList: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  demoRowLast: {
    borderBottomWidth: 0,
  },
  demoAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoAvatarText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.primary,
  },
  demoInfo: {
    flex: 1,
  },
  demoName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  demoRole: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  demoChevron: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
});
