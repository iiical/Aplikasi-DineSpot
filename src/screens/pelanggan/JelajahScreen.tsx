import React, { useMemo, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRightIcon,
  ClockIcon,
  CloseIcon,
  PinIcon,
  SearchIcon,
  StarIcon,
} from '../../components/Icons';
import {
  EditorialDivider,
  EditorialSkeleton,
  FadeSlideIn,
  PulseDot,
  TactilePressable,
} from '../../components/pelanggan/MotionPrimitives';
import { EmptyState, FeedbackBanner } from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { Restoran } from '../../data/models';
import { COLORS, FONTS, FONT_DISPLAY, SHADOW_MD, SHADOW_SM } from '../../theme/tokens';
import {
  extractErrorMessage,
  formatTanggalPendekWib,
} from '../../utils/formatters';
import { resolveRestoranImage } from '../../utils/mediaAssets';
import {
  getShortFirstName,
  getWaktuGreetingWib,
  isRestoranBukaSekarang,
} from './pelangganHelpers';

interface JelajahScreenProps {
  onSelectRestoran: (restoranId: string) => void;
  onOpenReservasi?: (reservasiId: string) => void;
}

export function JelajahScreen({
  onSelectRestoran,
  onOpenReservasi,
}: JelajahScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();
  const sesi = snapshot.sesiAktif;

  const [kataKunci, setKataKunci] = useState('');
  const [kecamatan, setKecamatan] = useState<string>('');
  const [kategori, setKategori] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const allRestoran = useMemo(() => {
    try {
      return repo.getDaftarRestoran({ hanyaAktif: true });
    } catch {
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, snapshot.version]);

  const daftarKecamatan = useMemo(() => {
    return Array.from(new Set(allRestoran.map(r => r.kecamatan))).sort();
  }, [allRestoran]);

  const daftarKategori = useMemo(() => {
    return Array.from(new Set(allRestoran.map(r => r.kategori))).sort();
  }, [allRestoran]);

  const filteredRestoran = useMemo(() => {
    try {
      setErrorMsg(null);
      return repo.getDaftarRestoran({
        kataKunci,
        kecamatan: kecamatan || undefined,
        kategori: kategori || undefined,
        hanyaAktif: true,
      });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, snapshot.version, kataKunci, kecamatan, kategori]);

  // Reservasi aktif paling relevan untuk ditampilkan sebagai strip cepat
  const activeReservasi = useMemo(() => {
    if (!sesi || !onOpenReservasi) {
      return null;
    }
    const list = snapshot.tables.reservasi.filter(
      r =>
        r.akunId === sesi.akunId &&
        (r.status === 'DIKONFIRMASI' || r.status === 'MENUNGGU'),
    );
    const confirmed = list.find(r => r.status === 'DIKONFIRMASI');
    return confirmed ?? list[0] ?? null;
  }, [sesi, snapshot.tables.reservasi, onOpenReservasi]);

  const activePassMeta = useMemo(() => {
    if (!activeReservasi) {
      return null;
    }
    const resto = snapshot.tables.restoran.find(
      r => r.id === activeReservasi.restoranId,
    );
    const slot = snapshot.tables.slot.find(
      s => s.id === activeReservasi.slotId,
    );
    return { resto, slot };
  }, [activeReservasi, snapshot.tables.restoran, snapshot.tables.slot]);

  const hasActiveFilter = Boolean(kataKunci.trim() || kecamatan || kategori);
  const greeting = getWaktuGreetingWib();
  const firstName = sesi ? getShortFirstName(sesi.nama) : null;

  const handleResetFilter = () => {
    setKataKunci('');
    setKecamatan('');
    setKategori('');
    setErrorMsg(null);
  };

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

  const renderFeaturedCard = (item: Restoran) => {
    const imgSource = failedImages[item.id]
      ? resolveRestoranImage({ id: item.id, fotoUrl: null, kategori: item.kategori })
      : resolveRestoranImage(item);
    const buka = isRestoranBukaSekarang(item.jamBuka, item.jamTutup);

    return (
      <FadeSlideIn key={item.id} delay={40} offsetY={16}>
        <TactilePressable
          targetTestID={`resto-card-${item.id}`}
          style={styles.heroCard}
          onPress={() => onSelectRestoran(item.id)}
          scaleTo={0.98}>
          <View style={styles.heroMediaWrap}>
            <Image
              source={imgSource}
              style={styles.fullImage}
              resizeMode="cover"
              onError={() =>
                setFailedImages(prev => ({ ...prev, [item.id]: true }))
              }
            />
            <View style={styles.heroScrimTop} />
            <View style={styles.heroScrimBottom} />

            <View style={styles.heroTopRow}>
              <View style={styles.statusStamp}>
                <PulseDot
                  color={buka ? '#3D9970' : '#B5A89C'}
                  haloColor={buka ? '#6EE7B7' : '#D6CFC7'}
                  size={6}
                />
                <Text style={styles.statusStampText}>
                  {buka ? 'Buka' : 'Tutup'}
                </Text>
              </View>

              <View style={styles.ratingStamp}>
                <StarIcon color={COLORS.brass} size={11} />
                <Text style={styles.ratingStampValue}>
                  {item.rating.toFixed(1)}
                </Text>
                {item.totalUlasan > 0 ? (
                  <Text style={styles.ratingStampCount}>
                    ({item.totalUlasan})
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.heroOverlayBottom}>
              <Text style={styles.heroCategory}>
                {item.kategori.toUpperCase()}
              </Text>
              <Text style={styles.heroTitle} numberOfLines={2}>
                {item.nama}
              </Text>
              <View style={styles.heroMetaRow}>
                <PinIcon color="rgba(250, 246, 240, 0.85)" size={12} />
                <Text style={styles.heroMetaText} numberOfLines={1}>
                  {item.kecamatan}, {item.kota}
                </Text>
                <Text style={styles.heroDot}>·</Text>
                <Text style={styles.heroMetaText}>
                  {item.jamBuka}–{item.jamTutup}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.heroFooter}>
            <View>
              <Text style={styles.heroFooterLabel}>KISARAN HARGA</Text>
              <Text style={styles.heroPrice}>{item.kisaranHarga}</Text>
            </View>
            <View style={styles.heroActionWrap}>
              <Text style={styles.heroActionText}>Lihat Meja &amp; Menu</Text>
              <ArrowRightIcon color={COLORS.primary} size={15} />
            </View>
          </View>
        </TactilePressable>
      </FadeSlideIn>
    );
  };

  const renderEditorialRow = (item: Restoran, index: number) => {
    const imgSource = failedImages[item.id]
      ? resolveRestoranImage({ id: item.id, fotoUrl: null, kategori: item.kategori })
      : resolveRestoranImage(item);
    const buka = isRestoranBukaSekarang(item.jamBuka, item.jamTutup);

    return (
      <FadeSlideIn
        key={item.id}
        delay={Math.min(260, 80 + index * 55)}
        offsetY={12}>
        <TactilePressable
          targetTestID={`resto-card-${item.id}`}
          style={styles.rowCard}
          onPress={() => onSelectRestoran(item.id)}
          scaleTo={0.985}>
          <View style={styles.rowMediaWrap}>
            <Image
              source={imgSource}
              style={styles.fullImage}
              resizeMode="cover"
              onError={() =>
                setFailedImages(prev => ({ ...prev, [item.id]: true }))
              }
            />
            <View style={styles.rowRatingTag}>
              <StarIcon color={COLORS.brass} size={10} />
              <Text style={styles.rowRatingText}>
                {item.rating.toFixed(1)}
              </Text>
            </View>
          </View>

          <View style={styles.rowBody}>
            <View style={styles.rowEyebrow}>
              <Text style={styles.rowCategory} numberOfLines={1}>
                {item.kategori.toUpperCase()}
              </Text>
              <View style={styles.rowOpenTag}>
                <View
                  style={[
                    styles.miniDot,
                    { backgroundColor: buka ? COLORS.successText : COLORS.textMuted },
                  ]}
                />
                <Text
                  style={[
                    styles.rowOpenText,
                    !buka && { color: COLORS.textMuted },
                  ]}>
                  {buka ? 'Buka' : 'Tutup'}
                </Text>
              </View>
            </View>

            <Text style={styles.rowTitle} numberOfLines={2}>
              {item.nama}
            </Text>

            <View style={styles.rowInfoLine}>
              <PinIcon color={COLORS.textMuted} size={11} />
              <Text style={styles.rowInfoText} numberOfLines={1}>
                {item.kecamatan}
              </Text>
              <Text style={styles.rowInfoSep}>·</Text>
              <ClockIcon color={COLORS.textMuted} size={11} />
              <Text style={styles.rowInfoText}>
                {item.jamBuka}–{item.jamTutup}
              </Text>
            </View>

            <View style={styles.rowFooter}>
              <Text style={styles.rowPrice}>{item.kisaranHarga}</Text>
              <ArrowRightIcon color={COLORS.primary} size={14} />
            </View>
          </View>
        </TactilePressable>
        <View style={styles.rowDivider} />
      </FadeSlideIn>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={handleRefresh}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }>
      <FadeSlideIn offsetY={8} duration={260}>
        <View style={styles.masthead}>
          <View style={styles.mastheadLeft}>
            <Text style={styles.greeting}>
              {greeting.toUpperCase()}
              {firstName ? `, ${firstName.toUpperCase()}` : ' · SURAKARTA'}
            </Text>
            <Text style={styles.headline}>Temukan Meja di Solo</Text>
          </View>
          <View style={styles.countStamp}>
            <Text style={styles.countNumber}>
              {String(filteredRestoran.length).padStart(2, '0')}
            </Text>
            <Text style={styles.countLabel}>TEMPAT</Text>
          </View>
        </View>
      </FadeSlideIn>

      {activeReservasi && activePassMeta && onOpenReservasi ? (
        <FadeSlideIn delay={60} offsetY={10}>
          <TactilePressable
            targetTestID="jelajah-active-pass"
            style={styles.activePass}
            scaleTo={0.985}
            onPress={() => onOpenReservasi(activeReservasi.id)}>
            <View style={styles.activePassLeft}>
              <View style={styles.activePassBadgeRow}>
                <PulseDot
                  color={
                    activeReservasi.status === 'DIKONFIRMASI'
                      ? '#4ADE80'
                      : '#FBBF24'
                  }
                  size={6}
                />
                <Text style={styles.activePassLabel}>
                  {activeReservasi.status === 'DIKONFIRMASI'
                    ? 'RESERVASI DIKONFIRMASI'
                    : 'MENUNGGU KONFIRMASI'}
                </Text>
              </View>
              <Text style={styles.activePassResto} numberOfLines={1}>
                {activePassMeta.resto?.nama ?? 'Restoran'}
              </Text>
              <Text style={styles.activePassMeta}>
                {activePassMeta.slot
                  ? `${formatTanggalPendekWib(activePassMeta.slot.tanggal)} · ${activePassMeta.slot.jamMulai} WIB`
                  : ''}{' '}
                · {activeReservasi.jumlahTamu} tamu
              </Text>
            </View>
            <View style={styles.activePassRight}>
              {activeReservasi.status === 'DIKONFIRMASI' ? (
                <Text style={styles.activePassCode}>
                  {activeReservasi.kodeReservasi}
                </Text>
              ) : null}
              <View style={styles.activePassArrow}>
                <ArrowRightIcon color="#FAF6F0" size={14} />
              </View>
            </View>
          </TactilePressable>
        </FadeSlideIn>
      ) : null}

      <View style={styles.searchRow}>
        <View
          style={[
            styles.searchBox,
            searchFocused && styles.searchBoxFocused,
          ]}>
          <SearchIcon
            color={searchFocused ? COLORS.primary : COLORS.textMuted}
            size={16}
          />
          <TextInput
            testID="jelajah-search-input"
            style={styles.searchInput}
            value={kataKunci}
            onChangeText={setKataKunci}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Cari selat, sate, kopi, atau area..."
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="search"
          />
          {kataKunci ? (
            <TouchableOpacity
              onPress={() => setKataKunci('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.clearBtn}>
              <CloseIcon color={COLORS.textSecondary} size={11} />
            </TouchableOpacity>
          ) : null}
        </View>
        {hasActiveFilter ? (
          <TouchableOpacity
            onPress={handleResetFilter}
            style={styles.resetBtn}>
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.filterGroup}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            testID="filter-kecamatan-semua"
            style={[styles.areaChip, !kecamatan && styles.areaChipActive]}
            onPress={() => setKecamatan('')}>
            <Text
              style={[
                styles.areaChipText,
                !kecamatan && styles.areaChipTextActive,
              ]}>
              Semua Area
            </Text>
          </TouchableOpacity>
          {daftarKecamatan.map(item => {
            const active = kecamatan === item;
            return (
              <TouchableOpacity
                key={item}
                testID={`filter-kecamatan-${item}`}
                style={[styles.areaChip, active && styles.areaChipActive]}
                onPress={() => setKecamatan(active ? '' : item)}>
                <Text
                  style={[
                    styles.areaChipText,
                    active && styles.areaChipTextActive,
                  ]}>
                  {item}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            testID="filter-kategori-semua"
            style={[styles.catChip, !kategori && styles.catChipActive]}
            onPress={() => setKategori('')}>
            <Text
              style={[
                styles.catChipText,
                !kategori && styles.catChipTextActive,
              ]}>
              Semua Sajian
            </Text>
          </TouchableOpacity>
          {daftarKategori.map(item => {
            const active = kategori === item;
            return (
              <TouchableOpacity
                key={item}
                testID={`filter-kategori-${item}`}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setKategori(active ? '' : item)}>
                <Text
                  style={[
                    styles.catChipText,
                    active && styles.catChipTextActive,
                  ]}>
                  {item}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {errorMsg ? (
        <FeedbackBanner
          type="error"
          message={errorMsg}
          actionLabel="Coba Lagi"
          onAction={handleRefresh}
        />
      ) : null}

      {isLoading ? (
        <EditorialSkeleton rows={2} />
      ) : filteredRestoran.length === 0 ? (
        <EmptyState
          testID="jelajah-empty-state"
          title="Belum ada tempat yang cocok"
          description="Ubah kata kunci pencarian atau longgarkan pilihan area dan sajian."
          actionLabel={hasActiveFilter ? 'Atur Ulang Filter' : undefined}
          onAction={hasActiveFilter ? handleResetFilter : undefined}
        />
      ) : (
        <View style={styles.listSection}>
          {renderFeaturedCard(filteredRestoran[0])}

          {filteredRestoran.length > 1 ? (
            <>
              <EditorialDivider
                label="Rekomendasi Lainnya"
                style={styles.sectionDivider}
              />
              <View style={styles.editorialList}>
                {filteredRestoran
                  .slice(1)
                  .map((item, idx) => renderEditorialRow(item, idx))}
              </View>
            </>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 108,
  },
  masthead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  mastheadLeft: {
    flex: 1,
  },
  greeting: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.primary,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  headline: {
    fontSize: 27,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    letterSpacing: -0.3,
    lineHeight: 32,
  },
  countStamp: {
    alignItems: 'center',
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
    paddingVertical: 2,
  },
  countNumber: {
    fontSize: 20,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
  },
  countLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
    marginTop: 1,
  },
  activePass: {
    backgroundColor: COLORS.inkDeep,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...SHADOW_MD,
  },
  activePassLeft: {
    flex: 1,
  },
  activePassBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
    marginLeft: -3,
  },
  activePassLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 9,
    color: '#DFC7A0',
    letterSpacing: 1.2,
  },
  activePassResto: {
    fontSize: 15,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
  },
  activePassMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: 'rgba(250, 246, 240, 0.72)',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  activePassRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  activePassCode: {
    fontFamily: FONTS.extraBold,
    fontSize: 11,
    color: COLORS.inkDeep,
    backgroundColor: '#DFC7A0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums'],
  },
  activePassArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(250, 246, 240, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    gap: 9,
    ...SHADOW_SM,
  },
  searchBoxFocused: {
    borderColor: COLORS.primary,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  resetBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  filterGroup: {
    gap: 8,
    marginBottom: 18,
  },
  chipRow: {
    gap: 7,
    paddingRight: 12,
  },
  areaChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  areaChipActive: {
    backgroundColor: COLORS.inkDeep,
    borderColor: COLORS.inkDeep,
  },
  areaChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  areaChipTextActive: {
    color: '#FAF6F0',
    fontFamily: FONTS.bold,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primaryBorder,
  },
  catChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  catChipTextActive: {
    color: COLORS.primary,
    fontFamily: FONTS.bold,
  },
  listSection: {
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW_MD,
  },
  heroMediaWrap: {
    height: 218,
    position: 'relative',
    backgroundColor: COLORS.inkCharcoal,
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  heroScrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 76,
    backgroundColor: 'rgba(26, 22, 20, 0.24)',
  },
  heroScrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 118,
    backgroundColor: 'rgba(26, 22, 20, 0.56)',
  },
  heroTopRow: {
    position: 'absolute',
    top: 13,
    left: 13,
    right: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusStamp: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 22, 20, 0.72)',
    paddingLeft: 6,
    paddingRight: 10,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 2,
  },
  statusStampText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: '#FAF6F0',
  },
  ratingStamp: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 253, 250, 0.96)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
  },
  ratingStampValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  ratingStampCount: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  heroOverlayBottom: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
  },
  heroCategory: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: '#DFC7A0',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 22,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
    lineHeight: 27,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
  },
  heroMetaText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: 'rgba(250, 246, 240, 0.88)',
    fontVariant: ['tabular-nums'],
  },
  heroDot: {
    color: 'rgba(250, 246, 240, 0.55)',
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: COLORS.surface,
  },
  heroFooterLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 1.1,
  },
  heroPrice: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.inkDeep,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  heroActionWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  heroActionText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  sectionDivider: {
    marginTop: 22,
    marginBottom: 14,
  },
  editorialList: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOW_SM,
  },
  rowCard: {
    flexDirection: 'row',
    paddingVertical: 14,
    gap: 13,
    alignItems: 'stretch',
  },
  rowMediaWrap: {
    width: 102,
    height: 106,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
    position: 'relative',
  },
  rowRatingTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 253, 250, 0.94)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rowRatingText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10.5,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  rowBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 1,
  },
  rowEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  rowCategory: {
    fontFamily: FONTS.extraBold,
    fontSize: 9.5,
    color: COLORS.primary,
    letterSpacing: 1.1,
    flex: 1,
  },
  rowOpenTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  rowOpenText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.successText,
  },
  rowTitle: {
    fontSize: 16,
    fontFamily: FONT_DISPLAY,
    color: COLORS.inkDeep,
    lineHeight: 21,
    marginTop: 2,
  },
  rowInfoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  rowInfoText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  rowInfoSep: {
    color: COLORS.textMuted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  rowPrice: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.inkDeep,
    fontVariant: ['tabular-nums'],
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
});
