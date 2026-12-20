import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
} from '../../components/StateViews';
import { useDineSpot } from '../../context/DineSpotContext';
import { ItemMenu } from '../../data/models';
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
        <LoadingState message="Memuat detail restoran..." />
      </View>
    );
  }

  if (!restoran) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Text style={styles.backText}>← Kembali</Text>
          </TouchableOpacity>
        </View>
        <EmptyState
          title="Restoran tidak ditemukan"
          description={
            errorMsg ?? 'Data restoran tidak tersedia atau sudah dihapus.'
          }
          actionLabel="Kembali ke Jelajah"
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
          <Text style={styles.menuName}>{item.nama}</Text>
          <View style={styles.menuTagRow}>
            <Text style={styles.menuCategory}>{item.kategori}</Text>
            {item.rekomendasi ? (
              <View style={styles.recBadge}>
                <Text style={styles.recBadgeText}>Rekomendasi</Text>
              </View>
            ) : null}
            {!item.tersedia ? (
              <View style={styles.soldOutBadge}>
                <Text style={styles.soldOutText}>Habis</Text>
              </View>
            ) : null}
          </View>
        </View>
        <Text style={styles.menuPrice}>{formatRupiah(item.harga)}</Text>
      </View>
      <Text style={styles.menuDesc}>{item.deskripsi}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Detail Restoran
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
            <Text style={styles.coverInitial}>{inisial}</Text>
            <Text style={styles.coverCategory}>{restoran.kategori}</Text>
          </View>
        )}

        <View style={styles.infoCard}>
          <View style={styles.titleRow}>
            <Text style={styles.restoName}>{restoran.nama}</Text>
            <View style={styles.ratingBox}>
              <Text style={styles.ratingText}>
                ★ {restoran.rating.toFixed(1)} ({restoran.totalUlasan})
              </Text>
            </View>
          </View>

          <Text style={styles.restoCategory}>{restoran.kategori}</Text>
          <Text style={styles.restoDesc}>{restoran.deskripsi}</Text>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Alamat</Text>
              <Text style={styles.metaValue}>
                {restoran.alamat}, Kec. {restoran.kecamatan}, {restoran.kota}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Jam Buka</Text>
              <Text style={styles.metaValue}>
                {restoran.jamBuka} - {restoran.jamTutup} WIB
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Kisaran</Text>
              <Text style={styles.metaValue}>{restoran.kisaranHarga}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Telepon</Text>
              <Text style={styles.metaValue}>{restoran.telepon}</Text>
            </View>
          </View>
        </View>

        <View style={styles.menuSectionHeader}>
          <Text style={styles.sectionTitle}>Daftar Menu ({daftarMenu.length})</Text>
          <TouchableOpacity
            style={[
              styles.filterToggle,
              hanyaTersedia && styles.filterToggleActive,
            ]}
            onPress={() => setHanyaTersedia(prev => !prev)}>
            <Text
              style={[
                styles.filterToggleText,
                hanyaTersedia && styles.filterToggleTextActive,
              ]}>
              {hanyaTersedia ? 'Hanya Tersedia ✓' : 'Semua Menu'}
            </Text>
          </TouchableOpacity>
        </View>

        {daftarMenu.length === 0 ? (
          <EmptyState
            title="Belum ada menu ditampilkan"
            description="Tidak ada item menu yang tersedia untuk filter saat ini."
            actionLabel={hanyaTersedia ? 'Tampilkan Semua Menu' : undefined}
            onAction={hanyaTersedia ? () => setHanyaTersedia(false) : undefined}
          />
        ) : (
          daftarMenu.map(renderMenuItem)
        )}
      </ScrollView>

      <View style={styles.footerBar}>
        <TouchableOpacity
          testID="detail-ajukan-reservasi-btn"
          style={styles.ctaBtn}
          onPress={() => onAjukanReservasi(restoran.id)}>
          <Text style={styles.ctaText}>Ajukan Reservasi Meja</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E7E5E4',
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#9A3412',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    flex: 1,
    textAlign: 'center',
  },
  refreshBtn: {
    paddingVertical: 4,
    paddingLeft: 8,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9A3412',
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
    height: 180,
    borderRadius: 16,
    marginBottom: 14,
  },
  coverPlaceholder: {
    height: 150,
    borderRadius: 16,
    backgroundColor: '#7C2D12',
    padding: 18,
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  coverInitial: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFEDD5',
  },
  coverCategory: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 18,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  restoName: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1917',
  },
  ratingBox: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  restoCategory: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A3412',
    marginTop: 4,
  },
  restoDesc: {
    fontSize: 14,
    color: '#44403C',
    lineHeight: 20,
    marginTop: 8,
  },
  metaList: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F4',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metaLabel: {
    width: 78,
    fontSize: 13,
    fontWeight: '700',
    color: '#78716C',
  },
  metaValue: {
    flex: 1,
    fontSize: 13,
    color: '#1C1917',
    fontWeight: '500',
  },
  menuSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1C1917',
  },
  filterToggle: {
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
  },
  filterToggleActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  filterToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#44403C',
  },
  filterToggleTextActive: {
    color: '#FFFFFF',
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7E5E4',
    marginBottom: 10,
  },
  menuCardUnavailable: {
    opacity: 0.65,
  },
  menuTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  menuNameWrap: {
    flex: 1,
  },
  menuName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1917',
  },
  menuTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  menuCategory: {
    fontSize: 12,
    color: '#78716C',
    fontWeight: '600',
  },
  recBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9A3412',
  },
  soldOutBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  soldOutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#991B1B',
  },
  menuPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: '#9A3412',
  },
  menuDesc: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 6,
    lineHeight: 18,
  },
  footerBar: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E7E5E4',
  },
  ctaBtn: {
    backgroundColor: '#9A3412',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
