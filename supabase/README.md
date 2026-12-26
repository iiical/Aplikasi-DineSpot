# Panduan Migrasi Backend DineSpot ke Supabase

## 1. Struktur File Supabase
- `supabase/migrations/202612240001_initial_schema.sql`: Skema PostgreSQL 8 tabel, constraint unik BR02 & BR04, indeks performa, dan publikasi Realtime.
- `supabase/migrations/202612240002_rls_and_auth.sql`: Helper auth (`current_akun_id`, `is_mitra_of`), trigger `on_auth_user_created` (`auth.users` -> `public.akun` + `keanggotaan`), serta kebijakan Row Level Security (RLS).
- `supabase/migrations/202612240003_business_logic_rpcs.sql`: Fungsi RPC atomik (`SECURITY DEFINER`) untuk BR01–BR06 dan CRUD meja/slot mitra.
- `supabase/seed.sql`: Data awal 3 restoran Surakarta, 15 menu, 15 meja, slot dinamis, dan 4 akun demo (`budi@dinespot.id`, `siti@dinespot.id`, `mitra@dinespot.id`, `bagus@dinespot.id` dengan password `123456`).

## 2. Langkah Menjalankan di Project Supabase
1. Buat project baru di Supabase Dashboard (atau hubungkan via Supabase CLI).
2. Jalankan isi file migrasi secara berurutan di **SQL Editor**:
   1. `202612240001_initial_schema.sql`
   2. `202612240002_rls_and_auth.sql`
   3. `202612240003_business_logic_rpcs.sql`
   4. `202612260001_grant_permissions.sql`
   5. `202612260002_mitra_signup_menu_storage.sql`
   6. `supabase/seed.sql`
3. Pada **Authentication > Providers > Email**, matikan **Confirm email** bila ingin registrasi langsung masuk di aplikasi mobile demo.
4. Salin `.env.example` menjadi `.env`, isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`, lalu jalankan:
   ```sh
   npm run supabase:env
   ```
   *(Juga otomatis dijalankan saat `npm install` via `postinstall`, sehingga `src/config/generatedEnv.ts` tetap aman di luar Git.)*
5. Jalankan aplikasi (`npm run android` / `npm run ios`). Selama `.env` belum diisi, aplikasi otomatis memakai `InMemoryDineSpotRepository` sebagai fallback.
