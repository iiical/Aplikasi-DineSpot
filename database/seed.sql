-- ============================================================
-- DineSpot Surakarta - Data Seed SQL (Pendamping schema.sql)
-- Kata sandi demo default untuk hash di bawah: 123456
-- (Gunakan bcrypt/argon2 di backend produksi)
-- Catatan: sesuaikan tanggal slot bila dijalankan di luar Des 2026
-- ============================================================

-- 1. Akun Demo (hash FNV-1a demo; samakan saat migrasi ke server)
INSERT INTO akun (id, nama, email, password_hash, no_telepon, aktif, dibuat_pada) VALUES
  ('akun-budi',  'Budi Santoso',    'budi@dinespot.id',  'DEMO_HASH_123456', '081234567801', 1, '2026-12-18T12:00:00Z'),
  ('akun-siti',  'Siti Rahmawati',  'siti@dinespot.id',  'DEMO_HASH_123456', '081234567802', 1, '2026-12-18T12:00:00Z'),
  ('akun-raka',  'Raka Pratama',    'mitra@dinespot.id', 'DEMO_HASH_123456', '081234567803', 1, '2026-12-18T12:00:00Z'),
  ('akun-bagus', 'Bagus Wijaya',    'bagus@dinespot.id', 'DEMO_HASH_123456', '081234567804', 1, '2026-12-18T12:00:00Z');

-- 2. Restoran Surakarta
INSERT INTO restoran (id, nama, kategori, deskripsi, alamat, kecamatan, kota, jam_buka, jam_tutup, kisaran_harga, rating, total_ulasan, telepon, aktif) VALUES
  ('resto-laweyan',    'Dapur Selat Laweyan',      'Masakan Jawa',   'Rumah makan klasik khas Solo dengan racikan selat dan sup galantin.',            'Jl. Dr. Rajiman No. 214', 'Laweyan',      'Surakarta', '10:00', '21:30', 'Rp25.000 - Rp65.000', 4.8, 194, '0271-710214', 1),
  ('resto-banjarsari', 'Bakar & Sate Banjarsari',  'Sate & Bakaran', 'Spesialis sate buntel kambing muda dan tengkleng segar khas Banjarsari.',        'Jl. Slamet Riyadi No. 388','Banjarsari',  'Surakarta', '11:00', '22:00', 'Rp35.000 - Rp95.000', 4.7, 248, '0271-720388', 1),
  ('resto-kliwon',     'Kopi & Pasta Kliwon',      'Kafe & Pasta',   'Ruang kopi santai dengan sajian pasta segar dan area outdoor Pasar Kliwon.',     'Jl. Kapten Mulyadi No. 92','Pasar Kliwon','Surakarta', '09:00', '23:00', 'Rp22.000 - Rp70.000', 4.6, 162, '0271-730092', 1);

-- 3. Keanggotaan (Pelanggan & Mitra + Dual-role untuk F01)
INSERT INTO keanggotaan (id, akun_id, peran, restoran_id, aktif, dibuat_pada) VALUES
  ('mship-1', 'akun-budi',  'PELANGGAN', NULL,               1, '2026-12-18T12:00:00Z'),
  ('mship-2', 'akun-siti',  'PELANGGAN', NULL,               1, '2026-12-18T12:00:00Z'),
  ('mship-3', 'akun-raka',  'PELANGGAN', NULL,               1, '2026-12-18T12:00:00Z'),
  ('mship-4', 'akun-raka',  'MITRA',     'resto-laweyan',    1, '2026-12-18T12:00:00Z'),
  ('mship-5', 'akun-raka',  'MITRA',     'resto-kliwon',     1, '2026-12-18T12:00:00Z'),
  ('mship-6', 'akun-bagus', 'PELANGGAN', NULL,               1, '2026-12-18T12:00:00Z'),
  ('mship-7', 'akun-bagus', 'MITRA',     'resto-banjarsari', 1, '2026-12-18T12:00:00Z');

-- 4. Contoh Meja per Restoran (variasi kapasitas 2..8 untuk BR03 Best-Fit)
INSERT INTO meja (id, restoran_id, kode_meja, kapasitas, area, aktif) VALUES
  ('meja-l1', 'resto-laweyan',    'L-01', 2, 'INDOOR',  1),
  ('meja-l2', 'resto-laweyan',    'L-02', 2, 'INDOOR',  1),
  ('meja-l3', 'resto-laweyan',    'L-03', 4, 'INDOOR',  1),
  ('meja-l4', 'resto-laweyan',    'L-04', 6, 'OUTDOOR', 1),
  ('meja-l5', 'resto-laweyan',    'L-05', 8, 'VIP',     1),
  ('meja-b1', 'resto-banjarsari', 'B-01', 2, 'OUTDOOR', 1),
  ('meja-b2', 'resto-banjarsari', 'B-02', 4, 'INDOOR',  1),
  ('meja-b3', 'resto-banjarsari', 'B-03', 4, 'OUTDOOR', 1),
  ('meja-b4', 'resto-banjarsari', 'B-04', 6, 'INDOOR',  1),
  ('meja-b5', 'resto-banjarsari', 'B-05', 8, 'VIP',     1),
  ('meja-k1', 'resto-kliwon',     'K-01', 2, 'INDOOR',  1),
  ('meja-k2', 'resto-kliwon',     'K-02', 2, 'OUTDOOR', 1),
  ('meja-k3', 'resto-kliwon',     'K-03', 4, 'INDOOR',  1),
  ('meja-k4', 'resto-kliwon',     'K-04', 6, 'OUTDOOR', 1),
  ('meja-k5', 'resto-kliwon',     'K-05', 8, 'VIP',     1);

-- 5. Contoh Slot (Desember 2026)
INSERT INTO slot (id, restoran_id, tanggal, jam_mulai, jam_selesai, durasi_menit, status_slot, batas_konfirmasi_menit) VALUES
  ('slot-l-d1-1', 'resto-laweyan',    '2026-12-19', '11:00', '13:00', 120, 'BUKA',  60),
  ('slot-l-d1-2', 'resto-laweyan',    '2026-12-19', '13:00', '15:00', 120, 'TUTUP', 60),
  ('slot-l-d1-3', 'resto-laweyan',    '2026-12-19', '17:00', '19:00', 120, 'BUKA',  60),
  ('slot-l-d1-4', 'resto-laweyan',    '2026-12-19', '19:00', '21:00', 120, 'BUKA',  60),
  ('slot-b-d1-1', 'resto-banjarsari', '2026-12-19', '12:00', '14:00', 120, 'BUKA',  60),
  ('slot-b-d1-2', 'resto-banjarsari', '2026-12-19', '17:30', '19:30', 120, 'BUKA',  60),
  ('slot-k-d1-1', 'resto-kliwon',     '2026-12-19', '10:00', '12:00', 120, 'BUKA',  60),
  ('slot-k-d1-3', 'resto-kliwon',     '2026-12-19', '19:00', '21:00', 120, 'BUKA',  60);

-- 6. Contoh Menu Utama
INSERT INTO item_menu (id, restoran_id, nama, kategori, deskripsi, harga, tersedia, rekomendasi) VALUES
  ('menu-1',  'resto-laweyan',    'Selat Solo Daging Has',       'Makanan Utama', 'Bistik daging sapi empuk dengan kuah asam manis.',       34000, 1, 1),
  ('menu-2',  'resto-laweyan',    'Selat Galantin Spesial',      'Makanan Utama', 'Galantin ayam lembut lengkap dengan saus mustard Solo.', 29000, 1, 1),
  ('menu-6',  'resto-banjarsari', 'Sate Buntel Kambing',         'Makanan Utama', 'Daging kambing cincang dibakar arang kecap rempah.',     65000, 1, 1),
  ('menu-7',  'resto-banjarsari', 'Sate Kambing Campur',         'Makanan Utama', '10 tusuk sate kambing muda lengkap dengan acar.',        58000, 1, 1),
  ('menu-11', 'resto-kliwon',     'Spaghetti Creamy Carbonara',  'Pasta',         'Pasta al dente saus keju parmesan dan smoked beef.',     42000, 1, 1),
  ('menu-14', 'resto-kliwon',     'Es Kopi Susu Kliwon',         'Kopi',          'Double shot espresso dengan susu segar dan gula aren.',  24000, 1, 1);

-- 7. Contoh Reservasi & Alokasi
INSERT INTO reservasi (id, kode_reservasi, restoran_id, akun_id, slot_id, jumlah_tamu, catatan, status, batas_konfirmasi_pada, dibuat_pada, diperbarui_pada) VALUES
  ('res-seed-1', 'DS-LWY101', 'resto-laweyan', 'akun-budi', 'slot-l-d1-3', 4, 'Mohon dekat jendela indoor', 'DIKONFIRMASI', '2026-12-19T09:00:00Z', '2026-12-18T12:00:00Z', '2026-12-18T12:00:00Z'),
  ('res-seed-2', 'DS-LWY102', 'resto-laweyan', 'akun-siti', 'slot-l-d1-3', 2, 'Makan malam berdua',         'MENUNGGU',     '2026-12-19T09:00:00Z', '2026-12-18T12:00:00Z', '2026-12-18T12:00:00Z');

INSERT INTO alokasi (id, reservasi_id, meja_id, slot_id, status, dialokasikan_pada) VALUES
  ('alok-seed-1', 'res-seed-1', 'meja-l3', 'slot-l-d1-3', 'AKTIF', '2026-12-18T12:00:00Z');
