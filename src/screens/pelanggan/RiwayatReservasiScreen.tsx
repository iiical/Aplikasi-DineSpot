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
import { Reservasi, StatusReservasi } from '../../data/models';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
} from '../../utils/formatters';

interface RiwayatReservasiScreenProps {
  onSelectReservasi: (reservasiId: string) => void;
  onRequestLogin: () => void;
  onExploreRestoran: () => void;
}

type StatusFilterKey = 'SEMUA' | 'MENUNGGU' | 'DIKONFIRMASI' | 'SELESAI_LAINNYA';

export function RiwayatReservasiScreen({
  onSelectReservasi,
  onRequestLogin,
  onExploreRestoran,
}: RiwayatReservasiScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('SEMUA');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const daftarReservasi = useMemo(() => {
    if (!sesi) {
      return [];
    }
    try {
      return repo.getReservasiByAkun(sesi.akunId);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, sesi, snapshot.version]);

  const filteredReservasi = useMemo(() => {
    if (statusFilter === 'SEMUA') {
      return daftarReservasi;
    }
    if (statusFilter === 'MENUNGGU') {
      return daftarReservasi.filter(r => r.status === 'MENUNGGU');
    }
    if (statusFilter === 'DIKONFIRMASI') {
      return daftarReservasi.filter(r => r.status === 'DIKONFIRMASI');
    }
    const archiveStatuses: StatusReservasi[] = [
      'KUNJUNGAN_TERCATAT',
      'DITOLAK',
      'KEDALUWARSA',
    ];
    return daftarReservasi.filter(r => archiveStatuses.includes(r.status));
  }, [daftarReservasi, statusFilter]);

  const handleSegarkanStatus = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const hasil = await repo.prosesKedaluwarsa();
      if (hasil.jumlahKedaluwarsa > 0) {
        setInfoMsg(
          `Status diperbarui: ${hasil.jumlahKedaluwarsa} reservasi melewati batas konfirmasi menjadi Kedaluwarsa.`,
        );
      } else {
        setInfoMsg('Status reservasi sudah paling mutakhir.');
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!sesi) {
    return (
      <View style={styles.container}>
        <EmptyState
          testID="riwayat-auth-empty"
          title="Masuk untuk melihat riwayat reservasi"
          description="Riwayat dan kode kedatangan hanya ditampilkan untuk akun pelanggan yang sedang login."
          actionLabel="Masuk Akun"
          onAction={onRequestLogin}
        />
      </View>
    );
  }

  const renderCard = (item: Reservasi) => {
    const restoran = snapshot.tables.restoran.find(
      r => r.id === item.restoranId,
    );
    const slot = snapshot.tables.slot.find(s => s.id === item.slotId);

    return (
      <TouchableOpacity
        key={item.id}
        testID={`riwayat-card-${item.id}`}
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => onSelectReservasi(item.id)}>
        <View style={styles.cardTopRow}>
          <Text style={styles.restoName} numberOfLines={1}>
            {restoran?.nama ?? 'Restoran'}
          </Text>
          <StatusBadge status={item.status} />
        </View>

        <Text style={styles.cardSchedule}>
          {slot
            ? `${formatTanggalWib(slot.tanggal)} · ${formatJamSlotWib(
                slot.jamMulai,
                slot.jamSelesai,
              )}`
            : 'Jadwal tidak tersedia'}
        </Text>
        <Text style={styles.cardGuests}>{item.jumlahTamu} tamu</Text>

        {item.status === 'DIKONFIRMASI' ? (
          <View style={styles.arrivalBox} testID={`kode-kedatangan-${item.id}`}>
            <Text style={styles.arrivalLabel}>Kode Kedatangan</Text>
            <Text style={styles.arrivalCode}>{item.kodeReservasi}</Text>
          </View>
        ) : item.status === 'DITOLAK' && item.alasanPenolakan ? (
          <Text style={styles.rejectReason} numberOfLines={2}>
            Alasan: {item.alasanPenolakan}
          </Text>
        ) : null}

        <Text style={styles.detailLink}>Lihat Detail Reservasi →</Text>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>Riwayat Reservasi</Text>
            <Text style={styles.subtitle}>Akun: {sesi.nama}</Text>
          </View>
          <TouchableOpacity
            testID="riwayat-segarkan-btn"
            style={styles.refreshBtn}
            onPress={handleSegarkanStatus}
            disabled={isRefreshing}>
            <Text style={styles.refreshBtnText}>Segarkan Status</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {(
            [
              { key: 'SEMUA', label: 'Semua' },
              { key: 'MENUNGGU', label: 'Menunggu' },
              { key: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
              { key: 'SELESAI_LAINNYA', label: 'Riwayat Selesai' },
            ] as const
          ).map(opt => {
            const active = statusFilter === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setStatusFilter(opt.key)}>
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {errorMsg ? (
        <FeedbackBanner
          type="error"
          message={errorMsg}
          actionLabel="Coba Lagi"
          onAction={handleSegarkanStatus}
        />
      ) : null}

      {infoMsg ? <FeedbackBanner type="info" message={infoMsg} /> : null}

      {isRefreshing ? (
        <LoadingState message="Menyegarkan status reservasi..." />
      ) : filteredReservasi.length === 0 ? (
        <EmptyState
          testID="riwayat-empty-state"
          title="Belum ada reservasi"
          description={
            statusFilter === 'SEMUA'
              ? 'Anda belum pernah mengajukan reservasi. Jelajahi restoran di Surakarta untuk mulai memesan meja.'
              : 'Tidak ada reservasi dengan filter status ini.'
          }
          actionLabel={
            statusFilter === 'SEMUA' ? 'Jelajah Restoran' : 'Tampilkan Semua'
          }
          onAction={
            statusFilter === 'SEMUA'
              ? onExploreRestoran
              : () => setStatusFilter('SEMUA')
          }
        />
      ) : (
        filteredReservasi.map(renderCard)
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1917',
  },
  subtitle: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 2,
  },
  refreshBtn: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A3412',
  },
  filterRow: {
    gap: 8,
    marginTop: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FAF5F0',
  },
  filterChipActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#44403C',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  restoName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
  },
  cardSchedule: {
    fontSize: 13,
    fontWeight: '600',
    color: '#44403C',
    marginTop: 8,
  },
  cardGuests: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 2,
  },
  arrivalBox: {
    marginTop: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  arrivalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  arrivalCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
    letterSpacing: 1,
  },
  rejectReason: {
    marginTop: 8,
    fontSize: 12,
    color: '#991B1B',
    backgroundColor: '#FEF2F2',
    padding: 8,
    borderRadius: 8,
  },
  detailLink: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
  },
});
