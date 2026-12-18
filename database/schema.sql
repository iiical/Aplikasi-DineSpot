-- ============================================================
-- DineSpot Surakarta - Skema Database Relasional (8 Entitas)
-- Kompatibel dengan SQLite & PostgreSQL (penyesuaian kecil tipe)
-- ============================================================

CREATE TABLE IF NOT EXISTS akun (
  id            TEXT PRIMARY KEY,
  nama          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  no_telepon    TEXT NOT NULL DEFAULT '',
  aktif         INTEGER NOT NULL DEFAULT 1,
  dibuat_pada   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS restoran (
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
  rating        REAL NOT NULL DEFAULT 0,
  total_ulasan  INTEGER NOT NULL DEFAULT 0,
  telepon       TEXT NOT NULL,
  foto_url      TEXT,
  aktif         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS keanggotaan (
  id          TEXT PRIMARY KEY,
  akun_id     TEXT NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
  peran       TEXT NOT NULL CHECK (peran IN ('PELANGGAN', 'MITRA')),
  restoran_id TEXT REFERENCES restoran(id) ON DELETE CASCADE,
  aktif       INTEGER NOT NULL DEFAULT 1,
  dibuat_pada TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item_menu (
  id          TEXT PRIMARY KEY,
  restoran_id TEXT NOT NULL REFERENCES restoran(id) ON DELETE CASCADE,
  nama        TEXT NOT NULL,
  kategori    TEXT NOT NULL,
  deskripsi   TEXT NOT NULL,
  harga       INTEGER NOT NULL CHECK (harga >= 0),
  tersedia    INTEGER NOT NULL DEFAULT 1,
  rekomendasi INTEGER NOT NULL DEFAULT 0,
  foto_url    TEXT
);

CREATE TABLE IF NOT EXISTS meja (
  id          TEXT PRIMARY KEY,
  restoran_id TEXT NOT NULL REFERENCES restoran(id) ON DELETE CASCADE,
  kode_meja   TEXT NOT NULL,
  kapasitas   INTEGER NOT NULL CHECK (kapasitas > 0),
  area        TEXT NOT NULL CHECK (area IN ('INDOOR', 'OUTDOOR', 'VIP')),
  aktif       INTEGER NOT NULL DEFAULT 1,
  UNIQUE (restoran_id, kode_meja)
);

CREATE TABLE IF NOT EXISTS slot (
  id                     TEXT PRIMARY KEY,
  restoran_id            TEXT NOT NULL REFERENCES restoran(id) ON DELETE CASCADE,
  tanggal                TEXT NOT NULL, -- YYYY-MM-DD (WIB)
  jam_mulai              TEXT NOT NULL, -- HH:mm (WIB)
  jam_selesai            TEXT NOT NULL, -- HH:mm (WIB)
  durasi_menit           INTEGER NOT NULL CHECK (durasi_menit > 0),
  status_slot            TEXT NOT NULL CHECK (status_slot IN ('BUKA', 'TUTUP')),
  batas_konfirmasi_menit INTEGER NOT NULL DEFAULT 60
);

CREATE TABLE IF NOT EXISTS reservasi (
  id                    TEXT PRIMARY KEY,
  kode_reservasi        TEXT NOT NULL UNIQUE, -- BR06
  restoran_id           TEXT NOT NULL REFERENCES restoran(id),
  akun_id               TEXT NOT NULL REFERENCES akun(id),
  slot_id               TEXT NOT NULL REFERENCES slot(id),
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
  batas_konfirmasi_pada TEXT NOT NULL, -- BR05
  dibuat_pada           TEXT NOT NULL,
  diperbarui_pada       TEXT NOT NULL,
  alasan_penolakan      TEXT,
  check_in_pada         TEXT
);

CREATE TABLE IF NOT EXISTS alokasi (
  id                TEXT PRIMARY KEY,
  reservasi_id      TEXT NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
  meja_id           TEXT NOT NULL REFERENCES meja(id),
  slot_id           TEXT NOT NULL REFERENCES slot(id),
  status            TEXT NOT NULL CHECK (status IN ('AKTIF', 'DILEPAS', 'SELESAI')),
  dialokasikan_pada TEXT NOT NULL,
  dilepas_pada      TEXT
);

-- BR04: Cegah double-booking pada satu meja dan satu slot (partial index: SQLite & PostgreSQL)
CREATE UNIQUE INDEX IF NOT EXISTS ux_alokasi_aktif_meja_slot
  ON alokasi (meja_id, slot_id)
  WHERE status = 'AKTIF';

-- Indeks performa query direktori & riwayat reservasi
CREATE INDEX IF NOT EXISTS ix_item_menu_restoran ON item_menu (restoran_id);
CREATE INDEX IF NOT EXISTS ix_meja_restoran ON meja (restoran_id, kapasitas);
CREATE INDEX IF NOT EXISTS ix_slot_restoran_tanggal ON slot (restoran_id, tanggal);
CREATE INDEX IF NOT EXISTS ix_reservasi_akun ON reservasi (akun_id, status);
CREATE INDEX IF NOT EXISTS ix_reservasi_restoran ON reservasi (restoran_id, status);
CREATE INDEX IF NOT EXISTS ix_keanggotaan_akun ON keanggotaan (akun_id, peran);
