export type PeranAkun = 'PELANGGAN' | 'MITRA';

export type StatusSlot = 'BUKA' | 'TUTUP';

export type StatusReservasi =
  | 'MENUNGGU'
  | 'DIKONFIRMASI'
  | 'DITOLAK'
  | 'KEDALUWARSA'
  | 'KUNJUNGAN_TERCATAT';

export type StatusAlokasi = 'AKTIF' | 'DILEPAS' | 'SELESAI';

/** Entitas 1: Akun pengguna aplikasi */
export interface Akun {
  id: string;
  nama: string;
  email: string;
  passwordHash: string;
  noTelepon: string;
  aktif: boolean;
  dibuatPada: string;
}

/** Entitas 2: Relasi peran akun (Pelanggan / Mitra restoran tertentu) */
export interface Keanggotaan {
  id: string;
  akunId: string;
  peran: PeranAkun;
  restoranId: string | null;
  aktif: boolean;
  dibuatPada: string;
}

/** Entitas 3: Data profil restoran */
export interface Restoran {
  id: string;
  nama: string;
  kategori: string;
  deskripsi: string;
  alamat: string;
  kecamatan: string;
  kota: string;
  jamBuka: string;
  jamTutup: string;
  kisaranHarga: string;
  rating: number;
  totalUlasan: number;
  telepon: string;
  fotoUrl: string | null;
  aktif: boolean;
}

/** Entitas 4: Daftar menu restoran */
export interface ItemMenu {
  id: string;
  restoranId: string;
  nama: string;
  kategori: string;
  deskripsi: string;
  harga: number;
  tersedia: boolean;
  rekomendasi: boolean;
  fotoUrl: string | null;
}

/** Entitas 5: Meja fisik milik restoran */
export interface Meja {
  id: string;
  restoranId: string;
  kodeMeja: string;
  kapasitas: number;
  area: 'INDOOR' | 'OUTDOOR' | 'VIP';
  aktif: boolean;
}

/** Entitas 6: Slot jadwal reservasi */
export interface Slot {
  id: string;
  restoranId: string;
  tanggal: string; // YYYY-MM-DD (WIB)
  jamMulai: string; // HH:mm (WIB)
  jamSelesai: string; // HH:mm (WIB)
  durasiMenit: number;
  statusSlot: StatusSlot;
  batasKonfirmasiMenit: number;
}

/** Entitas 7: Pengajuan & siklus hidup reservasi */
export interface Reservasi {
  id: string;
  kodeReservasi: string;
  restoranId: string;
  akunId: string;
  slotId: string;
  jumlahTamu: number;
  catatan: string;
  status: StatusReservasi;
  batasKonfirmasiPada: string;
  dibuatPada: string;
  diperbaruiPada: string;
  alasanPenolakan: string | null;
  checkInPada: string | null;
}

/** Entitas 8: Alokasi meja aktual terhadap reservasi dan slot */
export interface Alokasi {
  id: string;
  reservasiId: string;
  mejaId: string;
  slotId: string;
  status: StatusAlokasi;
  dialokasikanPada: string;
  dilepasPada: string | null;
}

export interface DatabaseTables {
  akun: Akun[];
  keanggotaan: Keanggotaan[];
  restoran: Restoran[];
  itemMenu: ItemMenu[];
  meja: Meja[];
  slot: Slot[];
  reservasi: Reservasi[];
  alokasi: Alokasi[];
}

export interface SesiAktif {
  akunId: string;
  nama: string;
  email: string;
  peranTersedia: PeranAkun[];
  modeAktif: PeranAkun;
  restoranMitraIds: string[];
  loginPada: string;
}

export interface DineSpotSnapshot {
  tables: DatabaseTables;
  sesiAktif: SesiAktif | null;
  lastUpdatedAt: string;
  version: number;
}

export interface TableCounts {
  akun: number;
  keanggotaan: number;
  restoran: number;
  itemMenu: number;
  meja: number;
  slot: number;
  reservasi: number;
  alokasi: number;
}

export interface DaftarPelangganInput {
  nama: string;
  email: string;
  password: string;
  noTelepon: string;
}

export interface DaftarMitraInput {
  nama: string;
  email: string;
  password: string;
  noTelepon: string;
  namaRestoran: string;
  kategori: string;
  deskripsi?: string;
  alamat: string;
  kecamatan: string;
  kota?: string;
  jamBuka: string;
  jamTutup: string;
  kisaranHarga?: string;
  teleponRestoran?: string;
  fotoUrl?: string | null;
}

export interface UbahRestoranInput {
  nama?: string;
  kategori?: string;
  deskripsi?: string;
  alamat?: string;
  kecamatan?: string;
  jamBuka?: string;
  jamTutup?: string;
  kisaranHarga?: string;
  telepon?: string;
  fotoUrl?: string | null;
}

export interface TambahMenuInput {
  restoranId: string;
  nama: string;
  kategori: string;
  deskripsi?: string;
  harga: number;
  rekomendasi?: boolean;
  fotoUrl?: string | null;
}

export interface UbahMenuInput {
  nama: string;
  kategori: string;
  deskripsi?: string;
  harga: number;
  rekomendasi?: boolean;
  fotoUrl?: string | null;
}

export interface AjukanReservasiInput {
  restoranId: string;
  slotId: string;
  jumlahTamu: number;
  catatan?: string;
  nowIso?: string;
}

export interface CatatKunjunganInput {
  kodeReservasi: string;
  restoranId?: string;
  nowIso?: string;
}

export interface HasilKonfirmasi {
  reservasi: Reservasi;
  alokasi: Alokasi;
  meja: Meja;
}

export interface HasilKedaluwarsa {
  jumlahKedaluwarsa: number;
  reservasiIds: string[];
}

export interface FilterRestoran {
  kataKunci?: string;
  kecamatan?: string;
  kategori?: string;
  hanyaAktif?: boolean;
}

export interface InfoKetersediaanSlot {
  slot: Slot;
  totalMejaAktif: number;
  mejaTersedia: number;
  kapasitasTerbesarTersedia: number;
}

export interface PersistedPayload {
  schemaVersion: number;
  savedAt: string;
  tables: DatabaseTables;
  sesiAktif: SesiAktif | null;
}

export interface TambahMejaInput {
  restoranId: string;
  kodeMeja: string;
  kapasitas: number;
  area: Meja['area'];
}

export interface UbahMejaInput {
  kodeMeja: string;
  kapasitas: number;
  area: Meja['area'];
}

export interface TambahSlotInput {
  restoranId: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  batasKonfirmasiMenit: number;
  nowIso?: string;
}

export type AkunPublik = Omit<Akun, 'passwordHash'>;
