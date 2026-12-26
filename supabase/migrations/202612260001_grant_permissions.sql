-- ============================================================
-- DineSpot Surakarta - Migrasi 004: GRANT Akses Role anon & authenticated
-- Jalankan file ini di SQL Editor jika tabel dibuat lewat SQL Editor
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Direktori publik & ketersediaan slot (tetap dilindungi RLS)
GRANT SELECT ON public.restoran, public.item_menu, public.meja, public.slot, public.alokasi
  TO anon, authenticated;

-- Data pengguna & reservasi (disaring ketat oleh policy RLS)
GRANT SELECT, UPDATE ON public.akun TO authenticated;
GRANT SELECT ON public.keanggotaan, public.reservasi TO authenticated;

-- Izin eksekusi fungsi RPC bisnis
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
