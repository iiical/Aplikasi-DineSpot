import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ClockIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
  UsersIcon,
} from '../../components/Icons';
import {
  EditorialSkeleton,
  FadeSlideIn,
  PopScaleValue,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { InfoKetersediaanSlot } from '../../data/models';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_DOCK, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
  isSlotMasaDepan,
  isSlotTersediaUntukTamu,
} from '../../utils/formatters';
import { resolveRestoranImage } from '../../utils/mediaAssets';
import { parseDateTile } from './pelangganHelpers';

const MAX_CATATAN_LENGTH = 250;
const GUEST_PRESETS = [2, 4, 6, 8];

interface FormReservasiScreenProps {
  restoranId: string;
  onBack: () => void;
  onSuccess: (reservasiId: string) => void;
  onRequestLogin: () => void;
}

export function FormReservasiScreen({
  restoranId,
  onBack,
  onSuccess,
  onRequestLogin,
}: FormReservasiScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [selectedTanggal, setSelectedTanggal] = useState<string>('');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [jumlahTamuText, setJumlahTamuText] = useState<string>('2');
  const [catatan, setCatatan] = useState<string>('');
  const [noteFocused, setNoteFocused] = useState(false);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAlternatives, setShowAlternatives] = useState(false);

  const restoran = useMemo(() => {
    return repo.getRestoranById(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const parsedTamu = useMemo(() => {
    const trimmed = jumlahTamuText.trim();
    if (!/^\d+$/.test(trimmed)) {
      return NaN;
    }
    return Number(trimmed);
  }, [jumlahTamuText]);

  const tamuValid = Number.isInteger(parsedTamu) && parsedTamu >= 1;
  const tamuForFilter = tamuValid ? parsedTamu : 1;

  const allSlots = useMemo(() => {
    return repo.getSlotByRestoran(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const maxKapasitasRestoran = useMemo(() => {
    return repo
      .getMejaByRestoran(restoranId, true)
      .reduce((max, m) => Math.max(max, m.kapasitas), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const futureOpenSlots = useMemo(() => {
    const nowMs = Date.now();
    return allSlots.filter(
      item =>
        item.slot.statusSlot === 'BUKA' &&
        isSlotMasaDepan(item.slot.tanggal, item.slot.jamMulai, nowMs),
    );
  }, [allSlots]);

  const tanggalOptions = useMemo(() => {
    return Array.from(new Set(futureOpenSlots.map(s => s.slot.tanggal))).sort();
  }, [futureOpenSlots]);

  useEffect(() => {
    if (tanggalOptions.length > 0 && !tanggalOptions.includes(selectedTanggal)) {
      setSelectedTanggal(tanggalOptions[0]);
    }
  }, [tanggalOptions, selectedTanggal]);

  const slotsOnSelectedDate = useMemo(() => {
    const nowMs = Date.now();
    return futureOpenSlots.filter(
      item =>
        item.slot.tanggal === selectedTanggal &&
        (isSlotTersediaUntukTamu(item, tamuForFilter, nowMs) ||
          item.slot.id === selectedSlotId),
    );
  }, [futureOpenSlots, selectedTanggal, tamuForFilter, selectedSlotId]);

  const alternativeSlots = useMemo(() => {
    const nowMs = Date.now();
    return futureOpenSlots.filter(
      item =>
        item.slot.id !== selectedSlotId &&
        isSlotTersediaUntukTamu(item, tamuForFilter, nowMs),
    );
  }, [futureOpenSlots, selectedSlotId, tamuForFilter]);

  const selectedSlotInfo: InfoKetersediaanSlot | undefined = useMemo(() => {
    return futureOpenSlots.find(item => item.slot.id === selectedSlotId);
  }, [futureOpenSlots, selectedSlotId]);

  const handleAdjustTamu = (delta: number) => {
    const base = tamuValid ? parsedTamu : 1;
    const next = Math.max(1, base + delta);
    setJumlahTamuText(String(next));
    setErrorMsg(null);
  };

  const handleRefreshSlots = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await repo.hydrateFromAdapter();
      await repo.prosesKedaluwarsa();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSelectAlternative = (item: InfoKetersediaanSlot) => {
    setSelectedTanggal(item.slot.tanggal);
    setSelectedSlotId(item.slot.id);
    setErrorMsg(null);
    setShowAlternatives(false);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setShowAlternatives(false);

    if (!snapshot.sesiAktif) {
      setErrorMsg('Masuk terlebih dahulu untuk mengirim reservasi.');
      onRequestLogin();
      return;
    }

    if (!tamuValid) {
      setErrorMsg('Jumlah tamu minimal 1 orang.');
      return;
    }

    if (catatan.length > MAX_CATATAN_LENGTH) {
      setErrorMsg(
        `Catatan maksimal ${MAX_CATATAN_LENGTH} karakter (${catatan.length}/${MAX_CATATAN_LENGTH}).`,
      );
      return;
    }

    if (!selectedSlotId || !selectedSlotInfo) {
      setErrorMsg('Pilih slot waktu terlebih dahulu.');
      return;
    }

    if (!isSlotTersediaUntukTamu(selectedSlotInfo, parsedTamu)) {
      setErrorMsg(
        `Slot ${formatJamSlotWib(
          selectedSlotInfo.slot.jamMulai,
          selectedSlotInfo.slot.jamSelesai,
        )} penuh untuk ${parsedTamu} tamu. Pilih slot lain di bawah.`,
      );
      setShowAlternatives(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await repo.ajukanReservasi({
        restoranId,
        slotId: selectedSlotId,
        jumlahTamu: parsedTamu,
        catatan: catatan.trim(),
      });
      onSuccess(created.id);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setErrorMsg(msg);
      if (
        msg.toLowerCase().includes('penuh') ||
        msg.toLowerCase().includes('meja') ||
        msg.toLowerCase().includes('slot') ||
        msg.toLowerCase().includes('duplikasi') ||
        msg.toLowerCase().includes('sudah memiliki')
      ) {
        setShowAlternatives(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!restoran) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.circleBtn}>
            <ChevronLeftIcon color={COLORS.inkDeep} />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Reservasi Meja</Text>
          <View style={styles.headerSpacer} />
        </View>
        <EmptyState
          title="Restoran tidak ditemukan"
          actionLabel="Kembali"
          onAction={onBack}
        />
      </View>
    );
  }

  const noteRatio = Math.min(1, catatan.length / MAX_CATATAN_LENGTH);
  const noteOver = catatan.length > MAX_CATATAN_LENGTH;
  const noteNear = !noteOver && catatan.length >= 200;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.circleBtn}>
          <ChevronLeftIcon color={COLORS.inkDeep} />
        </TouchableOpacity>
        <View style={styles.topBarCenter}>
          <Text style={styles.topBarEyebrow}>FORMULIR PEMESANAN</Text>
          <Text style={styles.topBarTitle}>Reservasi Meja</Text>
        </View>
        <TouchableOpacity
          onPress={handleRefreshSlots}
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <FadeSlideIn offsetY={8} duration={240}>
            <View style={styles.restoStrip}>
              <Image
                source={resolveRestoranImage(restoran)}
                style={styles.restoThumb}
                resizeMode="cover"
              />
              <View style={styles.restoStripBody}>
                <Text style={styles.restoCategory}>
                  {restoran.kategori.toUpperCase()}
                </Text>
                <Text style={styles.restoName} numberOfLines={1}>
                  {restoran.nama}
                </Text>
                <Text style={styles.restoSub} numberOfLines={1}>
                  {restoran.kecamatan} · {restoran.jamBuka}–{restoran.jamTutup}{' '}
                  WIB
                </Text>
              </View>
            </View>

            <View style={styles.stepIndicatorRow}>
              <View style={styles.stepItem}>
                <View style={[styles.stepDot, tamuValid && styles.stepDotDone]} />
                <Text
                  style={[styles.stepText, tamuValid && styles.stepTextDone]}>
                  01 Tamu
                </Text>
              </View>
              <View style={styles.stepLine} />
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepDot,
                    Boolean(selectedSlotId) && styles.stepDotDone,
                  ]}
                />
                <Text
                  style={[
                    styles.stepText,
                    Boolean(selectedSlotId) && styles.stepTextDone,
                  ]}>
                  02 Jadwal
                </Text>
              </View>
              <View style={styles.stepLine} />
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepDot,
                    Boolean(catatan.trim()) && styles.stepDotDone,
                  ]}
                />
                <Text
                  style={[
                    styles.stepText,
                    Boolean(catatan.trim()) && styles.stepTextDone,
                  ]}>
                  03 Catatan
                </Text>
              </View>
            </View>
          </FadeSlideIn>

          {!snapshot.sesiAktif ? (
            <FeedbackBanner
              type="warning"
              message="Masuk ke akun Anda untuk mengirim pengajuan reservasi."
              actionLabel="Masuk"
              onAction={onRequestLogin}
            />
          ) : null}

          {errorMsg ? (
            <FeedbackBanner
              testID="form-reservasi-error"
              type="error"
              message={errorMsg}
            />
          ) : null}

          {showAlternatives ? (
            <FadeSlideIn offsetY={8} duration={220}>
              <View
                style={styles.altCard}
                testID="form-reservasi-alternatif-slot">
                <Text style={styles.altEyebrow}>REKOMENDASI TERSEDIA</Text>
                <Text style={styles.altTitle}>
                  Slot Alternatif untuk {tamuForFilter} Tamu
                </Text>
                {alternativeSlots.length === 0 ? (
                  <Text style={styles.altEmpty}>
                    Belum ada slot lain tersedia untuk {tamuForFilter} tamu.
                  </Text>
                ) : (
                  alternativeSlots.slice(0, 6).map(item => (
                    <TouchableOpacity
                      key={item.slot.id}
                      style={styles.altRow}
                      onPress={() => handleSelectAlternative(item)}>
                      <View style={styles.altInfo}>
                        <Text style={styles.altDate}>
                          {formatTanggalPendekWib(item.slot.tanggal)}
                        </Text>
                        <Text style={styles.altTime}>
                          {formatJamSlotWib(
                            item.slot.jamMulai,
                            item.slot.jamSelesai,
                          )}
                        </Text>
                      </View>
                      <View style={styles.altActionPill}>
                        <Text style={styles.altAction}>Pilih</Text>
                        <ArrowRightIcon color={COLORS.primary} size={12} />
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </FadeSlideIn>
          ) : null}

          <FadeSlideIn delay={50} offsetY={10}>
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleRow}>
                  <UsersIcon color={COLORS.primary} size={15} />
                  <Text style={styles.sectionTitle}>Jumlah Tamu</Text>
                </View>
                <Text style={styles.sectionHint}>
                  {maxKapasitasRestoran > 0
                    ? `Maks. ${maxKapasitasRestoran}/meja`
                    : 'Min. 1 orang'}
                </Text>
              </View>

              <View style={styles.guestSurface}>
                <TouchableOpacity
                  testID="tamu-minus-btn"
                  style={styles.stepperBtn}
                  onPress={() => handleAdjustTamu(-1)}>
                  <MinusIcon color={COLORS.inkDeep} size={14} />
                </TouchableOpacity>

                <PopScaleValue
                  triggerKey={jumlahTamuText}
                  style={styles.guestValueBox}>
                  <TextInput
                    testID="tamu-input"
                    style={styles.guestInput}
                    value={jumlahTamuText}
                    onChangeText={text => {
                      setJumlahTamuText(text);
                      setErrorMsg(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                  <Text style={styles.guestUnit}>orang</Text>
                </PopScaleValue>

                <TouchableOpacity
                  testID="tamu-plus-btn"
                  style={[styles.stepperBtn, styles.stepperBtnPrimary]}
                  onPress={() => handleAdjustTamu(1)}>
                  <PlusIcon color="#FAF6F0" size={14} />
                </TouchableOpacity>
              </View>

              <View style={styles.presetRow}>
                {GUEST_PRESETS.filter(
                  n => maxKapasitasRestoran === 0 || n <= maxKapasitasRestoran,
                ).map(preset => {
                  const active = parsedTamu === preset;
                  return (
                    <TouchableOpacity
                      key={preset}
                      style={[
                        styles.presetChip,
                        active && styles.presetChipActive,
                      ]}
                      onPress={() => {
                        setJumlahTamuText(String(preset));
                        setErrorMsg(null);
                      }}>
                      <Text
                        style={[
                          styles.presetText,
                          active && styles.presetTextActive,
                        ]}>
                        {preset} tamu
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {!tamuValid ? (
                <Text style={styles.inlineWarning}>Minimal 1 orang.</Text>
              ) : null}
            </View>
          </FadeSlideIn>

          <FadeSlideIn delay={90} offsetY={10}>
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleRow}>
                  <CalendarIcon color={COLORS.primary} size={15} />
                  <Text style={styles.sectionTitle}>Tanggal Kunjungan</Text>
                </View>
                <Text style={styles.sectionHint}>WIB</Text>
              </View>

              {tanggalOptions.length === 0 ? (
                <Text style={styles.emptyHint}>
                  Belum ada tanggal tersedia untuk restoran ini.
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.dateRow}>
                  {tanggalOptions.map(tgl => {
                    const active = tgl === selectedTanggal;
                    const parsed = parseDateTile(tgl);
                    return (
                      <TouchableOpacity
                        key={tgl}
                        testID={`date-chip-${tgl}`}
                        style={[
                          styles.dateTile,
                          active && styles.dateTileActive,
                        ]}
                        onPress={() => {
                          setSelectedTanggal(tgl);
                          if (
                            selectedSlotInfo &&
                            selectedSlotInfo.slot.tanggal !== tgl
                          ) {
                            setSelectedSlotId('');
                          }
                          setErrorMsg(null);
                          setShowAlternatives(false);
                        }}>
                        <Text
                          style={[
                            styles.dateDay,
                            active && styles.dateDayActive,
                          ]}>
                          {parsed.hari}
                        </Text>
                        <Text
                          style={[
                            styles.dateNum,
                            active && styles.dateNumActive,
                          ]}>
                          {parsed.angka}
                        </Text>
                        <Text
                          style={[
                            styles.dateMonth,
                            active && styles.dateMonthActive,
                          ]}>
                          {parsed.bulan}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </FadeSlideIn>

          <FadeSlideIn delay={130} offsetY={10}>
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleRow}>
                  <ClockIcon color={COLORS.primary} size={15} />
                  <Text style={styles.sectionTitle}>Slot Waktu</Text>
                </View>
                <Text style={styles.sectionHint}>Waktu Indonesia Barat</Text>
              </View>

              {slotsOnSelectedDate.length === 0 ? (
                <View style={styles.emptySlotBox}>
                  <Text style={styles.emptyHint}>
                    Slot kosong untuk {tamuForFilter} tamu di tanggal ini.
                  </Text>
                  {alternativeSlots.length > 0 ? (
                    <TouchableOpacity
                      style={styles.showAltBtn}
                      onPress={() => setShowAlternatives(true)}>
                      <Text style={styles.showAltText}>
                        Lihat Tanggal Lain ({alternativeSlots.length})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <View style={styles.slotGrid}>
                  {slotsOnSelectedDate.map(item => {
                    const active = item.slot.id === selectedSlotId;
                    const availableForGuest = isSlotTersediaUntukTamu(
                      item,
                      tamuForFilter,
                    );
                    return (
                      <TouchableOpacity
                        key={item.slot.id}
                        testID={`slot-option-${item.slot.id}`}
                        style={[
                          styles.slotCard,
                          active && styles.slotCardActive,
                          !availableForGuest && styles.slotCardFull,
                        ]}
                        onPress={() => {
                          setSelectedSlotId(item.slot.id);
                          setErrorMsg(null);
                          setShowAlternatives(false);
                        }}>
                        <View style={styles.slotTopLine}>
                          <Text
                            style={[
                              styles.slotTime,
                              active && styles.slotTimeActive,
                              !availableForGuest && styles.slotTimeFull,
                            ]}>
                            {item.slot.jamMulai}–{item.slot.jamSelesai}
                          </Text>
                        </View>
                        <View style={styles.slotBottomRow}>
                          <Text
                            style={[
                              styles.slotZone,
                              active && styles.slotZoneActive,
                            ]}>
                            WIB
                          </Text>
                          <View style={styles.slotAvailWrap}>
                            <View
                              style={[
                                styles.slotDot,
                                {
                                  backgroundColor: availableForGuest
                                    ? COLORS.successText
                                    : COLORS.errorText,
                                },
                              ]}
                            />
                            <Text
                              style={[
                                styles.slotAvailText,
                                availableForGuest
                                  ? styles.slotAvailTextOk
                                  : styles.slotAvailTextFull,
                              ]}>
                              {availableForGuest
                                ? `${item.mejaTersedia} meja`
                                : 'Penuh'}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {selectedSlotInfo ? (
                <View style={styles.deadlineCallout}>
                  <ClockIcon color={COLORS.warningText} size={13} />
                  <Text style={styles.deadlineText}>
                    Restoran mengonfirmasi dalam{' '}
                    <Text style={styles.deadlineBold}>
                      {selectedSlotInfo.slot.batasKonfirmasiMenit} menit
                    </Text>{' '}
                    sebelum otomatis kedaluwarsa.
                  </Text>
                </View>
              ) : null}
            </View>
          </FadeSlideIn>

          <FadeSlideIn delay={165} offsetY={10}>
            <View style={[styles.sectionBlock, styles.lastSection]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Catatan untuk Restoran</Text>
                <Text
                  style={[
                    styles.charCount,
                    noteNear && styles.charCountNear,
                    noteOver && styles.charCountError,
                  ]}>
                  {catatan.length}/{MAX_CATATAN_LENGTH}
                </Text>
              </View>

              <TextInput
                testID="catatan-input"
                style={[
                  styles.noteInput,
                  noteFocused && styles.noteInputFocused,
                  noteOver && styles.noteInputError,
                ]}
                value={catatan}
                onFocus={() => setNoteFocused(true)}
                onBlur={() => setNoteFocused(false)}
                onChangeText={text => {
                  setCatatan(text);
                  setErrorMsg(null);
                }}
                placeholder="Mis. meja dekat jendela, kursi bayi, atau perayaan ulang tahun"
                placeholderTextColor={COLORS.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              <View style={styles.charBarTrack}>
                <View
                  style={[
                    styles.charBarFill,
                    {
                      width: `${Math.round(noteRatio * 100)}%`,
                      backgroundColor: noteOver
                        ? COLORS.errorText
                        : noteNear
                        ? COLORS.brass
                        : COLORS.primary,
                    },
                  ]}
                />
              </View>
              {noteOver ? (
                <Text style={styles.inlineWarning}>
                  Maksimal {MAX_CATATAN_LENGTH} karakter.
                </Text>
              ) : null}
            </View>
          </FadeSlideIn>
        </ScrollView>
      )}

      <View style={styles.footerDock}>
        <View style={styles.footerSummary}>
          <Text style={styles.footerSummaryLabel}>RINGKASAN</Text>
          <Text style={styles.footerSummaryMain} numberOfLines={1}>
            {tamuValid ? `${parsedTamu} tamu` : 'Isi tamu'}
            {selectedSlotInfo
              ? ` · ${formatTanggalPendekWib(selectedSlotInfo.slot.tanggal)}`
              : ''}
          </Text>
          <Text style={styles.footerSummarySub} numberOfLines={1}>
            {selectedSlotInfo
              ? `${selectedSlotInfo.slot.jamMulai} WIB`
              : 'Belum memilih slot waktu'}
          </Text>
        </View>
        <TactilePressable
          targetTestID="submit-reservasi-btn"
          style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
          scaleTo={0.96}
          onPress={handleSubmit}
          disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color="#FAF6F0" />
          ) : (
            <>
              <Text style={styles.submitBtnText}>Kirim Pengajuan</Text>
              <ArrowRightIcon color="#FAF6F0" size={15} />
            </>
          )}
        </TactilePressable>
      </View>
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
  headerSpacer: {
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
    paddingBottom: 28,
  },
  restoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inkDeep,
    borderRadius: 18,
    padding: 12,
    gap: 12,
    marginBottom: 14,
  },
  restoThumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: COLORS.inkCharcoal,
  },
  restoStripBody: {
    flex: 1,
  },
  restoCategory: {
    fontFamily: FONTS.extraBold,
    fontSize: 9,
    color: '#DFC7A0',
    letterSpacing: 1.3,
  },
  restoName: {
    fontSize: 16.5,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
    marginTop: 1,
  },
  restoSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: 'rgba(250, 246, 240, 0.72)',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    marginBottom: 18,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  stepDotDone: {
    backgroundColor: COLORS.primary,
  },
  stepText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  stepTextDone: {
    color: COLORS.inkDeep,
    fontFamily: FONTS.bold,
  },
  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 8,
  },
  altCard: {
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  altEyebrow: {
    fontFamily: FONTS.extraBold,
    fontSize: 9,
    color: COLORS.warningText,
    letterSpacing: 1.3,
  },
  altTitle: {
    fontSize: 14.5,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    marginTop: 2,
    marginBottom: 8,
  },
  altEmpty: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.warningText,
  },
  altRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 7,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  altInfo: {
    flex: 1,
  },
  altDate: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  altTime: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  altActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  altAction: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.primary,
  },
  sectionBlock: {
    marginBottom: 22,
  },
  lastSection: {
    marginBottom: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  sectionHint: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  guestSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...SHADOW_SM,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnPrimary: {
    backgroundColor: COLORS.inkDeep,
    borderColor: COLORS.inkDeep,
  },
  guestValueBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 5,
  },
  guestInput: {
    minWidth: 42,
    textAlign: 'center',
    fontSize: 28,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  guestUnit: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
  },
  presetChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  presetText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  presetTextActive: {
    color: COLORS.primary,
    fontFamily: FONTS.extraBold,
  },
  inlineWarning: {
    marginTop: 6,
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.errorText,
  },
  dateRow: {
    gap: 9,
    paddingRight: 8,
  },
  dateTile: {
    width: 68,
    paddingVertical: 12,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...SHADOW_SM,
  },
  dateTileActive: {
    backgroundColor: COLORS.inkDeep,
    borderColor: COLORS.inkDeep,
  },
  dateDay: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  dateDayActive: {
    color: '#DFC7A0',
  },
  dateNum: {
    fontSize: 22,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    marginVertical: 2,
    fontVariant: ['tabular-nums'],
  },
  dateNumActive: {
    color: '#FAF6F0',
  },
  dateMonth: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  dateMonthActive: {
    color: 'rgba(250, 246, 240, 0.8)',
  },
  emptySlotBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
  },
  emptyHint: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  showAltBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  showAltText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9,
  },
  slotCard: {
    width: '48.6%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    ...SHADOW_SM,
  },
  slotCardActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
    borderWidth: 1.8,
  },
  slotCardFull: {
    backgroundColor: COLORS.errorBg,
    borderColor: COLORS.errorBorder,
  },
  slotTopLine: {
    marginBottom: 6,
  },
  slotTime: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  slotTimeActive: {
    color: COLORS.primary,
  },
  slotTimeFull: {
    color: COLORS.errorText,
  },
  slotBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotZone: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  slotZoneActive: {
    color: COLORS.primary,
    opacity: 0.75,
  },
  slotAvailWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  slotDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  slotAvailText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  slotAvailTextOk: {
    color: COLORS.successText,
  },
  slotAvailTextFull: {
    color: COLORS.errorText,
  },
  deadlineCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 11,
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  deadlineText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.warningText,
    lineHeight: 16,
  },
  deadlineBold: {
    fontFamily: FONTS.extraBold,
  },
  charCount: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  charCountNear: {
    color: COLORS.brass,
  },
  charCountError: {
    color: COLORS.errorText,
  },
  noteInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 84,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  noteInputFocused: {
    borderColor: COLORS.primary,
  },
  noteInputError: {
    borderColor: COLORS.errorText,
  },
  charBarTrack: {
    height: 3,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 2,
    marginTop: 7,
    overflow: 'hidden',
  },
  charBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  footerDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
    ...SHADOW_DOCK,
  },
  footerSummary: {
    flex: 1,
  },
  footerSummaryLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
  },
  footerSummaryMain: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.inkDeep,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  footerSummarySub: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.primary,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    minWidth: 162,
  },
  submitBtnDisabled: {
    opacity: 0.72,
  },
  submitBtnText: {
    color: '#FAF6F0',
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
  },
});
