import { hashPasswordDemo } from '../core/security';
import { formatWibDate } from '../core/time';
import { DatabaseTables } from './models';

export const DEMO_DEFAULT_PASSWORD = '123456';

/**
 * Membangun data awal (seed) DineSpot wilayah Surakarta:
 * - 3 restoran Surakarta
 * - 4 akun demo (2 pelanggan + 2 mitra dengan dual-role pelanggan untuk uji F01)
 * - 15 item menu, 15 meja (variasi kapasitas 2..8 untuk uji Best-Fit BR03)
 * - Slot dinamis (kemarin, hari ini, besok, lusa) + contoh reservasi lintas status
 */
export function createSeedDatabase(baseDate: Date = new Date()): DatabaseTables {
  const createdAt = baseDate.toISOString();
  const yesterday = formatWibDate(baseDate, -1);
  const today = formatWibDate(baseDate, 0);
  const tomorrow = formatWibDate(baseDate, 1);
  const dayAfter = formatWibDate(baseDate, 2);
  const expireTomorrow = new Date(
    baseDate.getTime() + 24 * 60 * 60 * 1000,
  ).toISOString();
  const defaultHash = hashPasswordDemo(DEMO_DEFAULT_PASSWORD);

  return {
    akun: [
      {
        id: 'akun-budi',
        nama: 'Budi Santoso',
        email: 'budi@dinespot.id',
        passwordHash: defaultHash,
        noTelepon: '081234567801',
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'akun-siti',
        nama: 'Siti Rahmawati',
        email: 'siti@dinespot.id',
        passwordHash: defaultHash,
        noTelepon: '081234567802',
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'akun-raka',
        nama: 'Raka Pratama',
        email: 'mitra@dinespot.id',
        passwordHash: defaultHash,
        noTelepon: '081234567803',
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'akun-bagus',
        nama: 'Bagus Wijaya',
        email: 'bagus@dinespot.id',
        passwordHash: defaultHash,
        noTelepon: '081234567804',
        aktif: true,
        dibuatPada: createdAt,
      },
    ],

    keanggotaan: [
      {
        id: 'mship-1',
        akunId: 'akun-budi',
        peran: 'PELANGGAN',
        restoranId: null,
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'mship-2',
        akunId: 'akun-siti',
        peran: 'PELANGGAN',
        restoranId: null,
        aktif: true,
        dibuatPada: createdAt,
      },
      // Raka mengelola Dapur Selat Laweyan & Kopi & Pasta Kliwon + mode Pelanggan (F01)
      {
        id: 'mship-3',
        akunId: 'akun-raka',
        peran: 'PELANGGAN',
        restoranId: null,
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'mship-4',
        akunId: 'akun-raka',
        peran: 'MITRA',
        restoranId: 'resto-laweyan',
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'mship-5',
        akunId: 'akun-raka',
        peran: 'MITRA',
        restoranId: 'resto-kliwon',
        aktif: true,
        dibuatPada: createdAt,
      },
      // Bagus mengelola Bakar & Sate Banjarsari + mode Pelanggan (F01)
      {
        id: 'mship-6',
        akunId: 'akun-bagus',
        peran: 'PELANGGAN',
        restoranId: null,
        aktif: true,
        dibuatPada: createdAt,
      },
      {
        id: 'mship-7',
        akunId: 'akun-bagus',
        peran: 'MITRA',
        restoranId: 'resto-banjarsari',
        aktif: true,
        dibuatPada: createdAt,
      },
    ],

    restoran: [
      {
        id: 'resto-laweyan',
        nama: 'Dapur Selat Laweyan',
        kategori: 'Masakan Jawa',
        deskripsi:
          'Rumah makan klasik khas Solo dengan racikan selat, sup galantin, dan suasana rumah joglo Laweyan.',
        alamat: 'Jl. Dr. Rajiman No. 214',
        kecamatan: 'Laweyan',
        kota: 'Surakarta',
        jamBuka: '10:00',
        jamTutup: '21:30',
        kisaranHarga: 'Rp25.000 - Rp65.000',
        rating: 4.8,
        totalUlasan: 194,
        telepon: '0271-710214',
        fotoUrl: null,
        aktif: true,
      },
      {
        id: 'resto-banjarsari',
        nama: 'Bakar & Sate Banjarsari',
        kategori: 'Sate & Bakaran',
        deskripsi:
          'Spesialis sate buntel kambing muda, tengkleng segar, dan aneka bakaran arang khas Banjarsari.',
        alamat: 'Jl. Slamet Riyadi No. 388',
        kecamatan: 'Banjarsari',
        kota: 'Surakarta',
        jamBuka: '11:00',
        jamTutup: '22:00',
        kisaranHarga: 'Rp35.000 - Rp95.000',
        rating: 4.7,
        totalUlasan: 248,
        telepon: '0271-720388',
        fotoUrl: null,
        aktif: true,
      },
      {
        id: 'resto-kliwon',
        nama: 'Kopi & Pasta Kliwon',
        kategori: 'Kafe & Pasta',
        deskripsi:
          'Ruang kopi santai dengan sajian pasta segar, espresso blend nusantara, dan area outdoor Pasar Kliwon.',
        alamat: 'Jl. Kapten Mulyadi No. 92',
        kecamatan: 'Pasar Kliwon',
        kota: 'Surakarta',
        jamBuka: '09:00',
        jamTutup: '23:00',
        kisaranHarga: 'Rp22.000 - Rp70.000',
        rating: 4.6,
        totalUlasan: 162,
        telepon: '0271-730092',
        fotoUrl: null,
        aktif: true,
      },
    ],

    itemMenu: [
      // Dapur Selat Laweyan
      {
        id: 'menu-1',
        restoranId: 'resto-laweyan',
        nama: 'Selat Solo Daging Has',
        kategori: 'Makanan Utama',
        deskripsi: 'Bistik daging sapi empuk dengan kuah asam manis dan kentang goreng.',
        harga: 34000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-2',
        restoranId: 'resto-laweyan',
        nama: 'Selat Galantin Spesial',
        kategori: 'Makanan Utama',
        deskripsi: 'Galantin ayam lembut, wortel, buncis, telur pindang, dan saus mustard Solo.',
        harga: 29000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-3',
        restoranId: 'resto-laweyan',
        nama: 'Sup Matahari',
        kategori: 'Sup',
        deskripsi: 'Sup bening hangat dengan kulit telur gulung berisi ayam cincang dan jamur.',
        harga: 26000,
        tersedia: true,
        rekomendasi: false,
        fotoUrl: null,
      },
      {
        id: 'menu-4',
        restoranId: 'resto-laweyan',
        nama: 'Timlo Solo Komplit',
        kategori: 'Makanan Utama',
        deskripsi: 'Kuah kaldu bening dengan sosis solo, telur pindang, dan suwiran ayam.',
        harga: 30000,
        tersedia: true,
        rekomendasi: false,
        fotoUrl: null,
      },
      {
        id: 'menu-5',
        restoranId: 'resto-laweyan',
        nama: 'Es Beras Kencur Laweyan',
        kategori: 'Minuman',
        deskripsi: 'Minuman rempah tradisional segar disajikan dingin dengan gula jawa.',
        harga: 12000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },

      // Bakar & Sate Banjarsari
      {
        id: 'menu-6',
        restoranId: 'resto-banjarsari',
        nama: 'Sate Buntel Kambing',
        kategori: 'Makanan Utama',
        deskripsi: 'Daging kambing cincang dibungkus lemak tipis, dibakar arang dengan kecap rempah.',
        harga: 65000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-7',
        restoranId: 'resto-banjarsari',
        nama: 'Sate Kambing Campur',
        kategori: 'Makanan Utama',
        deskripsi: '10 tusuk sate kambing muda lengkap dengan acar kubis, tomat, dan cabai rawit.',
        harga: 58000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-8',
        restoranId: 'resto-banjarsari',
        nama: 'Tengkleng Rica Banjarsari',
        kategori: 'Sup & Kuah',
        deskripsi: 'Tulang iga kambing dengan bumbu rica pedas gurih khas Solo.',
        harga: 54000,
        tersedia: true,
        rekomendasi: false,
        fotoUrl: null,
      },
      {
        id: 'menu-9',
        restoranId: 'resto-banjarsari',
        nama: 'Tongseng Kambing Manis',
        kategori: 'Sup & Kuah',
        deskripsi: 'Kuah santan rempah ringan berpadu kubis segar dan tomat hijau.',
        harga: 49000,
        tersedia: true,
        rekomendasi: false,
        fotoUrl: null,
      },
      {
        id: 'menu-10',
        restoranId: 'resto-banjarsari',
        nama: 'Es Teh Kampul',
        kategori: 'Minuman',
        deskripsi: 'Teh melati khas Solo dingin dengan perasan jeruk nipis wangi.',
        harga: 10000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },

      // Kopi & Pasta Kliwon
      {
        id: 'menu-11',
        restoranId: 'resto-kliwon',
        nama: 'Spaghetti Creamy Carbonara',
        kategori: 'Pasta',
        deskripsi: 'Pasta al dente dengan saus keju parmesan, smoked beef, dan lada hitam.',
        harga: 42000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-12',
        restoranId: 'resto-kliwon',
        nama: 'Penne Aglio Olio Tuna',
        kategori: 'Pasta',
        deskripsi: 'Tumisan bawang putih, minyak zaitun, cabai kering, dan suwiran tuna gurih.',
        harga: 39000,
        tersedia: true,
        rekomendasi: false,
        fotoUrl: null,
      },
      {
        id: 'menu-13',
        restoranId: 'resto-kliwon',
        nama: 'Fettuccine Beef Bolognese',
        kategori: 'Pasta',
        deskripsi: 'Saus tomat daging sapi panggang lambat dengan taburan basil segar.',
        harga: 45000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-14',
        restoranId: 'resto-kliwon',
        nama: 'Es Kopi Susu Kliwon',
        kategori: 'Kopi',
        deskripsi: 'Double shot espresso house blend dengan susu segar dan gula aren.',
        harga: 24000,
        tersedia: true,
        rekomendasi: true,
        fotoUrl: null,
      },
      {
        id: 'menu-15',
        restoranId: 'resto-kliwon',
        nama: 'Tiramisu Jar',
        kategori: 'Dessert',
        deskripsi: 'Lapisan sponge kopi espresso dengan krim mascarpone lembut.',
        harga: 28000,
        tersedia: false,
        rekomendasi: false,
        fotoUrl: null,
      },
    ],

    meja: [
      // Dapur Selat Laweyan
      { id: 'meja-l1', restoranId: 'resto-laweyan', kodeMeja: 'L-01', kapasitas: 2, area: 'INDOOR', aktif: true },
      { id: 'meja-l2', restoranId: 'resto-laweyan', kodeMeja: 'L-02', kapasitas: 2, area: 'INDOOR', aktif: true },
      { id: 'meja-l3', restoranId: 'resto-laweyan', kodeMeja: 'L-03', kapasitas: 4, area: 'INDOOR', aktif: true },
      { id: 'meja-l4', restoranId: 'resto-laweyan', kodeMeja: 'L-04', kapasitas: 6, area: 'OUTDOOR', aktif: true },
      { id: 'meja-l5', restoranId: 'resto-laweyan', kodeMeja: 'L-05', kapasitas: 8, area: 'VIP', aktif: true },

      // Bakar & Sate Banjarsari
      { id: 'meja-b1', restoranId: 'resto-banjarsari', kodeMeja: 'B-01', kapasitas: 2, area: 'OUTDOOR', aktif: true },
      { id: 'meja-b2', restoranId: 'resto-banjarsari', kodeMeja: 'B-02', kapasitas: 4, area: 'INDOOR', aktif: true },
      { id: 'meja-b3', restoranId: 'resto-banjarsari', kodeMeja: 'B-03', kapasitas: 4, area: 'OUTDOOR', aktif: true },
      { id: 'meja-b4', restoranId: 'resto-banjarsari', kodeMeja: 'B-04', kapasitas: 6, area: 'INDOOR', aktif: true },
      { id: 'meja-b5', restoranId: 'resto-banjarsari', kodeMeja: 'B-05', kapasitas: 8, area: 'VIP', aktif: true },

      // Kopi & Pasta Kliwon
      { id: 'meja-k1', restoranId: 'resto-kliwon', kodeMeja: 'K-01', kapasitas: 2, area: 'INDOOR', aktif: true },
      { id: 'meja-k2', restoranId: 'resto-kliwon', kodeMeja: 'K-02', kapasitas: 2, area: 'OUTDOOR', aktif: true },
      { id: 'meja-k3', restoranId: 'resto-kliwon', kodeMeja: 'K-03', kapasitas: 4, area: 'INDOOR', aktif: true },
      { id: 'meja-k4', restoranId: 'resto-kliwon', kodeMeja: 'K-04', kapasitas: 6, area: 'OUTDOOR', aktif: true },
      { id: 'meja-k5', restoranId: 'resto-kliwon', kodeMeja: 'K-05', kapasitas: 8, area: 'VIP', aktif: true },
    ],

    slot: [
      // Riwayat kemarin (untuk seed kunjungan tercatat & ditolak)
      {
        id: 'slot-l-prev',
        restoranId: 'resto-laweyan',
        tanggal: yesterday,
        jamMulai: '19:00',
        jamSelesai: '21:00',
        durasiMenit: 120,
        statusSlot: 'BUKA',
        batasKonfirmasiMenit: 60,
      },
      {
        id: 'slot-b-prev',
        restoranId: 'resto-banjarsari',
        tanggal: yesterday,
        jamMulai: '17:00',
        jamSelesai: '19:00',
        durasiMenit: 120,
        statusSlot: 'BUKA',
        batasKonfirmasiMenit: 60,
      },

      // Dapur Selat Laweyan - Hari ini, besok, lusa
      { id: 'slot-l-d0-1', restoranId: 'resto-laweyan', tanggal: today, jamMulai: '11:00', jamSelesai: '13:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 45 },
      { id: 'slot-l-d0-2', restoranId: 'resto-laweyan', tanggal: today, jamMulai: '19:00', jamSelesai: '21:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 45 },
      { id: 'slot-l-d1-1', restoranId: 'resto-laweyan', tanggal: tomorrow, jamMulai: '11:00', jamSelesai: '13:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-l-d1-2', restoranId: 'resto-laweyan', tanggal: tomorrow, jamMulai: '13:00', jamSelesai: '15:00', durasiMenit: 120, statusSlot: 'TUTUP', batasKonfirmasiMenit: 60 },
      { id: 'slot-l-d1-3', restoranId: 'resto-laweyan', tanggal: tomorrow, jamMulai: '17:00', jamSelesai: '19:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-l-d1-4', restoranId: 'resto-laweyan', tanggal: tomorrow, jamMulai: '19:00', jamSelesai: '21:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-l-d2-1', restoranId: 'resto-laweyan', tanggal: dayAfter, jamMulai: '18:30', jamSelesai: '20:30', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },

      // Bakar & Sate Banjarsari
      { id: 'slot-b-d1-1', restoranId: 'resto-banjarsari', tanggal: tomorrow, jamMulai: '12:00', jamSelesai: '14:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-b-d1-2', restoranId: 'resto-banjarsari', tanggal: tomorrow, jamMulai: '17:30', jamSelesai: '19:30', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-b-d1-3', restoranId: 'resto-banjarsari', tanggal: tomorrow, jamMulai: '19:30', jamSelesai: '21:30', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-b-d2-1', restoranId: 'resto-banjarsari', tanggal: dayAfter, jamMulai: '19:00', jamSelesai: '21:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },

      // Kopi & Pasta Kliwon
      { id: 'slot-k-d1-1', restoranId: 'resto-kliwon', tanggal: tomorrow, jamMulai: '10:00', jamSelesai: '12:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-k-d1-2', restoranId: 'resto-kliwon', tanggal: tomorrow, jamMulai: '15:00', jamSelesai: '17:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-k-d1-3', restoranId: 'resto-kliwon', tanggal: tomorrow, jamMulai: '19:00', jamSelesai: '21:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
      { id: 'slot-k-d2-1', restoranId: 'resto-kliwon', tanggal: dayAfter, jamMulai: '16:00', jamSelesai: '18:00', durasiMenit: 120, statusSlot: 'BUKA', batasKonfirmasiMenit: 60 },
    ],

    reservasi: [
      // Contoh DIKONFIRMASI (siap diuji BR06 check-in oleh Raka)
      {
        id: 'res-seed-1',
        kodeReservasi: 'DS-LWY101',
        restoranId: 'resto-laweyan',
        akunId: 'akun-budi',
        slotId: 'slot-l-d1-3',
        jumlahTamu: 4,
        catatan: 'Mohon dekat jendela indoor',
        status: 'DIKONFIRMASI',
        batasKonfirmasiPada: expireTomorrow,
        dibuatPada: createdAt,
        diperbaruiPada: createdAt,
        alasanPenolakan: null,
        checkInPada: null,
      },
      // Contoh MENUNGGU (siap diuji BR03 konfirmasi Best-Fit oleh Raka)
      {
        id: 'res-seed-2',
        kodeReservasi: 'DS-LWY102',
        restoranId: 'resto-laweyan',
        akunId: 'akun-siti',
        slotId: 'slot-l-d1-3',
        jumlahTamu: 2,
        catatan: 'Makan malam berdua',
        status: 'MENUNGGU',
        batasKonfirmasiPada: expireTomorrow,
        dibuatPada: createdAt,
        diperbaruiPada: createdAt,
        alasanPenolakan: null,
        checkInPada: null,
      },
      // Contoh KUNJUNGAN_TERCATAT (riwayat kemarin)
      {
        id: 'res-seed-3',
        kodeReservasi: 'DS-LWY099',
        restoranId: 'resto-laweyan',
        akunId: 'akun-budi',
        slotId: 'slot-l-prev',
        jumlahTamu: 2,
        catatan: 'Perayaan ulang tahun kecil',
        status: 'KUNJUNGAN_TERCATAT',
        batasKonfirmasiPada: createdAt,
        dibuatPada: createdAt,
        diperbaruiPada: createdAt,
        alasanPenolakan: null,
        checkInPada: createdAt,
      },
      // Contoh DITOLAK (riwayat kemarin di Bakar & Sate Banjarsari)
      {
        id: 'res-seed-4',
        kodeReservasi: 'DS-BNJ088',
        restoranId: 'resto-banjarsari',
        akunId: 'akun-siti',
        slotId: 'slot-b-prev',
        jumlahTamu: 6,
        catatan: 'Kumpul keluarga',
        status: 'DITOLAK',
        batasKonfirmasiPada: createdAt,
        dibuatPada: createdAt,
        diperbaruiPada: createdAt,
        alasanPenolakan: 'Acara privat sedang berlangsung pada slot tersebut.',
        checkInPada: null,
      },
    ],

    alokasi: [
      {
        id: 'alok-seed-1',
        reservasiId: 'res-seed-1',
        mejaId: 'meja-l3', // L-03 kapasitas 4 (best-fit)
        slotId: 'slot-l-d1-3',
        status: 'AKTIF',
        dialokasikanPada: createdAt,
        dilepasPada: null,
      },
      {
        id: 'alok-seed-3',
        reservasiId: 'res-seed-3',
        mejaId: 'meja-l1', // L-01 kapasitas 2
        slotId: 'slot-l-prev',
        status: 'SELESAI',
        dialokasikanPada: createdAt,
        dilepasPada: createdAt,
      },
    ],
  };
}
