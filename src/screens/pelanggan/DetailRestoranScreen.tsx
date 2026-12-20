import React, { useMemo, useState } from 'react';
import {
  Image,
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
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { ItemMenu } from '../../data/models';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import { extractErrorMessage, formatRupiah } from '../../utils/formatters';

interface DetailRestoranScreenProps {
  restoranId: string;
  onBack: () => void;
  onAjukanReservasi: (restoranId: string) => void;
}

export function DetailRestoranScreen({
  restoranId,
  onBack,
  onAjukanReservasi,
}: DetailRestoranScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const [hanyaTersedia, setHanyaTersedia] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const restoran = useMemo(() => {
    try {
      return repo.getRestoranById(restoranId);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoranId, snapshot.version]);

  const daftarMenu = useMemo(() => {
    if (!restoran) {
      return [];
    }
    try {
      return repo.getMenuByRestoran(restoran.id, hanyaTersedia);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoran, hanyaTersedia, snapshot.version]);

  const handleRefresh = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await repo.prosesKedaluwarsa();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <LoadingState message="Memuat detail..." />
      </View>
    );
  }

  if (!restoran) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.iconCircleBtn}>
            <ChevronLeftIcon color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Detail Restoran</Text>
          <View style={styles.headerSpacer} />
        </View>
        <EmptyState
          title="Restoran tidak ditemukan"
          description={errorMsg ?? undefined}
          actionLabel="Kembali"
          onAction={onBack}
        />
      </View>
    );
  }

  const inisial = restoran.nama
    .split(' ')
    .slice(0, 2)
    .map(part => part[0] ?? '')
    .join('')
    .toUpperCase();

  const renderMenuItem = (item: ItemMenu) => (
    <View
      key={item.id}
      testID={`menu-item-${item.id}`}
      style={[styles.menuCard, !item.tersedia && styles.menuCardUnavailable]}>
      <View style={styles.menuTopRow}>
        <View style={styles.menuNameWrap}>
          <View style={styles.menuTitleLine}>
            <Text style={styles.menuName}>{item.nama}</Text>
            {item.rekomendasi ? (
              <View style={styles.recBadge}>
                <Text style={styles.recBadgeText}>Favorit</Text>
              </View>
            ) : null}
            {!item.tersedia ? (
              <View style={styles.soldOutBadge}>
                <Text style={styles.soldOutText}>Habis</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.menuDesc} numberOfLines={2}>
            {item.deskripsi}
          </Text>
        </View>
        <Text style={styles.menuPrice}>{formatRupiah(item.harga)}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          testID="detail-resto-back-btn"
          onPress={onBack}
          style={styles.iconCircleBtn}>
          <ChevronLeftIcon color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {restoran.nama}
        </Text>
        <TouchableOpacity onPress={handleRefresh} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>Segarkan</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

        {restoran.fotoUrl ? (
          <Image source={{ uri: restoran.fotoUrl }} style={styles.coverImage} />
        ) : (
          <View style={styles.coverPlaceholder}>
            <View style={styles.coverOrb} />
            <View style={styles.coverHeaderRow}>
              <Text style={styles.coverCategory}>{restoran.kategori}</Text>
              <View style={styles.ratingBox}>
                <Text style={styles.ratingText}>
                  ★ {restoran.rating.toFixed(1)} ({restoran.totalUlasan})
                </Text>
              </View>
            </View>
            <View style={styles.coverBottom}>
              <Text style={styles.coverInitial}>{inisial}</Text>
            </View>
          </View>
        )}

        <View style={styles.infoCard}>
          <Text style={styles.restoName}>{restoran.nama}</Text>
          <Text style={styles.restoDesc}>{restoran.deskripsi}</Text>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Alamat</Text>
              <Text style={styles.metaValue}>
                {restoran.alamat}, {restoran.kecamatan}, {restoran.kota}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Jam Buka</Text>
              <Text style={styles.metaValue}>
                {restoran.jamBuka} – {restoran.jamTutup} WIB
              </Text>
            </View>
            <View style={[styles.metaRow, styles.metaRowLast]}>
              <Text style={styles.metaLabel}>Telepon</Text>
              <Text style={styles.metaValue}>{restoran.telepon}</Text>
            </View>
          </View>
        </View>

        <View style={styles.menuSectionHeader}>
          <Text style={styles.sectionTitle}>Daftar Menu ({daftarMenu.length})</Text>
          <View style={styles.menuFilterTrack}>
            <TouchableOpacity
              style={[
                styles.menuFilterBtn,
                !hanyaTersedia && styles.menuFilterBtnActive,
              ]}
              onPress={() => setHanyaTersedia(false)}>
              <Text
                style={[
                  styles.menuFilterText,
                  !hanyaTersedia && styles.menuFilterTextActive,
                ]}>
                Semua
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.menuFilterBtn,
                hanyaTersedia && styles.menuFilterBtnActive,
              ]}
              onPress={() => setHanyaTersedia(true)}>
              <Text
                style={[
                  styles.menuFilterText,
                  hanyaTersedia && styles.menuFilterTextActive,
                ]}>
                Tersedia
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {daftarMenu.length === 0 ? (
          <EmptyState
            title="Menu tidak tersedia"
            actionLabel={hanyaTersedia ? 'Tampilkan Semua' : undefined}
            onAction={hanyaTersedia ? () => setHanyaTersedia(false) : undefined}
          />
        ) : (
          daftarMenu.map(renderMenuItem)
        )}
      </ScrollView>

      <View style={styles.footerBar}>
        <View style={styles.footerPriceInfo}>
          <Text style={styles.footerPriceLabel}>Kisaran</Text>
          <Text style={styles.footerPriceValue}>{restoran.kisaranHarga}</Text>
        </View>
        <TouchableOpacity
          testID="detail-ajukan-reservasi-btn"
          style={styles.ctaBtn}
          onPress={() => onAjukanReservasi(restoran.id)}>
          <Text style={styles.ctaText}>Reservasi Meja</Text>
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
    marginHorizontal: 8,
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
  coverImage: {
    width: '100%',
    height: 172,
    borderRadius: 20,
    marginBottom: 14,
  },
  coverPlaceholder: {
    height: 138,
    borderRadius: 20,
    backgroundColor: COLORS.primaryDark,
    padding: 16,
    justifyContent: 'space-between',
    marginBottom: 14,
    overflow: 'hidden',
  },
  coverOrb: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(254, 215, 170, 0.14)',
    right: -35,
    bottom: -45,
  },
  coverHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverCategory: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  ratingBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.warningText,
  },
  coverBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  coverInitial: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFEDD5',
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 16,
    marginBottom: 18,
    ...SHADOW_SM,
  },
  restoName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  restoDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 6,
  },
  metaList: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  metaRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  metaRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  metaLabel: {
    width: 70,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  metaValue: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  menuSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  menuFilterTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 999,
    padding: 3,
  },
  menuFilterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  menuFilterBtnActive: {
    backgroundColor: COLORS.surface,
  },
  menuFilterText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  menuFilterTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  menuCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    marginBottom: 10,
    ...SHADOW_SM,
  },
  menuCardUnavailable: {
    opacity: 0.58,
  },
  menuTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  menuNameWrap: {
    flex: 1,
  },
  menuTitleLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  menuName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  recBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
  },
  soldOutBadge: {
    backgroundColor: COLORS.errorBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  soldOutText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.errorText,
  },
  menuPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
  menuDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 17,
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
  footerPriceInfo: {
    flex: 1,
  },
  footerPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  footerPriceValue: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  ctaBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
