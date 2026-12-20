import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDineSpot } from '../context/DineSpotContext';
import { DEMO_DEFAULT_PASSWORD } from '../data/seedData';
import { extractErrorMessage } from '../utils/formatters';
import { FeedbackBanner } from './StateViews';

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
}

const DEMO_ACCOUNTS = [
  {
    label: 'Budi Santoso (Pelanggan)',
    email: 'budi@dinespot.id',
    note: 'Punya reservasi Dikonfirmasi & Kunjungan',
  },
  {
    label: 'Siti Rahmawati (Pelanggan)',
    email: 'siti@dinespot.id',
    note: 'Punya reservasi Menunggu & Ditolak',
  },
  {
    label: 'Raka Pratama (Mitra/Pelanggan)',
    email: 'mitra@dinespot.id',
    note: 'Akun dual-role (bisa mode Pelanggan)',
  },
];

export function AccountModal({
  visible,
  onClose,
}: AccountModalProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [tab, setTab] = useState<'login' | 'daftar'>('login');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('budi@dinespot.id');
  const [password, setPassword] = useState(DEMO_DEFAULT_PASSWORD);
  const [noTelepon, setNoTelepon] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (targetEmail?: string, targetPass?: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const result = await repo.login(
        targetEmail ?? email,
        targetPass ?? password,
      );
      if (result.modeAktif !== 'PELANGGAN' && result.peranTersedia.includes('PELANGGAN')) {
        await repo.pindahMode('PELANGGAN');
      }
      onClose();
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
      onClose();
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
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePindahPelanggan = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.pindahMode('PELANGGAN');
      onClose();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {sesi ? 'Akun Pelanggan' : 'Masuk ke DineSpot'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {errorMsg ? (
              <FeedbackBanner type="error" message={errorMsg} />
            ) : null}

            {sesi ? (
              <View style={styles.profileCard}>
                <Text style={styles.profileName}>{sesi.nama}</Text>
                <Text style={styles.profileEmail}>{sesi.email}</Text>
                <Text style={styles.profileRole}>
                  Mode aktif: {sesi.modeAktif} · Akses:{' '}
                  {sesi.peranTersedia.join(', ')}
                </Text>

                {sesi.modeAktif !== 'PELANGGAN' &&
                sesi.peranTersedia.includes('PELANGGAN') ? (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={handlePindahPelanggan}
                    disabled={loading}>
                    <Text style={styles.secondaryBtnText}>
                      Beralih ke Mode Pelanggan
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.logoutBtn}
                  onPress={handleLogout}
                  disabled={loading}>
                  <Text style={styles.logoutBtnText}>Keluar Akun</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.tabRow}>
                  <TouchableOpacity
                    style={[styles.tabBtn, tab === 'login' && styles.tabActive]}
                    onPress={() => {
                      setTab('login');
                      setErrorMsg(null);
                    }}>
                    <Text
                      style={[
                        styles.tabText,
                        tab === 'login' && styles.tabTextActive,
                      ]}>
                      Masuk
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.tabBtn, tab === 'daftar' && styles.tabActive]}
                    onPress={() => {
                      setTab('daftar');
                      setErrorMsg(null);
                    }}>
                    <Text
                      style={[
                        styles.tabText,
                        tab === 'daftar' && styles.tabTextActive,
                      ]}>
                      Daftar Pelanggan
                    </Text>
                  </TouchableOpacity>
                </View>

                {tab === 'daftar' ? (
                  <View style={styles.formSection}>
                    <Text style={styles.label}>Nama Lengkap</Text>
                    <TextInput
                      style={styles.input}
                      value={nama}
                      onChangeText={setNama}
                      placeholder="Contoh: Andi Wijaya"
                      placeholderTextColor="#A8A29E"
                    />
                    <Text style={styles.label}>No. Telepon</Text>
                    <TextInput
                      style={styles.input}
                      value={noTelepon}
                      onChangeText={setNoTelepon}
                      placeholder="0812xxxxxxxx"
                      placeholderTextColor="#A8A29E"
                      keyboardType="phone-pad"
                    />
                  </View>
                ) : null}

                <View style={styles.formSection}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="email@dinespot.id"
                    placeholderTextColor="#A8A29E"
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                  <Text style={styles.label}>Kata Sandi</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor="#A8A29E"
                    secureTextEntry
                  />

                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() =>
                      tab === 'login' ? handleLogin() : handleDaftar()
                    }
                    disabled={loading}>
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        {tab === 'login' ? 'Masuk' : 'Daftar & Masuk'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.demoBox}>
                  <Text style={styles.demoTitle}>
                    Akun Demo Cepat (Password: {DEMO_DEFAULT_PASSWORD})
                  </Text>
                  {DEMO_ACCOUNTS.map(acc => (
                    <TouchableOpacity
                      key={acc.email}
                      style={styles.demoCard}
                      disabled={loading}
                      onPress={() =>
                        handleLogin(acc.email, DEMO_DEFAULT_PASSWORD)
                      }>
                      <Text style={styles.demoName}>{acc.label}</Text>
                      <Text style={styles.demoMeta}>
                        {acc.email} — {acc.note}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C1917',
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9A3412',
  },
  profileCard: {
    backgroundColor: '#FAF5F0',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1917',
  },
  profileEmail: {
    fontSize: 14,
    color: '#57534E',
    marginTop: 2,
  },
  profileRole: {
    fontSize: 12,
    color: '#9A3412',
    fontWeight: '600',
    marginTop: 8,
  },
  secondaryBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#9A3412',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  secondaryBtnText: {
    color: '#9A3412',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutBtn: {
    marginTop: 12,
    backgroundColor: '#DC2626',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  logoutBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F4',
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#78716C',
  },
  tabTextActive: {
    color: '#9A3412',
  },
  formSection: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#44403C',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1C1917',
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  primaryBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  demoBox: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E7E5E4',
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#57534E',
    marginBottom: 8,
  },
  demoCard: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  demoName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
  },
  demoMeta: {
    fontSize: 12,
    color: '#57534E',
    marginTop: 2,
  },
});
