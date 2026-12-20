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
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { InfoKetersediaanSlot } from '../../data/models';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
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
      setErrorMsg(
        'Silakan masuk terlebih dahulu untuk mengajukan reservasi. Isian form Anda tetap tersimpan.',
      );
      return;
    }

    if (!tamuValid) {
      setErrorMsg(
        'Jumlah tamu harus berupa bilangan bulat positif minimal 1 orang.',
      );
      return;
    }

    if (catatan.length > MAX_CATATAN_LENGTH) {
      setErrorMsg(
        `Catatan maksimal ${MAX_CATATAN_LENGTH} karakter (saat ini ${catatan.length} karakter).`,
      );
      return;
    }

    if (!selectedSlotId || !selectedSlotInfo) {
      setErrorMsg('Silakan pilih slot waktu kedatangan terlebih dahulu.');
      return;
    }

    // Cek ketersediaan meja slot sebelum submit agar jika penuh langsung menawarkan slot lain
    // sambil mempertahankan seluruh isian pengguna (tanggal, jumlah tamu, catatan).
    if (!isSlotTersediaUntukTamu(selectedSlotInfo, parsedTamu)) {
      setErrorMsg(
        `Slot ${formatJamSlotWib(
          selectedSlotInfo.slot.jamMulai,
          selectedSlotInfo.slot.jamSelesai,
        )} sudah penuh atau tidak memiliki meja cukup untuk ${parsedTamu} tamu. Pilih slot lain di bawah.`,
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
          <TouchableOpacity onPress={onBack}>
            <Text style={styles.backText}>← Kembali</Text>
          </TouchableOpacity>
        </View>
        <EmptyState
          title="Restoran tidak ditemukan"
          description="Restoran yang ingin Anda reservasi tidak tersedia."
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
        <Text style={styles.topBarTitle}>Form Reservasi</Text>
        <TouchableOpacity
          onPress={handleRefreshSlots}
          style={styles.refreshBtn}
          disabled={isRefreshing}>
          <Text style={styles.refreshText}>Segarkan</Text>
        </TouchableOpacity>
      </View>

      {isRefreshing ? (
        <LoadingState message="Memperbarui ketersediaan slot..." />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.restoSummary}>
            <Text style={styles.restoName}>{restoran.nama}</Text>
            <Text style={styles.restoSub}>
              {restoran.kategori} · Kec. {restoran.kecamatan} · Buka{' '}
              {restoran.jamBuka} - {restoran.jamTutup} WIB
            </Text>
          </View>

          {!snapshot.sesiAktif ? (
            <FeedbackBanner
              type="warning"
              message="Anda belum masuk ke akun pelanggan. Masuk terlebih dahulu agar pengajuan reservasi dapat dikirim."
              actionLabel="Masuk Sekarang"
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
                Rekomendasi Slot Lain yang Tersedia ({tamuForFilter} tamu)
              </Text>
              {alternativeSlots.length === 0 ? (
                <Text style={styles.altEmpty}>
                  Belum ada slot lain yang tersedia untuk {tamuForFilter} tamu.
                  Coba kurangi jumlah tamu atau cek kembali nanti.
                </Text>
              ) : (
                alternativeSlots.slice(0, 6).map(item => (
                  <TouchableOpacity
                    key={item.slot.id}
                    style={styles.altRow}
                    onPress={() => handleSelectAlternative(item)}>
                    <View style={styles.altInfo}>
                      <Text style={styles.altDate}>
                        {formatTanggalWib(item.slot.tanggal)}
                      </Text>
                      <Text style={styles.altTime}>
                        {formatJamSlotWib(
                          item.slot.jamMulai,
                          item.slot.jamSelesai,
                        )}
                      </Text>
                    </View>
                    <Text style={styles.altAction}>Pilih Slot →</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          ) : null}

          {/* Langkah 1: Jumlah Tamu */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>1. Jumlah Tamu</Text>
            <View style={styles.guestRow}>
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
              <Text style={styles.guestUnit}>Orang</Text>
            </View>
            {!tamuValid ? (
              <Text style={styles.inlineWarning}>
                Masukkan jumlah tamu positif (minimal 1 orang).
              </Text>
            ) : null}
          </View>

          {/* Langkah 2: Pilih Tanggal (WIB) */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>2. Pilih Tanggal (WIB)</Text>
            {tanggalOptions.length === 0 ? (
              <Text style={styles.emptyHint}>
                Belum ada tanggal dengan slot buka yang tersedia.
              </Text>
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
                        setErrorMsg(null);
                        setShowAlternatives(false);
                      }}>
                      <Text
                        style={[
                          styles.dateChipText,
                          active && styles.dateChipTextActive,
                        ]}>
                        {formatTanggalWib(tgl)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* Langkah 3: Pilih Slot Waktu (WIB) */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>
              3. Slot Waktu Tersedia (WIB)
            </Text>
            {slotsOnSelectedDate.length === 0 ? (
              <View style={styles.emptySlotBox}>
                <Text style={styles.emptyHint}>
                  Tidak ada slot tersedia pada tanggal ini untuk {tamuForFilter}{' '}
                  tamu.
                </Text>
                {alternativeSlots.length > 0 ? (
                  <TouchableOpacity
                    style={styles.showAltBtn}
                    onPress={() => setShowAlternatives(true)}>
                    <Text style={styles.showAltText}>
                      Lihat Slot di Tanggal Lain ({alternativeSlots.length})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              slotsOnSelectedDate.map(item => {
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
                    <View style={styles.slotHeader}>
                      <Text
                        style={[
                          styles.slotTime,
                          active && styles.slotTimeActive,
                        ]}>
                        {formatJamSlotWib(
                          item.slot.jamMulai,
                          item.slot.jamSelesai,
                        )}
                      </Text>
                      <Text
                        style={[
                          styles.slotBadge,
                          availableForGuest
                            ? styles.slotBadgeAvail
                            : styles.slotBadgeFull,
                        ]}>
                        {availableForGuest
                          ? `${item.mejaTersedia} meja muat`
                          : 'Slot Penuh'}
                      </Text>
                    </View>
                    <Text style={styles.slotMeta}>
                      Kapasitas meja terbesar tersedia:{' '}
                      {item.kapasitasTerbesarTersedia} tamu · Durasi{' '}
                      {item.slot.durasiMenit} menit
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          {/* Langkah 4: Catatan Opsional */}
          <View style={styles.card}>
            <View style={styles.noteHeader}>
              <Text style={styles.sectionLabel}>
                4. Catatan Opsional (Maks. {MAX_CATATAN_LENGTH} karakter)
              </Text>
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
              placeholder="Contoh: Mohon meja dekat jendela atau kursi bayi"
              placeholderTextColor="#A8A29E"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
            {catatan.length > MAX_CATATAN_LENGTH ? (
              <Text style={styles.inlineWarning}>
                Catatan melebihi batas {MAX_CATATAN_LENGTH} karakter.
              </Text>
            ) : null}
          </View>
        </ScrollView>
      )}

      <View style={styles.footerBar}>
        <TouchableOpacity
          testID="submit-reservasi-btn"
          style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Kirim Pengajuan Reservasi</Text>
          )}
        </TouchableOpacity>
      </View>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  restoSummary: {
    backgroundColor: '#7C2D12',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  restoName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  restoSub: {
    fontSize: 12,
    color: '#FFEDD5',
    marginTop: 4,
  },
  altCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  altTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 8,
  },
  altEmpty: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
  },
  altRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 6,
  },
  altInfo: {
    flex: 1,
  },
  altDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#57534E',
  },
  altTime: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1917',
  },
  altAction: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1917',
    marginBottom: 10,
  },
  guestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FAF5F0',
    borderWidth: 1,
    borderColor: '#D6D3D1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#9A3412',
  },
  guestInput: {
    width: 64,
    height: 40,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    backgroundColor: '#FFFFFF',
  },
  guestUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#57534E',
  },
  inlineWarning: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  dateRow: {
    gap: 8,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FAF5F0',
  },
  dateChipActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#44403C',
  },
  dateChipTextActive: {
    color: '#FFFFFF',
  },
  emptySlotBox: {
    paddingVertical: 8,
  },
  emptyHint: {
    fontSize: 13,
    color: '#78716C',
    lineHeight: 18,
  },
  showAltBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FB923C',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  showAltText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A3412',
  },
  slotCard: {
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    backgroundColor: '#FAF5F0',
  },
  slotCardActive: {
    borderColor: '#9A3412',
    borderWidth: 2,
    backgroundColor: '#FFF7ED',
  },
  slotCardFull: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  slotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotTime: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1917',
  },
  slotTimeActive: {
    color: '#9A3412',
  },
  slotBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  slotBadgeAvail: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
  },
  slotBadgeFull: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
  },
  slotMeta: {
    fontSize: 12,
    color: '#57534E',
    marginTop: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78716C',
    marginBottom: 10,
  },
  charCountError: {
    color: '#DC2626',
  },
  noteInput: {
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    padding: 12,
    minHeight: 84,
    fontSize: 14,
    color: '#1C1917',
    backgroundColor: '#FAF5F0',
  },
  noteInputError: {
    borderColor: '#DC2626',
  },
  footerBar: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E7E5E4',
  },
  submitBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
