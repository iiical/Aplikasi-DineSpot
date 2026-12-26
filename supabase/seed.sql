-- ============================================================
-- DineSpot Surakarta - Seed Data Supabase (Idempoten)
-- Kata sandi demo default untuk semua akun demo: 123456
-- ============================================================

-- 1. Restoran Surakarta (3 restoran)
INSERT INTO public.restoran (
  id, nama, kategori, deskripsi, alamat, kecamatan, kota,
  jam_buka, jam_tutup, kisaran_harga, rating, total_ulasan, telepon, foto_url, aktif
) VALUES
  (
    'resto-laweyan',
    'Dapur Selat Laweyan',
    'Masakan Jawa',
    'Rumah makan klasik khas Solo dengan racikan selat, sup galantin, dan suasana rumah joglo Laweyan.',
    'Jl. Dr. Rajiman No. 214',
    'Laweyan',
    'Surakarta',
    '10:00',
    '21:30',
    'Rp25.000 - Rp65.000',
    4.8,
    194,
    '0271-710214',
    NULL,
    TRUE
  ),
  (
    'resto-banjarsari',
    'Bakar & Sate Banjarsari',
    'Sate & Bakaran',
    'Spesialis sate buntel kambing muda, tengkleng segar, dan aneka bakaran arang khas Banjarsari.',
    'Jl. Slamet Riyadi No. 388',
    'Banjarsari',
    'Surakarta',
    '11:00',
    '22:00',
    'Rp35.000 - Rp95.000',
    4.7,
    248,
    '0271-720388',
    NULL,
    TRUE
  ),
  (
    'resto-kliwon',
    'Kopi & Pasta Kliwon',
    'Kafe & Pasta',
    'Ruang kopi santai dengan sajian pasta segar, espresso blend nusantara, dan area outdoor Pasar Kliwon.',
    'Jl. Kapten Mulyadi No. 92',
    'Pasar Kliwon',
    'Surakarta',
    '09:00',
    '23:00',
    'Rp22.000 - Rp70.000',
    4.6,
    162,
    '0271-730092',
    NULL,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Akun Demo (sebelum atau sesudah auth.users dibuat)
INSERT INTO public.akun (id, nama, email, no_telepon, aktif, dibuat_pada) VALUES
  ('akun-budi',  'Budi Santoso',   'budi@dinespot.id',  '081234567801', TRUE, NOW()),
  ('akun-siti',  'Siti Rahmawati', 'siti@dinespot.id',  '081234567802', TRUE, NOW()),
  ('akun-raka',  'Raka Pratama',   'mitra@dinespot.id', '081234567803', TRUE, NOW()),
  ('akun-bagus', 'Bagus Wijaya',   'bagus@dinespot.id', '081234567804', TRUE, NOW())
ON CONFLICT (id) DO NOTHING;

-- 3. Seed akun demo ke auth.users Supabase (password: 123456) agar quick-login demo berfungsi
DO $$
DECLARE
  v_user_id UUID;
  v_rec RECORD;
BEGIN
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('akun-budi',  'budi@dinespot.id',  'Budi Santoso',   '081234567801'),
      ('akun-siti',  'siti@dinespot.id',  'Siti Rahmawati', '081234567802'),
      ('akun-raka',  'mitra@dinespot.id', 'Raka Pratama',   '081234567803'),
      ('akun-bagus', 'bagus@dinespot.id', 'Bagus Wijaya',   '081234567804')
    ) AS t(akun_id, email, nama, no_telepon)
  LOOP
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = v_rec.email LIMIT 1;
    IF v_user_id IS NULL THEN
      v_user_id := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_user_id,
        'authenticated',
        'authenticated',
        v_rec.email,
        crypt('123456', gen_salt('bf')),
        NOW(),
        '{"provider":"email","providers":["email"]}'::JSONB,
        jsonb_build_object('nama', v_rec.nama, 'no_telepon', v_rec.no_telepon),
        NOW(),
        NOW(),
        '',
        '',
        '',
        ''
      );

      INSERT INTO auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
      ) VALUES (
        gen_random_uuid(),
        v_user_id,
        jsonb_build_object('sub', v_user_id::TEXT, 'email', v_rec.email),
        'email',
        v_user_id::TEXT,
        NOW(),
        NOW(),
        NOW()
      );
    END IF;

    UPDATE public.akun SET auth_user_id = v_user_id WHERE id = v_rec.akun_id AND auth_user_id IS NULL;
  END LOOP;
END $$;

-- 4. Keanggotaan (Pelanggan & Mitra + Dual-role F01)
INSERT INTO public.keanggotaan (id, akun_id, peran, restoran_id, aktif, dibuat_pada) VALUES
  ('mship-1', 'akun-budi',  'PELANGGAN', NULL,               TRUE, NOW()),
  ('mship-2', 'akun-siti',  'PELANGGAN', NULL,               TRUE, NOW()),
  ('mship-3', 'akun-raka',  'PELANGGAN', NULL,               TRUE, NOW()),
  ('mship-4', 'akun-raka',  'MITRA',     'resto-laweyan',    TRUE, NOW()),
  ('mship-5', 'akun-raka',  'MITRA',     'resto-kliwon',     TRUE, NOW()),
  ('mship-6', 'akun-bagus', 'PELANGGAN', NULL,               TRUE, NOW()),
  ('mship-7', 'akun-bagus', 'MITRA',     'resto-banjarsari', TRUE, NOW())
ON CONFLICT (id) DO NOTHING;

-- 5. 15 Item Menu
INSERT INTO public.item_menu (id, restoran_id, nama, kategori, deskripsi, harga, tersedia, rekomendasi, foto_url) VALUES
  ('menu-1',  'resto-laweyan',    'Selat Solo Daging Has',       'Makanan Utama', 'Bistik daging sapi empuk dengan kuah asam manis dan kentang goreng.', 34000, TRUE,  TRUE,  NULL),
  ('menu-2',  'resto-laweyan',    'Selat Galantin Spesial',      'Makanan Utama', 'Galantin ayam lembut, wortel, buncis, telur pindang, dan saus mustard Solo.', 29000, TRUE,  TRUE,  NULL),
  ('menu-3',  'resto-laweyan',    'Sup Matahari',                'Sup',           'Sup bening hangat dengan kulit telur gulung berisi ayam cincang dan jamur.', 26000, TRUE,  FALSE, NULL),
  ('menu-4',  'resto-laweyan',    'Timlo Solo Komplit',          'Makanan Utama', 'Kuah kaldu bening dengan sosis solo, telur pindang, dan suwiran ayam.', 30000, TRUE,  FALSE, NULL),
  ('menu-5',  'resto-laweyan',    'Es Beras Kencur Laweyan',     'Minuman',       'Minuman rempah tradisional segar disajikan dingin dengan gula jawa.', 12000, TRUE,  TRUE,  NULL),
  ('menu-6',  'resto-banjarsari', 'Sate Buntel Kambing',         'Makanan Utama', 'Daging kambing cincang dibungkus lemak tipis, dibakar arang dengan kecap rempah.', 65000, TRUE,  TRUE,  NULL),
  ('menu-7',  'resto-banjarsari', 'Sate Kambing Campur',         'Makanan Utama', '10 tusuk sate kambing muda lengkap dengan acar kubis, tomat, dan cabai rawit.', 58000, TRUE,  TRUE,  NULL),
  ('menu-8',  'resto-banjarsari', 'Tengkleng Rica Banjarsari',    'Sup & Kuah',    'Tulang iga kambing dengan bumbu rica pedas gurih khas Solo.', 54000, TRUE,  FALSE, NULL),
  ('menu-9',  'resto-banjarsari', 'Tongseng Kambing Manis',      'Sup & Kuah',    'Kuah santan rempah ringan berpadu kubis segar dan tomat hijau.', 49000, TRUE,  FALSE, NULL),
  ('menu-10', 'resto-banjarsari', 'Es Teh Kampul',               'Minuman',       'Teh melati khas Solo dingin dengan perasan jeruk nipis wangi.', 10000, TRUE,  TRUE,  NULL),
  ('menu-11', 'resto-kliwon',     'Spaghetti Creamy Carbonara',  'Pasta',         'Pasta al dente dengan saus keju parmesan, smoked beef, dan lada hitam.', 42000, TRUE,  TRUE,  NULL),
  ('menu-12', 'resto-kliwon',     'Penne Aglio Olio Tuna',       'Pasta',         'Tumisan bawang putih, minyak zaitun, cabai kering, dan suwiran tuna gurih.', 39000, TRUE,  FALSE, NULL),
  ('menu-13', 'resto-kliwon',     'Fettuccine Beef Bolognese',   'Pasta',         'Saus tomat daging sapi panggang lambat dengan taburan basil segar.', 45000, TRUE,  TRUE,  NULL),
  ('menu-14', 'resto-kliwon',     'Es Kopi Susu Kliwon',         'Kopi',          'Double shot espresso house blend dengan susu segar dan gula aren.', 24000, TRUE,  TRUE,  NULL),
  ('menu-15', 'resto-kliwon',     'Tiramisu Jar',                'Dessert',       'Lapisan sponge kopi espresso dengan krim mascarpone lembut.', 28000, FALSE, FALSE, NULL)
ON CONFLICT (id) DO NOTHING;

-- 6. 15 Meja (kapasitas 2..8 untuk BR03 Best-Fit)
INSERT INTO public.meja (id, restoran_id, kode_meja, kapasitas, area, aktif) VALUES
  ('meja-l1', 'resto-laweyan',    'L-01', 2, 'INDOOR',  TRUE),
  ('meja-l2', 'resto-laweyan',    'L-02', 2, 'INDOOR',  TRUE),
  ('meja-l3', 'resto-laweyan',    'L-03', 4, 'INDOOR',  TRUE),
  ('meja-l4', 'resto-laweyan',    'L-04', 6, 'OUTDOOR', TRUE),
  ('meja-l5', 'resto-laweyan',    'L-05', 8, 'VIP',     TRUE),
  ('meja-b1', 'resto-banjarsari', 'B-01', 2, 'OUTDOOR', TRUE),
  ('meja-b2', 'resto-banjarsari', 'B-02', 4, 'INDOOR',  TRUE),
  ('meja-b3', 'resto-banjarsari', 'B-03', 4, 'OUTDOOR', TRUE),
  ('meja-b4', 'resto-banjarsari', 'B-04', 6, 'INDOOR',  TRUE),
  ('meja-b5', 'resto-banjarsari', 'B-05', 8, 'VIP',     TRUE),
  ('meja-k1', 'resto-kliwon',     'K-01', 2, 'INDOOR',  TRUE),
  ('meja-k2', 'resto-kliwon',     'K-02', 2, 'OUTDOOR', TRUE),
  ('meja-k3', 'resto-kliwon',     'K-03', 4, 'INDOOR',  TRUE),
  ('meja-k4', 'resto-kliwon',     'K-04', 6, 'OUTDOOR', TRUE),
  ('meja-k5', 'resto-kliwon',     'K-05', 8, 'VIP',     TRUE)
ON CONFLICT (id) DO NOTHING;

-- 7. Slot Jadwal Dinamis (WIB)
DO $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE;
  v_yesterday TEXT := TO_CHAR(v_today - 1, 'YYYY-MM-DD');
  v_today_str TEXT := TO_CHAR(v_today, 'YYYY-MM-DD');
  v_tomorrow TEXT := TO_CHAR(v_today + 1, 'YYYY-MM-DD');
  v_day_after TEXT := TO_CHAR(v_today + 2, 'YYYY-MM-DD');
BEGIN
  INSERT INTO public.slot (id, restoran_id, tanggal, jam_mulai, jam_selesai, durasi_menit, status_slot, batas_konfirmasi_menit) VALUES
    ('slot-l-prev', 'resto-laweyan',    v_yesterday, '19:00', '21:00', 120, 'BUKA',  60),
    ('slot-b-prev', 'resto-banjarsari', v_yesterday, '17:00', '19:00', 120, 'BUKA',  60),
    ('slot-l-d0-1', 'resto-laweyan',    v_today_str, '11:00', '13:00', 120, 'BUKA',  45),
    ('slot-l-d0-2', 'resto-laweyan',    v_today_str, '19:00', '21:00', 120, 'BUKA',  45),
    ('slot-l-d1-1', 'resto-laweyan',    v_tomorrow,  '11:00', '13:00', 120, 'BUKA',  60),
    ('slot-l-d1-2', 'resto-laweyan',    v_tomorrow,  '13:00', '15:00', 120, 'TUTUP', 60),
    ('slot-l-d1-3', 'resto-laweyan',    v_tomorrow,  '17:00', '19:00', 120, 'BUKA',  60),
    ('slot-l-d1-4', 'resto-laweyan',    v_tomorrow,  '19:00', '21:00', 120, 'BUKA',  60),
    ('slot-l-d2-1', 'resto-laweyan',    v_day_after, '18:30', '20:30', 120, 'BUKA',  60),
    ('slot-b-d1-1', 'resto-banjarsari', v_tomorrow,  '12:00', '14:00', 120, 'BUKA',  60),
    ('slot-b-d1-2', 'resto-banjarsari', v_tomorrow,  '17:30', '19:30', 120, 'BUKA',  60),
    ('slot-b-d1-3', 'resto-banjarsari', v_tomorrow,  '19:30', '21:30', 120, 'BUKA',  60),
    ('slot-b-d2-1', 'resto-banjarsari', v_day_after, '19:00', '21:00', 120, 'BUKA',  60),
    ('slot-k-d1-1', 'resto-kliwon',     v_tomorrow,  '10:00', '12:00', 120, 'BUKA',  60),
    ('slot-k-d1-2', 'resto-kliwon',     v_tomorrow,  '15:00', '17:00', 120, 'BUKA',  60),
    ('slot-k-d1-3', 'resto-kliwon',     v_tomorrow,  '19:00', '21:00', 120, 'BUKA',  60),
    ('slot-k-d2-1', 'resto-kliwon',     v_day_after, '16:00', '18:00', 120, 'BUKA',  60)
  ON CONFLICT (id) DO NOTHING;
END $$;

-- 8. Contoh Reservasi & Alokasi
INSERT INTO public.reservasi (
  id, kode_reservasi, restoran_id, akun_id, slot_id, jumlah_tamu, catatan,
  status, batas_konfirmasi_pada, dibuat_pada, diperbarui_pada, alasan_penolakan, check_in_pada
) VALUES
  ('res-seed-1', 'DS-LWY101', 'resto-laweyan',    'akun-budi', 'slot-l-d1-3', 4, 'Mohon dekat jendela indoor',     'DIKONFIRMASI',       NOW() + INTERVAL '24 hours', NOW(), NOW(), NULL, NULL),
  ('res-seed-2', 'DS-LWY102', 'resto-laweyan',    'akun-siti', 'slot-l-d1-3', 2, 'Makan malam berdua',             'MENUNGGU',           NOW() + INTERVAL '24 hours', NOW(), NOW(), NULL, NULL),
  ('res-seed-3', 'DS-LWY099', 'resto-laweyan',    'akun-budi', 'slot-l-prev', 2, 'Perayaan ulang tahun kecil',     'KUNJUNGAN_TERCATAT', NOW(),                       NOW(), NOW(), NULL, NOW()),
  ('res-seed-4', 'DS-BNJ088', 'resto-banjarsari', 'akun-siti', 'slot-b-prev', 6, 'Kumpul keluarga',                'DITOLAK',            NOW(),                       NOW(), NOW(), 'Acara privat sedang berlangsung pada slot tersebut.', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.alokasi (id, reservasi_id, meja_id, slot_id, status, dialokasikan_pada, dilepas_pada) VALUES
  ('alok-seed-1', 'res-seed-1', 'meja-l3', 'slot-l-d1-3', 'AKTIF',   NOW(), NULL),
  ('alok-seed-3', 'res-seed-3', 'meja-l1', 'slot-l-prev', 'SELESAI', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;
