import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { ItemMenu } from '../../data/models';
import { COLORS, FONTS, SHADOW_SM } from '../../theme/tokens';
import { extractErrorMessage, formatRupiah } from '../../utils/formatters';
import { resolveMenuImage, resolveRestoranImage } from '../../utils/mediaAssets';
import { ChipGroup, Field, FormSheet } from './MitraFormSheet';

interface MenuManagerProps {
  restoranId: string;
}

const FLAG_OPTIONS = [
  { key: 'ya', label: 'Ya, Favorit' },
  { key: 'tidak', label: 'Biasa' },
] as const;

export function MenuManager({
  restoranId,
}: MenuManagerProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [menuSheetVisible, setMenuSheetVisible] = useState(false);
  const [editing, setEditing] = useState<ItemMenu | null>(null);
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Makanan Utama');
  const [deskripsi, setDeskripsi] = useState('');
  const [hargaText, setHargaText] = useState('');
  const [rekomendasiFlag, setRekomendasiFlag] = useState<'ya' | 'tidak'>('tidak');
  const [fotoUrlMenu, setFotoUrlMenu] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [coverSheetVisible, setCoverSheetVisible] = useState(false);
  const [fotoUrlResto, setFotoUrlResto] = useState('');
  const [coverError, setCoverError] = useState<string | null>(null);

  const [busyMenuId, setBusyMenuId] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const restoran = useMemo(() => {
    return repo.getRestoranById(restoranId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const daftarMenu = useMemo(() => {
    return repo.getMenuByRestoran(restoranId, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const tersediaCount = daftarMenu.filter(m => m.tersedia).length;

  const openTambahMenu = () => {
    setEditing(null);
    setNama('');
    setKategori('Makanan Utama');
    setDeskripsi('');
    setHargaText('');
    setRekomendasiFlag('tidak');
    setFotoUrlMenu('');
    setFormError(null);
    setMenuSheetVisible(true);
  };

  const openUbahMenu = (menu: ItemMenu) => {
    setEditing(menu);
    setNama(menu.nama);
    setKategori(menu.kategori);
    setDeskripsi(menu.deskripsi);
    setHargaText(String(menu.harga));
    setRekomendasiFlag(menu.rekomendasi ? 'ya' : 'tidak');
    setFotoUrlMenu(menu.fotoUrl ?? '');
    setFormError(null);
    setMenuSheetVisible(true);
  };

  const openEditCover = () => {
    setFotoUrlResto(restoran?.fotoUrl ?? '');
    setCoverError(null);
    setCoverSheetVisible(true);
  };

  const handleSimpanCover = async () => {
    setCoverError(null);
    const trimmed = fotoUrlResto.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      setCoverError('URL foto harus diawali http:// atau https:// (atau kosongkan untuk foto default).');
      return;
    }

    setIsSaving(true);
    try {
      await repo.ubahProfilRestoran(restoranId, {
        fotoUrl: trimmed || null,
      });
      setInfoMsg('Foto sampul restoran diperbarui.');
      setErrorMsg(null);
      setCoverSheetVisible(false);
    } catch (err) {
      setCoverError(extractErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSimpanMenu = async () => {
    setFormError(null);
    const trimmedHarga = hargaText.trim();
    if (!nama.trim() || !kategori.trim()) {
      setFormError('Nama menu dan kategori wajib diisi.');
      return;
    }
    if (!/^\d+$/.test(trimmedHarga)) {
      setFormError('Harga harus berupa angka bulat (contoh: 35000).');
      return;
    }
    const harga = Number(trimmedHarga);
    const trimmedFoto = fotoUrlMenu.trim();
    if (trimmedFoto && !/^https?:\/\/.+/i.test(trimmedFoto)) {
      setFormError('URL foto menu harus diawali http:// atau https://.');
      return;
    }

    setIsSaving(true);
    try {
      if (editing) {
        const updated = await repo.ubahMenu(editing.id, {
          nama,
          kategori,
          deskripsi,
          harga,
          rekomendasi: rekomendasiFlag === 'ya',
          fotoUrl: trimmedFoto || null,
        });
        setInfoMsg(`Menu "${updated.nama}" berhasil diperbarui.`);
      } else {
        const created = await repo.tambahMenu({
          restoranId,
          nama,
          kategori,
          deskripsi,
          harga,
          rekomendasi: rekomendasiFlag === 'ya',
          fotoUrl: trimmedFoto || null,
        });
        setInfoMsg(`Menu "${created.nama}" ditambahkan.`);
      }
      setErrorMsg(null);
      setMenuSheetVisible(false);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleTersedia = async (menu: ItemMenu) => {
    setBusyMenuId(menu.id);
    setInfoMsg(null);
    setErrorMsg(null);
    try {
      const updated = await repo.ubahStatusMenu(menu.id, !menu.tersedia);
      setInfoMsg(
        `Menu "${updated.nama}" ditandai ${updated.tersedia ? 'Tersedia' : 'Habis'}.`,
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusyMenuId(null);
    }
  };

  return (
    <View>
      {restoran ? (
        <View style={styles.coverCard}>
          <Image
            source={resolveRestoranImage(restoran)}
            style={styles.coverPreview}
            resizeMode="cover"
          />
          <View style={styles.coverBody}>
            <View style={styles.flex1}>
              <Text style={styles.coverTitle}>Foto Restoran</Text>
              <Text style={styles.coverSub} numberOfLines={1}>
                {restoran.fotoUrl
                  ? 'Menggunakan foto kustom'
                  : 'Menggunakan foto default kategori'}
              </Text>
            </View>
            <TouchableOpacity
              testID="mitra-ubah-foto-resto-btn"
              style={styles.outlineBtn}
              onPress={openEditCover}>
              <Text style={styles.outlineBtnText}>Ubah Foto</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {daftarMenu.length} menu ({tersediaCount} tersedia)
        </Text>
        <TouchableOpacity
          testID="mitra-tambah-menu-btn"
          style={styles.addBtn}
          onPress={openTambahMenu}>
          <Text style={styles.addBtnText}>+ Tambah Menu</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}
      {infoMsg ? <FeedbackBanner type="success" message={infoMsg} /> : null}

      {daftarMenu.length === 0 ? (
        <EmptyState
          testID="mitra-menu-empty"
          title="Belum ada item menu"
          description="Tambahkan daftar hidangan agar pelanggan dapat melihat menu sebelum reservasi."
          actionLabel="Tambah Menu Pertama"
          onAction={openTambahMenu}
        />
      ) : (
        daftarMenu.map(menu => {
          const isBusy = busyMenuId === menu.id;
          return (
            <View
              key={menu.id}
              testID={`mitra-menu-card-${menu.id}`}
              style={[styles.card, !menu.tersedia && styles.cardUnavailable]}>
              <View style={styles.cardTop}>
                <Image
                  source={resolveMenuImage(menu)}
                  style={styles.thumb}
                  resizeMode="cover"
                />
                <View style={styles.flex1}>
                  <View style={styles.titleRow}>
                    <Text style={styles.menuName} numberOfLines={1}>
                      {menu.nama}
                    </Text>
                    <Text style={styles.menuPrice}>
                      {formatRupiah(menu.harga)}
                    </Text>
                  </View>
                  <Text style={styles.menuMeta}>
                    {menu.kategori}
                    {menu.rekomendasi ? ' · Favorit' : ''}
                    {!menu.tersedia ? ' · Habis' : ''}
                  </Text>
                  {menu.deskripsi ? (
                    <Text style={styles.menuDesc} numberOfLines={2}>
                      {menu.deskripsi}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  testID={`mitra-edit-menu-${menu.id}`}
                  style={styles.actionBtn}
                  onPress={() => openUbahMenu(menu)}>
                  <Text style={styles.actionBtnText}>Ubah</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`mitra-toggle-menu-${menu.id}`}
                  style={[
                    styles.actionBtn,
                    menu.tersedia ? styles.warnBtn : styles.availBtn,
                  ]}
                  disabled={isBusy}
                  onPress={() => handleToggleTersedia(menu)}>
                  {isBusy ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Text
                      style={[
                        styles.actionBtnText,
                        menu.tersedia
                          ? styles.warnBtnText
                          : styles.availBtnText,
                      ]}>
                      {menu.tersedia ? 'Tandai Habis' : 'Tandai Tersedia'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      <FormSheet
        visible={menuSheetVisible}
        title={editing ? 'Ubah Menu' : 'Tambah Menu Baru'}
        onClose={() => setMenuSheetVisible(false)}
        testID="menu-form-sheet">
        {formError ? <FeedbackBanner type="error" message={formError} /> : null}
        <Field
          label="Nama Hidangan"
          testID="menu-input-nama"
          value={nama}
          onChangeText={setNama}
          placeholder="Contoh: Selat Solo Daging Has"
        />
        <Field
          label="Kategori"
          testID="menu-input-kategori"
          value={kategori}
          onChangeText={setKategori}
          placeholder="Makanan Utama / Minuman / Dessert"
        />
        <Field
          label="Harga (Rupiah)"
          testID="menu-input-harga"
          value={hargaText}
          onChangeText={setHargaText}
          keyboardType="number-pad"
          placeholder="34000"
        />
        <Field
          label="Deskripsi Singkat"
          testID="menu-input-deskripsi"
          value={deskripsi}
          onChangeText={setDeskripsi}
          placeholder="Keterangan bahan atau porsi"
          multiline
        />
        <Field
          label="URL Foto Menu (Opsional)"
          testID="menu-input-foto"
          value={fotoUrlMenu}
          onChangeText={setFotoUrlMenu}
          placeholder="https://..."
          autoCapitalize="none"
          hint="Kosongkan untuk memakai foto bawaan kategori."
        />

        <Text style={styles.chipLabel}>Tandai sebagai Menu Favorit?</Text>
        <ChipGroup
          options={[...FLAG_OPTIONS]}
          value={rekomendasiFlag}
          onChange={setRekomendasiFlag}
          testIDPrefix="menu-rekomendasi"
        />

        <TouchableOpacity
          testID="menu-simpan-btn"
          style={[styles.submitBtn, isSaving && styles.submitBtnDisabled]}
          disabled={isSaving}
          onPress={handleSimpanMenu}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>
              {editing ? 'Simpan Perubahan' : 'Simpan Menu'}
            </Text>
          )}
        </TouchableOpacity>
      </FormSheet>

      <FormSheet
        visible={coverSheetVisible}
        title="Foto Sampul Restoran"
        onClose={() => setCoverSheetVisible(false)}
        testID="cover-form-sheet">
        {coverError ? (
          <FeedbackBanner type="error" message={coverError} />
        ) : null}
        <Field
          label="URL Foto Restoran"
          testID="resto-input-foto"
          value={fotoUrlResto}
          onChangeText={setFotoUrlResto}
          placeholder="https://..."
          autoCapitalize="none"
          hint="Kosongkan untuk kembali ke foto default."
        />
        <TouchableOpacity
          testID="resto-simpan-foto-btn"
          style={[styles.submitBtn, isSaving && styles.submitBtnDisabled]}
          disabled={isSaving}
          onPress={handleSimpanCover}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Simpan Foto</Text>
          )}
        </TouchableOpacity>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  coverCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    marginBottom: 14,
    ...SHADOW_SM,
  },
  coverPreview: {
    width: '100%',
    height: 112,
    backgroundColor: COLORS.surfaceMuted,
  },
  coverBody: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  coverTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  coverSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  addBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addBtnText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 12,
    marginBottom: 10,
    ...SHADOW_SM,
  },
  cardUnavailable: {
    opacity: 0.65,
  },
  cardTop: {
    flexDirection: 'row',
    gap: 12,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  menuName: {
    flex: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  menuPrice: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    color: COLORS.primary,
  },
  menuMeta: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  menuDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  warnBtn: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
  },
  warnBtnText: {
    color: COLORS.warningText,
  },
  availBtn: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
  },
  availBtnText: {
    color: COLORS.successText,
  },
  chipLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.extraBold,
    fontSize: 14,
  },
});
