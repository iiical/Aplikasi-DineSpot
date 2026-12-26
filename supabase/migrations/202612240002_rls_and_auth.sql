-- ============================================================
-- DineSpot Surakarta - Migrasi 002: Auth Trigger & RLS Policies
-- ============================================================

-- Helper: Ambil id akun aktif milik user Supabase Auth yang sedang login
CREATE OR REPLACE FUNCTION public.current_akun_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.akun
  WHERE auth_user_id = auth.uid()
    AND aktif = TRUE
  LIMIT 1;
$$;

-- Helper: Cek apakah user saat ini adalah MITRA aktif pada restoran tertentu
CREATE OR REPLACE FUNCTION public.is_mitra_of(p_restoran_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.keanggotaan k
    WHERE k.akun_id = public.current_akun_id()
      AND k.peran = 'MITRA'
      AND k.restoran_id = p_restoran_id
      AND k.aktif = TRUE
  );
$$;

-- Trigger sinkronisasi otomatis auth.users -> public.akun + keanggotaan PELANGGAN
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id TEXT;
  v_nama TEXT;
  v_telp TEXT;
  v_email TEXT;
BEGIN
  v_email := LOWER(COALESCE(NEW.email, ''));
  v_nama := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'nama'), ''),
    SPLIT_PART(v_email, '@', 1),
    'Pengguna DineSpot'
  );
  v_telp := COALESCE(TRIM(NEW.raw_user_meta_data ->> 'no_telepon'), '');

  -- Jika akun seed/existing dengan email sama sudah ada, kaitkan auth_user_id
  SELECT id INTO v_existing_id
  FROM public.akun
  WHERE LOWER(email) = v_email
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    UPDATE public.akun
    SET auth_user_id = NEW.id
    WHERE id = v_existing_id;
    RETURN NEW;
  END IF;

  INSERT INTO public.akun (id, auth_user_id, nama, email, no_telepon, aktif, dibuat_pada)
  VALUES (NEW.id::TEXT, NEW.id, v_nama, v_email, v_telp, TRUE, NOW());

  INSERT INTO public.keanggotaan (id, akun_id, peran, restoran_id, aktif, dibuat_pada)
  VALUES ('mship-' || NEW.id::TEXT, NEW.id::TEXT, 'PELANGGAN', NULL, TRUE, NOW());

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Aktifkan RLS di semua 8 tabel
ALTER TABLE public.akun ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restoran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keanggotaan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slot ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alokasi ENABLE ROW LEVEL SECURITY;

-- Kebijakan SELECT publik untuk direktori & perhitungan ketersediaan slot
DROP POLICY IF EXISTS restoran_select_public ON public.restoran;
CREATE POLICY restoran_select_public ON public.restoran
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS item_menu_select_public ON public.item_menu;
CREATE POLICY item_menu_select_public ON public.item_menu
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS meja_select_public ON public.meja;
CREATE POLICY meja_select_public ON public.meja
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS slot_select_public ON public.slot;
CREATE POLICY slot_select_public ON public.slot
  FOR SELECT USING (TRUE);

-- Alokasi hanya berisi relasi ID meja & slot (tanpa PII) untuk hitung ketersediaan slot
DROP POLICY IF EXISTS alokasi_select_public ON public.alokasi;
CREATE POLICY alokasi_select_public ON public.alokasi
  FOR SELECT USING (TRUE);

-- Akun: pengguna melihat profil sendiri; mitra melihat profil pelanggan yang memesan di restorannya
DROP POLICY IF EXISTS akun_select_self_or_mitra ON public.akun;
CREATE POLICY akun_select_self_or_mitra ON public.akun
  FOR SELECT USING (
    auth_user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.reservasi r
      WHERE r.akun_id = akun.id
        AND public.is_mitra_of(r.restoran_id)
    )
  );

DROP POLICY IF EXISTS akun_update_self ON public.akun;
CREATE POLICY akun_update_self ON public.akun
  FOR UPDATE USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- Keanggotaan: hanya milik akun yang login
DROP POLICY IF EXISTS keanggotaan_select_self ON public.keanggotaan;
CREATE POLICY keanggotaan_select_self ON public.keanggotaan
  FOR SELECT USING (akun_id = public.current_akun_id());

-- Reservasi: pemilik reservasi atau mitra restoran terkait
DROP POLICY IF EXISTS reservasi_select_owner_or_mitra ON public.reservasi;
CREATE POLICY reservasi_select_owner_or_mitra ON public.reservasi
  FOR SELECT USING (
    akun_id = public.current_akun_id()
    OR public.is_mitra_of(restoran_id)
  );

-- Grant akses role Supabase (tetap disaring oleh RLS di atas)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.restoran, public.item_menu, public.meja, public.slot, public.alokasi
  TO anon, authenticated;
GRANT SELECT, UPDATE ON public.akun TO authenticated;
GRANT SELECT ON public.keanggotaan, public.reservasi TO authenticated;
