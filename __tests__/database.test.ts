import {
  createDineSpotRepo,
  DEMO_DEFAULT_PASSWORD,
  DineSpotError,
} from '../src';

const BASE_DATE = new Date('2026-12-18T12:00:00+07:00');

describe('DineSpot InMemory Database & Business Rules', () => {
  test('memiliki 8 tabel utama dan seed 3 restoran Surakarta', () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });
    const counts = repo.getTableCounts();

    expect(counts.akun).toBe(4);
    expect(counts.keanggotaan).toBe(7);
    expect(counts.restoran).toBe(3);
    expect(counts.itemMenu).toBe(15);
    expect(counts.meja).toBe(15);
    expect(counts.slot).toBeGreaterThan(0);
    expect(counts.reservasi).toBe(4);
    expect(counts.alokasi).toBe(2);

    const restoranNames = repo.getDaftarRestoran().map(r => r.nama);
    expect(restoranNames).toEqual(
      expect.arrayContaining([
        'Dapur Selat Laweyan',
        'Bakar & Sate Banjarsari',
        'Kopi & Pasta Kliwon',
      ]),
    );
  });

  test('F01: login, register pelanggan, dan validasi pindah mode', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });

    // Login pelanggan-only tidak boleh pindah ke MITRA
    const budi = await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);
    expect(budi.modeAktif).toBe('PELANGGAN');
    await expect(repo.pindahMode('MITRA')).rejects.toMatchObject({
      code: 'ROLE_FORBIDDEN',
    });

    // Login mitra dual-role bisa pindah MITRA <-> PELANGGAN
    const raka = await repo.login('mitra@dinespot.id', DEMO_DEFAULT_PASSWORD);
    expect(raka.modeAktif).toBe('MITRA');
    const asCustomer = await repo.pindahMode('PELANGGAN');
    expect(asCustomer.modeAktif).toBe('PELANGGAN');
    const backToMitra = await repo.pindahMode('MITRA');
    expect(backToMitra.modeAktif).toBe('MITRA');

    // Daftar pelanggan baru
    const baru = await repo.daftarPelanggan({
      nama: 'Dewi Lestari',
      email: 'dewi@dinespot.id',
      password: 'secretpassword',
      noTelepon: '081299998888',
    });
    expect(baru.modeAktif).toBe('PELANGGAN');
    await expect(
      repo.daftarPelanggan({
        nama: 'Duplikat',
        email: 'dewi@dinespot.id',
        password: 'secretpassword',
        noTelepon: '081200001111',
      }),
    ).rejects.toMatchObject({ code: 'AUTH_EMAIL_EXISTS' });
  });

  test('BR01 & BR02: validasi slot tutup, kapasitas berlebih, dan duplikasi', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });
    await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);

    // Slot TUTUP ditolak (BR01)
    await expect(
      repo.ajukanReservasi({
        restoranId: 'resto-laweyan',
        slotId: 'slot-l-d1-2',
        jumlahTamu: 2,
        nowIso: '2026-12-18T12:00:00+07:00',
      }),
    ).rejects.toMatchObject({ code: 'BR01_SLOT_INVALID' });

    // Kapasitas melebihi meja terbesar (8) ditolak (BR01)
    await expect(
      repo.ajukanReservasi({
        restoranId: 'resto-laweyan',
        slotId: 'slot-l-d1-4',
        jumlahTamu: 20,
        nowIso: '2026-12-18T12:00:00+07:00',
      }),
    ).rejects.toMatchObject({ code: 'BR01_SLOT_INVALID' });

    // Reservasi valid dibuat MENUNGGU (BR02)
    const created = await repo.ajukanReservasi({
      restoranId: 'resto-laweyan',
      slotId: 'slot-l-d1-4',
      jumlahTamu: 3,
      nowIso: '2026-12-18T12:00:00+07:00',
    });
    expect(created.status).toBe('MENUNGGU');
    expect(created.kodeReservasi).toMatch(/^DS-[A-Z0-9]{6}$/);

    // Pengajuan ganda di slot sama oleh akun sama ditolak (BR02)
    await expect(
      repo.ajukanReservasi({
        restoranId: 'resto-laweyan',
        slotId: 'slot-l-d1-4',
        jumlahTamu: 2,
        nowIso: '2026-12-18T12:05:00+07:00',
      }),
    ).rejects.toMatchObject({ code: 'BR02_DUPLICATE_RESERVATION' });
  });

  test('BR03 & BR04: alokasi best-fit dan proteksi konkurensi Promise.all', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });

    // Dua pelanggan memesan meja 8 (hanya 1 meja VIP kapasitas 8 di Kopi & Pasta Kliwon)
    await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);
    const res1 = await repo.ajukanReservasi({
      restoranId: 'resto-kliwon',
      slotId: 'slot-k-d1-3',
      jumlahTamu: 7,
      nowIso: '2026-12-18T12:00:00+07:00',
    });

    await repo.login('siti@dinespot.id', DEMO_DEFAULT_PASSWORD);
    const res2 = await repo.ajukanReservasi({
      restoranId: 'resto-kliwon',
      slotId: 'slot-k-d1-3',
      jumlahTamu: 7,
      nowIso: '2026-12-18T12:00:00+07:00',
    });

    // Mitra mengonfirmasi keduanya secara paralel
    await repo.login('mitra@dinespot.id', DEMO_DEFAULT_PASSWORD);
    const results = await Promise.allSettled([
      repo.konfirmasiReservasi(res1.id, {
        nowIso: '2026-12-18T12:05:00+07:00',
      }),
      repo.konfirmasiReservasi(res2.id, {
        nowIso: '2026-12-18T12:05:00+07:00',
      }),
    ]);

    const fulfilled = results.filter(r => r.status === 'fulfilled');
    const rejected = results.filter(r => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    if (fulfilled[0].status === 'fulfilled') {
      expect(fulfilled[0].value.meja.kodeMeja).toBe('K-05');
    }
    if (rejected[0].status === 'rejected') {
      expect(rejected[0].reason).toBeInstanceOf(DineSpotError);
      expect((rejected[0].reason as DineSpotError).code).toBe(
        'BR03_NO_TABLE_AVAILABLE',
      );
    }

    // Uji best-fit untuk seed res-seed-2 (2 tamu di resto-laweyan slot-l-d1-3 -> meja L-01 kap 2)
    const bestFit = await repo.konfirmasiReservasi('res-seed-2', {
      nowIso: '2026-12-18T12:05:00+07:00',
    });
    expect(bestFit.meja.kodeMeja).toBe('L-01');
    expect(bestFit.meja.kapasitas).toBe(2);
  });

  test('BR05: kedaluwarsa otomatis untuk reservasi MENUNGGU yang lewat batas', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });
    await repo.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);

    const r = await repo.ajukanReservasi({
      restoranId: 'resto-banjarsari',
      slotId: 'slot-b-d1-1',
      jumlahTamu: 2,
      nowIso: '2026-12-18T12:00:00+07:00',
    });

    // 2 jam kemudian (batas konfirmasi slot 60 menit)
    const hasil = await repo.prosesKedaluwarsa('2026-12-18T14:00:00+07:00');
    expect(hasil.reservasiIds).toContain(r.id);

    const updated = repo.getReservasiByKode(r.kodeReservasi);
    expect(updated?.status).toBe('KEDALUWARSA');
  });

  test('BR06: validasi kode unik dan check-in hanya sekali', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });
    await repo.login('mitra@dinespot.id', DEMO_DEFAULT_PASSWORD);

    // Check-in seed reservasi DIKONFIRMASI berhasil
    const checkIn = await repo.catatKunjungan({
      kodeReservasi: 'DS-LWY101',
      nowIso: '2026-12-19T17:10:00+07:00',
    });
    expect(checkIn.reservasi.status).toBe('KUNJUNGAN_TERCATAT');
    expect(checkIn.alokasi.status).toBe('SELESAI');

    // Double check-in ditolak
    await expect(
      repo.catatKunjungan({ kodeReservasi: 'DS-LWY101' }),
    ).rejects.toMatchObject({ code: 'BR06_INVALID_CHECKIN' });
  });

  test('export dan import JSON snapshot database berjalan utuh', async () => {
    const repoA = createDineSpotRepo({ baseDate: BASE_DATE });
    await repoA.login('budi@dinespot.id', DEMO_DEFAULT_PASSWORD);
    const created = await repoA.ajukanReservasi({
      restoranId: 'resto-kliwon',
      slotId: 'slot-k-d1-1',
      jumlahTamu: 2,
      nowIso: '2026-12-18T12:00:00+07:00',
    });

    const json = repoA.exportSnapshotJson();

    const repoB = createDineSpotRepo({ baseDate: BASE_DATE });
    await repoB.importSnapshotJson(json);

    expect(repoB.getReservasiByKode(created.kodeReservasi)?.status).toBe(
      'MENUNGGU',
    );
    expect(repoB.getSnapshot().sesiAktif?.email).toBe('budi@dinespot.id');
  });

  test('daftarMitra membuat akun mitra + restoran baru, dan Mitra dapat kelola menu & foto', async () => {
    const repo = createDineSpotRepo({ baseDate: BASE_DATE });

    const sesiMitra = await repo.daftarMitra({
      nama: 'Sari Wulandari',
      email: 'sari@dinespot.id',
      password: 'password123',
      noTelepon: '081277776666',
      namaRestoran: 'Warung Selat Mbak Sari',
      kategori: 'Masakan Jawa',
      alamat: 'Jl. Honggowongso No. 18',
      kecamatan: 'Serengan',
      jamBuka: '10:00',
      jamTutup: '21:00',
    });

    expect(sesiMitra.modeAktif).toBe('MITRA');
    expect(sesiMitra.peranTersedia).toEqual(
      expect.arrayContaining(['PELANGGAN', 'MITRA']),
    );
    expect(sesiMitra.restoranMitraIds).toHaveLength(1);

    const restoId = sesiMitra.restoranMitraIds[0];
    const resto = repo.getRestoranById(restoId);
    expect(resto?.nama).toBe('Warung Selat Mbak Sari');

    const updatedResto = await repo.ubahProfilRestoran(restoId, {
      fotoUrl: 'https://example.com/resto.jpg',
    });
    expect(updatedResto.fotoUrl).toBe('https://example.com/resto.jpg');

    const menuBaru = await repo.tambahMenu({
      restoranId: restoId,
      nama: 'Selat Lidah Spesial',
      kategori: 'Makanan Utama',
      harga: 38000,
      rekomendasi: true,
    });
    expect(menuBaru.tersedia).toBe(true);

    const menuDiubah = await repo.ubahMenu(menuBaru.id, {
      nama: 'Selat Lidah Solo',
      kategori: 'Makanan Utama',
      harga: 40000,
      rekomendasi: false,
    });
    expect(menuDiubah.nama).toBe('Selat Lidah Solo');
    expect(menuDiubah.harga).toBe(40000);

    const menuHabis = await repo.ubahStatusMenu(menuBaru.id, false);
    expect(menuHabis.tersedia).toBe(false);
    expect(repo.getMenuByRestoran(restoId, true)).toHaveLength(0);
  });
});
