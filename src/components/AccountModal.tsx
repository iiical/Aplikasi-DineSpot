import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDineSpot } from '../context/DineSpotContext';
import { DEMO_DEFAULT_PASSWORD } from '../data/seedData';
import { COLORS, FONTS } from '../theme/tokens';
import { extractErrorMessage } from '../utils/formatters';
import { AuthSheetContent, DEMO_ACCOUNTS } from './AuthSheetContent';
import { FeedbackBanner } from './StateViews';

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export function AccountModal({
  visible,
  onClose,
}: AccountModalProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSwitchDemo = async (email: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await repo.login(email, DEMO_DEFAULT_PASSWORD);
      onClose();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchMode = async () => {
    if (!sesi) {
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const target = sesi.modeAktif === 'MITRA' ? 'PELANGGAN' : 'MITRA';
      await repo.pindahMode(target);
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
      onClose();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const canSwitchMode = Boolean(sesi && sesi.peranTersedia.length > 1);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{sesi ? 'Akun Aktif' : 'Masuk Akun'}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

            {sesi ? (
              <View>
                <View style={styles.profileBox}>
                  <Text style={styles.profileName}>{sesi.nama}</Text>
                  <Text style={styles.profileEmail}>{sesi.email}</Text>
                  <View style={styles.rolePill}>
                    <Text style={styles.rolePillText}>
                      {sesi.modeAktif === 'MITRA'
                        ? 'Mode Mitra Restoran'
                        : 'Mode Pelanggan'}
                    </Text>
                  </View>
                </View>

                {canSwitchMode ? (
                  <TouchableOpacity
                    testID="modal-pindah-mode-btn"
                    style={styles.modeSwitchBtn}
                    disabled={loading}
                    onPress={handleSwitchMode}>
                    <Text style={styles.modeSwitchText}>
                      {sesi.modeAktif === 'MITRA'
                        ? 'Beralih ke Mode Pelanggan'
                        : 'Beralih ke Mode Mitra'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <Text style={styles.switchTitle}>Akun Uji Coba (Demo)</Text>
                {DEMO_ACCOUNTS.map(acc => {
                  const isCurrent = acc.email === sesi.email;
                  return (
                    <TouchableOpacity
                      key={acc.email}
                      testID={`modal-switch-${acc.id}`}
                      style={[
                        styles.switchRow,
                        isCurrent && styles.switchRowActive,
                      ]}
                      disabled={loading || isCurrent}
                      onPress={() => handleSwitchDemo(acc.email)}>
                      <View>
                        <Text style={styles.switchName}>{acc.nama}</Text>
                        <Text style={styles.switchRole}>{acc.roleLabel}</Text>
                      </View>
                      <Text style={styles.switchAction}>
                        {isCurrent ? 'Aktif' : 'Pilih'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={styles.logoutBtn}
                  disabled={loading}
                  onPress={handleLogout}>
                  <Text style={styles.logoutText}>Keluar dari Akun</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <AuthSheetContent compact onSuccess={onClose} />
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
    backgroundColor: 'rgba(24, 22, 21, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '86%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.textPrimary,
  },
  closeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  closeText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.primary,
  },
  profileBox: {
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    marginBottom: 12,
  },
  profileName: {
    fontFamily: FONTS.extraBold,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  profileEmail: {
    fontFamily: FONTS.regular,
    fontSize: 12,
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
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.primary,
  },
  modeSwitchBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 14,
  },
  modeSwitchText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  switchTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  switchRowActive: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  switchName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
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
  logoutBtn: {
    marginTop: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.errorText,
  },
});
