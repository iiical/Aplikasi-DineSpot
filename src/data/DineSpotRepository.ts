import {
  AjukanReservasiInput,
  AkunPublik,
  Alokasi,
  CatatKunjunganInput,
  DaftarMitraInput,
  DaftarPelangganInput,
  DineSpotSnapshot,
  FilterRestoran,
  HasilKedaluwarsa,
  HasilKonfirmasi,
  InfoKetersediaanSlot,
  ItemMenu,
  Meja,
  PeranAkun,
  Reservasi,
  Restoran,
  SesiAktif,
  Slot,
  StatusSlot,
  TableCounts,
  TambahMejaInput,
  TambahMenuInput,
  TambahSlotInput,
  UbahMejaInput,
  UbahMenuInput,
  UbahRestoranInput,
} from './models';

export type SnapshotListener = (snapshot: DineSpotSnapshot) => void;

/**
 * Adapter opsional bila tim ingin menambahkan persistensi disk
 * (mis. AsyncStorage, SQLite, MMKV, atau API backend) tanpa mengubah UI.
 */
export interface DineSpotStorageAdapter {
  load(): Promise<string | null>;
  save(serialized: string): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Kontrak tunggal lapisan database DineSpot agar Person 2 & Person 3
 * dapat mengonsumsi data tanpa terikat implementasi penyimpanan.
 */
export interface DineSpotRepository {
  // Snapshot & reaktivitas
  getSnapshot(): DineSpotSnapshot;
  getTableCounts(): TableCounts;
  subscribe(listener: SnapshotListener): () => void;
  resetDatabase(baseDate?: Date): Promise<void>;
  exportSnapshotJson(): string;
  importSnapshotJson(serialized: string): Promise<void>;
  hydrateFromAdapter(): Promise<boolean>;

  // F01: Autentikasi & Pindah Mode
  login(email: string, password: string): Promise<SesiAktif>;
  daftarPelanggan(input: DaftarPelangganInput): Promise<SesiAktif>;
  daftarMitra(input: DaftarMitraInput): Promise<SesiAktif>;
  logout(): Promise<void>;
  pindahMode(modeTujuan: PeranAkun): Promise<SesiAktif>;
  getAkunPublikById(akunId: string): AkunPublik | null;

  // Direktori Restoran, Menu, Meja & Slot
  getDaftarRestoran(filter?: FilterRestoran): Restoran[];
  getRestoranById(restoranId: string): Restoran | null;
  ubahProfilRestoran(
    restoranId: string,
    input: UbahRestoranInput,
  ): Promise<Restoran>;
  getMenuByRestoran(restoranId: string, hanyaTersedia?: boolean): ItemMenu[];
  tambahMenu(input: TambahMenuInput): Promise<ItemMenu>;
  ubahMenu(menuId: string, input: UbahMenuInput): Promise<ItemMenu>;
  ubahStatusMenu(menuId: string, tersedia: boolean): Promise<ItemMenu>;
  getMejaByRestoran(restoranId: string, hanyaAktif?: boolean): Meja[];
  tambahMeja(input: TambahMejaInput): Promise<Meja>;
  ubahMeja(mejaId: string, input: UbahMejaInput): Promise<Meja>;
  ubahStatusMeja(mejaId: string, aktif: boolean): Promise<Meja>;
  getSlotByRestoran(
    restoranId: string,
    tanggal?: string,
  ): InfoKetersediaanSlot[];
  tambahSlot(input: TambahSlotInput): Promise<Slot>;
  ubahStatusSlot(slotId: string, statusSlot: StatusSlot): Promise<Slot>;

  // Reservasi & Alokasi (BR01–BR06)
  getReservasiByAkun(akunId?: string): Reservasi[];
  getReservasiByRestoran(restoranId: string): Reservasi[];
  getAlokasiByReservasi(reservasiId: string): Alokasi | null;
  getReservasiByKode(kodeReservasi: string): Reservasi | null;
  ajukanReservasi(input: AjukanReservasiInput): Promise<Reservasi>;
  konfirmasiReservasi(
    reservasiId: string,
    options?: { nowIso?: string },
  ): Promise<HasilKonfirmasi>;
  tolakReservasi(
    reservasiId: string,
    alasanPenolakan: string,
    options?: { nowIso?: string },
  ): Promise<Reservasi>;
  prosesKedaluwarsa(nowIso?: string): Promise<HasilKedaluwarsa>;
  catatKunjungan(input: CatatKunjunganInput): Promise<HasilKonfirmasi>;
}
