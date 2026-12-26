-- ============================================================
-- DineSpot Surakarta - Migrasi 005: Pendaftaran Mitra, CRUD Menu, & Storage
-- ============================================================

CREATE OR REPLACE FUNCTION public.to_restoran_json(p_row public.restoran)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'nama', p_row.nama,
    'kategori', p_row.kategori,
    'deskripsi', p_row.deskripsi,
    'alamat', p_row.alamat,
    'kecamatan', p_row.kecamatan,
    'kota', p_row.kota,
    'jamBuka', p_row.jam_buka,
    'jamTutup', p_row.jam_tutup,
    'kisaranHarga', p_row.kisaran_harga,
    'rating', p_row.rating,
    'totalUlasan', p_row.total_ulasan,
    'telepon', p_row.telepon,
    'fotoUrl', p_row.foto_url,
    'aktif', p_row.aktif
  );
$$;

CREATE OR REPLACE FUNCTION public.to_item_menu_json(p_row public.item_menu)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'restoranId', p_row.restoran_id,
    'nama', p_row.nama,
    'kategori', p_row.kategori,
    'deskripsi', p_row.deskripsi,
    'harga', p_row.harga,
    'tersedia', p_row.tersedia,
    'rekomendasi', p_row.rekomendasi,
    'fotoUrl', p_row.foto_url
  );
$$;

-- ============================================================
-- 1. Pendaftaran Mitra Restoran Baru (setelah auth.signUp)
-- ============================================================
CREATE OR REPLACE FUNCTION public.daftar_mitra_rpc(
  p_nama TEXT,
  p_no_telepon TEXT,
  p_nama_restoran TEXT,
  p_kategori TEXT,
  p_deskripsi TEXT DEFAULT '',
  p_alamat TEXT DEFAULT '',
  p_kecamatan TEXT DEFAULT '',
  p_kota TEXT DEFAULT 'Surakarta',
  p_jam_buka TEXT DEFAULT '10:00',
  p_jam_tutup TEXT DEFAULT '21:00',
  p_kisaran_harga TEXT DEFAULT 'Rp25.000 - Rp75.000',
  p_telepon_restoran TEXT DEFAULT '',
  p_foto_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_email TEXT;
  v_akun_id TEXT;
  v_nama TEXT := COALESCE(NULLIF(TRIM(p_nama), ''), 'Mitra DineSpot');
  v_telp TEXT := COALESCE(TRIM(p_no_telepon), '');
  v_resto_nama TEXT := COALESCE(TRIM(p_nama_restoran), '');
  v_kategori TEXT := COALESCE(TRIM(p_kategori), '');
  v_alamat TEXT := COALESCE(TRIM(p_alamat), '');
  v_kecamatan TEXT := COALESCE(TRIM(p_kecamatan), '');
  v_kota TEXT := COALESCE(NULLIF(TRIM(p_kota), ''), 'Surakarta');
  v_jam_buka TEXT := COALESCE(TRIM(p_jam_buka), '10:00');
  v_jam_tutup TEXT := COALESCE(TRIM(p_jam_tutup), '21:00');
  v_restoran public.restoran%ROWTYPE;
  v_mship public.keanggotaan%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Sesi pendaftaran tidak ditemukan. Silakan ulangi pendaftaran.');
  END IF;

  IF v_resto_nama = '' OR v_kategori = '' OR v_alamat = '' OR v_kecamatan = '' THEN
    RETURN public.dinespot_err(
      'VALIDATION_ERROR',
      'Nama restoran, kategori, alamat, dan kecamatan wajib diisi.'
    );
  END IF;

  IF v_jam_buka !~ '^\d{2}:\d{2}$' OR v_jam_tutup !~ '^\d{2}:\d{2}$' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Format jam buka dan jam tutup harus HH:mm.');
  END IF;

  IF v_jam_tutup <= v_jam_buka THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Jam tutup harus lebih akhir dari jam buka.');
  END IF;

  SELECT LOWER(email) INTO v_email FROM auth.users WHERE id = v_uid;

  SELECT id INTO v_akun_id FROM public.akun WHERE auth_user_id = v_uid LIMIT 1;
  IF v_akun_id IS NULL THEN
    v_akun_id := v_uid::TEXT;
    INSERT INTO public.akun (id, auth_user_id, nama, email, no_telepon, aktif, dibuat_pada)
    VALUES (v_akun_id, v_uid, v_nama, COALESCE(v_email, ''), v_telp, TRUE, NOW())
    ON CONFLICT (id) DO UPDATE
      SET nama = EXCLUDED.nama,
          no_telepon = EXCLUDED.no_telepon,
          auth_user_id = v_uid;
  ELSE
    UPDATE public.akun
    SET nama = v_nama,
        no_telepon = CASE WHEN v_telp <> '' THEN v_telp ELSE no_telepon END
    WHERE id = v_akun_id;
  END IF;

  INSERT INTO public.restoran (
    id, nama, kategori, deskripsi, alamat, kecamatan, kota,
    jam_buka, jam_tutup, kisaran_harga, rating, total_ulasan,
    telepon, foto_url, aktif
  )
  VALUES (
    'resto-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    v_resto_nama,
    v_kategori,
    COALESCE(NULLIF(TRIM(p_deskripsi), ''), 'Restoran mitra DineSpot di ' || v_kecamatan || ', ' || v_kota || '.'),
    v_alamat,
    v_kecamatan,
    v_kota,
    v_jam_buka,
    v_jam_tutup,
    COALESCE(NULLIF(TRIM(p_kisaran_harga), ''), 'Rp25.000 - Rp75.000'),
    5.0,
    0,
    COALESCE(NULLIF(TRIM(p_telepon_restoran), ''), v_telp),
    NULLIF(TRIM(COALESCE(p_foto_url, '')), ''),
    TRUE
  )
  RETURNING * INTO v_restoran;

  INSERT INTO public.keanggotaan (id, akun_id, peran, restoran_id, aktif, dibuat_pada)
  VALUES (
    'mship-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    v_akun_id,
    'MITRA',
    v_restoran.id,
    TRUE,
    NOW()
  )
  RETURNING * INTO v_mship;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'data', jsonb_build_object(
      'restoran', public.to_restoran_json(v_restoran),
      'keanggotaanId', v_mship.id
    )
  );
END;
$$;

-- ============================================================
-- 2. Ubah Profil & Foto Restoran (Mitra)
-- ============================================================
CREATE OR REPLACE FUNCTION public.ubah_profil_restoran_rpc(
  p_restoran_id TEXT,
  p_nama TEXT DEFAULT NULL,
  p_kategori TEXT DEFAULT NULL,
  p_deskripsi TEXT DEFAULT NULL,
  p_alamat TEXT DEFAULT NULL,
  p_kecamatan TEXT DEFAULT NULL,
  p_jam_buka TEXT DEFAULT NULL,
  p_jam_tutup TEXT DEFAULT NULL,
  p_kisaran_harga TEXT DEFAULT NULL,
  p_telepon TEXT DEFAULT NULL,
  p_foto_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_restoran public.restoran%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;
  IF NOT public.is_mitra_of(p_restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  SELECT * INTO v_restoran FROM public.restoran WHERE id = p_restoran_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Restoran tidak ditemukan.');
  END IF;

  UPDATE public.restoran
  SET nama = COALESCE(NULLIF(TRIM(p_nama), ''), nama),
      kategori = COALESCE(NULLIF(TRIM(p_kategori), ''), kategori),
      deskripsi = COALESCE(NULLIF(TRIM(p_deskripsi), ''), deskripsi),
      alamat = COALESCE(NULLIF(TRIM(p_alamat), ''), alamat),
      kecamatan = COALESCE(NULLIF(TRIM(p_kecamatan), ''), kecamatan),
      jam_buka = COALESCE(NULLIF(TRIM(p_jam_buka), ''), jam_buka),
      jam_tutup = COALESCE(NULLIF(TRIM(p_jam_tutup), ''), jam_tutup),
      kisaran_harga = COALESCE(NULLIF(TRIM(p_kisaran_harga), ''), kisaran_harga),
      telepon = COALESCE(NULLIF(TRIM(p_telepon), ''), telepon),
      foto_url = CASE
        WHEN p_foto_url IS NULL THEN foto_url
        ELSE NULLIF(TRIM(p_foto_url), '')
      END
  WHERE id = p_restoran_id
  RETURNING * INTO v_restoran;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_restoran_json(v_restoran));
END;
$$;

-- ============================================================
-- 3. CRUD Item Menu untuk Mitra
-- ============================================================
CREATE OR REPLACE FUNCTION public.tambah_menu_rpc(
  p_restoran_id TEXT,
  p_nama TEXT,
  p_kategori TEXT,
  p_deskripsi TEXT DEFAULT '',
  p_harga INTEGER DEFAULT 0,
  p_rekomendasi BOOLEAN DEFAULT FALSE,
  p_foto_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nama TEXT := COALESCE(TRIM(p_nama), '');
  v_kategori TEXT := COALESCE(TRIM(p_kategori), '');
  v_menu public.item_menu%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;
  IF NOT public.is_mitra_of(p_restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;
  IF v_nama = '' OR v_kategori = '' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Nama menu dan kategori wajib diisi.');
  END IF;
  IF p_harga IS NULL OR p_harga < 0 THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Harga menu tidak boleh negatif.');
  END IF;

  INSERT INTO public.item_menu (
    id, restoran_id, nama, kategori, deskripsi, harga, tersedia, rekomendasi, foto_url
  )
  VALUES (
    'menu-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    p_restoran_id,
    v_nama,
    v_kategori,
    COALESCE(TRIM(p_deskripsi), ''),
    p_harga,
    TRUE,
    COALESCE(p_rekomendasi, FALSE),
    NULLIF(TRIM(COALESCE(p_foto_url, '')), '')
  )
  RETURNING * INTO v_menu;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_item_menu_json(v_menu));
END;
$$;

CREATE OR REPLACE FUNCTION public.ubah_menu_rpc(
  p_menu_id TEXT,
  p_nama TEXT,
  p_kategori TEXT,
  p_deskripsi TEXT DEFAULT '',
  p_harga INTEGER DEFAULT 0,
  p_rekomendasi BOOLEAN DEFAULT FALSE,
  p_foto_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nama TEXT := COALESCE(TRIM(p_nama), '');
  v_kategori TEXT := COALESCE(TRIM(p_kategori), '');
  v_menu public.item_menu%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;

  SELECT * INTO v_menu FROM public.item_menu WHERE id = p_menu_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Item menu tidak ditemukan.');
  END IF;
  IF NOT public.is_mitra_of(v_menu.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;
  IF v_nama = '' OR v_kategori = '' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Nama menu dan kategori wajib diisi.');
  END IF;
  IF p_harga IS NULL OR p_harga < 0 THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Harga menu tidak boleh negatif.');
  END IF;

  UPDATE public.item_menu
  SET nama = v_nama,
      kategori = v_kategori,
      deskripsi = COALESCE(TRIM(p_deskripsi), ''),
      harga = p_harga,
      rekomendasi = COALESCE(p_rekomendasi, FALSE),
      foto_url = CASE
        WHEN p_foto_url IS NULL THEN foto_url
        ELSE NULLIF(TRIM(p_foto_url), '')
      END
  WHERE id = p_menu_id
  RETURNING * INTO v_menu;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_item_menu_json(v_menu));
END;
$$;

CREATE OR REPLACE FUNCTION public.ubah_status_menu_rpc(
  p_menu_id TEXT,
  p_tersedia BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_menu public.item_menu%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;

  SELECT * INTO v_menu FROM public.item_menu WHERE id = p_menu_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Item menu tidak ditemukan.');
  END IF;
  IF NOT public.is_mitra_of(v_menu.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  UPDATE public.item_menu
  SET tersedia = p_tersedia
  WHERE id = p_menu_id
  RETURNING * INTO v_menu;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_item_menu_json(v_menu));
END;
$$;

GRANT EXECUTE ON FUNCTION public.daftar_mitra_rpc(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_profil_restoran_rpc(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tambah_menu_rpc(TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_menu_rpc(TEXT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_status_menu_rpc(TEXT, BOOLEAN) TO authenticated;

-- ============================================================
-- 4. Bucket Supabase Storage untuk Foto Restoran & Menu
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('dinespot-media', 'dinespot-media', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS dinespot_media_public_read ON storage.objects;
CREATE POLICY dinespot_media_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'dinespot-media');

DROP POLICY IF EXISTS dinespot_media_auth_upload ON storage.objects;
CREATE POLICY dinespot_media_auth_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'dinespot-media');

DROP POLICY IF EXISTS dinespot_media_auth_update ON storage.objects;
CREATE POLICY dinespot_media_auth_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'dinespot-media')
  WITH CHECK (bucket_id = 'dinespot-media');
