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
import { resolveMenuImage, resolveRestoranImage } from '../../utils/mediaAssets';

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
  const [coverFailed, setCoverFailed] = useState(false);
  const [failedMenuIds, setFailedMenuIds] = useState<Record<string, boolean>>({});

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

  const mejaAktif = useMemo(() => {
    if (!restoran) {
      return [];
    }
    return repo.getMejaByRestoran(restoran.id, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoran, snapshot.version]);

  const maxKapasitas = useMemo(
    () => mejaAktif.reduce((max, m) => Math.max(max, m.kapasitas), 0),
    [mejaAktif],
  );

  const handleRefresh = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await repo.hydrateFromAdapter();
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
        <LoadingState message="Memuat detail restoran..." />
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

  const coverSource = coverFailed
    ? resolveRestoranImage({
        id: restoran.id,
        fotoUrl: null,
        kategori: restoran.kategori,
      })
    : resolveRestoranImage(restoran);

  const renderMenuItem = (item: ItemMenu) => {
    const thumbSource = failedMenuIds[item.id]
      ? resolveMenuImage({
          restoranId: item.restoranId,
          fotoUrl: null,
          kategori: item.kategori,
        })
      : resolveMenuImage(item);

    return (
      <View
        key={item.id}
        testID={`menu-item-${item.id}`}
        style={[styles.menuCard, !item.tersedia && styles.menuCardUnavailable]}>
        <Image
          source={thumbSource}
          style={styles.menuThumb}
          resizeMode="cover"
          onError={() =>
            setFailedMenuIds(prev => ({ ...prev, [item.id]: true }))
          }
        />
        <View style={styles.menuContent}>
          <View style={styles.menuTopRow}>
            <Text style={styles.menuName} numberOfLines={2}>
              {item.nama}
            </Text>
            <Text style={styles.menuPrice}>{formatRupiah(item.harga)}</Text>
          </View>
          <View style={styles.menuBadgeRow}>
            <Text style={styles.menuCategoryText}>{item.kategori}</Text>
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
          {item.deskripsi ? (
            <Text style={styles.menuDesc} numberOfLines={2}>
              {item.deskripsi}
            </Text>
          ) : null}
        </View>
      </View>
    );
  };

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

        <View style={styles.coverWrap}>
          <Image
            source={coverSource}
            style={styles.coverImage}
            resizeMode="cover"
            onError={() => setCoverFailed(true)}
          />
          <View style={styles.coverScrim} />
          <View style={styles.coverHeaderRow}>
            <View style={styles.coverCategoryPill}>
              <Text style={styles.coverCategory}>{restoran.kategori}</Text>
            </View>
            <View style={styles.ratingBox}>
              <Text style={styles.ratingText}>
                ★ {restoran.rating.toFixed(1)}
                {restoran.totalUlasan > 0 ? ` (${restoran.totalUlasan})` : ''}
              </Text>
            </View>
          </View>
        </View>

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
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Kapasitas</Text>
              <Text style={styles.metaValue}>
                {mejaAktif.length > 0
                  ? `${mejaAktif.length} meja aktif · maks. ${maxKapasitas} tamu/meja`
                  : 'Belum ada meja aktif'}
              </Text>
            </View>
            <View style={[styles.metaRow, styles.metaRowLast]}>
              <Text style={styles.metaLabel}>Telepon</Text>
              <Text style={styles.metaValue}>{restoran.telepon || '-'}</Text>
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
            description={
              hanyaTersedia
                ? 'Semua item menu sedang habis.'
                : 'Restoran ini belum menambahkan daftar menu.'
            }
            actionLabel={hanyaTersedia ? 'Tampilkan Semua' : undefined}
            onAction={hanyaTersedia ? () => setHanyaTersedia(false) : undefined}
          />
        ) : (
          daftarMenu.map(renderMenuItem)
        )}
      </ScrollView>

      <View style={styles.footerBar}>
        <View style={styles.footerPriceInfo}>
          <Text style={styles.footerPriceLabel}>Kisaran Harga</Text>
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
  coverWrap: {
    position: 'relative',
    height: 196,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: COLORS.surfaceMuted,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 22, 21, 0.16)',
  },
  coverHeaderRow: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverCategoryPill: {
    backgroundColor: 'rgba(24, 22, 21, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverCategory: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  ratingBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.warningText,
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
    width: 72,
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
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 12,
    marginBottom: 10,
    gap: 12,
    ...SHADOW_SM,
  },
  menuCardUnavailable: {
    opacity: 0.6,
  },
  menuThumb: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  menuContent: {
    flex: 1,
  },
  menuTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  menuName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  menuPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  menuBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  menuCategoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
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
