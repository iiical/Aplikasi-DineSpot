import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckMarkIcon,
  ChevronLeftIcon,
  ClockIcon,
  PinIcon,
  RefreshIcon,
  TicketIcon,
  UsersIcon,
} from '../../components/Icons';
import {
  EditorialSkeleton,
  FadeSlideIn,
  PulseDot,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import {
  EmptyState,
  FeedbackBanner,
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { StatusReservasi } from '../../data/models';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_MD, SHADOW_SM } from '../../theme/tokens';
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

function getTimelineStage(status: StatusReservasi): number {
  switch (status) {
    case 'MENUNGGU':
      return 1;
    case 'DIKONFIRMASI':
      return 2;
    case 'KUNJUNGAN_TERCATAT':
      return 3;
    default:
      return 0;
  }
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
          <TouchableOpacity
            testID="detail-reservasi-back-btn"
            onPress={onBack}
            style={styles.circleBtn}>
            <ChevronLeftIcon color={COLORS.inkDeep} />
          </TouchableOpacity>
          <View style={styles.topBarCenter}>
            <Text style={styles.topBarEyebrow}>TIKET RESERVASI</Text>
            <Text style={styles.topBarTitle}>Detail Reservasi</Text>
          </View>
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

  const stage = getTimelineStage(reservasi.status);
  const isConfirmed = reservasi.status === 'DIKONFIRMASI';
  const isVisited = reservasi.status === 'KUNJUNGAN_TERCATAT';
  const isWaiting = reservasi.status === 'MENUNGGU';
  const isDarkHeader = isConfirmed || isVisited;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          testID="detail-reservasi-back-btn"
          onPress={onBack}
          style={styles.circleBtn}>
          <ChevronLeftIcon color={COLORS.inkDeep} />
        </TouchableOpacity>
        <View style={styles.topBarCenter}>
          <Text style={styles.topBarEyebrow}>TIKET RESERVASI</Text>
          <Text style={styles.topBarTitle}>Detail Reservasi</Text>
        </View>
        <TouchableOpacity
          testID="detail-segarkan-btn"
          onPress={handleSegarkanStatus}
          style={styles.circleBtn}
          disabled={isRefreshing}>
          <RefreshIcon color={COLORS.inkDeep} size={15} />
        </TouchableOpacity>
      </View>

      {isRefreshing ? (
        <View style={styles.loadingPad}>
          <EditorialSkeleton rows={2} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}
          {infoMsg ? <FeedbackBanner type="success" message={infoMsg} /> : null}

          <FadeSlideIn offsetY={12} duration={300}>
            <View style={styles.passShell}>
              {/* Header Pass */}
              <View
                style={[
                  styles.passHeader,
                  isDarkHeader ? styles.passHeaderDark : styles.passHeaderLight,
                ]}>
                <View style={styles.passHeaderTop}>
                  <View style={styles.passBrandWrap}>
                    <TicketIcon
                      color={isDarkHeader ? '#DFC7A0' : COLORS.primary}
                      size={14}
                    />
                    <Text
                      style={[
                        styles.passBrandLabel,
                        isDarkHeader && styles.passBrandLabelDark,
                      ]}>
                      DINESPOT PASS · SURAKARTA
                    </Text>
                  </View>
                  <StatusBadge status={reservasi.status} />
                </View>

                <Text
                  style={[
                    styles.restoTitle,
                    isDarkHeader && styles.restoTitleDark,
                  ]}>
                  {restoran?.nama ?? '-'}
                </Text>

                {slot ? (
                  <Text
                    style={[
                      styles.passHeaderSub,
                      isDarkHeader && styles.passHeaderSubDark,
                    ]}>
                    {formatTanggalWib(slot.tanggal)} ·{' '}
                    {formatJamSlotWib(slot.jamMulai, slot.jamSelesai)}
                  </Text>
                ) : null}
              </View>

              {/* Area Status / Kode Kedatangan */}
              <View style={styles.statusBody}>
                {isConfirmed ? (
                  <View
                    style={styles.arrivalCard}
                    testID="detail-kode-kedatangan-card">
                    <View style={styles.arrivalTopRow}>
                      <PulseDot
                        color={COLORS.successText}
                        haloColor={COLORS.successBorder}
                        size={6}
                      />
                      <Text style={styles.arrivalTitle}>KODE KEDATANGAN</Text>
                    </View>
                    <Text
                      style={styles.arrivalCode}
                      testID="detail-kode-kedatangan-value">
                      {reservasi.kodeReservasi}
                    </Text>
                    {meja ? (
                      <View style={styles.tableBadge}>
                        <Text style={styles.arrivalTable}>
                          Meja {meja.kodeMeja} · {meja.area} ({meja.kapasitas}{' '}
                          tamu)
                        </Text>
                      </View>
                    ) : null}
                    <Text style={styles.arrivalHint}>
                      Tunjukkan kode ini kepada resepsionis saat tiba.
                    </Text>
                  </View>
                ) : isVisited ? (
                  <View style={styles.checkedInCard}>
                    <View style={styles.checkedInIcon}>
                      <CheckMarkIcon color={COLORS.infoText} size={14} />
                    </View>
                    <View style={styles.checkedInTextWrap}>
                      <Text style={styles.checkedInTitle}>
                        Check-in Tercatat · {reservasi.kodeReservasi}
                      </Text>
                      <Text style={styles.checkedInSub}>
                        Terima kasih telah berkunjung melalui DineSpot.
                      </Text>
                    </View>
                  </View>
                ) : isWaiting ? (
                  <View
                    style={styles.waitingCard}
                    testID="detail-menunggu-info">
                    <View style={styles.waitingTop}>
                      <PulseDot
                        color={COLORS.brass}
                        haloColor={COLORS.brassBorder}
                        size={6}
                      />
                      <Text style={styles.waitingLabel}>
                        MENUNGGU PERSETUJUAN RESTORAN
                      </Text>
                    </View>
                    <Text style={styles.waitingText}>
                      Kode kedatangan muncul setelah dikonfirmasi restoran. Batas
                      konfirmasi hingga{' '}
                      {formatWaktuWib(reservasi.batasKonfirmasiPada)}.
                    </Text>
                  </View>
                ) : reservasi.status === 'DITOLAK' ? (
                  <View style={styles.rejectedCard}>
                    <Text style={styles.rejectedLabel}>ALASAN PENOLAKAN</Text>
                    <Text style={styles.rejectedReason}>
                      {reservasi.alasanPenolakan ??
                        'Pengajuan ditolak restoran.'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.expiredCard}>
                    <Text style={styles.expiredLabel}>STATUS KEDALUWARSA</Text>
                    <Text style={styles.expiredText}>
                      Melewati batas konfirmasi atau jam mulai slot.
                    </Text>
                  </View>
                )}

                {stage > 0 ? (
                  <View style={styles.timelineRow}>
                    {[
                      { step: 1, label: 'Diajukan' },
                      { step: 2, label: 'Dikonfirmasi' },
                      { step: 3, label: 'Check-in' },
                    ].map((node, idx) => {
                      const done = stage >= node.step;
                      const current = stage === node.step;
                      return (
                        <React.Fragment key={node.step}>
                          <View style={styles.timelineNode}>
                            <View
                              style={[
                                styles.timelineDot,
                                done && styles.timelineDotDone,
                                current && styles.timelineDotCurrent,
                              ]}>
                              {done ? (
                                <CheckMarkIcon color="#FAF6F0" size={9} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.timelineLabel,
                                done && styles.timelineLabelDone,
                              ]}>
                              {node.label}
                            </Text>
                          </View>
                          {idx < 2 ? (
                            <View
                              style={[
                                styles.timelineLine,
                                stage > node.step && styles.timelineLineDone,
                              ]}
                            />
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </View>
                ) : null}
              </View>

              {/* Perforasi Tiket */}
              <View style={styles.perforationRow}>
                <View style={styles.notchLeft} />
                <View style={styles.dashedLine} />
                <View style={styles.notchRight} />
              </View>

              {/* Rincian Data */}
              <View style={styles.detailsBody}>
                <View style={styles.detailRow}>
                  <View style={styles.detailIconBox}>
                    <CalendarIcon color={COLORS.primary} size={13} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.label}>TANGGAL</Text>
                    <Text style={styles.value}>
                      {slot ? formatTanggalWib(slot.tanggal) : '-'}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailRow}>
                  <View style={styles.detailIconBox}>
                    <ClockIcon color={COLORS.primary} size={13} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.label}>WAKTU</Text>
                    <Text style={styles.value}>
                      {slot
                        ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai)
                        : '-'}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailRow}>
                  <View style={styles.detailIconBox}>
                    <UsersIcon color={COLORS.primary} size={13} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.label}>JUMLAH TAMU</Text>
                    <Text style={styles.value}>
                      {reservasi.jumlahTamu} orang
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.detailRow,
                    !reservasi.catatan && styles.lastRow,
                  ]}>
                  <View style={styles.detailIconBox}>
                    <PinIcon color={COLORS.primary} size={13} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.label}>ALAMAT RESTORAN</Text>
                    <Text style={styles.value}>
                      {restoran
                        ? `${restoran.alamat}, ${restoran.kecamatan}`
                        : '-'}
                    </Text>
                  </View>
                </View>

                {reservasi.catatan ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.label}>CATATAN TAMU</Text>
                    <Text style={styles.noteValue}>{reservasi.catatan}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </FadeSlideIn>

          {onViewAllRiwayat ? (
            <FadeSlideIn delay={110} offsetY={10}>
              <TactilePressable
                style={styles.secondaryBtn}
                scaleTo={0.98}
                onPress={onViewAllRiwayat}>
                <Text style={styles.secondaryBtnText}>Lihat Semua Riwayat</Text>
                <ArrowRightIcon color={COLORS.primary} size={15} />
              </TactilePressable>
            </FadeSlideIn>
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
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarCenter: {
    flex: 1,
    alignItems: 'center',
  },
  topBarEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 1.4,
  },
  topBarTitle: {
    fontSize: 16,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    marginTop: 1,
  },
  placeholderRight: {
    width: 38,
  },
  loadingPad: {
    padding: 18,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 32,
  },
  passShell: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    marginBottom: 16,
    ...SHADOW_MD,
  },
  passHeader: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
  },
  passHeaderDark: {
    backgroundColor: COLORS.inkDeep,
  },
  passHeaderLight: {
    backgroundColor: COLORS.surfaceSoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  passHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  passBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  passBrandLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: COLORS.primary,
    letterSpacing: 1.3,
  },
  passBrandLabelDark: {
    color: '#DFC7A0',
  },
  restoTitle: {
    fontSize: 22,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    lineHeight: 28,
  },
  restoTitleDark: {
    color: '#FAF6F0',
  },
  passHeaderSub: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  passHeaderSubDark: {
    color: 'rgba(250, 246, 240, 0.78)',
  },
  statusBody: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  arrivalCard: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  arrivalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: -4,
  },
  arrivalTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 10.5,
    color: COLORS.successText,
    letterSpacing: 1.5,
  },
  arrivalCode: {
    fontFamily: FONTS.extraBold,
    fontSize: 31,
    color: COLORS.successText,
    letterSpacing: 3,
    marginTop: 5,
    fontVariant: ['tabular-nums'],
  },
  tableBadge: {
    marginTop: 9,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  arrivalTable: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.successText,
  },
  arrivalHint: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.successText,
    opacity: 0.85,
    marginTop: 8,
    textAlign: 'center',
  },
  checkedInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    borderRadius: 14,
    padding: 14,
  },
  checkedInIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedInTextWrap: {
    flex: 1,
  },
  checkedInTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.infoText,
    fontVariant: ['tabular-nums'],
  },
  checkedInSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.infoText,
    opacity: 0.82,
    marginTop: 2,
  },
  waitingCard: {
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 14,
    padding: 14,
  },
  waitingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: -3,
    marginBottom: 4,
  },
  waitingLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: COLORS.warningText,
    letterSpacing: 1.2,
  },
  waitingText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.warningText,
    lineHeight: 18,
  },
  rejectedCard: {
    backgroundColor: COLORS.errorBg,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    borderRadius: 14,
    padding: 14,
  },
  rejectedLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: COLORS.errorText,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  rejectedReason: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.errorText,
    lineHeight: 18,
  },
  expiredCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 14,
  },
  expiredLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: COLORS.textSecondary,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  expiredText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingHorizontal: 6,
  },
  timelineNode: {
    alignItems: 'center',
    gap: 5,
  },
  timelineDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotDone: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  timelineDotCurrent: {
    backgroundColor: COLORS.inkDeep,
    borderColor: COLORS.inkDeep,
  },
  timelineLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  timelineLabelDone: {
    color: COLORS.inkDeep,
    fontFamily: FONTS.bold,
  },
  timelineLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: COLORS.border,
    marginHorizontal: 6,
    marginBottom: 16,
  },
  timelineLineDone: {
    backgroundColor: COLORS.primary,
  },
  perforationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 22,
    marginTop: 10,
  },
  notchLeft: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.bgCanvas,
    marginLeft: -11,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  dashedLine: {
    flex: 1,
    borderBottomWidth: 1.2,
    borderBottomColor: COLORS.border,
    borderStyle: 'dashed',
    marginHorizontal: 6,
  },
  notchRight: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.bgCanvas,
    marginRight: -11,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  detailsBody: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 18,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 12,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  detailIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextWrap: {
    flex: 1,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
  },
  value: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.inkDeep,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  noteBox: {
    marginTop: 12,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  noteValue: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 19,
    marginTop: 3,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    ...SHADOW_SM,
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.primary,
  },
});
