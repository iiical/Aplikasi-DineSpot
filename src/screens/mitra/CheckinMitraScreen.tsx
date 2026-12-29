import React, { useMemo, useState } from 'react';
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
  StatusBadge,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { FONTS } from '../../theme/tokens';
import { parseWibDateTimeMs } from '../../core/time';
import { Reservasi, Slot } from '../../data/models';
import {
  extractErrorMessage,
  formatJamSlotWib,
  formatTanggalPendekWib,
  formatTanggalWib,
} from '../../utils/formatters';
import { formatWaktuWib } from './mitraHelpers';

type StatusJendela = 'BELUM_MULAI' | 'BERLANGSUNG' | 'SUDAH_SELESAI' | 'TIDAK_ADA';

/**
 * BR05: check-in hanya berlaku dari waktu mulai hingga sebelum waktu selesai slot.
 */
function hitungJendelaSlot(slot: Slot | null, nowMs: number): StatusJendela {
  if (!slot) {
    return 'TIDAK_ADA';
  }
  try {
    const mulai = parseWibDateTimeMs(slot.tanggal, slot.jamMulai);
    const selesai = parseWibDateTimeMs(slot.tanggal, slot.jamSelesai);
    if (nowMs < mulai) {
      return 'BELUM_MULAI';
    }
    if (nowMs >= selesai) {
      return 'SUDAH_SELESAI';
    }
    return 'BERLANGSUNG';
  } catch {
    return 'TIDAK_ADA';
  }
}

interface CheckinMitraScreenProps {
  restoranId: string;
}

/**
 * Tab "Check-in" mitra (F07, BR06, U07):
 * cari kode kedatangan dalam konteks restoran mitra -> periksa detail -> catat kedatangan.
 */
export function CheckinMitraScreen({
  restoranId,
}: CheckinMitraScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [kode, setKode] = useState('');
  const [foundId, setFoundId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selalu baca dari snapshot agar status ikut berubah setelah check-in.
  const reservasi: Reservasi | null = useMemo(() => {
    if (!foundId) {
      return null;
    }
    const found = snapshot.tables.reservasi.find(r => r.id === foundId);
    // Mitra hanya boleh melihat reservasi milik restorannya sendiri.
    return found && found.restoranId === restoranId ? found : null;
  }, [snapshot.tables.reservasi, foundId, restoranId]);

  const slot = useMemo(
    () =>
      reservasi
        ? snapshot.tables.slot.find(s => s.id === reservasi.slotId) ?? null
        : null,
    [snapshot.tables.slot, reservasi],
  );

  const pelanggan = useMemo(
    () => (reservasi ? repo.getAkunPublikById(reservasi.akunId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repo, reservasi, snapshot.version],
  );

  const meja = useMemo(() => {
    if (!reservasi) {
      return null;
    }
    const alokasi = repo.getAlokasiByReservasi(reservasi.id);
    return alokasi
      ? snapshot.tables.meja.find(m => m.id === alokasi.mejaId) ?? null
      : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, reservasi, snapshot.tables.meja, snapshot.version]);

  const jendela = hitungJendelaSlot(slot, Date.now());

  // Pintasan: reservasi Dikonfirmasi yang belum check-in, slot terdekat di atas.
  const siapCheckin = useMemo(() => {
    const mulaiMs = (r: Reservasi): number => {
      const s = snapshot.tables.slot.find(x => x.id === r.slotId);
      try {
        return s
          ? parseWibDateTimeMs(s.tanggal, s.jamMulai)
          : Number.MAX_SAFE_INTEGER;
      } catch {
        return Number.MAX_SAFE_INTEGER;
      }
    };
    return snapshot.tables.reservasi
      .filter(r => r.restoranId === restoranId && r.status === 'DIKONFIRMASI')
      .sort((a, b) => mulaiMs(a) - mulaiMs(b))
      .slice(0, 5);
  }, [snapshot.tables.reservasi, snapshot.tables.slot, restoranId]);

  const handleCari = () => {
    setInfoMsg(null);
    setErrorMsg(null);
    const normalized = kode.trim().toUpperCase();
    if (!normalized) {
      setFoundId(null);
      setErrorMsg('Masukkan kode kedatangan terlebih dahulu.');
      return;
    }
    const hasil = repo.getReservasiByKode(normalized);
    // Kode salah dan kode restoran lain diberi pesan sama agar data restoran lain tidak bocor.
    if (!hasil || hasil.restoranId !== restoranId) {
      setFoundId(null);
      setErrorMsg(`Kode ${normalized} tidak ditemukan di restoran ini.`);
      return;
    }
    setKode(normalized);
    setFoundId(hasil.id);
  };

  const handlePilihPintasan = (r: Reservasi) => {
    setInfoMsg(null);
    setErrorMsg(null);
    setKode(r.kodeReservasi);
    setFoundId(r.id);
  };

  const handleReset = () => {
    setKode('');
    setFoundId(null);
    setInfoMsg(null);
    setErrorMsg(null);
  };

  const handleCatat = async () => {
    if (!reservasi) {
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);

    if (jendela === 'BELUM_MULAI') {
      setErrorMsg('Slot belum dimulai. Check-in hanya bisa dicatat selama slot berlangsung.');
      return;
    }
    if (jendela === 'SUDAH_SELESAI') {
      setErrorMsg('Slot sudah berakhir. Kode tidak dapat dipakai untuk check-in.');
      return;
    }

    setBusy(true);
    try {
      await repo.catatKunjungan({
        kodeReservasi: reservasi.kodeReservasi,
        restoranId,
      });
      setInfoMsg(
        `Kedatangan ${pelanggan?.nama ?? 'tamu'} tercatat. Status menjadi Kunjungan Tercatat.`,
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const dikonfirmasi = reservasi?.status === 'DIKONFIRMASI';
  const sudahTercatat = reservasi?.status === 'KUNJUNGAN_TERCATAT';
  const bisaCatat = dikonfirmasi && jendela === 'BERLANGSUNG';

  let catatanStatus: { type: 'info' | 'warning' | 'error'; text: string } | null =
    null;
  if (reservasi && dikonfirmasi) {
    if (jendela === 'BELUM_MULAI') {
      catatanStatus = {
        type: 'warning',
        text: 'Slot belum dimulai. Check-in baru bisa dicatat saat slot berlangsung.',
      };
    } else if (jendela === 'SUDAH_SELESAI') {
      catatanStatus = {
        type: 'error',
        text: 'Slot sudah berakhir. Kode ini tidak bisa dipakai lagi untuk check-in.',
      };
    }
  } else if (reservasi && !sudahTercatat) {
    catatanStatus = {
      type: 'error',
      text: 'Hanya reservasi berstatus Dikonfirmasi yang bisa di-check-in.',
    };
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Check-in Kedatangan</Text>
      <Text style={styles.subtitle}>
        Masukkan kode yang ditunjukkan tamu, periksa detailnya, lalu catat
        kedatangan.
      </Text>

      <View style={styles.searchCard}>
        <Text style={styles.label}>Kode kedatangan</Text>
        <View style={styles.searchRow}>
          <TextInput
            testID="checkin-kode-input"
            style={styles.input}
            value={kode}
            onChangeText={text => {
              setKode(text);
              setErrorMsg(null);
            }}
            placeholder="DS-XXXXXX"
            placeholderTextColor="#A8A29E"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={handleCari}
          />
          <TouchableOpacity
            testID="checkin-cari-btn"
            style={styles.searchBtn}
            onPress={handleCari}>
            <Text style={styles.searchBtnText}>Cari</Text>
          </TouchableOpacity>
        </View>
      </View>

      {errorMsg ? (
        <FeedbackBanner
          testID="checkin-error"
          type="error"
          message={errorMsg}
        />
      ) : null}
      {infoMsg ? (
        <FeedbackBanner
          testID="checkin-info"
          type="success"
          message={infoMsg}
        />
      ) : null}

      {reservasi ? (
        <View style={styles.card} testID="checkin-detail-card">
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
            label="Meja"
            value={
              meja
                ? `${meja.kodeMeja} · ${meja.area} (${meja.kapasitas} kursi)`
                : '-'
            }
          />
          <Baris
            label="Catatan"
            value={reservasi.catatan ? reservasi.catatan : 'Tidak ada catatan'}
            last={!sudahTercatat}
          />
          {sudahTercatat && reservasi.checkInPada ? (
            <Baris
              label="Check-in"
              value={formatWaktuWib(reservasi.checkInPada)}
              last
            />
          ) : null}
        </View>
      ) : null}

      {catatanStatus ? (
        <FeedbackBanner
          testID="checkin-window-note"
          type={catatanStatus.type}
          message={catatanStatus.text}
        />
      ) : null}

      {sudahTercatat ? (
        <Text style={styles.finalNote} testID="checkin-sudah-tercatat">
          Kedatangan untuk reservasi ini sudah tercatat.
        </Text>
      ) : null}

      {reservasi && dikonfirmasi ? (
        <TouchableOpacity
          testID="checkin-catat-btn"
          style={[styles.catatBtn, (!bisaCatat || busy) && styles.btnDisabled]}
          onPress={handleCatat}
          disabled={!bisaCatat || busy}>
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.catatBtnText}>Catat Kedatangan</Text>
          )}
        </TouchableOpacity>
      ) : null}

      {reservasi ? (
        <TouchableOpacity
          testID="checkin-reset-btn"
          style={styles.resetBtn}
          onPress={handleReset}>
          <Text style={styles.resetBtnText}>Cari kode lain</Text>
        </TouchableOpacity>
      ) : null}

      {!reservasi ? (
        <View style={styles.listSection}>
          <Text style={styles.sectionTitle}>Menunggu kedatangan</Text>
          {siapCheckin.length === 0 ? (
            <EmptyState
              testID="checkin-empty-state"
              title="Belum ada reservasi dikonfirmasi"
              description="Reservasi yang sudah Anda terima akan muncul di sini sebagai pintasan."
            />
          ) : (
            siapCheckin.map(r => {
              const s = snapshot.tables.slot.find(x => x.id === r.slotId);
              const akun = repo.getAkunPublikById(r.akunId);
              return (
                <TouchableOpacity
                  key={r.id}
                  testID={`checkin-pintasan-${r.id}`}
                  style={styles.shortcutCard}
                  onPress={() => handlePilihPintasan(r)}>
                  <View style={styles.flex1}>
                    <Text style={styles.shortcutName} numberOfLines={1}>
                      {akun?.nama ?? 'Pelanggan'} · {r.jumlahTamu} tamu
                    </Text>
                    <Text style={styles.shortcutMeta}>
                      {s
                        ? `${formatTanggalPendekWib(s.tanggal)} · ${formatJamSlotWib(
                            s.jamMulai,
                            s.jamSelesai,
                          )}`
                        : '-'}
                    </Text>
                  </View>
                  <Text style={styles.shortcutCode}>{r.kodeReservasi}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      ) : null}
    </ScrollView>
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
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F4EF' },
  content: { padding: 16, paddingBottom: 32 },
  flex1: { flex: 1 },
  title: { fontSize: 20, fontFamily: FONTS.extraBold, color: '#1C1917' },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: '#57534E',
    lineHeight: 18,
    marginTop: 2,
    marginBottom: 14,
  },
  searchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    padding: 14,
    marginBottom: 12,
  },
  label: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: '#44403C',
    marginBottom: 6,
  },
  searchRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.bold,
    fontSize: 16,
    letterSpacing: 1.5,
    color: '#1C1917',
    backgroundColor: '#FFFFFF',
  },
  searchBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: FONTS.extraBold },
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
  rowLabel: { width: 70, fontSize: 12, fontFamily: FONTS.bold, color: '#A8A29E' },
  rowValue: { flex: 1, fontSize: 13, fontFamily: FONTS.semiBold, color: '#1C1917' },
  catatBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  catatBtnText: { color: '#FFFFFF', fontSize: 15, fontFamily: FONTS.extraBold },
  btnDisabled: { opacity: 0.5 },
  resetBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  resetBtnText: { fontSize: 14, fontFamily: FONTS.bold, color: '#9A3412' },
  finalNote: {
    textAlign: 'center',
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#78716C',
    marginBottom: 6,
  },
  listSection: { marginTop: 6 },
  sectionTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: '#1C1917',
    marginBottom: 8,
  },
  shortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    padding: 12,
    marginBottom: 8,
  },
  shortcutName: { fontSize: 14, fontFamily: FONTS.extraBold, color: '#1C1917' },
  shortcutMeta: { fontFamily: FONTS.regular, fontSize: 12, color: '#78716C', marginTop: 2 },
  shortcutCode: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    color: '#9A3412',
    letterSpacing: 1,
  },
});
