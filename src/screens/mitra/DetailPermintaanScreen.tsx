import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeftIcon } from '../../components/Icons';
import {
  EmptyState,
  FeedbackBanner,
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { FONTS } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalWib,
} from '../../utils/formatters';
import { formatWaktuWib, pesanErrorKeputusan } from './mitraHelpers';
import { ChipGroup, Field, FormSheet } from './MitraFormSheet';

const ALASAN_CEPAT = [
  { key: 'penuh', label: 'Meja sudah penuh' },
  { key: 'privat', label: 'Ada acara privat' },
  { key: 'tutup', label: 'Restoran tutup' },
];

interface DetailPermintaanScreenProps {
  reservasiId: string;
  restoranId: string;
  onBack: () => void;
}

export function DetailPermintaanScreen({
  reservasiId,
  restoranId,
  onBack,
}: DetailPermintaanScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [busy, setBusy] = useState<'terima' | 'tolak' | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tolakVisible, setTolakVisible] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [alasanError, setAlasanError] = useState<string | null>(null);

  const reservasi = useMemo(() => {
    const found = snapshot.tables.reservasi.find(r => r.id === reservasiId);
    // Mitra hanya boleh membuka permintaan milik restorannya sendiri.
    return found && found.restoranId === restoranId ? found : null;
  }, [snapshot.tables.reservasi, reservasiId, restoranId]);

  const slot = useMemo(
    () =>
      reservasi
        ? snapshot.tables.slot.find(s => s.id === reservasi.slotId) ?? null
        : null,
    [snapshot.tables.slot, reservasi],
  );

  const pelanggan = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    return repo.getAkunPublikById(reservasi.akunId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, snapshot.version]);

  const alokasi = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    return repo.getAlokasiByReservasi(reservasi.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, snapshot.version]);

  const meja = useMemo(
    () =>
      alokasi
        ? snapshot.tables.meja.find(m => m.id === alokasi.mejaId) ?? null
        : null,
    [snapshot.tables.meja, alokasi],
  );

  const ketersediaan = useMemo(() => {
    if (!reservasi || !slot) {
      return null;
    }
    const info = repo
      .getSlotByRestoran(restoranId, slot.tanggal)
      .find(i => i.slot.id === slot.id);
    return info ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, slot, restoranId, snapshot.version]);

  const handleTerima = async () => {
    if (!reservasi) {
      return;
    }
    setBusy('terima');
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const hasil = await repo.konfirmasiReservasi(reservasi.id);
      setInfoMsg(
        `Reservasi dikonfirmasi. Meja ${hasil.meja.kodeMeja} (${hasil.meja.kapasitas} kursi) dialokasikan. Kode kedatangan: ${hasil.reservasi.kodeReservasi}.`,
      );
    } catch (err) {
      setErrorMsg(pesanErrorKeputusan(err));
    } finally {
      setBusy(null);
    }
  };

  const openTolak = () => {
    setAlasan('');
    setAlasanError(null);
    setTolakVisible(true);
  };

  const handleTolak = async () => {
    if (!reservasi) {
      return;
    }
    if (!alasan.trim()) {
      setAlasanError('Alasan penolakan wajib diisi.');
      return;
    }
    setBusy('tolak');
    setAlasanError(null);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await repo.tolakReservasi(reservasi.id, alasan);
      setTolakVisible(false);
      setInfoMsg('Permintaan ditolak. Pelanggan akan melihat alasannya.');
    } catch (err) {
      setAlasanError(extractErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const topBar = (
    <View style={styles.topBar}>
      <TouchableOpacity
        testID="detail-permintaan-back-btn"
        onPress={onBack}
        style={styles.iconCircleBtn}>
        <ChevronLeftIcon color="#1C1917" />
      </TouchableOpacity>
      <Text style={styles.topBarTitle}>Detail Permintaan</Text>
      <View style={styles.topBarSpacer} />
    </View>
  );

  if (!reservasi) {
    return (
      <View style={styles.container}>
        {topBar}
        <EmptyState
          title="Permintaan tidak ditemukan"
          description="Permintaan ini tidak tersedia atau bukan milik restoran Anda."
          actionLabel="Kembali"
          onAction={onBack}
        />
      </View>
    );
  }

  const menunggu = reservasi.status === 'MENUNGGU';
  const mejaHabis = ketersediaan
    ? ketersediaan.kapasitasTerbesarTersedia < reservasi.jumlahTamu
    : false;

  return (
    <View style={styles.container}>
      {topBar}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {errorMsg ? (
          <FeedbackBanner
            testID="permintaan-error"
            type="error"
            message={errorMsg}
          />
        ) : null}
        {infoMsg ? (
          <FeedbackBanner
            testID="permintaan-info"
            type="success"
            message={infoMsg}
          />
        ) : null}

        <View style={styles.card}>
          <View style={styles.statusRow}>
            <View style={styles.flex1}>
              <Text style={styles.nama}>{pelanggan?.nama ?? 'Pelanggan'}</Text>
              <Text style={styles.sub}>
                {pelanggan?.noTelepon || pelanggan?.email || '-'}
              </Text>
            </View>
            <StatusBadge status={reservasi.status} />
          </View>

          <View style={styles.divider} />

          <Baris label="Kode" value={reservasi.kodeReservasi} />
          <Baris
            label="Tanggal"
            value={slot ? formatTanggalWib(slot.tanggal) : '-'}
          />
          <Baris
            label="Slot"
            value={slot ? formatJamSlotWib(slot.jamMulai, slot.jamSelesai) : '-'}
          />
          <Baris label="Tamu" value={`${reservasi.jumlahTamu} orang`} />
          <Baris
            label="Catatan"
            value={reservasi.catatan ? reservasi.catatan : 'Tidak ada catatan'}
          />
          <Baris
            label="Diajukan"
            value={formatWaktuWib(reservasi.dibuatPada)}
            last={!menunggu && !meja && !reservasi.alasanPenolakan}
          />
          {menunggu ? (
            <Baris
              label="Batas"
              value={formatWaktuWib(reservasi.batasKonfirmasiPada)}
              last
            />
          ) : null}
          {meja ? (
            <Baris
              label="Meja"
              value={`${meja.kodeMeja} · ${meja.area} (${meja.kapasitas} kursi)`}
              last
            />
          ) : null}
          {reservasi.alasanPenolakan ? (
            <Baris label="Alasan" value={reservasi.alasanPenolakan} last />
          ) : null}
        </View>

        {menunggu && ketersediaan ? (
          <View
            testID="permintaan-ketersediaan"
            style={[styles.availBox, mejaHabis && styles.availBoxWarn]}>
            <Text style={[styles.availTitle, mejaHabis && styles.availTitleWarn]}>
              {mejaHabis
                ? 'Meja untuk jumlah tamu ini kemungkinan penuh'
                : 'Ketersediaan meja slot ini'}
            </Text>
            <Text style={[styles.availText, mejaHabis && styles.availTitleWarn]}>
              {ketersediaan.mejaTersedia} dari {ketersediaan.totalMejaAktif} meja
              kosong · meja terbesar tersedia{' '}
              {ketersediaan.kapasitasTerbesarTersedia} kursi
            </Text>
          </View>
        ) : null}

        {menunggu ? (
          <View style={styles.actionRow}>
            <TouchableOpacity
              testID="permintaan-tolak-btn"
              style={[styles.tolakBtn, busy !== null && styles.btnDisabled]}
              onPress={openTolak}
              disabled={busy !== null}>
              <Text style={styles.tolakText}>Tolak</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="permintaan-terima-btn"
              style={[styles.terimaBtn, busy !== null && styles.btnDisabled]}
              onPress={handleTerima}
              disabled={busy !== null}>
              {busy === 'terima' ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.terimaText}>Terima</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.finalNote}>
            Keputusan untuk permintaan ini sudah final.
          </Text>
        )}
      </ScrollView>

      <FormSheet
        testID="tolak-form-sheet"
        visible={tolakVisible}
        title="Tolak Permintaan"
        onClose={() => setTolakVisible(false)}>
        {alasanError ? (
          <FeedbackBanner
            testID="tolak-form-error"
            type="error"
            message={alasanError}
          />
        ) : null}

        <Text style={styles.formLabel}>Alasan cepat</Text>
        <ChipGroup
          testIDPrefix="tolak-alasan"
          options={ALASAN_CEPAT}
          value={ALASAN_CEPAT.find(a => a.label === alasan)?.key ?? ''}
          onChange={key =>
            setAlasan(ALASAN_CEPAT.find(a => a.key === key)?.label ?? '')
          }
        />
        <View style={styles.formGap} />
        <Field
          testID="tolak-alasan-input"
          label="Alasan penolakan"
          value={alasan}
          onChangeText={setAlasan}
          placeholder="Tulis alasan untuk pelanggan"
          multiline
          hint="Alasan ini akan terlihat oleh pelanggan."
        />

        <TouchableOpacity
          testID="tolak-konfirmasi-btn"
          style={[styles.konfirmasiTolakBtn, busy === 'tolak' && styles.btnDisabled]}
          onPress={handleTolak}
          disabled={busy === 'tolak'}>
          {busy === 'tolak' ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.terimaText}>Tolak Permintaan</Text>
          )}
        </TouchableOpacity>
      </FormSheet>
    </View>
  );
}

function Baris({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}): React.JSX.Element {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F4EF' },
  flex1: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E7E5E4',
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF5F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: '#1C1917',
  },
  topBarSpacer: { width: 36 },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    padding: 16,
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  nama: { fontSize: 18, fontFamily: FONTS.extraBold, color: '#1C1917' },
  sub: { fontFamily: FONTS.regular, fontSize: 12, color: '#78716C', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#F5F5F4', marginVertical: 14 },
  row: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F4',
    gap: 10,
  },
  rowLast: { borderBottomWidth: 0, paddingBottom: 0 },
  label: { width: 70, fontSize: 12, fontFamily: FONTS.bold, color: '#A8A29E' },
  value: { flex: 1, fontSize: 13, fontFamily: FONTS.semiBold, color: '#1C1917' },
  availBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  availBoxWarn: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  availTitle: { fontSize: 13, fontFamily: FONTS.extraBold, color: '#166534' },
  availTitleWarn: { color: '#B45309' },
  availText: { fontFamily: FONTS.regular, fontSize: 12, color: '#166534', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  tolakBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tolakText: { color: '#991B1B', fontSize: 15, fontFamily: FONTS.extraBold },
  terimaBtn: {
    flex: 1.4,
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  terimaText: { color: '#FFFFFF', fontSize: 15, fontFamily: FONTS.extraBold },
  btnDisabled: { opacity: 0.6 },
  finalNote: {
    textAlign: 'center',
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#78716C',
    marginTop: 4,
  },
  formLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: '#44403C',
    marginBottom: 8,
  },
  formGap: { height: 14 },
  konfirmasiTolakBtn: {
    backgroundColor: '#B91C1C',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 6,
  },
});
