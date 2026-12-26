-- ============================================================
-- DineSpot Surakarta - Migrasi 003: Business Logic RPCs (BR01-BR06)
-- Semua mutasi penting dijalankan atomik di PostgreSQL (SECURITY DEFINER)
-- ============================================================

-- Helper: Ubah YYYY-MM-DD + HH:mm WIB (+07:00) menjadi TIMESTAMPTZ
CREATE OR REPLACE FUNCTION public.parse_wib_timestamp(p_tanggal TEXT, p_jam TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (p_tanggal || ' ' || p_jam || ':00+07:00')::TIMESTAMPTZ;
$$;

-- Helper: Bentuk respon error standar untuk dipetakan menjadi DineSpotError
CREATE OR REPLACE FUNCTION public.dinespot_err(p_code TEXT, p_message TEXT)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'ok', FALSE,
    'code', p_code,
    'message', p_message
  );
$$;

-- Helper: Generate kode reservasi unik DS-XXXXXX tanpa karakter ambigu 0/O/1/I
CREATE OR REPLACE FUNCTION public.generate_kode_reservasi_internal()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT;
  v_idx INTEGER;
  v_attempt INTEGER;
  i INTEGER;
BEGIN
  FOR v_attempt IN 1..200 LOOP
    v_code := 'DS-';
    FOR i IN 1..6 LOOP
      v_idx := 1 + FLOOR(RANDOM() * LENGTH(v_alphabet))::INTEGER;
      IF v_idx > LENGTH(v_alphabet) THEN
        v_idx := LENGTH(v_alphabet);
      END IF;
      v_code := v_code || SUBSTR(v_alphabet, v_idx, 1);
    END LOOP;

    IF NOT EXISTS (
      SELECT 1 FROM public.reservasi WHERE UPPER(kode_reservasi) = v_code
    ) THEN
      RETURN v_code;
    END IF;
  END LOOP;

  RETURN 'DS-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
END;
$$;

-- Helper serialisasi entitas ke JSON camelCase sesuai model TypeScript
CREATE OR REPLACE FUNCTION public.to_meja_json(p_row public.meja)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'restoranId', p_row.restoran_id,
    'kodeMeja', p_row.kode_meja,
    'kapasitas', p_row.kapasitas,
    'area', p_row.area,
    'aktif', p_row.aktif
  );
$$;

CREATE OR REPLACE FUNCTION public.to_slot_json(p_row public.slot)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'restoranId', p_row.restoran_id,
    'tanggal', p_row.tanggal,
    'jamMulai', p_row.jam_mulai,
    'jamSelesai', p_row.jam_selesai,
    'durasiMenit', p_row.durasi_menit,
    'statusSlot', p_row.status_slot,
    'batasKonfirmasiMenit', p_row.batas_konfirmasi_menit
  );
$$;

CREATE OR REPLACE FUNCTION public.to_reservasi_json(p_row public.reservasi)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'kodeReservasi', p_row.kode_reservasi,
    'restoranId', p_row.restoran_id,
    'akunId', p_row.akun_id,
    'slotId', p_row.slot_id,
    'jumlahTamu', p_row.jumlah_tamu,
    'catatan', p_row.catatan,
    'status', p_row.status,
    'batasKonfirmasiPada', p_row.batas_konfirmasi_pada,
    'dibuatPada', p_row.dibuat_pada,
    'diperbaruiPada', p_row.diperbarui_pada,
    'alasanPenolakan', p_row.alasan_penolakan,
    'checkInPada', p_row.check_in_pada
  );
$$;

CREATE OR REPLACE FUNCTION public.to_alokasi_json(p_row public.alokasi)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_row.id,
    'reservasiId', p_row.reservasi_id,
    'mejaId', p_row.meja_id,
    'slotId', p_row.slot_id,
    'status', p_row.status,
    'dialokasikanPada', p_row.dialokasikan_pada,
    'dilepasPada', p_row.dilepas_pada
  );
$$;

-- ============================================================
-- 1. BR05: Pembersihan reservasi kedaluwarsa (internal + RPC)
-- ============================================================
CREATE OR REPLACE FUNCTION public.expire_overdue_internal(p_now TIMESTAMPTZ DEFAULT NOW())
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired_ids TEXT[];
BEGIN
  WITH expired AS (
    UPDATE public.reservasi r
    SET status = 'KEDALUWARSA',
        diperbarui_pada = p_now
    FROM public.slot s
    WHERE r.slot_id = s.id
      AND r.status = 'MENUNGGU'
      AND (
        p_now >= r.batas_konfirmasi_pada
        OR p_now >= public.parse_wib_timestamp(s.tanggal, s.jam_mulai)
      )
    RETURNING r.id
  ),
  released AS (
    UPDATE public.alokasi a
    SET status = 'DILEPAS',
        dilepas_pada = p_now
    FROM expired e
    WHERE a.reservasi_id = e.id
      AND a.status = 'AKTIF'
    RETURNING a.id
  )
  SELECT COALESCE(ARRAY_AGG(id), ARRAY[]::TEXT[])
  INTO v_expired_ids
  FROM expired;

  RETURN jsonb_build_object(
    'jumlahKedaluwarsa', COALESCE(ARRAY_LENGTH(v_expired_ids, 1), 0),
    'reservasiIds', TO_JSONB(v_expired_ids)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.proses_kedaluwarsa_rpc(p_now TIMESTAMPTZ DEFAULT NOW())
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res JSONB;
BEGIN
  v_res := public.expire_overdue_internal(COALESCE(p_now, NOW()));
  RETURN jsonb_build_object('ok', TRUE, 'data', v_res);
END;
$$;

-- ============================================================
-- 2. BR01 + BR02: Pengajuan reservasi pelanggan
-- ============================================================
CREATE OR REPLACE FUNCTION public.ajukan_reservasi_rpc(
  p_restoran_id TEXT,
  p_slot_id TEXT,
  p_jumlah_tamu INTEGER,
  p_catatan TEXT DEFAULT '',
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_akun_id TEXT;
  v_now TIMESTAMPTZ := COALESCE(p_now, NOW());
  v_restoran public.restoran%ROWTYPE;
  v_slot public.slot%ROWTYPE;
  v_slot_start TIMESTAMPTZ;
  v_max_kap INTEGER;
  v_kode TEXT;
  v_batas TIMESTAMPTZ;
  v_inserted public.reservasi%ROWTYPE;
BEGIN
  v_akun_id := public.current_akun_id();
  IF v_akun_id IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu untuk melakukan tindakan ini.');
  END IF;

  PERFORM public.expire_overdue_internal(v_now);

  IF p_jumlah_tamu IS NULL OR p_jumlah_tamu < 1 THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Jumlah tamu harus berupa bilangan bulat minimal 1 orang.');
  END IF;

  SELECT * INTO v_restoran FROM public.restoran WHERE id = p_restoran_id;
  IF NOT FOUND OR NOT v_restoran.aktif THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Restoran tidak ditemukan atau sedang nonaktif.');
  END IF;

  -- Lock slot untuk konsistensi status slot
  SELECT * INTO v_slot
  FROM public.slot
  WHERE id = p_slot_id AND restoran_id = p_restoran_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Slot waktu tidak ditemukan pada restoran yang dipilih.');
  END IF;

  IF v_slot.status_slot <> 'BUKA' THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Slot waktu sedang ditutup dan tidak menerima reservasi.');
  END IF;

  v_slot_start := public.parse_wib_timestamp(v_slot.tanggal, v_slot.jam_mulai);
  IF v_now >= v_slot_start THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Slot waktu sudah melewati jam mulai.');
  END IF;

  SELECT COALESCE(MAX(kapasitas), 0) INTO v_max_kap
  FROM public.meja
  WHERE restoran_id = p_restoran_id AND aktif = TRUE;

  IF v_max_kap = 0 OR p_jumlah_tamu > v_max_kap THEN
    RETURN public.dinespot_err(
      'BR01_SLOT_INVALID',
      FORMAT('Jumlah tamu (%s) melebihi kapasitas meja terbesar (%s).', p_jumlah_tamu, v_max_kap)
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.reservasi
    WHERE akun_id = v_akun_id
      AND slot_id = v_slot.id
      AND status IN ('MENUNGGU', 'DIKONFIRMASI')
  ) THEN
    RETURN public.dinespot_err('BR02_DUPLICATE_RESERVATION', 'Anda sudah memiliki reservasi aktif pada slot waktu ini.');
  END IF;

  v_kode := public.generate_kode_reservasi_internal();
  v_batas := LEAST(
    v_now + MAKE_INTERVAL(mins => v_slot.batas_konfirmasi_menit),
    v_slot_start
  );

  INSERT INTO public.reservasi (
    id,
    kode_reservasi,
    restoran_id,
    akun_id,
    slot_id,
    jumlah_tamu,
    catatan,
    status,
    batas_konfirmasi_pada,
    dibuat_pada,
    diperbarui_pada,
    alasan_penolakan,
    check_in_pada
  )
  VALUES (
    'res-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    v_kode,
    p_restoran_id,
    v_akun_id,
    v_slot.id,
    p_jumlah_tamu,
    COALESCE(TRIM(p_catatan), ''),
    'MENUNGGU',
    v_batas,
    v_now,
    v_now,
    NULL,
    NULL
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_reservasi_json(v_inserted));
EXCEPTION
  WHEN unique_violation THEN
    RETURN public.dinespot_err('BR02_DUPLICATE_RESERVATION', 'Anda sudah memiliki reservasi aktif pada slot waktu ini.');
END;
$$;

-- ============================================================
-- 3. BR03 + BR04: Konfirmasi reservasi & alokasi meja Best-Fit
-- ============================================================
CREATE OR REPLACE FUNCTION public.konfirmasi_reservasi_rpc(
  p_reservasi_id TEXT,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_akun_id TEXT;
  v_now TIMESTAMPTZ := COALESCE(p_now, NOW());
  v_res public.reservasi%ROWTYPE;
  v_meja public.meja%ROWTYPE;
  v_alok public.alokasi%ROWTYPE;
BEGIN
  v_akun_id := public.current_akun_id();
  IF v_akun_id IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu untuk melakukan tindakan ini.');
  END IF;

  PERFORM public.expire_overdue_internal(v_now);

  SELECT * INTO v_res
  FROM public.reservasi
  WHERE id = p_reservasi_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Reservasi tidak ditemukan.');
  END IF;

  IF NOT public.is_mitra_of(v_res.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF v_res.status = 'KEDALUWARSA' THEN
    RETURN public.dinespot_err('BR05_RESERVATION_EXPIRED', 'Reservasi sudah kedaluwarsa dan tidak dapat dikonfirmasi.');
  END IF;

  IF v_res.status <> 'MENUNGGU' THEN
    RETURN public.dinespot_err(
      'BR04_CONCURRENCY_CONFLICT',
      FORMAT('Reservasi berstatus %s dan tidak dapat dikonfirmasi ulang.', v_res.status)
    );
  END IF;

  -- Lock slot untuk serialisasi alokasi meja pada slot yang sama (BR04)
  PERFORM 1 FROM public.slot WHERE id = v_res.slot_id FOR UPDATE;

  -- BR03 Best-Fit: pilih meja aktif terkecil yang muat dan belum teralokasi
  SELECT m.* INTO v_meja
  FROM public.meja m
  WHERE m.restoran_id = v_res.restoran_id
    AND m.aktif = TRUE
    AND m.kapasitas >= v_res.jumlah_tamu
    AND NOT EXISTS (
      SELECT 1
      FROM public.alokasi a
      WHERE a.slot_id = v_res.slot_id
        AND a.meja_id = m.id
        AND a.status = 'AKTIF'
    )
  ORDER BY m.kapasitas ASC, m.kode_meja ASC
  LIMIT 1
  FOR UPDATE OF m;

  IF NOT FOUND THEN
    RETURN public.dinespot_err(
      'BR03_NO_TABLE_AVAILABLE',
      FORMAT('Tidak ada meja tersedia untuk %s tamu pada slot tersebut.', v_res.jumlah_tamu)
    );
  END IF;

  INSERT INTO public.alokasi (
    id,
    reservasi_id,
    meja_id,
    slot_id,
    status,
    dialokasikan_pada,
    dilepas_pada
  )
  VALUES (
    'alok-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    v_res.id,
    v_meja.id,
    v_res.slot_id,
    'AKTIF',
    v_now,
    NULL
  )
  RETURNING * INTO v_alok;

  UPDATE public.reservasi
  SET status = 'DIKONFIRMASI',
      diperbarui_pada = v_now,
      alasan_penolakan = NULL
  WHERE id = v_res.id
  RETURNING * INTO v_res;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'data', jsonb_build_object(
      'reservasi', public.to_reservasi_json(v_res),
      'alokasi', public.to_alokasi_json(v_alok),
      'meja', public.to_meja_json(v_meja)
    )
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN public.dinespot_err('BR04_CONCURRENCY_CONFLICT', 'Konflik alokasi terdeteksi pada meja terpilih.');
END;
$$;

-- ============================================================
-- 4. Tolak reservasi oleh Mitra
-- ============================================================
CREATE OR REPLACE FUNCTION public.tolak_reservasi_rpc(
  p_reservasi_id TEXT,
  p_alasan_penolakan TEXT,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_akun_id TEXT;
  v_now TIMESTAMPTZ := COALESCE(p_now, NOW());
  v_alasan TEXT := COALESCE(TRIM(p_alasan_penolakan), '');
  v_res public.reservasi%ROWTYPE;
BEGIN
  v_akun_id := public.current_akun_id();
  IF v_akun_id IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu untuk melakukan tindakan ini.');
  END IF;

  PERFORM public.expire_overdue_internal(v_now);

  SELECT * INTO v_res
  FROM public.reservasi
  WHERE id = p_reservasi_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Reservasi tidak ditemukan.');
  END IF;

  IF NOT public.is_mitra_of(v_res.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF v_res.status <> 'MENUNGGU' THEN
    RETURN public.dinespot_err(
      'BR04_CONCURRENCY_CONFLICT',
      FORMAT('Hanya reservasi berstatus MENUNGGU yang dapat ditolak (saat ini: %s).', v_res.status)
    );
  END IF;

  IF v_alasan = '' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Alasan penolakan reservasi wajib diisi.');
  END IF;

  UPDATE public.reservasi
  SET status = 'DITOLAK',
      alasan_penolakan = v_alasan,
      diperbarui_pada = v_now
  WHERE id = v_res.id
  RETURNING * INTO v_res;

  UPDATE public.alokasi
  SET status = 'DILEPAS',
      dilepas_pada = v_now
  WHERE reservasi_id = v_res.id
    AND status = 'AKTIF';

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_reservasi_json(v_res));
END;
$$;

-- ============================================================
-- 5. BR06: Catat kunjungan / Check-in di restoran
-- ============================================================
CREATE OR REPLACE FUNCTION public.catat_kunjungan_rpc(
  p_kode_reservasi TEXT,
  p_restoran_id TEXT DEFAULT NULL,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_akun_id TEXT;
  v_now TIMESTAMPTZ := COALESCE(p_now, NOW());
  v_kode TEXT := UPPER(COALESCE(TRIM(p_kode_reservasi), ''));
  v_res public.reservasi%ROWTYPE;
  v_alok public.alokasi%ROWTYPE;
  v_meja public.meja%ROWTYPE;
BEGIN
  v_akun_id := public.current_akun_id();
  IF v_akun_id IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu untuk melakukan tindakan ini.');
  END IF;

  IF v_kode = '' THEN
    RETURN public.dinespot_err('BR06_INVALID_CHECKIN', 'Kode reservasi wajib diisi untuk check-in.');
  END IF;

  SELECT * INTO v_res
  FROM public.reservasi
  WHERE UPPER(kode_reservasi) = v_kode
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN public.dinespot_err('BR06_INVALID_CHECKIN', FORMAT('Kode reservasi %s tidak ditemukan.', v_kode));
  END IF;

  IF p_restoran_id IS NOT NULL AND p_restoran_id <> '' AND p_restoran_id <> v_res.restoran_id THEN
    RETURN public.dinespot_err('BR06_INVALID_CHECKIN', 'Kode reservasi bukan milik restoran yang dipilih.');
  END IF;

  IF NOT public.is_mitra_of(v_res.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF v_res.status <> 'DIKONFIRMASI' THEN
    RETURN public.dinespot_err(
      'BR06_INVALID_CHECKIN',
      FORMAT('Check-in hanya valid untuk reservasi berstatus DIKONFIRMASI (status saat ini: %s).', v_res.status)
    );
  END IF;

  SELECT * INTO v_alok
  FROM public.alokasi
  WHERE reservasi_id = v_res.id AND status = 'AKTIF'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN public.dinespot_err('BR06_INVALID_CHECKIN', 'Alokasi meja aktif untuk reservasi ini tidak ditemukan.');
  END IF;

  SELECT * INTO v_meja FROM public.meja WHERE id = v_alok.meja_id;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Data meja tidak ditemukan.');
  END IF;

  UPDATE public.reservasi
  SET status = 'KUNJUNGAN_TERCATAT',
      check_in_pada = v_now,
      diperbarui_pada = v_now
  WHERE id = v_res.id
  RETURNING * INTO v_res;

  UPDATE public.alokasi
  SET status = 'SELESAI',
      dilepas_pada = v_now
  WHERE id = v_alok.id
  RETURNING * INTO v_alok;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'data', jsonb_build_object(
      'reservasi', public.to_reservasi_json(v_res),
      'alokasi', public.to_alokasi_json(v_alok),
      'meja', public.to_meja_json(v_meja)
    )
  );
END;
$$;

-- ============================================================
-- 6. Mitra CRUD Meja & Slot
-- ============================================================
CREATE OR REPLACE FUNCTION public.tambah_meja_rpc(
  p_restoran_id TEXT,
  p_kode_meja TEXT,
  p_kapasitas INTEGER,
  p_area TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kode TEXT := UPPER(COALESCE(TRIM(p_kode_meja), ''));
  v_restoran public.restoran%ROWTYPE;
  v_meja public.meja%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;
  IF NOT public.is_mitra_of(p_restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  SELECT * INTO v_restoran FROM public.restoran WHERE id = p_restoran_id;
  IF NOT FOUND OR NOT v_restoran.aktif THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Restoran tidak ditemukan.');
  END IF;

  IF v_kode = '' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Kode meja wajib diisi.');
  END IF;
  IF p_kapasitas IS NULL OR p_kapasitas < 1 THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Kapasitas meja harus bilangan bulat minimal 1 tamu.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.meja
    WHERE restoran_id = p_restoran_id AND UPPER(kode_meja) = v_kode
  ) THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', FORMAT('Kode meja %s sudah terdaftar di restoran ini.', v_kode));
  END IF;

  INSERT INTO public.meja (id, restoran_id, kode_meja, kapasitas, area, aktif)
  VALUES ('meja-' || REPLACE(gen_random_uuid()::TEXT, '-', ''), p_restoran_id, v_kode, p_kapasitas, p_area, TRUE)
  RETURNING * INTO v_meja;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_meja_json(v_meja));
END;
$$;

CREATE OR REPLACE FUNCTION public.ubah_meja_rpc(
  p_meja_id TEXT,
  p_kode_meja TEXT,
  p_kapasitas INTEGER,
  p_area TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kode TEXT := UPPER(COALESCE(TRIM(p_kode_meja), ''));
  v_meja public.meja%ROWTYPE;
  v_max_tamu_aktif INTEGER;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;

  SELECT * INTO v_meja FROM public.meja WHERE id = p_meja_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Meja tidak ditemukan.');
  END IF;

  IF NOT public.is_mitra_of(v_meja.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF v_kode = '' THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Kode meja wajib diisi.');
  END IF;
  IF p_kapasitas IS NULL OR p_kapasitas < 1 THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Kapasitas meja harus bilangan bulat minimal 1 tamu.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.meja
    WHERE id <> v_meja.id AND restoran_id = v_meja.restoran_id AND UPPER(kode_meja) = v_kode
  ) THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', FORMAT('Kode meja %s sudah digunakan meja lain.', v_kode));
  END IF;

  SELECT COALESCE(MAX(r.jumlah_tamu), 0) INTO v_max_tamu_aktif
  FROM public.alokasi a
  JOIN public.reservasi r ON r.id = a.reservasi_id
  WHERE a.meja_id = v_meja.id AND a.status = 'AKTIF';

  IF v_max_tamu_aktif > 0 AND p_kapasitas < v_max_tamu_aktif THEN
    RETURN public.dinespot_err(
      'BR04_CONCURRENCY_CONFLICT',
      FORMAT('Meja memiliki alokasi aktif untuk %s tamu.', v_max_tamu_aktif)
    );
  END IF;

  UPDATE public.meja
  SET kode_meja = v_kode, kapasitas = p_kapasitas, area = p_area
  WHERE id = v_meja.id
  RETURNING * INTO v_meja;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_meja_json(v_meja));
END;
$$;

CREATE OR REPLACE FUNCTION public.ubah_status_meja_rpc(
  p_meja_id TEXT,
  p_aktif BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_meja public.meja%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;

  SELECT * INTO v_meja FROM public.meja WHERE id = p_meja_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Meja tidak ditemukan.');
  END IF;

  IF NOT public.is_mitra_of(v_meja.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF NOT p_aktif AND EXISTS (
    SELECT 1 FROM public.alokasi WHERE meja_id = v_meja.id AND status = 'AKTIF'
  ) THEN
    RETURN public.dinespot_err(
      'BR04_CONCURRENCY_CONFLICT',
      FORMAT('Meja %s masih memiliki alokasi aktif dan tidak dapat dinonaktifkan.', v_meja.kode_meja)
    );
  END IF;

  UPDATE public.meja SET aktif = p_aktif WHERE id = v_meja.id RETURNING * INTO v_meja;
  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_meja_json(v_meja));
END;
$$;

CREATE OR REPLACE FUNCTION public.tambah_slot_rpc(
  p_restoran_id TEXT,
  p_tanggal TEXT,
  p_jam_mulai TEXT,
  p_jam_selesai TEXT,
  p_batas_konfirmasi_menit INTEGER,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := COALESCE(p_now, NOW());
  v_restoran public.restoran%ROWTYPE;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_open TIMESTAMPTZ;
  v_close TIMESTAMPTZ;
  v_durasi INTEGER;
  v_slot public.slot%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;
  IF NOT public.is_mitra_of(p_restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  SELECT * INTO v_restoran FROM public.restoran WHERE id = p_restoran_id;
  IF NOT FOUND OR NOT v_restoran.aktif THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Restoran tidak ditemukan.');
  END IF;

  IF p_tanggal !~ '^\d{4}-\d{2}-\d{2}$'
     OR p_jam_mulai !~ '^\d{2}:\d{2}$'
     OR p_jam_selesai !~ '^\d{2}:\d{2}$' THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Format tanggal (YYYY-MM-DD) atau jam (HH:mm) tidak valid.');
  END IF;

  IF p_batas_konfirmasi_menit IS NULL OR p_batas_konfirmasi_menit < 1 THEN
    RETURN public.dinespot_err('VALIDATION_ERROR', 'Batas konfirmasi harus minimal 1 menit.');
  END IF;

  v_start := public.parse_wib_timestamp(p_tanggal, p_jam_mulai);
  v_end := public.parse_wib_timestamp(p_tanggal, p_jam_selesai);

  IF v_end <= v_start THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Jam selesai harus lebih akhir daripada jam mulai.');
  END IF;

  IF v_start <= v_now THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Slot baru harus dijadwalkan di waktu mendatang.');
  END IF;

  v_open := public.parse_wib_timestamp(p_tanggal, v_restoran.jam_buka);
  v_close := public.parse_wib_timestamp(p_tanggal, v_restoran.jam_tutup);
  IF v_start < v_open OR v_end > v_close THEN
    RETURN public.dinespot_err(
      'BR01_SLOT_INVALID',
      FORMAT('Slot harus berada di dalam jam operasional (%s - %s WIB).', v_restoran.jam_buka, v_restoran.jam_tutup)
    );
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.slot s
    WHERE s.restoran_id = p_restoran_id
      AND s.tanggal = p_tanggal
      AND v_start < public.parse_wib_timestamp(s.tanggal, s.jam_selesai)
      AND v_end > public.parse_wib_timestamp(s.tanggal, s.jam_mulai)
  ) THEN
    RETURN public.dinespot_err('BR01_SLOT_INVALID', 'Rentang waktu slot bertabrakan dengan slot yang sudah ada.');
  END IF;

  v_durasi := ROUND(EXTRACT(EPOCH FROM (v_end - v_start)) / 60.0)::INTEGER;

  INSERT INTO public.slot (
    id,
    restoran_id,
    tanggal,
    jam_mulai,
    jam_selesai,
    durasi_menit,
    status_slot,
    batas_konfirmasi_menit
  )
  VALUES (
    'slot-' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
    p_restoran_id,
    p_tanggal,
    p_jam_mulai,
    p_jam_selesai,
    v_durasi,
    'BUKA',
    p_batas_konfirmasi_menit
  )
  RETURNING * INTO v_slot;

  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_slot_json(v_slot));
END;
$$;

CREATE OR REPLACE FUNCTION public.ubah_status_slot_rpc(
  p_slot_id TEXT,
  p_status_slot TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slot public.slot%ROWTYPE;
BEGIN
  IF public.current_akun_id() IS NULL THEN
    RETURN public.dinespot_err('AUTH_REQUIRED', 'Silakan login terlebih dahulu.');
  END IF;

  SELECT * INTO v_slot FROM public.slot WHERE id = p_slot_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN public.dinespot_err('NOT_FOUND', 'Slot tidak ditemukan.');
  END IF;

  IF NOT public.is_mitra_of(v_slot.restoran_id) THEN
    RETURN public.dinespot_err('ROLE_FORBIDDEN', 'Akun mitra Anda tidak memiliki akses ke restoran ini.');
  END IF;

  IF p_status_slot = 'TUTUP' AND EXISTS (
    SELECT 1 FROM public.alokasi WHERE slot_id = v_slot.id AND status = 'AKTIF'
  ) THEN
    RETURN public.dinespot_err(
      'BR04_CONCURRENCY_CONFLICT',
      'Slot masih memiliki alokasi meja aktif dan tidak dapat ditutup.'
    );
  END IF;

  UPDATE public.slot SET status_slot = p_status_slot WHERE id = v_slot.id RETURNING * INTO v_slot;
  RETURN jsonb_build_object('ok', TRUE, 'data', public.to_slot_json(v_slot));
END;
$$;

GRANT EXECUTE ON FUNCTION public.proses_kedaluwarsa_rpc(TIMESTAMPTZ) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ajukan_reservasi_rpc(TEXT, TEXT, INTEGER, TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.konfirmasi_reservasi_rpc(TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tolak_reservasi_rpc(TEXT, TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.catat_kunjungan_rpc(TEXT, TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tambah_meja_rpc(TEXT, TEXT, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_meja_rpc(TEXT, TEXT, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_status_meja_rpc(TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tambah_slot_rpc(TEXT, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ubah_status_slot_rpc(TEXT, TEXT) TO authenticated;
