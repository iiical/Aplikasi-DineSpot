import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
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
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
  formatWaktuWib,
  getStatusReservasiMeta,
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
      await repo.hydrateFromAdapter();
      const hasil = await repo.prosesKedaluwarsa();
      if (hasil.jumlahKedaluwarsa > 0) {
        setInfoMsg(
          `${hasil.jumlahKedaluwarsa} reservasi diperbarui ke Kedaluwarsa.`,
        );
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
          title="Belum masuk akun"
          description="Masuk untuk melihat status reservasi dan kode kedatangan."
          actionLabel="Masuk"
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
    const statusAccent = getStatusReservasiMeta(item.status).textColor;

    return (
      <TouchableOpacity
        key={item.id}
        testID={`riwayat-card-${item.id}`}
        style={styles.card}
        activeOpacity={0.9}
        onPress={() => onSelectReservasi(item.id)}>
        <View
          style={[styles.accentStrip, { backgroundColor: statusAccent }]}
        />
        <View style={styles.cardInner}>
          <View style={styles.cardTopRow}>
            <Text style={styles.restoName} numberOfLines={1}>
              {restoran?.nama ?? 'Restoran'}
            </Text>
            <StatusBadge status={item.status} />
          </View>

          <Text style={styles.cardMeta}>
            {slot
              ? `${formatTanggalPendekWib(slot.tanggal)} · ${formatJamSlotWib(
                  slot.jamMulai,
                  slot.jamSelesai,
                )}`
              : 'Jadwal tidak tersedia'}{' '}
            · {item.jumlahTamu} tamu
          </Text>

          {item.status === 'DIKONFIRMASI' ? (
            <View
              style={styles.arrivalBox}
              testID={`kode-kedatangan-${item.id}`}>
              <Text style={styles.arrivalLabel}>Kode Kedatangan</Text>
              <Text style={styles.arrivalCode}>{item.kodeReservasi}</Text>
            </View>
          ) : item.status === 'MENUNGGU' ? (
            <Text style={styles.waitingHint}>
              Batas konfirmasi: {formatWaktuWib(item.batasKonfirmasiPada)}
            </Text>
          ) : item.status === 'DITOLAK' && item.alasanPenolakan ? (
            <Text style={styles.rejectReason} numberOfLines={2}>
              {item.alasanPenolakan}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleSegarkanStatus}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }>
      <View style={styles.headerRow}>
        <Text style={styles.headline}>Riwayat Reservasi</Text>
        <TouchableOpacity
          testID="riwayat-segarkan-btn"
          style={styles.refreshBtn}
          onPress={handleSegarkanStatus}
          disabled={isRefreshing}>
          <Text style={styles.refreshBtnText}>Segarkan</Text>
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
            { key: 'SELESAI_LAINNYA', label: 'Arsip' },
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
        <LoadingState message="Menyegarkan status..." />
      ) : filteredReservasi.length === 0 ? (
        <EmptyState
          testID="riwayat-empty-state"
          title="Belum ada reservasi"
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
    backgroundColor: COLORS.bgCanvas,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headline: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  refreshBtn: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    marginBottom: 12,
    ...SHADOW_SM,
  },
  accentStrip: {
    width: 4,
  },
  cardInner: {
    flex: 1,
    padding: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  restoName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 6,
    fontWeight: '500',
  },
  arrivalBox: {
    marginTop: 10,
    backgroundColor: COLORS.successBg,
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
    color: COLORS.successText,
  },
  arrivalCode: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.successText,
    letterSpacing: 1,
  },
  rejectReason: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.errorText,
    backgroundColor: COLORS.errorBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  waitingHint: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.warningText,
    fontWeight: '600',
  },
});
