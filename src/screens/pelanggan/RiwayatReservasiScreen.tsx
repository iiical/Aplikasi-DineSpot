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
  ArrowRightIcon,
  CalendarIcon,
  ClockIcon,
  RefreshIcon,
  TicketIcon,
  UsersIcon,
} from '../../components/Icons';
import {
  EditorialSkeleton,
  FadeSlideIn,
  PulseDot,
  SlidingSegmented,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import {
  EmptyState,
  FeedbackBanner,
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { Reservasi, StatusReservasi } from '../../data/models';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_MD, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
  formatWaktuWib,
} from '../../utils/formatters';

interface RiwayatReservasiScreenProps {
  onSelectReservasi: (reservasiId: string) => void;
  onRequestLogin: () => void;
  onExploreRestoran: () => void;
}

type StatusFilterKey = 'SEMUA' | 'MENUNGGU' | 'DIKONFIRMASI' | 'SELESAI_LAINNYA';

const ARCHIVE_STATUSES: StatusReservasi[] = [
  'KUNJUNGAN_TERCATAT',
  'DITOLAK',
  'KEDALUWARSA',
];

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

  const counts = useMemo(() => {
    let menunggu = 0;
    let aktif = 0;
    let arsip = 0;
    for (const r of daftarReservasi) {
      if (r.status === 'MENUNGGU') {
        menunggu += 1;
      } else if (r.status === 'DIKONFIRMASI') {
        aktif += 1;
      } else {
        arsip += 1;
      }
    }
    return { menunggu, aktif, arsip };
  }, [daftarReservasi]);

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
    return daftarReservasi.filter(r => ARCHIVE_STATUSES.includes(r.status));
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
          description="Masuk untuk melihat status reservasi dan kode kedatangan Anda."
          actionLabel="Masuk"
          onAction={onRequestLogin}
        />
      </View>
    );
  }

  const renderConfirmedPass = (item: Reservasi, index: number) => {
    const restoran = snapshot.tables.restoran.find(
      r => r.id === item.restoranId,
    );
    const slot = snapshot.tables.slot.find(s => s.id === item.slotId);

    return (
      <FadeSlideIn
        key={item.id}
        delay={Math.min(200, index * 50)}
        offsetY={12}>
        <TactilePressable
          targetTestID={`riwayat-card-${item.id}`}
          style={styles.passCard}
          scaleTo={0.982}
          onPress={() => onSelectReservasi(item.id)}>
          <View style={styles.passTop}>
            <View style={styles.passEyebrowRow}>
              <View style={styles.passLiveRow}>
                <PulseDot color="#4ADE80" haloColor="#86EFAC" size={6} />
                <Text style={styles.passEyebrow}>DIKONFIRMASI · SIAP CHECK-IN</Text>
              </View>
              <TicketIcon color="#DFC7A0" size={16} />
            </View>

            <Text style={styles.passResto} numberOfLines={1}>
              {restoran?.nama ?? 'Restoran'}
            </Text>

            <View style={styles.passMetaRow}>
              <View style={styles.passMetaChip}>
                <CalendarIcon color="rgba(250,246,240,0.75)" size={11} />
                <Text style={styles.passMetaText}>
                  {slot ? formatTanggalPendekWib(slot.tanggal) : '-'}
                </Text>
              </View>
              <View style={styles.passMetaChip}>
                <ClockIcon color="rgba(250,246,240,0.75)" size={11} />
                <Text style={styles.passMetaText}>
                  {slot ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai) : '-'}
                </Text>
              </View>
              <View style={styles.passMetaChip}>
                <UsersIcon color="rgba(250,246,240,0.75)" size={11} />
                <Text style={styles.passMetaText}>{item.jumlahTamu} tamu</Text>
              </View>
            </View>
          </View>

          <View style={styles.perforationRow}>
            <View style={styles.notchLeft} />
            <View style={styles.dashedLine} />
            <View style={styles.notchRight} />
          </View>

          <View
            style={styles.passBottom}
            testID={`kode-kedatangan-${item.id}`}>
            <View>
              <Text style={styles.passCodeLabel}>KODE KEDATANGAN</Text>
              <Text style={styles.passCodeValue}>{item.kodeReservasi}</Text>
            </View>
            <View style={styles.passDetailAction}>
              <Text style={styles.passDetailText}>Lihat Tiket</Text>
              <ArrowRightIcon color="#DFC7A0" size={14} />
            </View>
          </View>
        </TactilePressable>
      </FadeSlideIn>
    );
  };

  const renderStandardCard = (item: Reservasi, index: number) => {
    const restoran = snapshot.tables.restoran.find(
      r => r.id === item.restoranId,
    );
    const slot = snapshot.tables.slot.find(s => s.id === item.slotId);
    const isWaiting = item.status === 'MENUNGGU';
    const isRejected = item.status === 'DITOLAK';

    return (
      <FadeSlideIn
        key={item.id}
        delay={Math.min(240, 40 + index * 45)}
        offsetY={10}>
        <TactilePressable
          targetTestID={`riwayat-card-${item.id}`}
          style={[styles.card, isWaiting && styles.cardWaiting]}
          scaleTo={0.985}
          onPress={() => onSelectReservasi(item.id)}>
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

          {isWaiting ? (
            <View style={styles.waitingFooter}>
              <View style={styles.waitingInfo}>
                <PulseDot color={COLORS.brass} haloColor={COLORS.brassBorder} size={5} />
                <Text style={styles.waitingHint} numberOfLines={1}>
                  Batas: {formatWaktuWib(item.batasKonfirmasiPada)}
                </Text>
              </View>
              <ArrowRightIcon color={COLORS.warningText} size={13} />
            </View>
          ) : isRejected && item.alasanPenolakan ? (
            <Text style={styles.rejectReason} numberOfLines={2}>
              {item.alasanPenolakan}
            </Text>
          ) : (
            <View style={styles.archiveFooter}>
              <Text style={styles.archiveRef}>Kode: {item.kodeReservasi}</Text>
              <ArrowRightIcon color={COLORS.textMuted} size={13} />
            </View>
          )}
        </TactilePressable>
      </FadeSlideIn>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleSegarkanStatus}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }>
      <FadeSlideIn offsetY={8} duration={240}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>PERJALANAN KULINER</Text>
            <Text style={styles.headline}>Riwayat Reservasi</Text>
          </View>
          <TouchableOpacity
            testID="riwayat-segarkan-btn"
            style={styles.refreshBtn}
            onPress={handleSegarkanStatus}
            disabled={isRefreshing}>
            <RefreshIcon color={COLORS.primary} size={15} />
          </TouchableOpacity>
        </View>

        {daftarReservasi.length > 0 ? (
          <View style={styles.summaryStrip}>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryValue}>{counts.aktif}</Text>
              <Text style={styles.summaryLabel}>AKTIF</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCell}>
              <Text style={styles.summaryValue}>{counts.menunggu}</Text>
              <Text style={styles.summaryLabel}>MENUNGGU</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCell}>
              <Text style={styles.summaryValue}>{counts.arsip}</Text>
              <Text style={styles.summaryLabel}>ARSIP</Text>
            </View>
          </View>
        ) : null}
      </FadeSlideIn>

      <SlidingSegmented
        variant="underline"
        value={statusFilter}
        onChange={setStatusFilter}
        style={styles.filterBar}
        options={[
          { key: 'SEMUA', label: 'Semua' },
          { key: 'DIKONFIRMASI', label: 'Aktif' },
          { key: 'MENUNGGU', label: 'Menunggu' },
          { key: 'SELESAI_LAINNYA', label: 'Arsip' },
        ]}
      />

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
        <EditorialSkeleton rows={2} />
      ) : filteredReservasi.length === 0 ? (
        <EmptyState
          testID="riwayat-empty-state"
          title="Belum ada reservasi"
          description={
            statusFilter === 'SEMUA'
              ? 'Reservasi meja yang Anda ajukan akan muncul di sini.'
              : 'Tidak ada reservasi pada kategori ini.'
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
        <View style={styles.listWrap}>
          {filteredReservasi.map((item, idx) =>
            item.status === 'DIKONFIRMASI'
              ? renderConfirmedPass(item, idx)
              : renderStandardCard(item, idx),
          )}
        </View>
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
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 108,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  eyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.5,
    marginBottom: 3,
  },
  headline: {
    fontSize: 26,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    letterSpacing: -0.2,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW_SM,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: 12,
    marginBottom: 14,
    ...SHADOW_SM,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  summaryLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
    marginTop: 1,
  },
  summaryDivider: {
    width: 1,
    height: 26,
    backgroundColor: COLORS.borderLight,
  },
  filterBar: {
    marginBottom: 16,
  },
  listWrap: {
    gap: 13,
  },
  passCard: {
    backgroundColor: COLORS.inkDeep,
    borderRadius: 20,
    overflow: 'hidden',
    ...SHADOW_MD,
  },
  passTop: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  passEyebrowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  passLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: -3,
  },
  passEyebrow: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: '#DFC7A0',
    letterSpacing: 1.2,
  },
  passResto: {
    fontSize: 19,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
  },
  passMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 9,
  },
  passMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  passMetaText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: 'rgba(250, 246, 240, 0.8)',
    fontVariant: ['tabular-nums'],
  },
  perforationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 18,
    position: 'relative',
  },
  notchLeft: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.bgCanvas,
    marginLeft: -9,
  },
  dashedLine: {
    flex: 1,
    borderBottomWidth: 1.2,
    borderBottomColor: 'rgba(223, 199, 160, 0.32)',
    borderStyle: 'dashed',
    marginHorizontal: 6,
  },
  notchRight: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.bgCanvas,
    marginRight: -9,
  },
  passBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 15,
  },
  passCodeLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: 'rgba(223, 199, 160, 0.78)',
    letterSpacing: 1.2,
  },
  passCodeValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 19,
    color: '#FAF6F0',
    letterSpacing: 2,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  passDetailAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(223, 199, 160, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  passDetailText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: '#DFC7A0',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 15,
    ...SHADOW_SM,
  },
  cardWaiting: {
    borderColor: COLORS.brassBorder,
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
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  cardMeta: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  waitingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  waitingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flex: 1,
    marginLeft: -2,
  },
  waitingHint: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.warningText,
    fontVariant: ['tabular-nums'],
  },
  rejectReason: {
    marginTop: 10,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.errorText,
    backgroundColor: COLORS.errorBg,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    lineHeight: 17,
  },
  archiveFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  archiveRef: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
