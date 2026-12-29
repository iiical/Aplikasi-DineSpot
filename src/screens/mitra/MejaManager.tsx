import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { FONTS } from '../../theme/tokens';
import { Meja } from '../../data/models';
import { extractErrorMessage } from '../../utils/formatters';
import { ChipGroup, Field, FormSheet } from './MitraFormSheet';

type AreaMeja = Meja['area'];

const AREA_OPTIONS: { key: AreaMeja; label: string }[] = [
  { key: 'INDOOR', label: 'Indoor' },
  { key: 'OUTDOOR', label: 'Outdoor' },
  { key: 'VIP', label: 'VIP' },
];

const AREA_COLORS: Record<AreaMeja, { bg: string; text: string }> = {
  INDOOR: { bg: '#DBEAFE', text: '#1E40AF' },
  OUTDOOR: { bg: '#DCFCE7', text: '#166534' },
  VIP: { bg: '#FEF3C7', text: '#92400E' },
};

interface MejaManagerProps {
  restoranId: string;
}

export function MejaManager({
  restoranId,
}: MejaManagerProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editing, setEditing] = useState<Meja | null>(null);
  const [kode, setKode] = useState('');
  const [kapasitasText, setKapasitasText] = useState('2');
  const [area, setArea] = useState<AreaMeja>('INDOOR');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [busyMejaId, setBusyMejaId] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const daftarMeja = useMemo(() => {
    return repo.getMejaByRestoran(restoranId, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const mejaAktif = daftarMeja.filter(m => m.aktif);
  const totalKursi = mejaAktif.reduce((sum, m) => sum + m.kapasitas, 0);
  const kapasitasTerbesar = mejaAktif.reduce(
    (max, m) => Math.max(max, m.kapasitas),
    0,
  );

  const openTambah = () => {
    setEditing(null);
    setKode('');
    setKapasitasText('2');
    setArea('INDOOR');
    setFormError(null);
    setSheetVisible(true);
  };

  const openUbah = (meja: Meja) => {
    setEditing(meja);
    setKode(meja.kodeMeja);
    setKapasitasText(String(meja.kapasitas));
    setArea(meja.area);
    setFormError(null);
    setSheetVisible(true);
  };

  const handleSimpan = async () => {
    setFormError(null);
    const trimmedKapasitas = kapasitasText.trim();
    if (!kode.trim()) {
      setFormError('Kode meja wajib diisi, contoh: L-06.');
      return;
    }
    if (!/^\d+$/.test(trimmedKapasitas) || Number(trimmedKapasitas) < 1) {
      setFormError('Kapasitas harus berupa bilangan bulat minimal 1 tamu.');
      return;
    }
    const kapasitas = Number(trimmedKapasitas);

    setIsSaving(true);
    try {
      if (editing) {
        const hasil = await repo.ubahMeja(editing.id, {
          kodeMeja: kode,
          kapasitas,
          area,
        });
        setInfoMsg(`Meja ${hasil.kodeMeja} berhasil diperbarui.`);
      } else {
        const hasil = await repo.tambahMeja({
          restoranId,
          kodeMeja: kode,
          kapasitas,
          area,
        });
        setInfoMsg(`Meja ${hasil.kodeMeja} berhasil ditambahkan.`);
      }
      setErrorMsg(null);
      setSheetVisible(false);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAktif = async (meja: Meja) => {
    setBusyMejaId(meja.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const hasil = await repo.ubahStatusMeja(meja.id, !meja.aktif);
      setInfoMsg(
        hasil.aktif
          ? `Meja ${hasil.kodeMeja} diaktifkan kembali.`
          : `Meja ${hasil.kodeMeja} dinonaktifkan dan tidak akan dialokasikan.`,
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusyMejaId(null);
    }
  };

  const renderMeja = (meja: Meja) => {
    const warna = AREA_COLORS[meja.area];
    const busy = busyMejaId === meja.id;
    return (
      <View
        key={meja.id}
        testID={`meja-card-${meja.id}`}
        style={[styles.card, !meja.aktif && styles.cardInactive]}>
        <View style={styles.cardTop}>
          <View style={styles.capacityBox}>
            <Text style={styles.capacityNumber}>{meja.kapasitas}</Text>
            <Text style={styles.capacityUnit}>kursi</Text>
          </View>
          <View style={styles.cardInfo}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.kodeMeja}>{meja.kodeMeja}</Text>
              <View style={[styles.areaBadge, { backgroundColor: warna.bg }]}>
                <Text style={[styles.areaBadgeText, { color: warna.text }]}>
                  {meja.area}
                </Text>
              </View>
            </View>
            <Text
              style={[
                styles.statusText,
                meja.aktif ? styles.statusOn : styles.statusOff,
              ]}>
              {meja.aktif
                ? 'Aktif · dipakai untuk alokasi'
                : 'Nonaktif · tidak dialokasikan'}
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            testID={`meja-ubah-${meja.id}`}
            style={styles.secondaryBtn}
            onPress={() => openUbah(meja)}
            disabled={busy}>
            <Text style={styles.secondaryBtnText}>Ubah</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID={`meja-toggle-${meja.id}`}
            style={[
              styles.toggleBtn,
              meja.aktif ? styles.toggleBtnOff : styles.toggleBtnOn,
            ]}
            onPress={() => handleToggleAktif(meja)}
            disabled={busy}>
            {busy ? (
              <ActivityIndicator
                size="small"
                color={meja.aktif ? '#991B1B' : '#166534'}
              />
            ) : (
              <Text
                style={[
                  styles.toggleBtnText,
                  meja.aktif ? styles.toggleTextOff : styles.toggleTextOn,
                ]}>
                {meja.aktif ? 'Nonaktifkan' : 'Aktifkan'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View>
      <View style={styles.summaryCard} testID="meja-ringkasan">
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{mejaAktif.length}</Text>
          <Text style={styles.summaryLabel}>Meja aktif</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalKursi}</Text>
          <Text style={styles.summaryLabel}>Total kursi</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{kapasitasTerbesar}</Text>
          <Text style={styles.summaryLabel}>Meja terbesar</Text>
        </View>
      </View>

      <TouchableOpacity
        testID="meja-tambah-btn"
        style={styles.addBtn}
        onPress={openTambah}>
        <Text style={styles.addBtnText}>+ Tambah Meja</Text>
      </TouchableOpacity>

      {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}
      {infoMsg ? (
        <FeedbackBanner testID="meja-info" type="success" message={infoMsg} />
      ) : null}

      {daftarMeja.length === 0 ? (
        <EmptyState
          testID="meja-empty-state"
          title="Belum ada meja"
          description="Tambahkan meja beserta kapasitasnya agar reservasi pelanggan bisa dialokasikan."
          actionLabel="Tambah Meja"
          onAction={openTambah}
        />
      ) : (
        daftarMeja.map(renderMeja)
      )}

      <FormSheet
        testID="meja-form-sheet"
        visible={sheetVisible}
        title={editing ? `Ubah Meja ${editing.kodeMeja}` : 'Tambah Meja Baru'}
        onClose={() => setSheetVisible(false)}>
        {formError ? (
          <FeedbackBanner
            testID="meja-form-error"
            type="error"
            message={formError}
          />
        ) : null}

        <Field
          testID="meja-kode-input"
          label="Kode meja"
          value={kode}
          onChangeText={setKode}
          placeholder="Contoh: L-06"
          autoCapitalize="characters"
          hint="Kode harus unik di restoran ini."
        />
        <Field
          testID="meja-kapasitas-input"
          label="Kapasitas (jumlah kursi)"
          value={kapasitasText}
          onChangeText={setKapasitasText}
          keyboardType="number-pad"
          maxLength={2}
          hint="Sistem memilih meja terkecil yang masih muat untuk tiap reservasi."
        />

        <Text style={styles.formLabel}>Area</Text>
        <ChipGroup
          testIDPrefix="meja-area"
          options={AREA_OPTIONS}
          value={area}
          onChange={setArea}
        />

        <TouchableOpacity
          testID="meja-simpan-btn"
          style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
          onPress={handleSimpan}
          disabled={isSaving}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>
              {editing ? 'Simpan Perubahan' : 'Tambah Meja'}
            </Text>
          )}
        </TouchableOpacity>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#7C2D12',
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  summaryLabel: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#FFEDD5',
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 10,
  },
  cardInactive: {
    backgroundColor: '#FAFAF9',
    opacity: 0.8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  capacityBox: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capacityNumber: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    color: '#9A3412',
  },
  capacityUnit: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: '#9A3412',
    marginTop: -2,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kodeMeja: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: '#1C1917',
  },
  areaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  areaBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  statusText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    marginTop: 4,
  },
  statusOn: {
    color: '#166534',
  },
  statusOff: {
    color: '#78716C',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#9A3412',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  secondaryBtnText: {
    color: '#9A3412',
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  toggleBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  toggleBtnOff: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  toggleBtnOn: {
    borderColor: '#86EFAC',
    backgroundColor: '#ECFDF5',
  },
  toggleBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  toggleTextOff: {
    color: '#991B1B',
  },
  toggleTextOn: {
    color: '#166534',
  },
  formLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: '#44403C',
    marginBottom: 8,
  },
  saveBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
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
