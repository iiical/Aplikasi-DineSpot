import React, { useMemo, useState } from 'react';
import {
  Image,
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
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { Restoran } from '../../data/models';
import { extractErrorMessage } from '../../utils/formatters';

interface JelajahScreenProps {
  onSelectRestoran: (restoranId: string) => void;
}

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

  const renderCard = (item: Restoran) => {
    const inisial = item.nama
      .split(' ')
      .slice(0, 2)
      .map(part => part[0] ?? '')
      .join('')
      .toUpperCase();

    return (
      <TouchableOpacity
        key={item.id}
        testID={`resto-card-${item.id}`}
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => onSelectRestoran(item.id)}>
        {item.fotoUrl ? (
          <Image source={{ uri: item.fotoUrl }} style={styles.cardImage} />
        ) : (
          <View style={styles.cardPlaceholder}>
            <Text style={styles.placeholderInitial}>{inisial}</Text>
            <Text style={styles.placeholderBadge}>{item.kategori}</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.nama}
            </Text>
            <View style={styles.ratingPill}>
              <Text style={styles.ratingText}>
                ★ {item.rating.toFixed(1)}
              </Text>
            </View>
          </View>

          <Text style={styles.cardMeta}>
            {item.kategori} · Kec. {item.kecamatan}, {item.kota}
          </Text>
          <Text style={styles.cardDesc} numberOfLines={2}>
            {item.deskripsi}
          </Text>

          <View style={styles.cardFooter}>
            <Text style={styles.cardHours}>
              Buka {item.jamBuka} - {item.jamTutup} WIB
            </Text>
            <Text style={styles.cardPrice}>{item.kisaranHarga}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.heroBox}>
        <View style={styles.heroHeaderRow}>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitle}>Jelajah Kuliner Surakarta</Text>
            <Text style={styles.heroSubtitle}>
              Temukan restoran pilihan dan ajukan reservasi meja dengan mudah.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshChip}
            onPress={handleRefresh}
            disabled={isLoading}>
            <Text style={styles.refreshChipText}>Segarkan</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            testID="jelajah-search-input"
            style={styles.searchInput}
            value={kataKunci}
            onChangeText={setKataKunci}
            placeholder="Cari nama restoran (contoh: selat, sate, kopi)..."
            placeholderTextColor="#A8A29E"
            returnKeyType="search"
          />
          {kataKunci ? (
            <TouchableOpacity
              style={styles.clearSearchBtn}
              onPress={() => setKataKunci('')}>
              <Text style={styles.clearSearchText}>Hapus</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.filterSection}>
        <Text style={styles.filterLabel}>Kecamatan</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            testID="filter-kecamatan-semua"
            style={[styles.chip, !kecamatan && styles.chipActive]}
            onPress={() => setKecamatan('')}>
            <Text
              style={[styles.chipText, !kecamatan && styles.chipTextActive]}>
              Semua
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

        <Text style={styles.filterLabel}>Kategori Masakan</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            testID="filter-kategori-semua"
            style={[styles.chip, !kategori && styles.chipActive]}
            onPress={() => setKategori('')}>
            <Text style={[styles.chipText, !kategori && styles.chipTextActive]}>
              Semua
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
      </View>

      <View style={styles.resultHeader}>
        <Text style={styles.resultCount}>
          Menampilkan {filteredRestoran.length} restoran
        </Text>
        {hasActiveFilter ? (
          <TouchableOpacity onPress={handleResetFilter}>
            <Text style={styles.resetLink}>Reset Filter</Text>
          </TouchableOpacity>
        ) : null}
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
        <LoadingState message="Memuat daftar restoran Surakarta..." />
      ) : filteredRestoran.length === 0 ? (
        <EmptyState
          testID="jelajah-empty-state"
          title="Restoran tidak ditemukan"
          description="Tidak ada restoran yang cocok dengan pencarian dan kombinasi filter kecamatan/kategori saat ini."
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
    backgroundColor: '#F7F4EF',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  heroBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 14,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  heroTextWrap: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1917',
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 4,
    lineHeight: 18,
  },
  refreshChip: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  refreshChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A3412',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#FAF5F0',
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1C1917',
  },
  clearSearchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  clearSearchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
  },
  filterSection: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#44403C',
    marginBottom: 6,
    marginTop: 6,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6D3D1',
  },
  chipActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#44403C',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultCount: {
    fontSize: 13,
    fontWeight: '600',
    color: '#57534E',
  },
  resetLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    overflow: 'hidden',
    marginBottom: 14,
  },
  cardImage: {
    width: '100%',
    height: 140,
  },
  cardPlaceholder: {
    height: 112,
    backgroundColor: '#7C2D12',
    padding: 14,
    justifyContent: 'space-between',
  },
  placeholderInitial: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFEDD5',
  },
  placeholderBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cardBody: {
    padding: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1917',
  },
  ratingPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  cardMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9A3412',
    marginTop: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 6,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F4',
  },
  cardHours: {
    fontSize: 12,
    fontWeight: '600',
    color: '#44403C',
  },
  cardPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1917',
  },
});
