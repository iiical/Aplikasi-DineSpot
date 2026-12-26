-- ============================================================
-- DineSpot Surakarta - Migrasi 001: Skema PostgreSQL & Indeks
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Akun pengguna (terhubung ke auth.users Supabase Auth)
CREATE TABLE IF NOT EXISTS public.akun (
  id           TEXT PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  nama         TEXT NOT NULL,
  email        TEXT NOT NULL UNIQUE,
  no_telepon   TEXT NOT NULL DEFAULT '',
  aktif        BOOLEAN NOT NULL DEFAULT TRUE,
  dibuat_pada  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Profil restoran
CREATE TABLE IF NOT EXISTS public.restoran (
  id            TEXT PRIMARY KEY,
  nama          TEXT NOT NULL,
  kategori      TEXT NOT NULL,
  deskripsi     TEXT NOT NULL,
  alamat        TEXT NOT NULL,
  kecamatan     TEXT NOT NULL,
  kota          TEXT NOT NULL DEFAULT 'Surakarta',
  jam_buka      TEXT NOT NULL,
  jam_tutup     TEXT NOT NULL,
  kisaran_harga TEXT NOT NULL,
  rating        NUMERIC(3,1) NOT NULL DEFAULT 0,
  total_ulasan  INTEGER NOT NULL DEFAULT 0,
  telepon       TEXT NOT NULL,
  foto_url      TEXT,
  aktif         BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Relasi peran akun (F01: Pelanggan / Mitra restoran)
CREATE TABLE IF NOT EXISTS public.keanggotaan (
  id          TEXT PRIMARY KEY,
  akun_id     TEXT NOT NULL REFERENCES public.akun(id) ON DELETE CASCADE,
  peran       TEXT NOT NULL CHECK (peran IN ('PELANGGAN', 'MITRA')),
  restoran_id TEXT REFERENCES public.restoran(id) ON DELETE CASCADE,
  aktif       BOOLEAN NOT NULL DEFAULT TRUE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Daftar menu restoran
CREATE TABLE IF NOT EXISTS public.item_menu (
  id          TEXT PRIMARY KEY,
  restoran_id TEXT NOT NULL REFERENCES public.restoran(id) ON DELETE CASCADE,
  nama        TEXT NOT NULL,
  kategori    TEXT NOT NULL,
  deskripsi   TEXT NOT NULL,
  harga       INTEGER NOT NULL CHECK (harga >= 0),
  tersedia    BOOLEAN NOT NULL DEFAULT TRUE,
  rekomendasi BOOLEAN NOT NULL DEFAULT FALSE,
  foto_url    TEXT
);

-- 5. Meja fisik milik restoran
CREATE TABLE IF NOT EXISTS public.meja (
  id          TEXT PRIMARY KEY,
  restoran_id TEXT NOT NULL REFERENCES public.restoran(id) ON DELETE CASCADE,
  kode_meja   TEXT NOT NULL,
  kapasitas   INTEGER NOT NULL CHECK (kapasitas > 0),
  area        TEXT NOT NULL CHECK (area IN ('INDOOR', 'OUTDOOR', 'VIP')),
  aktif       BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (restoran_id, kode_meja)
);

-- 6. Slot jadwal reservasi (WIB)
CREATE TABLE IF NOT EXISTS public.slot (
  id                     TEXT PRIMARY KEY,
  restoran_id            TEXT NOT NULL REFERENCES public.restoran(id) ON DELETE CASCADE,
  tanggal                TEXT NOT NULL, -- YYYY-MM-DD (WIB)
  jam_mulai              TEXT NOT NULL, -- HH:mm (WIB)
  jam_selesai            TEXT NOT NULL, -- HH:mm (WIB)
  durasi_menit           INTEGER NOT NULL CHECK (durasi_menit > 0),
  status_slot            TEXT NOT NULL CHECK (status_slot IN ('BUKA', 'TUTUP')),
  batas_konfirmasi_menit INTEGER NOT NULL DEFAULT 60 CHECK (batas_konfirmasi_menit > 0)
);

-- 7. Pengajuan & siklus hidup reservasi
CREATE TABLE IF NOT EXISTS public.reservasi (
  id                    TEXT PRIMARY KEY,
  kode_reservasi        TEXT NOT NULL UNIQUE, -- BR06
  restoran_id           TEXT NOT NULL REFERENCES public.restoran(id),
  akun_id               TEXT NOT NULL REFERENCES public.akun(id),
  slot_id               TEXT NOT NULL REFERENCES public.slot(id),
  jumlah_tamu           INTEGER NOT NULL CHECK (jumlah_tamu > 0),
  catatan               TEXT NOT NULL DEFAULT '',
  status                TEXT NOT NULL CHECK (
    status IN (
      'MENUNGGU',
      'DIKONFIRMASI',
      'DITOLAK',
      'KEDALUWARSA',
      'KUNJUNGAN_TERCATAT'
    )
  ),
  batas_konfirmasi_pada TIMESTAMPTZ NOT NULL, -- BR05
  dibuat_pada           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  alasan_penolakan      TEXT,
  check_in_pada         TIMESTAMPTZ
);

-- 8. Alokasi meja aktual terhadap reservasi dan slot
CREATE TABLE IF NOT EXISTS public.alokasi (
  id                TEXT PRIMARY KEY,
  reservasi_id      TEXT NOT NULL REFERENCES public.reservasi(id) ON DELETE CASCADE,
  meja_id           TEXT NOT NULL REFERENCES public.meja(id),
  slot_id           TEXT NOT NULL REFERENCES public.slot(id),
  status            TEXT NOT NULL CHECK (status IN ('AKTIF', 'DILEPAS', 'SELESAI')),
  dialokasikan_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dilepas_pada      TIMESTAMPTZ
);

-- BR02: Cegah duplikasi reservasi aktif untuk akun & slot yang sama
CREATE UNIQUE INDEX IF NOT EXISTS ux_reservasi_aktif_akun_slot
  ON public.reservasi (akun_id, slot_id)
  WHERE status IN ('MENUNGGU', 'DIKONFIRMASI');

-- BR04: Cegah double-booking pada satu meja dan satu slot
CREATE UNIQUE INDEX IF NOT EXISTS ux_alokasi_aktif_meja_slot
  ON public.alokasi (meja_id, slot_id)
  WHERE status = 'AKTIF';

-- Indeks performa query direktori, reservasi, & keanggotaan
CREATE INDEX IF NOT EXISTS ix_item_menu_restoran ON public.item_menu (restoran_id);
CREATE INDEX IF NOT EXISTS ix_meja_restoran ON public.meja (restoran_id, kapasitas);
CREATE INDEX IF NOT EXISTS ix_slot_restoran_tanggal ON public.slot (restoran_id, tanggal);
CREATE INDEX IF NOT EXISTS ix_reservasi_akun ON public.reservasi (akun_id, status);
CREATE INDEX IF NOT EXISTS ix_reservasi_restoran ON public.reservasi (restoran_id, status);
CREATE INDEX IF NOT EXISTS ix_keanggotaan_akun ON public.keanggotaan (akun_id, peran);
CREATE INDEX IF NOT EXISTS ix_akun_auth_user ON public.akun (auth_user_id);

-- Aktifkan publikasi Realtime untuk tabel operasional DineSpot
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.restoran;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.item_menu;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.meja;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.slot;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.reservasi;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.alokasi;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
