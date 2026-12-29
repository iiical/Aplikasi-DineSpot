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
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { FONTS } from '../../theme/tokens';
import { parseWibDateTimeMs } from '../../core/time';
import { Reservasi, StatusReservasi } from '../../data/models';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
} from '../../utils/formatters';
import { formatWaktuWib } from './mitraHelpers';

type FilterKey = 'MENUNGGU' | 'DIKONFIRMASI' | 'SELESAI' | 'SEMUA';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'MENUNGGU', label: 'Menunggu' },
  { key: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
  { key: 'SELESAI', label: 'Selesai' },
  { key: 'SEMUA', label: 'Semua' },
];

const ARSIP: StatusReservasi[] = ['DITOLAK', 'KEDALUWARSA', 'KUNJUNGAN_TERCATAT'];

interface PermintaanMasukScreenProps {
  restoranId: string;
  onSelectReservasi: (reservasiId: string) => void;
}

export function PermintaanMasukScreen({
  restoranId,
  onSelectReservasi,
}: PermintaanMasukScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [filter, setFilter] = useState<FilterKey>('MENUNGGU');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const semua = useMemo(() => {
    return repo.getReservasiByRestoran(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const jumlah = useMemo(
    () => ({
      MENUNGGU: semua.filter(r => r.status === 'MENUNGGU').length,
      DIKONFIRMASI: semua.filter(r => r.status === 'DIKONFIRMASI').length,
      SELESAI: semua.filter(r => ARSIP.includes(r.status)).length,
    }),
    [semua],
  );

  const slotStartMs = (r: Reservasi): number => {
    const slot = snapshot.tables.slot.find(s => s.id === r.slotId);
    if (!slot) {
      return Number.MAX_SAFE_INTEGER;
    }
    try {
      return parseWibDateTimeMs(slot.tanggal, slot.jamMulai);
    } catch {
      return Number.MAX_SAFE_INTEGER;
    }
  };

  const tampil = useMemo(() => {
    let list = semua;
    if (filter === 'MENUNGGU') {
      list = semua.filter(r => r.status === 'MENUNGGU');
    } else if (filter === 'DIKONFIRMASI') {
      list = semua.filter(r => r.status === 'DIKONFIRMASI');
    } else if (filter === 'SELESAI') {
      list = semua.filter(r => ARSIP.includes(r.status));
    }
    // Slot terdekat di atas agar permintaan paling mendesak terlihat dulu.
    return [...list].sort((a, b) => slotStartMs(a) - slotStartMs(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semua, filter, snapshot.tables.slot]);

  const handleSegarkan = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await repo.hydrateFromAdapter();
      const hasil = await repo.prosesKedaluwarsa();
      if (hasil.jumlahKedaluwarsa > 0) {
        setInfoMsg(
          `${hasil.jumlahKedaluwarsa} permintaan berubah menjadi Kedaluwarsa.`,
        );
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderCard = (item: Reservasi) => {
    const slot = snapshot.tables.slot.find(s => s.id === item.slotId);
    const akun = repo.getAkunPublikById(item.akunId);
    const menunggu = item.status === 'MENUNGGU';

    return (
      <TouchableOpacity
        key={item.id}
        testID={`permintaan-card-${item.id}`}
        style={[styles.card, menunggu && styles.cardMenunggu]}
        activeOpacity={0.9}
        onPress={() => onSelectReservasi(item.id)}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <Text style={styles.nama} numberOfLines={1}>
              {akun?.nama ?? 'Pelanggan'}
            </Text>
            <Text style={styles.kode}>{item.kodeReservasi}</Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>
              {slot ? formatTanggalPendekWib(slot.tanggal) : '-'}
            </Text>
            <Text style={styles.metaLabel}>Tanggal</Text>
          </View>
          <View style={styles.metaItemWide}>
            <Text style={styles.metaValue}>
              {slot ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai) : '-'}
            </Text>
            <Text style={styles.metaLabel}>Slot</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>{item.jumlahTamu}</Text>
            <Text style={styles.metaLabel}>Tamu</Text>
          </View>
        </View>

        {item.catatan ? (
          <Text style={styles.catatan} numberOfLines={2}>
            Catatan: {item.catatan}
          </Text>
        ) : null}

        {menunggu ? (
          <View style={styles.deadlineBox}>
            <Text style={styles.deadlineText}>
              Putuskan sebelum {formatWaktuWib(item.batasKonfirmasiPada)}
            </Text>
            <Text style={styles.openText}>Tinjau ›</Text>
          </View>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={handleSegarkan} />
      }>
      <View style={styles.summaryCard} testID="permintaan-ringkasan">
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{jumlah.MENUNGGU}</Text>
          <Text style={styles.summaryLabel}>Menunggu</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{jumlah.DIKONFIRMASI}</Text>
          <Text style={styles.summaryLabel}>Dikonfirmasi</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{jumlah.SELESAI}</Text>
          <Text style={styles.summaryLabel}>Selesai</Text>
        </View>
      </View>

      <View style={styles.headerRow}>
        <Text style={styles.title}>Permintaan Masuk</Text>
        <TouchableOpacity
          testID="permintaan-segarkan-btn"
          style={styles.refreshBtn}
          onPress={handleSegarkan}
          disabled={isRefreshing}>
          <Text style={styles.refreshText}>
            {isRefreshing ? 'Memuat...' : 'Segarkan'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {FILTERS.map(opt => {
          const active = opt.key === filter;
          return (
            <TouchableOpacity
              key={opt.key}
              testID={`permintaan-filter-${opt.key}`}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(opt.key)}>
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
          onAction={handleSegarkan}
        />
      ) : null}
      {infoMsg ? <FeedbackBanner type="info" message={infoMsg} /> : null}

      {tampil.length === 0 ? (
        <EmptyState
          testID="permintaan-empty-state"
          title={
            filter === 'MENUNGGU'
              ? 'Belum ada permintaan menunggu'
              : 'Tidak ada permintaan'
          }
          description="Permintaan reservasi dari pelanggan akan muncul di sini."
          actionLabel={filter === 'SEMUA' ? undefined : 'Tampilkan Semua'}
          onAction={filter === 'SEMUA' ? undefined : () => setFilter('SEMUA')}
        />
      ) : (
        tampil.map(renderCard)
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F6F3EE' },
  content: { padding: 16, paddingBottom: 32 },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#5C1B0E',
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontFamily: FONTS.extraBold, color: '#FFFFFF' },
  summaryLabel: { fontFamily: FONTS.regular, fontSize: 12, color: '#FFEDD5', marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 20, fontFamily: FONTS.extraBold, color: '#181615' },
  refreshBtn: {
    backgroundColor: '#FDF2EE',
    borderWidth: 1,
    borderColor: '#F3C6B8',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshText: { fontSize: 12, fontFamily: FONTS.bold, color: '#8C2D19' },
  filterRow: { gap: 8, paddingBottom: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E7E2DA',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: { backgroundColor: '#8C2D19', borderColor: '#8C2D19' },
  filterChipText: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#6B6560' },
  filterChipTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1EDE6',
    marginBottom: 10,
  },
  cardMenunggu: { borderColor: '#FCD34D', borderLeftWidth: 4 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitleWrap: { flex: 1 },
  nama: { fontSize: 16, fontFamily: FONTS.extraBold, color: '#181615' },
  kode: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#6B6560', marginTop: 2 },
  metaRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1EDE6',
  },
  metaItem: { flex: 1 },
  metaItemWide: { flex: 1.6 },
  metaValue: { fontSize: 14, fontFamily: FONTS.extraBold, color: '#181615' },
  metaLabel: { fontFamily: FONTS.regular, fontSize: 11, color: '#6B6560', marginTop: 1 },
  catatan: {
    marginTop: 10,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#6B6560',
    backgroundColor: '#FAF8F5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deadlineBox: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deadlineText: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#B45309' },
  openText: { fontSize: 12, fontFamily: FONTS.extraBold, color: '#8C2D19' },
});
