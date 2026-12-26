import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeftIcon } from '../../components/Icons';
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
  formatWaktuWib,
} from '../../utils/formatters';

interface DetailReservasiScreenProps {
  reservasiId: string;
  initialSuccessMessage?: string | null;
  onBack: () => void;
  onViewAllRiwayat?: () => void;
}

export function DetailReservasiScreen({
  reservasiId,
  initialSuccessMessage,
  onBack,
  onViewAllRiwayat,
}: DetailReservasiScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(
    initialSuccessMessage ?? null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reservasi = useMemo(() => {
    const found = snapshot.tables.reservasi.find(r => r.id === reservasiId);
    if (!found || !sesi || found.akunId !== sesi.akunId) {
      return null;
    }
    return found;
  }, [snapshot.tables.reservasi, reservasiId, sesi]);

  const restoran = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    return repo.getRestoranById(reservasi.restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, snapshot.version]);

  const slot = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    return snapshot.tables.slot.find(s => s.id === reservasi.slotId) ?? null;
  }, [snapshot.tables.slot, reservasi]);

  const alokasi = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    return repo.getAlokasiByReservasi(reservasi.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, snapshot.version]);

  const meja = useMemo(() => {
    if (!alokasi) {
      return null;
    }
    return snapshot.tables.meja.find(m => m.id === alokasi.mejaId) ?? null;
  }, [snapshot.tables.meja, alokasi]);

  const handleSegarkanStatus = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await repo.hydrateFromAdapter();
      const hasil = await repo.prosesKedaluwarsa();
      if (hasil.reservasiIds.includes(reservasiId)) {
        setInfoMsg('Reservasi melewati batas waktu dan berstatus Kedaluwarsa.');
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!reservasi) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.iconCircleBtn}>
            <ChevronLeftIcon color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Detail Reservasi</Text>
          <View style={styles.placeholderRight} />
        </View>
        <EmptyState
          title="Reservasi tidak ditemukan"
          actionLabel="Kembali"
          onAction={onBack}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.iconCircleBtn}>
          <ChevronLeftIcon color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Detail Reservasi</Text>
        <TouchableOpacity
          testID="detail-segarkan-btn"
          onPress={handleSegarkanStatus}
          style={styles.refreshBtn}
          disabled={isRefreshing}>
          <Text style={styles.refreshText}>Segarkan</Text>
        </TouchableOpacity>
      </View>

      {isRefreshing ? (
        <LoadingState message="Memperbarui status..." />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}>
          {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}
          {infoMsg ? <FeedbackBanner type="success" message={infoMsg} /> : null}

          <View style={styles.ticketCard}>
            <View style={styles.statusRow}>
              <Text style={styles.restoTitle} numberOfLines={1}>
                {restoran?.nama ?? '-'}
              </Text>
              <StatusBadge status={reservasi.status} />
            </View>

            {reservasi.status === 'DIKONFIRMASI' ? (
              <View
                style={styles.arrivalCard}
                testID="detail-kode-kedatangan-card">
                <Text style={styles.arrivalTitle}>KODE KEDATANGAN</Text>
                <Text
                  style={styles.arrivalCode}
                  testID="detail-kode-kedatangan-value">
                  {reservasi.kodeReservasi}
                </Text>
                {meja ? (
                  <Text style={styles.arrivalTable}>
                    Meja {meja.kodeMeja} · {meja.area} ({meja.kapasitas} tamu)
                  </Text>
                ) : null}
              </View>
            ) : reservasi.status === 'KUNJUNGAN_TERCATAT' ? (
              <View style={styles.checkedInCard}>
                <Text style={styles.checkedInTitle}>
                  Check-in Tercatat · {reservasi.kodeReservasi}
                </Text>
              </View>
            ) : reservasi.status === 'MENUNGGU' ? (
              <View style={styles.waitingCard} testID="detail-menunggu-info">
                <Text style={styles.waitingText}>
                  Kode kedatangan muncul setelah dikonfirmasi restoran. Batas konfirmasi hingga{' '}
                  {formatWaktuWib(reservasi.batasKonfirmasiPada)}.
                </Text>
              </View>
            ) : reservasi.status === 'DITOLAK' ? (
              <View style={styles.rejectedCard}>
                <Text style={styles.rejectedReason}>
                  {reservasi.alasanPenolakan ?? 'Pengajuan ditolak restoran.'}
                </Text>
              </View>
            ) : (
              <View style={styles.expiredCard}>
                <Text style={styles.expiredText}>
                  Melewati batas konfirmasi atau jam mulai slot.
                </Text>
              </View>
            )}

            <View style={styles.ticketDivider} />

            <View style={styles.row}>
              <Text style={styles.label}>Tanggal</Text>
              <Text style={styles.value}>
                {slot ? formatTanggalWib(slot.tanggal) : '-'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Waktu</Text>
              <Text style={styles.value}>
                {slot ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai) : '-'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Tamu</Text>
              <Text style={styles.value}>{reservasi.jumlahTamu} orang</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Alamat</Text>
              <Text style={styles.value}>
                {restoran
                  ? `${restoran.alamat}, ${restoran.kecamatan}`
                  : '-'}
              </Text>
            </View>
            {reservasi.catatan ? (
              <View style={[styles.row, styles.lastRow]}>
                <Text style={styles.label}>Catatan</Text>
                <Text style={styles.value}>{reservasi.catatan}</Text>
              </View>
            ) : null}
          </View>

          {onViewAllRiwayat ? (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onViewAllRiwayat}>
              <Text style={styles.secondaryBtnText}>Lihat Semua Riwayat</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  refreshBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  placeholderRight: {
    width: 56,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  ticketCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
    marginBottom: 14,
    ...SHADOW_SM,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  restoTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  arrivalCard: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  arrivalTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.successText,
    letterSpacing: 1,
  },
  arrivalCode: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.successText,
    letterSpacing: 2.5,
    marginTop: 4,
  },
  arrivalTable: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.successText,
    marginTop: 4,
  },
  checkedInCard: {
    backgroundColor: COLORS.infoBg,
    borderRadius: 12,
    padding: 12,
  },
  checkedInTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.infoText,
  },
  waitingCard: {
    backgroundColor: COLORS.warningBg,
    borderRadius: 12,
    padding: 12,
  },
  waitingText: {
    fontSize: 13,
    color: COLORS.warningText,
    fontWeight: '500',
  },
  rejectedCard: {
    backgroundColor: COLORS.errorBg,
    borderRadius: 12,
    padding: 12,
  },
  rejectedReason: {
    fontSize: 13,
    color: COLORS.errorText,
  },
  expiredCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
  },
  expiredText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  ticketDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    borderStyle: 'dashed',
    marginVertical: 16,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  label: {
    width: 72,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  value: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
