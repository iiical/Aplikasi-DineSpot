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
import { SearchIcon } from '../../components/Icons';
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { Restoran } from '../../data/models';
import { COLORS, SHADOW_SM } from '../../theme/tokens';
import { extractErrorMessage } from '../../utils/formatters';

interface JelajahScreenProps {
  onSelectRestoran: (restoranId: string) => void;
}

const COVER_THEMES = [
  { bg: '#6E2314', orb: 'rgba(254, 215, 170, 0.14)' },
  { bg: '#8C2D19', orb: 'rgba(254, 243, 199, 0.14)' },
  { bg: '#5C3A21', orb: 'rgba(253, 230, 138, 0.13)' },
];

export function JelajahScreen({
  onSelectRestoran,
}: JelajahScreenProps): React.JSX.Element {
  const { repo, snapshot } = useDineSpot();

  const [kataKunci, setKataKunci] = useState('');
  const [kecamatan, setKecamatan] = useState<string>('');
  const [kategori, setKategori] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const hasActiveFilter = Boolean(kataKunci.trim() || kecamatan || kategori);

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
      await repo.prosesKedaluwarsa();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const renderCard = (item: Restoran, index: number) => {
    const inisial = item.nama
      .split(' ')
      .slice(0, 2)
      .map(part => part[0] ?? '')
      .join('')
      .toUpperCase();
    const theme = COVER_THEMES[index % COVER_THEMES.length];

    return (
      <TouchableOpacity
        key={item.id}
        testID={`resto-card-${item.id}`}
        style={styles.card}
        activeOpacity={0.9}
        onPress={() => onSelectRestoran(item.id)}>
        {item.fotoUrl ? (
          <Image source={{ uri: item.fotoUrl }} style={styles.cardImage} />
        ) : (
          <View style={[styles.cardCover, { backgroundColor: theme.bg }]}>
            <View
              style={[styles.coverOrbBig, { backgroundColor: theme.orb }]}
            />
            <View
              style={[styles.coverOrbSmall, { backgroundColor: theme.orb }]}
            />
            <View style={styles.coverTopRow}>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryPillText}>{item.kategori}</Text>
              </View>
              <View style={styles.ratingPill}>
                <Text style={styles.ratingText}>
                  ★ {item.rating.toFixed(1)}
                </Text>
              </View>
            </View>
            <Text style={styles.coverInitial}>{inisial}</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.nama}
          </Text>
          <Text style={styles.cardSub}>
            {item.kecamatan} · {item.jamBuka}–{item.jamTutup} WIB
          </Text>
          <View style={styles.cardFooter}>
            <Text style={styles.cardPrice}>{item.kisaranHarga}</Text>
            <View style={styles.openDetailPill}>
              <Text style={styles.openDetailText}>Lihat Menu ›</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={handleRefresh}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }>
      <Text style={styles.headline}>Mau makan di mana?</Text>

      <View style={styles.searchBarWrap}>
        <View style={styles.searchInputBox}>
          <SearchIcon color={COLORS.textMuted} size={16} />
          <TextInput
            testID="jelajah-search-input"
            style={styles.searchInput}
            value={kataKunci}
            onChangeText={setKataKunci}
            placeholder="Cari restoran di Solo..."
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="search"
          />
          {kataKunci ? (
            <TouchableOpacity onPress={() => setKataKunci('')}>
              <Text style={styles.clearInputText}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {hasActiveFilter ? (
          <TouchableOpacity
            onPress={handleResetFilter}
            style={styles.resetChip}>
            <Text style={styles.resetChipText}>Reset</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}>
        <TouchableOpacity
          testID="filter-kecamatan-semua"
          style={[styles.chip, !kecamatan && styles.chipActive]}
          onPress={() => setKecamatan('')}>
          <Text style={[styles.chipText, !kecamatan && styles.chipTextActive]}>
            Semua Area
          </Text>
        </TouchableOpacity>
        {daftarKecamatan.map(item => {
          const active = kecamatan === item;
          return (
            <TouchableOpacity
              key={item}
              testID={`filter-kecamatan-${item}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setKecamatan(active ? '' : item)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, styles.secondChipRow]}>
        <TouchableOpacity
          testID="filter-kategori-semua"
          style={[styles.chip, !kategori && styles.chipActive]}
          onPress={() => setKategori('')}>
          <Text style={[styles.chipText, !kategori && styles.chipTextActive]}>
            Semua Sajian
          </Text>
        </TouchableOpacity>
        {daftarKategori.map(item => {
          const active = kategori === item;
          return (
            <TouchableOpacity
              key={item}
              testID={`filter-kategori-${item}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setKategori(active ? '' : item)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {errorMsg ? (
        <FeedbackBanner
          type="error"
          message={errorMsg}
          actionLabel="Coba Lagi"
          onAction={handleRefresh}
        />
      ) : null}

      {isLoading ? (
        <LoadingState message="Memuat restoran..." />
      ) : filteredRestoran.length === 0 ? (
        <EmptyState
          testID="jelajah-empty-state"
          title="Restoran tidak ditemukan"
          description="Coba kata kunci atau kombinasi filter lainnya."
          actionLabel={hasActiveFilter ? 'Reset Filter' : undefined}
          onAction={hasActiveFilter ? handleResetFilter : undefined}
        />
      ) : (
        filteredRestoran.map(renderCard)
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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  headline: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    gap: 8,
    ...SHADOW_SM,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  clearInputText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
    paddingHorizontal: 4,
  },
  resetChip: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  resetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 8,
  },
  secondChipRow: {
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    marginBottom: 16,
    ...SHADOW_SM,
  },
  cardImage: {
    width: '100%',
    height: 148,
  },
  cardCover: {
    height: 124,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  coverOrbBig: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    right: -32,
    bottom: -45,
  },
  coverOrbSmall: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    right: 68,
    bottom: -24,
  },
  coverTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  ratingPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.warningText,
  },
  coverInitial: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFEDD5',
    letterSpacing: 1,
  },
  cardBody: {
    padding: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 3,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  cardPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  openDetailPill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  openDetailText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
