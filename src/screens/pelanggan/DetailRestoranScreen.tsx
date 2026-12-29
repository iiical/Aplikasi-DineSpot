import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  PhoneIcon,
  PinIcon,
  RefreshIcon,
  StarIcon,
} from '../../components/Icons';
import {
  EditorialSkeleton,
  FadeSlideIn,
  PulseDot,
  SlidingSegmented,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { ItemMenu } from '../../data/models';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_DOCK, SHADOW_SM } from '../../theme/tokens';
import { extractErrorMessage, formatRupiah } from '../../utils/formatters';
import { resolveMenuImage, resolveRestoranImage } from '../../utils/mediaAssets';
import { isRestoranBukaSekarang } from './pelangganHelpers';

interface DetailRestoranScreenProps {
  restoranId: string;
  onBack: () => void;
  onAjukanReservasi: (restoranId: string) => void;
}

const HERO_HEIGHT = 272;

export function DetailRestoranScreen({
  restoranId,
  onBack,
  onAjukanReservasi,
}: DetailRestoranScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const [menuTab, setMenuTab] = useState<'semua' | 'tersedia'>('semua');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [failedMenuIds, setFailedMenuIds] = useState<Record<string, boolean>>({});

  const scrollY = useRef(new Animated.Value(0)).current;
  const hanyaTersedia = menuTab === 'tersedia';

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

  const totalMenuCount = useMemo(() => {
    if (!restoran) {
      return 0;
    }
    return repo.getMenuByRestoran(restoran.id, false).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, restoran, snapshot.version]);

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
        <View style={styles.loadingPad}>
          <EditorialSkeleton rows={2} />
        </View>
      </View>
    );
  }

  if (!restoran) {
    return (
      <View style={styles.container}>
        <View style={styles.fallbackTopBar}>
          <TouchableOpacity onPress={onBack} style={styles.circleBtnLight}>
            <ChevronLeftIcon color={COLORS.inkDeep} />
          </TouchableOpacity>
          <Text style={styles.fallbackTitle}>Detail Restoran</Text>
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
  const buka = isRestoranBukaSekarang(restoran.jamBuka, restoran.jamTutup);

  // Parallax & pull-zoom pada foto hero
  const heroTranslateY = scrollY.interpolate({
    inputRange: [-120, 0, HERO_HEIGHT],
    outputRange: [-36, 0, HERO_HEIGHT * 0.38],
    extrapolate: 'clamp',
  });
  const heroScale = scrollY.interpolate({
    inputRange: [-120, 0],
    outputRange: [1.14, 1],
    extrapolateRight: 'clamp',
  });
  const stickyBarOpacity = scrollY.interpolate({
    inputRange: [130, 195],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const renderMenuItem = (item: ItemMenu, idx: number) => {
    const thumbSource = failedMenuIds[item.id]
      ? resolveMenuImage({
          restoranId: item.restoranId,
          fotoUrl: null,
          kategori: item.kategori,
        })
      : resolveMenuImage(item);
    const isLast = idx === daftarMenu.length - 1;

    return (
      <View
        key={item.id}
        testID={`menu-item-${item.id}`}
        style={[
          styles.menuRow,
          !isLast && styles.menuRowBorder,
          !item.tersedia && styles.menuRowUnavailable,
        ]}>
        <View style={styles.menuInfo}>
          <View style={styles.menuTagRow}>
            <Text style={styles.menuCategory}>{item.kategori.toUpperCase()}</Text>
            {item.rekomendasi ? (
              <View style={styles.favBadge}>
                <StarIcon color={COLORS.brass} size={9} />
                <Text style={styles.favBadgeText}>Andalan</Text>
              </View>
            ) : null}
            {!item.tersedia ? (
              <View style={styles.soldBadge}>
                <Text style={styles.soldBadgeText}>Habis</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.menuName}>{item.nama}</Text>
          {item.deskripsi ? (
            <Text style={styles.menuDesc} numberOfLines={2}>
              {item.deskripsi}
            </Text>
          ) : null}
          <Text style={styles.menuPrice}>{formatRupiah(item.harga)}</Text>
        </View>

        <View style={styles.menuThumbWrap}>
          <Image
            source={thumbSource}
            style={styles.menuThumb}
            resizeMode="cover"
            onError={() =>
              setFailedMenuIds(prev => ({ ...prev, [item.id]: true }))
            }
          />
          {!item.tersedia ? (
            <View style={styles.thumbMutedOverlay} />
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Animated.ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}>
        <View style={styles.heroContainer}>
          <Animated.Image
            source={coverSource}
            style={[
              styles.heroImage,
              {
                transform: [
                  { translateY: heroTranslateY },
                  { scale: heroScale },
                ],
              },
            ]}
            resizeMode="cover"
            onError={() => setCoverFailed(true)}
          />
          <View style={styles.heroScrim} />
        </View>

        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />

          {errorMsg ? <FeedbackBanner type="error" message={errorMsg} /> : null}

          <FadeSlideIn offsetY={10} duration={280}>
            <View style={styles.eyebrowRow}>
              <Text style={styles.eyebrowText}>
                {restoran.kategori.toUpperCase()}
              </Text>
              <View style={styles.openIndicator}>
                <PulseDot
                  color={buka ? COLORS.successText : COLORS.textMuted}
                  haloColor={buka ? COLORS.successBorder : COLORS.border}
                  size={6}
                />
                <Text
                  style={[
                    styles.openText,
                    !buka && { color: COLORS.textMuted },
                  ]}>
                  {buka ? 'Sedang Buka' : 'Sedang Tutup'}
                </Text>
              </View>
            </View>

            <Text style={styles.restoName}>{restoran.nama}</Text>
            <Text style={styles.restoDesc}>{restoran.deskripsi}</Text>

            <View style={styles.statsStrip}>
              <View style={styles.statCell}>
                <View style={styles.statValueRow}>
                  <StarIcon color={COLORS.brass} size={12} />
                  <Text style={styles.statValue}>
                    {restoran.rating.toFixed(1)}
                  </Text>
                </View>
                <Text style={styles.statLabel}>
                  {restoran.totalUlasan > 0
                    ? `${restoran.totalUlasan} ulasan`
                    : 'Rating'}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {restoran.jamBuka}–{restoran.jamTutup}
                </Text>
                <Text style={styles.statLabel}>Jam Buka (WIB)</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {mejaAktif.length > 0 ? `${mejaAktif.length} meja` : '—'}
                </Text>
                <Text style={styles.statLabel}>
                  {maxKapasitas > 0
                    ? `Maks. ${maxKapasitas} tamu`
                    : 'Belum ada meja'}
                </Text>
              </View>
            </View>

            <View style={styles.contactBlock}>
              <View style={styles.contactRow}>
                <View style={styles.contactIconWrap}>
                  <PinIcon color={COLORS.primary} size={14} />
                </View>
                <Text style={styles.contactText}>
                  {restoran.alamat}, {restoran.kecamatan}, {restoran.kota}
                </Text>
              </View>
              <View style={styles.contactDivider} />
              <View style={styles.contactRow}>
                <View style={styles.contactIconWrap}>
                  <PhoneIcon color={COLORS.primary} size={14} />
                </View>
                <Text style={[styles.contactText, styles.tabularText]}>
                  {restoran.telepon || 'Nomor telepon belum tersedia'}
                </Text>
              </View>
            </View>
          </FadeSlideIn>

          <View style={styles.menuSection}>
            <View style={styles.menuHeader}>
              <View>
                <Text style={styles.menuEyebrow}>KURASI DAPUR</Text>
                <Text style={styles.sectionTitle}>
                  Daftar Menu ({daftarMenu.length})
                </Text>
              </View>
            </View>

            <SlidingSegmented
              variant="pill"
              value={menuTab}
              onChange={setMenuTab}
              style={styles.menuTabs}
              options={[
                { key: 'semua', label: 'Semua Menu', count: totalMenuCount },
                { key: 'tersedia', label: 'Tersedia' },
              ]}
            />

            {daftarMenu.length === 0 ? (
              <EmptyState
                title="Menu tidak tersedia"
                description={
                  hanyaTersedia
                    ? 'Seluruh menu saat ini sedang habis.'
                    : 'Restoran ini belum menambahkan daftar menu.'
                }
                actionLabel={hanyaTersedia ? 'Tampilkan Semua' : undefined}
                onAction={
                  hanyaTersedia ? () => setMenuTab('semua') : undefined
                }
              />
            ) : (
              <View style={styles.menuList}>
                {daftarMenu.map((item, idx) => renderMenuItem(item, idx))}
              </View>
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {/* Sticky header yang muncul halus saat scroll melewati foto hero */}
      <Animated.View
        pointerEvents="none"
        style={[styles.stickyBar, { opacity: stickyBarOpacity }]}>
        <Text style={styles.stickyTitle} numberOfLines={1}>
          {restoran.nama}
        </Text>
      </Animated.View>

      {/* Tombol kembali & segarkan mengambang di atas hero */}
      <View style={styles.floatingControls}>
        <TouchableOpacity
          testID="detail-resto-back-btn"
          onPress={onBack}
          style={styles.floatingCircleBtn}>
          <ChevronLeftIcon color={COLORS.inkDeep} size={19} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleRefresh}
          style={styles.floatingCircleBtn}>
          <RefreshIcon color={COLORS.inkDeep} size={16} />
        </TouchableOpacity>
      </View>

      <View style={styles.footerDock}>
        <View style={styles.footerMeta}>
          <Text style={styles.footerLabel}>KISARAN HARGA</Text>
          <Text style={styles.footerPrice}>{restoran.kisaranHarga}</Text>
        </View>
        <TactilePressable
          targetTestID="detail-ajukan-reservasi-btn"
          style={styles.ctaBtn}
          scaleTo={0.96}
          onPress={() => onAjukanReservasi(restoran.id)}>
          <Text style={styles.ctaText}>Reservasi Meja</Text>
          <ArrowRightIcon color="#FAF6F0" size={16} />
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
  loadingPad: {
    padding: 18,
  },
  fallbackTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    backgroundColor: COLORS.surface,
  },
  circleBtnLight: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    fontSize: 15,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  headerSpacer: {
    width: 38,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  heroContainer: {
    height: HERO_HEIGHT,
    overflow: 'hidden',
    backgroundColor: COLORS.inkCharcoal,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(26, 22, 20, 0.2)',
  },
  stickyBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 58,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 64,
  },
  stickyTitle: {
    fontSize: 15,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  floatingControls: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  floatingCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 253, 250, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(223, 215, 203, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW_SM,
  },
  sheet: {
    marginTop: -26,
    backgroundColor: COLORS.bgCanvas,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  eyebrowText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.5,
  },
  openIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  openText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.successText,
  },
  restoName: {
    fontSize: 27,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    lineHeight: 33,
    letterSpacing: -0.2,
  },
  restoDesc: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: 7,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border,
  },
  contactBlock: {
    marginTop: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 11,
  },
  contactIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactText: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  contactDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginLeft: 41,
  },
  menuSection: {
    marginTop: 26,
  },
  menuHeader: {
    marginBottom: 12,
  },
  menuEyebrow: {
    fontFamily: FONTS.extraBold,
    fontSize: 10,
    color: COLORS.brass,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 21,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
  },
  menuTabs: {
    marginBottom: 14,
  },
  menuList: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 15,
    ...SHADOW_SM,
  },
  menuRow: {
    flexDirection: 'row',
    paddingVertical: 15,
    gap: 13,
    alignItems: 'flex-start',
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  menuRowUnavailable: {
    opacity: 0.62,
  },
  menuInfo: {
    flex: 1,
  },
  menuTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  menuCategory: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  favBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.brassLight,
    borderWidth: 1,
    borderColor: COLORS.brassBorder,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  favBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.warningText,
  },
  soldBadge: {
    backgroundColor: COLORS.errorBg,
    borderWidth: 1,
    borderColor: COLORS.errorBorder,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  soldBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.errorText,
  },
  menuName: {
    fontSize: 15.5,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    lineHeight: 20,
  },
  menuDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 4,
  },
  menuPrice: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.primary,
    marginTop: 7,
    fontVariant: ['tabular-nums'],
  },
  menuThumbWrap: {
    width: 82,
    height: 82,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
  },
  menuThumb: {
    width: '100%',
    height: '100%',
  },
  thumbMutedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(247, 243, 236, 0.45)',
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
    gap: 14,
    ...SHADOW_DOCK,
  },
  footerMeta: {
    flex: 1,
  },
  footerLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
  },
  footerPrice: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.inkDeep,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  ctaText: {
    color: '#FAF6F0',
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    letterSpacing: 0.2,
  },
});
