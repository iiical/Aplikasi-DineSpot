import { SupabaseClient } from '@supabase/supabase-js';
import {
  createSupabaseDineSpotRepo,
  DineSpotError,
  getSupabaseConfig,
  isSupabaseConfigured,
  SupabaseDineSpotRepository,
} from '../src';

type Row = Record<string, unknown>;

interface MockRpcCall {
  fn: string;
  params: Record<string, unknown>;
}

function createMockSupabaseClient(initialState?: {
  sessionUser?: { id: string; email: string } | null;
  tables?: Record<string, Row[]>;
  rpcHandlers?: Record<
    string,
    (params: Record<string, unknown>, state: { tables: Record<string, Row[]> }) => unknown
  >;
}) {
  let currentUser = initialState?.sessionUser ?? null;
  const tables: Record<string, Row[]> = {
    restoran: [
      {
        id: 'resto-laweyan',
        nama: 'Dapur Selat Laweyan',
        kategori: 'Masakan Jawa',
        deskripsi: 'Rumah makan klasik khas Solo.',
        alamat: 'Jl. Dr. Rajiman No. 214',
        kecamatan: 'Laweyan',
        kota: 'Surakarta',
        jam_buka: '10:00',
        jam_tutup: '21:30',
        kisaran_harga: 'Rp25.000 - Rp65.000',
        rating: '4.8',
        total_ulasan: 194,
        telepon: '0271-710214',
        foto_url: null,
        aktif: true,
      },
    ],
    item_menu: [
      {
        id: 'menu-1',
        restoran_id: 'resto-laweyan',
        nama: 'Selat Solo Daging Has',
        kategori: 'Makanan Utama',
        deskripsi: 'Bistik daging sapi empuk.',
        harga: 34000,
        tersedia: true,
        rekomendasi: true,
        foto_url: null,
      },
    ],
    meja: [
      {
        id: 'meja-l1',
        restoran_id: 'resto-laweyan',
        kode_meja: 'L-01',
        kapasitas: 2,
        area: 'INDOOR',
        aktif: true,
      },
      {
        id: 'meja-l3',
        restoran_id: 'resto-laweyan',
        kode_meja: 'L-03',
        kapasitas: 4,
        area: 'INDOOR',
        aktif: true,
      },
    ],
    slot: [
      {
        id: 'slot-l-d1-3',
        restoran_id: 'resto-laweyan',
        tanggal: '2099-01-11',
        jam_mulai: '17:00',
        jam_selesai: '19:00',
        durasi_menit: 120,
        status_slot: 'BUKA',
        batas_konfirmasi_menit: 60,
      },
    ],
    akun: [
      {
        id: 'akun-budi',
        auth_user_id: 'uid-budi',
        nama: 'Budi Santoso',
        email: 'budi@dinespot.id',
        no_telepon: '081234567801',
        aktif: true,
        dibuat_pada: '2026-12-18T12:00:00Z',
      },
      {
        id: 'akun-raka',
        auth_user_id: 'uid-raka',
        nama: 'Raka Pratama',
        email: 'mitra@dinespot.id',
        no_telepon: '081234567803',
        aktif: true,
        dibuat_pada: '2026-12-18T12:00:00Z',
      },
    ],
    keanggotaan: [
      {
        id: 'mship-1',
        akun_id: 'akun-budi',
        peran: 'PELANGGAN',
        restoran_id: null,
        aktif: true,
        dibuat_pada: '2026-12-18T12:00:00Z',
      },
      {
        id: 'mship-3',
        akun_id: 'akun-raka',
        peran: 'PELANGGAN',
        restoran_id: null,
        aktif: true,
        dibuat_pada: '2026-12-18T12:00:00Z',
      },
      {
        id: 'mship-4',
        akun_id: 'akun-raka',
        peran: 'MITRA',
        restoran_id: 'resto-laweyan',
        aktif: true,
        dibuat_pada: '2026-12-18T12:00:00Z',
      },
    ],
    reservasi: [],
    alokasi: [],
    ...(initialState?.tables ?? {}),
  };

  const rpcCalls: MockRpcCall[] = [];
  const channelHandlers: Array<() => void> = [];
  interface MockChannel {
    on: jest.Mock<MockChannel, [unknown, unknown, () => void]>;
    subscribe: jest.Mock<MockChannel, []>;
  }
  const mockChannel: MockChannel = {
    on: jest.fn((_type: unknown, _filter: unknown, cb: () => void) => {
      channelHandlers.push(cb);
      return mockChannel;
    }),
    subscribe: jest.fn(() => mockChannel),
  };

  const client = {
    auth: {
      getSession: jest.fn(async () => ({
        data: { session: currentUser ? { user: currentUser } : null },
        error: null,
      })),
      signInWithPassword: jest.fn(
        async ({ email, password }: { email: string; password: string }) => {
          if (password !== '123456') {
            return {
              data: { user: null, session: null },
              error: { message: 'Invalid login credentials' },
            };
          }
          const found = tables.akun.find(
            a => String(a.email).toLowerCase() === email.toLowerCase(),
          );
          if (!found) {
            return {
              data: { user: null, session: null },
              error: { message: 'Invalid login credentials' },
            };
          }
          currentUser = {
            id: String(found.auth_user_id),
            email: String(found.email),
          };
          return {
            data: { user: currentUser, session: { user: currentUser } },
            error: null,
          };
        },
      ),
      signUp: jest.fn(
        async ({
          email,
          options,
        }: {
          email: string;
          password: string;
          options?: { data?: { nama?: string; no_telepon?: string } };
        }) => {
          const exists = tables.akun.some(
            a => String(a.email).toLowerCase() === email.toLowerCase(),
          );
          if (exists) {
            return {
              data: { user: null, session: null },
              error: { message: 'User already registered' },
            };
          }
          const newUid = `uid-${tables.akun.length + 1}`;
          tables.akun.push({
            id: newUid,
            auth_user_id: newUid,
            nama: options?.data?.nama ?? 'Pengguna Baru',
            email,
            no_telepon: options?.data?.no_telepon ?? '',
            aktif: true,
            dibuat_pada: '2026-12-24T10:00:00Z',
          });
          tables.keanggotaan.push({
            id: `mship-${tables.keanggotaan.length + 1}`,
            akun_id: newUid,
            peran: 'PELANGGAN',
            restoran_id: null,
            aktif: true,
            dibuat_pada: '2026-12-24T10:00:00Z',
          });
          currentUser = { id: newUid, email };
          return {
            data: { user: currentUser, session: { user: currentUser } },
            error: null,
          };
        },
      ),
      signOut: jest.fn(async () => {
        currentUser = null;
        return { error: null };
      }),
    },
    from: jest.fn((table: string) => ({
      select: jest.fn(async () => {
        if (
          !currentUser &&
          (table === 'akun' || table === 'keanggotaan' || table === 'reservasi')
        ) {
          return { data: [], error: null };
        }
        return { data: tables[table] ?? [], error: null };
      }),
    })),
    rpc: jest.fn(async (fn: string, params: Record<string, unknown>) => {
      rpcCalls.push({ fn, params });
      const handler = initialState?.rpcHandlers?.[fn];
      if (!handler) {
        return {
          data: { ok: false, code: 'VALIDATION_ERROR', message: `Unhandled ${fn}` },
          error: null,
        };
      }
      return { data: handler(params, { tables }), error: null };
    }),
    channel: jest.fn(() => mockChannel),
    removeChannel: jest.fn(async () => 'ok'),
  };

  return {
    client: client as unknown as SupabaseClient,
    rpcCalls,
    tables,
    triggerRealtime: () => channelHandlers.forEach(cb => cb()),
  };
}

describe('Supabase Config & SupabaseDineSpotRepository', () => {
  test('konfigurasi env mendeteksi placeholder dan URL valid dengan benar', () => {
    expect(isSupabaseConfigured({ url: '', anonKey: '' })).toBe(false);
    expect(
      isSupabaseConfigured({
        url: 'https://your-project-ref.supabase.co',
        anonKey: 'your-supabase-anon-key',
      }),
    ).toBe(false);
    expect(
      isSupabaseConfigured({
        url: 'https://abcxyz.supabase.co',
        anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
      }),
    ).toBe(true);

    const cfg = getSupabaseConfig({
      url: '  https://abcxyz.supabase.co/rest/v1/  ',
      anonKey: '  anon-123  ',
    });
    expect(cfg).toEqual({
      url: 'https://abcxyz.supabase.co',
      anonKey: 'anon-123',
    });
  });

  test('hydrateFromAdapter memuat direktori publik, login, daftar, dan pindahMode (F01)', async () => {
    const mock = createMockSupabaseClient();
    const repo = createSupabaseDineSpotRepo({
      client: mock.client,
      enableRealtime: false,
    });

    await repo.hydrateFromAdapter();
    expect(repo.getDaftarRestoran()).toHaveLength(1);
    expect(repo.getSnapshot().sesiAktif).toBeNull();
    expect(repo.getSlotByRestoran('resto-laweyan')[0].mejaTersedia).toBe(2);

    // Password salah -> AUTH_INVALID_CREDENTIALS
    await expect(
      repo.login('budi@dinespot.id', 'salah'),
    ).rejects.toMatchObject({ code: 'AUTH_INVALID_CREDENTIALS' });

    // Login pelanggan -> PELANGGAN, tidak boleh pindah ke MITRA
    const budi = await repo.login('budi@dinespot.id', '123456');
    expect(budi.modeAktif).toBe('PELANGGAN');
    await expect(repo.pindahMode('MITRA')).rejects.toMatchObject({
      code: 'ROLE_FORBIDDEN',
    });

    // Login mitra dual-role -> default MITRA, bisa pindah ke PELANGGAN
    const raka = await repo.login('mitra@dinespot.id', '123456');
    expect(raka.modeAktif).toBe('MITRA');
    expect(raka.restoranMitraIds).toEqual(['resto-laweyan']);
    const pel = await repo.pindahMode('PELANGGAN');
    expect(pel.modeAktif).toBe('PELANGGAN');

    // Daftar pelanggan baru + tolak email duplikat
    const baru = await repo.daftarPelanggan({
      nama: 'Dewi Lestari',
      email: 'dewi@dinespot.id',
      password: 'secretpassword',
      noTelepon: '081299998888',
    });
    expect(baru.modeAktif).toBe('PELANGGAN');
    await expect(
      repo.daftarPelanggan({
        nama: 'Dewi Duplikat',
        email: 'dewi@dinespot.id',
        password: 'secretpassword',
        noTelepon: '081200001111',
      }),
    ).rejects.toMatchObject({ code: 'AUTH_EMAIL_EXISTS' });

    await repo.logout();
    expect(repo.getSnapshot().sesiAktif).toBeNull();
  });

  test('ajukanReservasi, konfirmasiReservasi, dan mapping error RPC (BR01-BR06)', async () => {
    const mock = createMockSupabaseClient({
      rpcHandlers: {
        ajukan_reservasi_rpc: (params, state) => {
          if (Number(params.p_jumlah_tamu) > 4) {
            return {
              ok: false,
              code: 'BR01_SLOT_INVALID',
              message: 'Melebihi kapasitas meja terbesar (4).',
            };
          }
          const created = {
            id: 'res-101',
            kode_reservasi: 'DS-ABC234',
            restoran_id: params.p_restoran_id,
            akun_id: 'akun-budi',
            slot_id: params.p_slot_id,
            jumlah_tamu: params.p_jumlah_tamu,
            catatan: params.p_catatan,
            status: 'MENUNGGU',
            batas_konfirmasi_pada: '2099-01-11T09:00:00Z',
            dibuat_pada: params.p_now,
            diperbarui_pada: params.p_now,
            alasan_penolakan: null,
            check_in_pada: null,
          };
          state.tables.reservasi.push(created);
          return {
            ok: true,
            data: {
              id: created.id,
              kodeReservasi: created.kode_reservasi,
              restoranId: created.restoran_id,
              akunId: created.akun_id,
              slotId: created.slot_id,
              jumlahTamu: created.jumlah_tamu,
              catatan: created.catatan,
              status: created.status,
              batasKonfirmasiPada: created.batas_konfirmasi_pada,
              dibuatPada: created.dibuat_pada,
              diperbaruiPada: created.diperbarui_pada,
              alasanPenolakan: null,
              checkInPada: null,
            },
          };
        },
        konfirmasi_reservasi_rpc: (params, state) => {
          const target = state.tables.reservasi.find(
            r => r.id === params.p_reservasi_id,
          );
          if (!target) {
            return {
              ok: false,
              code: 'NOT_FOUND',
              message: 'Reservasi tidak ditemukan.',
            };
          }
          target.status = 'DIKONFIRMASI';
          const alokRow = {
            id: 'alok-101',
            reservasi_id: target.id,
            meja_id: 'meja-l1',
            slot_id: target.slot_id,
            status: 'AKTIF',
            dialokasikan_pada: params.p_now,
            dilepas_pada: null,
          };
          state.tables.alokasi.push(alokRow);
          return {
            ok: true,
            data: {
              reservasi: {
                id: target.id,
                kodeReservasi: target.kode_reservasi,
                restoranId: target.restoran_id,
                akunId: target.akun_id,
                slotId: target.slot_id,
                jumlahTamu: target.jumlah_tamu,
                catatan: target.catatan,
                status: 'DIKONFIRMASI',
                batasKonfirmasiPada: target.batas_konfirmasi_pada,
                dibuatPada: target.dibuat_pada,
                diperbaruiPada: params.p_now,
                alasanPenolakan: null,
                checkInPada: null,
              },
              alokasi: {
                id: alokRow.id,
                reservasiId: alokRow.reservasi_id,
                mejaId: alokRow.meja_id,
                slotId: alokRow.slot_id,
                status: 'AKTIF',
                dialokasikanPada: alokRow.dialokasikan_pada,
                dilepasPada: null,
              },
              meja: {
                id: 'meja-l1',
                restoranId: 'resto-laweyan',
                kodeMeja: 'L-01',
                kapasitas: 2,
                area: 'INDOOR',
                aktif: true,
              },
            },
          };
        },
        catat_kunjungan_rpc: () => ({
          ok: false,
          code: 'BR06_INVALID_CHECKIN',
          message: 'Kode reservasi tidak valid.',
        }),
      },
    });

    const repo: SupabaseDineSpotRepository = createSupabaseDineSpotRepo({
      client: mock.client,
      enableRealtime: false,
    });
    await repo.login('budi@dinespot.id', '123456');

    await expect(
      repo.ajukanReservasi({
        restoranId: 'resto-laweyan',
        slotId: 'slot-l-d1-3',
        jumlahTamu: 8,
        nowIso: '2099-01-10T12:00:00+07:00',
      }),
    ).rejects.toMatchObject({
      code: 'BR01_SLOT_INVALID',
    });

    const created = await repo.ajukanReservasi({
      restoranId: 'resto-laweyan',
      slotId: 'slot-l-d1-3',
      jumlahTamu: 2,
      catatan: 'Meja tenang',
      nowIso: '2099-01-10T12:00:00+07:00',
    });
    expect(created.kodeReservasi).toBe('DS-ABC234');
    expect(repo.getReservasiByKode('DS-ABC234')?.status).toBe('MENUNGGU');

    await repo.login('mitra@dinespot.id', '123456');
    const konfirmasi = await repo.konfirmasiReservasi('res-101', {
      nowIso: '2099-01-10T12:05:00+07:00',
    });
    expect(konfirmasi.meja.kodeMeja).toBe('L-01');
    expect(repo.getSlotByRestoran('resto-laweyan')[0].mejaTersedia).toBe(1);

    await expect(
      repo.catatKunjungan({ kodeReservasi: 'DS-SALAH' }),
    ).rejects.toBeInstanceOf(DineSpotError);
  });

  test('Realtime event menyinkronkan snapshot ke subscriber dan dispose membersihkan channel', async () => {
    jest.useFakeTimers();
    const mock = createMockSupabaseClient();
    const repo = createSupabaseDineSpotRepo({
      client: mock.client,
      enableRealtime: true,
    });

    await repo.hydrateFromAdapter();
    expect(mock.client.channel).toHaveBeenCalledWith('dinespot-realtime-sync');

    let latestCount = 0;
    const unsubscribe = repo.subscribe(snap => {
      latestCount = snap.tables.restoran.length;
    });

    mock.tables.restoran.push({
      id: 'resto-baru',
      nama: 'Angkringan Modern',
      kategori: 'Jajanan',
      deskripsi: 'Kuliner malam.',
      alamat: 'Jl. Honggowongso',
      kecamatan: 'Serengan',
      kota: 'Surakarta',
      jam_buka: '17:00',
      jam_tutup: '23:30',
      kisaran_harga: 'Rp15.000 - Rp40.000',
      rating: 4.5,
      total_ulasan: 12,
      telepon: '0271-700001',
      foto_url: null,
      aktif: true,
    });

    mock.triggerRealtime();
    await jest.advanceTimersByTimeAsync(200);

    expect(latestCount).toBe(2);
    unsubscribe();
    repo.dispose();
    expect(mock.client.removeChannel).toHaveBeenCalled();
    jest.useRealTimers();
  });
});
