import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
} from '../../utils/formatters';

interface DetailReservasiScreenProps {
  reservasiId: string;
  initialSuccessMessage?: string | null;
  onBack: () => void;
}

export function DetailReservasiScreen({
  reservasiId,
  initialSuccessMessage,
  onBack,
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
    return (
      snapshot.tables.slot.find(s => s.id === reservasi.slotId) ?? null
    );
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
      const hasil = await repo.prosesKedaluwarsa();
      if (hasil.reservasiIds.includes(reservasiId)) {
        setInfoMsg(
          'Reservasi ini telah melewati batas konfirmasi dan berstatus Kedaluwarsa.',
        );
      } else {
        setInfoMsg('Status reservasi telah disegarkan.');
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
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Text style={styles.backText}>← Kembali</Text>
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Detail Reservasi</Text>
          <View style={styles.placeholderRight} />
        </View>
        <EmptyState
          title="Reservasi tidak ditemukan"
          description="Data reservasi tidak ditemukan atau bukan milik akun yang sedang login."
          actionLabel="Kembali"
          onAction={onBack}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Kembali</Text>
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
        <LoadingState message="Memperbarui status reservasi..." />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}>
          {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}
          {infoMsg ? <FeedbackBanner type="success" message={infoMsg} /> : null}

          <View style={styles.card}>
            <View style={styles.statusRow}>
              <Text style={styles.statusHeading}>Status Reservasi</Text>
              <StatusBadge status={reservasi.status} />
            </View>

            {reservasi.status === 'DIKONFIRMASI' ? (
              <View
                style={styles.arrivalCard}
                testID="detail-kode-kedatangan-card">
                <Text style={styles.arrivalTitle}>
                  Kode Kedatangan (Tunjukkan saat Check-in)
                </Text>
                <Text
                  style={styles.arrivalCode}
                  testID="detail-kode-kedatangan-value">
                  {reservasi.kodeReservasi}
                </Text>
                {meja ? (
                  <Text style={styles.arrivalTable}>
                    Meja dialokasikan: {meja.kodeMeja} ({meja.area} · kapasitas{' '}
                    {meja.kapasitas} tamu)
                  </Text>
                ) : null}
              </View>
            ) : reservasi.status === 'KUNJUNGAN_TERCATAT' ? (
              <View style={styles.checkedInCard}>
                <Text style={styles.checkedInTitle}>
                  Kunjungan Anda Sudah Tercatat
                </Text>
                <Text style={styles.checkedInDesc}>
                  Kode kedatangan {reservasi.kodeReservasi} telah digunakan saat
                  check-in
                  {meja ? ` di meja ${meja.kodeMeja}` : ''}.
                </Text>
              </View>
            ) : reservasi.status === 'MENUNGGU' ? (
              <View style={styles.waitingCard} testID="detail-menunggu-info">
                <Text style={styles.waitingText}>
                  Menunggu konfirmasi restoran. Kode kedatangan akan muncul di
                  sini setelah pengajuan berstatus Dikonfirmasi.
                </Text>
              </View>
            ) : reservasi.status === 'DITOLAK' ? (
              <View style={styles.rejectedCard}>
                <Text style={styles.rejectedTitle}>Pengajuan Ditolak</Text>
                <Text style={styles.rejectedReason}>
                  {reservasi.alasanPenolakan ??
                    'Restoran tidak dapat menerima pengajuan pada slot ini.'}
                </Text>
              </View>
            ) : (
              <View style={styles.expiredCard}>
                <Text style={styles.expiredText}>
                  Reservasi ini berstatus Kedaluwarsa karena melewati batas
                  waktu konfirmasi atau jam mulai slot.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Informasi Restoran & Jadwal</Text>
            <View style={styles.row}>
              <Text style={styles.label}>Restoran</Text>
              <Text style={styles.value}>{restoran?.nama ?? '-'}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Alamat</Text>
              <Text style={styles.value}>
                {restoran
                  ? `${restoran.alamat}, Kec. ${restoran.kecamatan}, ${restoran.kota}`
                  : '-'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Tanggal</Text>
              <Text style={styles.value}>
                {slot ? formatTanggalWib(slot.tanggal) : '-'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Slot Waktu</Text>
              <Text style={styles.value}>
                {slot ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai) : '-'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Jumlah Tamu</Text>
              <Text style={styles.value}>{reservasi.jumlahTamu} orang</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Catatan</Text>
              <Text style={styles.value}>
                {reservasi.catatan ? reservasi.catatan : 'Tidak ada catatan'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.refreshFullBtn}
            onPress={handleSegarkanStatus}>
            <Text style={styles.refreshFullBtnText}>Segarkan Status</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E7E5E4',
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#9A3412',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    flex: 1,
    textAlign: 'center',
  },
  refreshBtn: {
    paddingVertical: 4,
    paddingLeft: 8,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9A3412',
  },
  placeholderRight: {
    width: 56,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 14,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1917',
  },
  arrivalCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#22C55E',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  arrivalTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  arrivalCode: {
    fontSize: 28,
    fontWeight: '900',
    color: '#14532D',
    letterSpacing: 2,
    marginTop: 6,
  },
  arrivalTable: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803D',
    marginTop: 6,
    textAlign: 'center',
  },
  checkedInCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 12,
    padding: 12,
  },
  checkedInTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
  },
  checkedInDesc: {
    fontSize: 13,
    color: '#1E3A8A',
    marginTop: 4,
    lineHeight: 18,
  },
  waitingCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
  },
  waitingText: {
    fontSize: 13,
    color: '#92400E',
    lineHeight: 18,
  },
  rejectedCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 12,
  },
  rejectedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  rejectedReason: {
    fontSize: 13,
    color: '#7F1D1D',
    marginTop: 4,
    lineHeight: 18,
  },
  expiredCard: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 12,
  },
  expiredText: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1917',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F4',
    gap: 10,
  },
  label: {
    width: 94,
    fontSize: 13,
    fontWeight: '600',
    color: '#78716C',
  },
  value: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1917',
  },
  refreshFullBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  refreshFullBtnText: {
    color: '#9A3412',
    fontSize: 14,
    fontWeight: '700',
  },
});
