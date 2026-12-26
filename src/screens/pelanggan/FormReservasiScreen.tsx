import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeftIcon } from '../../components/Icons';
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { InfoKetersediaanSlot } from '../../data/models';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
  isSlotMasaDepan,
  isSlotTersediaUntukTamu,
} from '../../utils/formatters';

const MAX_CATATAN_LENGTH = 250;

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
          <TouchableOpacity onPress={onBack} style={styles.iconCircleBtn}>
            <ChevronLeftIcon color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Ajukan Reservasi</Text>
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

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.iconCircleBtn}>
          <ChevronLeftIcon color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Ajukan Reservasi</Text>
        <TouchableOpacity
          onPress={handleRefreshSlots}
          style={styles.refreshBtn}
          disabled={isRefreshing}>
          <Text style={styles.refreshText}>Segarkan</Text>
        </TouchableOpacity>
      </View>

      {isRefreshing ? (
        <LoadingState message="Memperbarui slot..." />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.restoSummary}>
            <Text style={styles.restoName}>{restoran.nama}</Text>
            <Text style={styles.restoSub}>
              {restoran.kecamatan} · {restoran.jamBuka}–{restoran.jamTutup} WIB
            </Text>
          </View>

          {!snapshot.sesiAktif ? (
            <FeedbackBanner
              type="warning"
              message="Belum masuk akun."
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
            <View
              style={styles.altCard}
              testID="form-reservasi-alternatif-slot">
              <Text style={styles.altTitle}>
                Slot Alternatif ({tamuForFilter} tamu)
              </Text>
              {alternativeSlots.length === 0 ? (
                <Text style={styles.altEmpty}>
                  Belum ada slot tersedia untuk {tamuForFilter} tamu.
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
                    <Text style={styles.altAction}>Pilih ›</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.guestInlineRow}>
              <View>
                <Text style={styles.sectionLabelInline}>Jumlah Tamu</Text>
                <Text style={styles.sectionHint}>
                  {maxKapasitasRestoran > 0
                    ? `Min. 1 · maks. ${maxKapasitasRestoran} tamu/meja`
                    : 'Min. 1 orang'}
                </Text>
              </View>
              <View style={styles.guestControls}>
                <TouchableOpacity
                  testID="tamu-minus-btn"
                  style={styles.stepperBtn}
                  onPress={() => handleAdjustTamu(-1)}>
                  <Text style={styles.stepperText}>-</Text>
                </TouchableOpacity>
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
                <TouchableOpacity
                  testID="tamu-plus-btn"
                  style={styles.stepperBtn}
                  onPress={() => handleAdjustTamu(1)}>
                  <Text style={styles.stepperText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
            {!tamuValid ? (
              <Text style={styles.inlineWarning}>Minimal 1 orang.</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Tanggal (WIB)</Text>
            {tanggalOptions.length === 0 ? (
              <Text style={styles.emptyHint}>Belum ada tanggal buka.</Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dateRow}>
                {tanggalOptions.map(tgl => {
                  const active = tgl === selectedTanggal;
                  return (
                    <TouchableOpacity
                      key={tgl}
                      testID={`date-chip-${tgl}`}
                      style={[styles.dateChip, active && styles.dateChipActive]}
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
                          styles.dateChipText,
                          active && styles.dateChipTextActive,
                        ]}>
                        {formatTanggalPendekWib(tgl)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            {selectedSlotInfo ? (
              <Text style={styles.slotDeadlineHint}>
                Restoran mengonfirmasi dalam {selectedSlotInfo.slot.batasKonfirmasiMenit} menit sebelum otomatis kedaluwarsa.
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Slot Waktu (WIB)</Text>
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
                      <Text
                        style={[
                          styles.slotTime,
                          active && styles.slotTimeActive,
                        ]}>
                        {item.slot.jamMulai}–{item.slot.jamSelesai}
                      </Text>
                      <View style={styles.slotBottomRow}>
                        <Text style={styles.slotZone}>WIB</Text>
                        <Text
                          style={[
                            styles.slotBadge,
                            availableForGuest
                              ? styles.slotBadgeAvail
                              : styles.slotBadgeFull,
                          ]}>
                          {availableForGuest
                            ? `${item.mejaTersedia} meja`
                            : 'Penuh'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            {selectedSlotInfo ? (
              <Text style={styles.slotDeadlineHint}>
                Restoran mengonfirmasi dalam {selectedSlotInfo.slot.batasKonfirmasiMenit} menit sebelum otomatis kedaluwarsa.
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <View style={styles.noteHeader}>
              <Text style={styles.sectionLabel}>Catatan (Opsional)</Text>
              <Text
                style={[
                  styles.charCount,
                  catatan.length > MAX_CATATAN_LENGTH && styles.charCountError,
                ]}>
                {catatan.length}/{MAX_CATATAN_LENGTH}
              </Text>
            </View>
            <TextInput
              testID="catatan-input"
              style={[
                styles.noteInput,
                catatan.length > MAX_CATATAN_LENGTH && styles.noteInputError,
              ]}
              value={catatan}
              onChangeText={text => {
                setCatatan(text);
                setErrorMsg(null);
              }}
              placeholder="Contoh: Meja dekat jendela"
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
            {catatan.length > MAX_CATATAN_LENGTH ? (
              <Text style={styles.inlineWarning}>
                Maksimal {MAX_CATATAN_LENGTH} karakter.
              </Text>
            ) : null}
          </View>
        </ScrollView>
      )}

      <View style={styles.footerBar}>
        <View style={styles.footerSummary}>
          <Text style={styles.footerSummaryTop}>
            {tamuValid ? `${parsedTamu} tamu` : 'Isi tamu'}
          </Text>
          <Text style={styles.footerSummarySub} numberOfLines={1}>
            {selectedSlotInfo
              ? `${selectedSlotInfo.slot.jamMulai} WIB`
              : 'Pilih slot'}
          </Text>
        </View>
        <TouchableOpacity
          testID="submit-reservasi-btn"
          style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Kirim Pengajuan</Text>
          )}
        </TouchableOpacity>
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
  headerSpacer: {
    width: 56,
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  restoSummary: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  restoName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  restoSub: {
    fontSize: 12,
    color: '#FED7AA',
    marginTop: 2,
  },
  altCard: {
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  altTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.warningText,
    marginBottom: 8,
  },
  altEmpty: {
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
    marginTop: 6,
  },
  altInfo: {
    flex: 1,
  },
  altDate: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  altTime: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  altAction: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    marginBottom: 12,
    ...SHADOW_SM,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  sectionLabelInline: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  guestInlineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  guestControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  guestInput: {
    width: 50,
    height: 36,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  inlineWarning: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.errorText,
  },
  dateRow: {
    gap: 8,
  },
  dateChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dateChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emptySlotBox: {
    paddingVertical: 4,
  },
  emptyHint: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  showAltBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  showAltText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotCard: {
    width: '48.5%',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: COLORS.surfaceSoft,
  },
  slotCardActive: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: COLORS.primaryLight,
  },
  slotCardFull: {
    borderColor: COLORS.errorBorder,
    backgroundColor: COLORS.errorBg,
  },
  slotTime: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  slotTimeActive: {
    color: COLORS.primary,
  },
  slotBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  slotZone: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  slotBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  slotBadgeAvail: {
    backgroundColor: COLORS.successBg,
    color: COLORS.successText,
  },
  slotBadgeFull: {
    backgroundColor: COLORS.errorBg,
    color: COLORS.errorText,
  },
  slotDeadlineHint: {
    marginTop: 10,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 10,
  },
  charCountError: {
    color: COLORS.errorText,
  },
  noteInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 74,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surfaceSoft,
  },
  noteInputError: {
    borderColor: COLORS.errorText,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 14,
  },
  footerSummary: {
    flex: 1,
  },
  footerSummaryTop: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  footerSummarySub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 13,
    alignItems: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
