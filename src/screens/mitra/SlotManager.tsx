import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { FONTS } from '../../theme/tokens';
import { formatWibDate } from '../../core/time';
import { InfoKetersediaanSlot } from '../../data/models';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
  isSlotMasaDepan,
} from '../../utils/formatters';
import { Field, FormSheet } from './MitraFormSheet';

type FilterKey = 'MENDATANG' | 'SEMUA' | string;

interface SlotManagerProps {
  restoranId: string;
}

export function SlotManager({
  restoranId,
}: SlotManagerProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [filter, setFilter] = useState<FilterKey>('MENDATANG');
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [tanggal, setTanggal] = useState('');
  const [jamMulai, setJamMulai] = useState('18:00');
  const [jamSelesai, setJamSelesai] = useState('20:00');
  const [batasText, setBatasText] = useState('60');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const restoran = useMemo(() => {
    return repo.getRestoranById(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const semuaSlot = useMemo(() => {
    return repo.getSlotByRestoran(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const reservasiAktifPerSlot = useMemo(() => {
    const hitung: Record<string, number> = {};
    for (const r of snapshot.tables.reservasi) {
      if (
        r.restoranId === restoranId &&
        (r.status === 'MENUNGGU' || r.status === 'DIKONFIRMASI')
      ) {
        hitung[r.slotId] = (hitung[r.slotId] ?? 0) + 1;
      }
    }
    return hitung;
  }, [snapshot.tables.reservasi, restoranId]);

  const daftarTanggal = useMemo(() => {
    return Array.from(new Set(semuaSlot.map(s => s.slot.tanggal))).sort();
  }, [semuaSlot]);

  const slotTampil = useMemo(() => {
    const nowMs = Date.now();
    if (filter === 'SEMUA') {
      return semuaSlot;
    }
    if (filter === 'MENDATANG') {
      return semuaSlot.filter(s =>
        isSlotMasaDepan(s.slot.tanggal, s.slot.jamMulai, nowMs),
      );
    }
    return semuaSlot.filter(s => s.slot.tanggal === filter);
  }, [semuaSlot, filter]);

  const openTambah = () => {
    setTanggal(formatWibDate(new Date(), 1));
    setJamMulai('18:00');
    setJamSelesai('20:00');
    setBatasText('60');
    setFormError(null);
    setSheetVisible(true);
  };

  const handleSimpan = async () => {
    setFormError(null);
    const batas = batasText.trim();
    if (!/^\d+$/.test(batas)) {
      setFormError('Batas konfirmasi harus berupa angka menit, contoh: 60.');
      return;
    }

    setIsSaving(true);
    try {
      const hasil = await repo.tambahSlot({
        restoranId,
        tanggal: tanggal.trim(),
        jamMulai: jamMulai.trim(),
        jamSelesai: jamSelesai.trim(),
        batasKonfirmasiMenit: Number(batas),
      });
      setErrorMsg(null);
      setInfoMsg(
        `Slot ${formatTanggalWib(hasil.tanggal)}, ${formatJamSlotWib(
          hasil.jamMulai,
          hasil.jamSelesai,
        )} berhasil dibuat dan langsung dibuka.`,
      );
      setFilter('MENDATANG');
      setSheetVisible(false);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (info: InfoKetersediaanSlot) => {
    setErrorMsg(null);
    setInfoMsg(null);

    const akan = info.slot.statusSlot === 'BUKA' ? 'TUTUP' : 'BUKA';
    const jumlahAktif = reservasiAktifPerSlot[info.slot.id] ?? 0;

    if (akan === 'TUTUP' && jumlahAktif > 0) {
      setErrorMsg(
        `Slot ini masih punya ${jumlahAktif} reservasi aktif (menunggu/dikonfirmasi). Tolak atau selesaikan reservasi tersebut sebelum menutup slot.`,
      );
      return;
    }

    setBusySlotId(info.slot.id);
    try {
      await repo.ubahStatusSlot(info.slot.id, akan);
      setInfoMsg(
        akan === 'TUTUP'
          ? 'Slot ditutup. Pelanggan tidak dapat memesan di slot ini.'
          : 'Slot dibuka kembali untuk reservasi.',
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusySlotId(null);
    }
  };

  const renderSlot = (info: InfoKetersediaanSlot) => {
    const { slot } = info;
    const lewat = !isSlotMasaDepan(slot.tanggal, slot.jamMulai);
    const buka = slot.statusSlot === 'BUKA';
    const jumlahAktif = reservasiAktifPerSlot[slot.id] ?? 0;
    const busy = busySlotId === slot.id;

    let badgeLabel = buka ? 'Buka' : 'Tutup';
    let badgeStyle = buka ? styles.badgeOpen : styles.badgeClosed;
    let badgeTextStyle = buka ? styles.badgeOpenText : styles.badgeClosedText;
    if (lewat) {
      badgeLabel = 'Sudah lewat';
      badgeStyle = styles.badgePast;
      badgeTextStyle = styles.badgePastText;
    }

    return (
      <View
        key={slot.id}
        testID={`slot-card-${slot.id}`}
        style={[styles.card, lewat && styles.cardPast]}>
        <View style={styles.cardTop}>
          <View style={styles.cardTimeWrap}>
            <Text style={styles.cardDate}>{formatTanggalWib(slot.tanggal)}</Text>
            <Text style={styles.cardTime}>
              {formatJamSlotWib(slot.jamMulai, slot.jamSelesai)}
            </Text>
          </View>
          <View style={[styles.badge, badgeStyle]}>
            <Text style={[styles.badgeText, badgeTextStyle]}>{badgeLabel}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>
              {info.mejaTersedia}/{info.totalMejaAktif}
            </Text>
            <Text style={styles.metaLabel}>Meja kosong</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>{jumlahAktif}</Text>
            <Text style={styles.metaLabel}>Reservasi aktif</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>{slot.batasKonfirmasiMenit}m</Text>
            <Text style={styles.metaLabel}>Batas konfirmasi</Text>
          </View>
        </View>

        {!lewat ? (
          <TouchableOpacity
            testID={`slot-toggle-${slot.id}`}
            style={[
              styles.toggleBtn,
              buka ? styles.toggleBtnClose : styles.toggleBtnOpen,
            ]}
            onPress={() => handleToggleStatus(info)}
            disabled={busy}>
            {busy ? (
              <ActivityIndicator
                size="small"
                color={buka ? '#991B1B' : '#166534'}
              />
            ) : (
              <Text
                style={[
                  styles.toggleBtnText,
                  buka ? styles.toggleTextClose : styles.toggleTextOpen,
                ]}>
                {buka ? 'Tutup Slot' : 'Buka Slot'}
              </Text>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const filterOptions: { key: FilterKey; label: string }[] = [
    { key: 'MENDATANG', label: 'Mendatang' },
    { key: 'SEMUA', label: 'Semua' },
    ...daftarTanggal.map(t => ({ key: t, label: formatTanggalWib(t) })),
  ];

  const pilihanTanggalCepat = [
    { label: 'Hari ini', value: formatWibDate(new Date(), 0) },
    { label: 'Besok', value: formatWibDate(new Date(), 1) },
    { label: 'Lusa', value: formatWibDate(new Date(), 2) },
  ];

  return (
    <View>
      <TouchableOpacity
        testID="slot-tambah-btn"
        style={styles.addBtn}
        onPress={openTambah}>
        <Text style={styles.addBtnText}>+ Tambah Slot</Text>
      </TouchableOpacity>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {filterOptions.map(opt => {
          const active = opt.key === filter;
          return (
            <TouchableOpacity
              key={opt.key}
              testID={`slot-filter-${opt.key}`}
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
        <FeedbackBanner testID="slot-error" type="error" message={errorMsg} />
      ) : null}
      {infoMsg ? (
        <FeedbackBanner testID="slot-info" type="success" message={infoMsg} />
      ) : null}

      {slotTampil.length === 0 ? (
        <EmptyState
          testID="slot-empty-state"
          title="Belum ada slot"
          description={
            filter === 'MENDATANG'
              ? 'Belum ada slot mendatang. Buat slot agar pelanggan bisa memesan meja.'
              : 'Tidak ada slot pada filter ini.'
          }
          actionLabel="Tambah Slot"
          onAction={openTambah}
        />
      ) : (
        slotTampil.map(renderSlot)
      )}

      <FormSheet
        testID="slot-form-sheet"
        visible={sheetVisible}
        title="Tambah Slot Baru"
        onClose={() => setSheetVisible(false)}>
        {formError ? (
          <FeedbackBanner
            testID="slot-form-error"
            type="error"
            message={formError}
          />
        ) : null}

        <Field
          testID="slot-tanggal-input"
          label="Tanggal (WIB)"
          value={tanggal}
          onChangeText={setTanggal}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <View style={styles.quickRow}>
          {pilihanTanggalCepat.map(item => (
            <TouchableOpacity
              key={item.label}
              testID={`slot-tanggal-cepat-${item.label}`}
              style={[
                styles.quickChip,
                tanggal === item.value && styles.quickChipActive,
              ]}
              onPress={() => setTanggal(item.value)}>
              <Text
                style={[
                  styles.quickChipText,
                  tanggal === item.value && styles.quickChipTextActive,
                ]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.timeRow}>
          <View style={styles.timeCol}>
            <Field
              testID="slot-mulai-input"
              label="Jam mulai"
              value={jamMulai}
              onChangeText={setJamMulai}
              placeholder="HH:mm"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />
          </View>
          <View style={styles.timeCol}>
            <Field
              testID="slot-selesai-input"
              label="Jam selesai"
              value={jamSelesai}
              onChangeText={setJamSelesai}
              placeholder="HH:mm"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />
          </View>
        </View>
        {restoran ? (
          <Text style={styles.openHours}>
            Jam operasional {restoran.nama}: {restoran.jamBuka} -{' '}
            {restoran.jamTutup} WIB. Slot tidak boleh bertabrakan dengan slot
            lain.
          </Text>
        ) : null}

        <Field
          testID="slot-batas-input"
          label="Batas konfirmasi (menit)"
          value={batasText}
          onChangeText={setBatasText}
          keyboardType="number-pad"
          maxLength={3}
          hint="Reservasi yang belum Anda konfirmasi sampai batas ini otomatis menjadi Kedaluwarsa."
        />

        <TouchableOpacity
          testID="slot-simpan-btn"
          style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
          onPress={handleSimpan}
          disabled={isSaving}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Buat Slot</Text>
          )}
        </TouchableOpacity>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.extraBold,
    fontSize: 14,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  filterChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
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
    marginBottom: 10,
  },
  cardPast: {
    backgroundColor: '#FAFAF9',
    opacity: 0.75,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTimeWrap: {
    flex: 1,
  },
  cardDate: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: '#78716C',
  },
  cardTime: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: '#1C1917',
    marginTop: 2,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  badgeOpen: {
    backgroundColor: '#DCFCE7',
    borderColor: '#22C55E',
  },
  badgeOpenText: {
    color: '#166534',
  },
  badgeClosed: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  badgeClosedText: {
    color: '#991B1B',
  },
  badgePast: {
    backgroundColor: '#F3F4F6',
    borderColor: '#9CA3AF',
  },
  badgePastText: {
    color: '#4B5563',
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F4',
  },
  metaItem: {
    flex: 1,
  },
  metaValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: '#1C1917',
  },
  metaLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: '#78716C',
    marginTop: 1,
  },
  toggleBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  toggleBtnClose: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  toggleBtnOpen: {
    borderColor: '#86EFAC',
    backgroundColor: '#ECFDF5',
  },
  toggleBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  toggleTextClose: {
    color: '#991B1B',
  },
  toggleTextOpen: {
    color: '#166534',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: -4,
    marginBottom: 14,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FAF5F0',
  },
  quickChipActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#9A3412',
  },
  quickChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: '#44403C',
  },
  quickChipTextActive: {
    color: '#9A3412',
  },
  timeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeCol: {
    flex: 1,
  },
  openHours: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#78716C',
    lineHeight: 17,
    marginTop: -6,
    marginBottom: 14,
  },
  saveBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 6,
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.extraBold,
    fontSize: 15,
  },
});
