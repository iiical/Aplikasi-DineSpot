import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { createDineSpotSupabaseClient } from '../config/supabase';
import { DineSpotError, DineSpotErrorCode } from '../core/errors';
import { AsyncMutex } from '../core/mutex';
import { cloneValue, normalizeIsoTimestamp } from '../core/time';
import { DineSpotRepository, SnapshotListener } from './DineSpotRepository';
import {
  AjukanReservasiInput,
  Akun,
  AkunPublik,
  Alokasi,
  CatatKunjunganInput,
  DaftarMitraInput,
  DaftarPelangganInput,
  DatabaseTables,
  DineSpotSnapshot,
  FilterRestoran,
  HasilKedaluwarsa,
  HasilKonfirmasi,
  InfoKetersediaanSlot,
  ItemMenu,
  Keanggotaan,
  Meja,
  PeranAkun,
  PersistedPayload,
  Reservasi,
  Restoran,
  SesiAktif,
  Slot,
  StatusAlokasi,
  StatusReservasi,
  StatusSlot,
  TableCounts,
  TambahMejaInput,
  TambahMenuInput,
  TambahSlotInput,
  UbahMejaInput,
  UbahMenuInput,
  UbahRestoranInput,
} from './models';
import {
  buildSesiFromMemberships,
  computeTableCounts,
  createEmptyTables,
  queryAlokasiByReservasi,
  queryDaftarRestoran,
  queryMejaByRestoran,
  queryMenuByRestoran,
  queryReservasiByAkun,
  queryReservasiByKode,
  queryReservasiByRestoran,
  queryRestoranById,
  querySlotByRestoran,
  stripAkunPassword,
} from './repositoryQueries';

const SCHEMA_VERSION = 1;

const VALID_ERROR_CODES = new Set<DineSpotErrorCode>([
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'AUTH_INVALID_CREDENTIALS',
  'AUTH_EMAIL_EXISTS',
  'AUTH_REQUIRED',
  'ROLE_FORBIDDEN',
  'BR01_SLOT_INVALID',
  'BR02_DUPLICATE_RESERVATION',
  'BR03_NO_TABLE_AVAILABLE',
  'BR04_CONCURRENCY_CONFLICT',
  'BR05_RESERVATION_EXPIRED',
  'BR06_INVALID_CHECKIN',
]);

interface RpcResponse<T> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

type DbRow = Record<string, unknown>;

function toIsoString(value: unknown): string {
  if (typeof value === 'string' && value.length > 0) {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? value : new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

function toNullableIso(value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return toIsoString(value);
}

function mapAkunRow(row: DbRow): Akun & { authUserId: string | null } {
  return {
    id: String(row.id),
    authUserId: row.auth_user_id ? String(row.auth_user_id) : null,
    nama: String(row.nama ?? ''),
    email: String(row.email ?? ''),
    passwordHash: '',
    noTelepon: String(row.no_telepon ?? ''),
    aktif: Boolean(row.aktif ?? true),
    dibuatPada: toIsoString(row.dibuat_pada),
  };
}

function mapKeanggotaanRow(row: DbRow): Keanggotaan {
  return {
    id: String(row.id),
    akunId: String(row.akun_id),
    peran: row.peran as PeranAkun,
    restoranId: row.restoran_id ? String(row.restoran_id) : null,
    aktif: Boolean(row.aktif ?? true),
    dibuatPada: toIsoString(row.dibuat_pada),
  };
}

function mapRestoranRow(row: DbRow): Restoran {
  return {
    id: String(row.id),
    nama: String(row.nama),
    kategori: String(row.kategori),
    deskripsi: String(row.deskripsi ?? ''),
    alamat: String(row.alamat),
    kecamatan: String(row.kecamatan),
    kota: String(row.kota ?? 'Surakarta'),
    jamBuka: String(row.jam_buka),
    jamTutup: String(row.jam_tutup),
    kisaranHarga: String(row.kisaran_harga),
    rating: Number(row.rating ?? 0),
    totalUlasan: Number(row.total_ulasan ?? 0),
    telepon: String(row.telepon ?? ''),
    fotoUrl: row.foto_url ? String(row.foto_url) : null,
    aktif: Boolean(row.aktif ?? true),
  };
}

function mapItemMenuRow(row: DbRow): ItemMenu {
  return {
    id: String(row.id),
    restoranId: String(row.restoran_id),
    nama: String(row.nama),
    kategori: String(row.kategori),
    deskripsi: String(row.deskripsi ?? ''),
    harga: Number(row.harga ?? 0),
    tersedia: Boolean(row.tersedia ?? true),
    rekomendasi: Boolean(row.rekomendasi ?? false),
    fotoUrl: row.foto_url ? String(row.foto_url) : null,
  };
}

function mapMejaRow(row: DbRow): Meja {
  return {
    id: String(row.id),
    restoranId: String(row.restoran_id),
    kodeMeja: String(row.kode_meja),
    kapasitas: Number(row.kapasitas),
    area: row.area as Meja['area'],
    aktif: Boolean(row.aktif ?? true),
  };
}

function mapSlotRow(row: DbRow): Slot {
  return {
    id: String(row.id),
    restoranId: String(row.restoran_id),
    tanggal: String(row.tanggal),
    jamMulai: String(row.jam_mulai),
    jamSelesai: String(row.jam_selesai),
    durasiMenit: Number(row.durasi_menit),
    statusSlot: row.status_slot as StatusSlot,
    batasKonfirmasiMenit: Number(row.batas_konfirmasi_menit),
  };
}

function mapReservasiRow(row: DbRow): Reservasi {
  return {
    id: String(row.id),
    kodeReservasi: String(row.kode_reservasi),
    restoranId: String(row.restoran_id),
    akunId: String(row.akun_id),
    slotId: String(row.slot_id),
    jumlahTamu: Number(row.jumlah_tamu),
    catatan: String(row.catatan ?? ''),
    status: row.status as StatusReservasi,
    batasKonfirmasiPada: toIsoString(row.batas_konfirmasi_pada),
    dibuatPada: toIsoString(row.dibuat_pada),
    diperbaruiPada: toIsoString(row.diperbarui_pada),
    alasanPenolakan: row.alasan_penolakan
      ? String(row.alasan_penolakan)
      : null,
    checkInPada: toNullableIso(row.check_in_pada),
  };
}

function mapAlokasiRow(row: DbRow): Alokasi {
  return {
    id: String(row.id),
    reservasiId: String(row.reservasi_id),
    mejaId: String(row.meja_id),
    slotId: String(row.slot_id),
    status: row.status as StatusAlokasi,
    dialokasikanPada: toIsoString(row.dialokasikan_pada),
    dilepasPada: toNullableIso(row.dilepas_pada),
  };
}

function toDineSpotErrorCode(raw?: string): DineSpotErrorCode {
  if (raw && VALID_ERROR_CODES.has(raw as DineSpotErrorCode)) {
    return raw as DineSpotErrorCode;
  }
  return 'VALIDATION_ERROR';
}

function isDatabaseTablesShape(obj: unknown): obj is DatabaseTables {
  if (!obj || typeof obj !== 'object') {
    return false;
  }
  const candidate = obj as Record<string, unknown>;
  const keys: Array<keyof DatabaseTables> = [
    'akun',
    'keanggotaan',
    'restoran',
    'itemMenu',
    'meja',
    'slot',
    'reservasi',
    'alokasi',
  ];
  return keys.every(key => Array.isArray(candidate[key]));
}

export interface SupabaseDineSpotRepositoryOptions {
  client?: SupabaseClient;
  enableRealtime?: boolean;
}

export class SupabaseDineSpotRepository implements DineSpotRepository {
  private readonly client: SupabaseClient;
  private readonly enableRealtime: boolean;
  private tables: DatabaseTables = createEmptyTables();
  private sesiAktif: SesiAktif | null = null;
  private version = 1;
  private lastUpdatedAt: string = new Date().toISOString();
  private readonly mutex = new AsyncMutex();
  private readonly listeners = new Set<SnapshotListener>();
  private realtimeChannel: RealtimeChannel | null = null;
  private realtimeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options?: SupabaseDineSpotRepositoryOptions) {
    this.client = options?.client ?? createDineSpotSupabaseClient();
    this.enableRealtime = options?.enableRealtime ?? true;
  }

  private commitAndNotify(nowIso?: string): void {
    this.version += 1;
    this.lastUpdatedAt = nowIso ?? new Date().toISOString();
    const snapshot = this.getSnapshot();
    this.listeners.forEach(listener => listener(snapshot));
  }

  private ensureRealtimeSubscribed(): void {
    if (!this.enableRealtime || this.realtimeChannel) {
      return;
    }

    const scheduleSync = () => {
      if (this.realtimeTimer) {
        clearTimeout(this.realtimeTimer);
      }
      this.realtimeTimer = setTimeout(() => {
        this.realtimeTimer = null;
        this.mutex
          .runExclusive(() => this.syncFromRemoteInternal())
          .catch(() => {
            // Abaikan kegagalan sinkronisasi background agar UI tidak crash.
          });
      }, 150);
    };

    const channel = this.client.channel('dinespot-realtime-sync');
    const tables = [
      'restoran',
      'item_menu',
      'meja',
      'slot',
      'reservasi',
      'alokasi',
    ];
    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        scheduleSync,
      );
    }
    channel.subscribe();
    this.realtimeChannel = channel;
  }

  public dispose(): void {
    if (this.realtimeTimer) {
      clearTimeout(this.realtimeTimer);
      this.realtimeTimer = null;
    }
    if (this.realtimeChannel) {
      this.client.removeChannel(this.realtimeChannel).catch(() => {});
      this.realtimeChannel = null;
    }
  }

  private async fetchTable(table: string): Promise<DbRow[]> {
    const { data, error } = await this.client.from(table).select('*');
    if (error) {
      throw new DineSpotError(
        'VALIDATION_ERROR',
        `Gagal memuat tabel ${table}: ${error.message}`,
      );
    }
    return (data ?? []) as DbRow[];
  }

  private async syncFromRemoteInternal(
    preferredMode?: PeranAkun,
    overrideAuthUser?: { id: string; email?: string | null } | null,
  ): Promise<void> {
    let authUser = overrideAuthUser;
    if (authUser === undefined) {
      const { data, error } = await this.client.auth.getSession();
      if (error) {
        throw new DineSpotError(
          'AUTH_REQUIRED',
          `Gagal membaca sesi autentikasi: ${error.message}`,
        );
      }
      authUser = data.session?.user ?? null;
    }

    const [
      restoranRows,
      itemMenuRows,
      mejaRows,
      slotRows,
      alokasiRows,
    ] = await Promise.all([
      this.fetchTable('restoran'),
      this.fetchTable('item_menu'),
      this.fetchTable('meja'),
      this.fetchTable('slot'),
      this.fetchTable('alokasi'),
    ]);

    let akunList: Akun[] = [];
    let keanggotaanList: Keanggotaan[] = [];
    let reservasiList: Reservasi[] = [];
    let nextSesi: SesiAktif | null = null;

    if (authUser) {
      const [akunRows, keanggotaanRows, reservasiRows] = await Promise.all([
        this.fetchTable('akun'),
        this.fetchTable('keanggotaan'),
        this.fetchTable('reservasi'),
      ]);

      const mappedAkun = akunRows.map(mapAkunRow);
      akunList = mappedAkun.map(({ authUserId: _authUserId, ...akun }) => akun);
      keanggotaanList = keanggotaanRows.map(mapKeanggotaanRow);
      reservasiList = reservasiRows.map(mapReservasiRow);

      const authEmail = authUser.email?.toLowerCase();
      const currentAkun = mappedAkun.find(
        a =>
          a.authUserId === authUser.id ||
          (authEmail && a.email.toLowerCase() === authEmail),
      );

      if (currentAkun && currentAkun.aktif) {
        const isSameAkun = this.sesiAktif?.akunId === currentAkun.id;
        nextSesi = buildSesiFromMemberships(
          currentAkun,
          keanggotaanList,
          preferredMode ?? (isSameAkun ? this.sesiAktif?.modeAktif : undefined),
          isSameAkun && this.sesiAktif?.loginPada
            ? this.sesiAktif.loginPada
            : new Date().toISOString(),
        );
      }
    }

    this.tables = {
      akun: akunList,
      keanggotaan: keanggotaanList,
      restoran: restoranRows.map(mapRestoranRow),
      itemMenu: itemMenuRows.map(mapItemMenuRow),
      meja: mejaRows.map(mapMejaRow),
      slot: slotRows.map(mapSlotRow),
      reservasi: reservasiList,
      alokasi: alokasiRows.map(mapAlokasiRow),
    };
    this.sesiAktif = nextSesi;
    this.commitAndNotify();
  }

  private async callRpc<T>(
    fnName: string,
    params: Record<string, unknown>,
  ): Promise<T> {
    const { data, error } = await this.client.rpc(fnName, params);
    if (error) {
      throw new DineSpotError(
        'VALIDATION_ERROR',
        `Gagal memanggil ${fnName}: ${error.message}`,
      );
    }

    const payload = data as RpcResponse<T> | null;
    if (!payload || typeof payload !== 'object') {
      throw new DineSpotError(
        'VALIDATION_ERROR',
        `Respon RPC ${fnName} tidak valid.`,
      );
    }

    if (!payload.ok) {
      throw new DineSpotError(
        toDineSpotErrorCode(payload.code),
        payload.message ?? 'Terjadi kesalahan pada server.',
      );
    }

    return payload.data as T;
  }

  // ===== Snapshot & Persistence =====

  public getSnapshot(): DineSpotSnapshot {
    return cloneValue({
      tables: this.tables,
      sesiAktif: this.sesiAktif,
      lastUpdatedAt: this.lastUpdatedAt,
      version: this.version,
    });
  }

  public getTableCounts(): TableCounts {
    return computeTableCounts(this.tables);
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async resetDatabase(baseDate: Date = new Date()): Promise<void> {
    await this.mutex.runExclusive(async () => {
      await this.client.auth.signOut().catch(() => {});
      this.sesiAktif = null;
      await this.syncFromRemoteInternal(undefined, null);
      this.lastUpdatedAt = baseDate.toISOString();
    });
  }

  public exportSnapshotJson(): string {
    const payload: PersistedPayload = {
      schemaVersion: SCHEMA_VERSION,
      savedAt: this.lastUpdatedAt,
      tables: this.tables,
      sesiAktif: this.sesiAktif,
    };
    return JSON.stringify(payload);
  }

  public async importSnapshotJson(serialized: string): Promise<void> {
    await this.mutex.runExclusive(() => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(serialized);
      } catch {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Format JSON snapshot database tidak valid.',
        );
      }

      if (!parsed || typeof parsed !== 'object') {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Isi snapshot database tidak sesuai format.',
        );
      }

      const payload = parsed as Partial<PersistedPayload>;
      if (!isDatabaseTablesShape(payload.tables)) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Struktur 8 tabel pada snapshot tidak lengkap.',
        );
      }

      this.tables = cloneValue(payload.tables);
      this.sesiAktif = payload.sesiAktif ? cloneValue(payload.sesiAktif) : null;
      this.commitAndNotify(payload.savedAt);
    });
  }

  public async hydrateFromAdapter(): Promise<boolean> {
    await this.mutex.runExclusive(async () => {
      await this.syncFromRemoteInternal();
      this.ensureRealtimeSubscribed();
    });
    return true;
  }

  // ===== F01: Auth & Mode Switching =====

  public async login(email: string, password: string): Promise<SesiAktif> {
    return this.mutex.runExclusive(async () => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Email dan kata sandi wajib diisi.',
        );
      }

      const { data, error } = await this.client.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error || !data.user) {
        const msg = error?.message ?? '';
        const lower = msg.toLowerCase();
        if (
          !error ||
          lower.includes('invalid login credentials') ||
          lower.includes('invalid_credentials') ||
          lower.includes('email not confirmed')
        ) {
          throw new DineSpotError(
            'AUTH_INVALID_CREDENTIALS',
            lower.includes('email not confirmed')
              ? 'Email akun belum dikonfirmasi di Supabase Auth.'
              : 'Email atau kata sandi tidak sesuai.',
          );
        }
        throw new DineSpotError(
          'VALIDATION_ERROR',
          `Gagal masuk ke server Supabase: ${msg}`,
        );
      }

      await this.syncFromRemoteInternal(undefined, data.user);
      if (!this.sesiAktif) {
        await this.client.auth.signOut().catch(() => {});
        throw new DineSpotError(
          'AUTH_INVALID_CREDENTIALS',
          'Akun tidak ditemukan atau sedang nonaktif.',
        );
      }

      this.ensureRealtimeSubscribed();
      return cloneValue(this.sesiAktif);
    });
  }

  public async daftarPelanggan(
    input: DaftarPelangganInput,
  ): Promise<SesiAktif> {
    return this.mutex.runExclusive(async () => {
      const nama = input.nama.trim();
      const email = input.email.trim().toLowerCase();
      const noTelepon = input.noTelepon.trim();

      if (!nama || !email || input.password.length < 6) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Nama, email wajib diisi, dan kata sandi minimal 6 karakter.',
        );
      }

      const { data, error } = await this.client.auth.signUp({
        email,
        password: input.password,
        options: {
          data: {
            nama,
            no_telepon: noTelepon,
          },
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          lower.includes('already') ||
          lower.includes('exists') ||
          lower.includes('registered')
        ) {
          throw new DineSpotError(
            'AUTH_EMAIL_EXISTS',
            'Email sudah terdaftar pada DineSpot.',
          );
        }
        throw new DineSpotError('VALIDATION_ERROR', error.message);
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        throw new DineSpotError(
          'AUTH_EMAIL_EXISTS',
          'Email sudah terdaftar pada DineSpot.',
        );
      }

      if (!data.session || !data.user) {
        throw new DineSpotError(
          'AUTH_REQUIRED',
          'Pendaftaran berhasil. Silakan verifikasi email Anda sebelum masuk.',
        );
      }

      await this.syncFromRemoteInternal('PELANGGAN', data.user);
      if (!this.sesiAktif) {
        throw new DineSpotError(
          'ROLE_FORBIDDEN',
          'Akun belum memiliki keanggotaan aktif.',
        );
      }

      this.ensureRealtimeSubscribed();
      return cloneValue(this.sesiAktif);
    });
  }

  public async daftarMitra(input: DaftarMitraInput): Promise<SesiAktif> {
    return this.mutex.runExclusive(async () => {
      const nama = input.nama.trim();
      const email = input.email.trim().toLowerCase();
      const noTelepon = input.noTelepon.trim();
      const namaRestoran = input.namaRestoran.trim();
      const kategori = input.kategori.trim();
      const alamat = input.alamat.trim();
      const kecamatan = input.kecamatan.trim();
      const jamBuka = input.jamBuka.trim();
      const jamTutup = input.jamTutup.trim();

      if (!nama || !email || input.password.length < 6) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Nama, email wajib diisi, dan kata sandi minimal 6 karakter.',
        );
      }
      if (!namaRestoran || !kategori || !alamat || !kecamatan) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Nama restoran, kategori, alamat, dan kecamatan wajib diisi.',
        );
      }
      if (
        !/^\d{2}:\d{2}$/.test(jamBuka) ||
        !/^\d{2}:\d{2}$/.test(jamTutup) ||
        jamTutup <= jamBuka
      ) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Jam operasional harus berformat HH:mm dan jam tutup lebih akhir dari jam buka.',
        );
      }

      const { data, error } = await this.client.auth.signUp({
        email,
        password: input.password,
        options: {
          data: {
            nama,
            no_telepon: noTelepon,
          },
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          lower.includes('already') ||
          lower.includes('exists') ||
          lower.includes('registered')
        ) {
          throw new DineSpotError(
            'AUTH_EMAIL_EXISTS',
            'Email sudah terdaftar pada DineSpot.',
          );
        }
        throw new DineSpotError('VALIDATION_ERROR', error.message);
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        throw new DineSpotError(
          'AUTH_EMAIL_EXISTS',
          'Email sudah terdaftar pada DineSpot.',
        );
      }

      if (!data.session || !data.user) {
        throw new DineSpotError(
          'AUTH_REQUIRED',
          'Pendaftaran berhasil. Silakan verifikasi email Anda sebelum masuk.',
        );
      }

      await this.callRpc('daftar_mitra_rpc', {
        p_nama: nama,
        p_no_telepon: noTelepon,
        p_nama_restoran: namaRestoran,
        p_kategori: kategori,
        p_deskripsi: input.deskripsi?.trim() ?? '',
        p_alamat: alamat,
        p_kecamatan: kecamatan,
        p_kota: input.kota?.trim() || 'Surakarta',
        p_jam_buka: jamBuka,
        p_jam_tutup: jamTutup,
        p_kisaran_harga: input.kisaranHarga?.trim() || 'Rp25.000 - Rp75.000',
        p_telepon_restoran: input.teleponRestoran?.trim() || noTelepon,
        p_foto_url: input.fotoUrl?.trim() || null,
      });

      await this.syncFromRemoteInternal('MITRA', data.user);
      if (!this.sesiAktif) {
        throw new DineSpotError(
          'ROLE_FORBIDDEN',
          'Akun mitra belum memiliki keanggotaan aktif.',
        );
      }

      this.ensureRealtimeSubscribed();
      return cloneValue(this.sesiAktif);
    });
  }

  public async logout(): Promise<void> {
    await this.mutex.runExclusive(async () => {
      const { error } = await this.client.auth.signOut();
      if (error) {
        throw new DineSpotError('VALIDATION_ERROR', error.message);
      }
      this.sesiAktif = null;
      await this.syncFromRemoteInternal(undefined, null);
    });
  }

  public async pindahMode(modeTujuan: PeranAkun): Promise<SesiAktif> {
    return this.mutex.runExclusive(() => {
      if (!this.sesiAktif) {
        throw new DineSpotError(
          'AUTH_REQUIRED',
          'Silakan login terlebih dahulu untuk melakukan tindakan ini.',
        );
      }
      if (!this.sesiAktif.peranTersedia.includes(modeTujuan)) {
        throw new DineSpotError(
          'ROLE_FORBIDDEN',
          `Akun ini tidak memiliki akses untuk berpindah ke mode ${modeTujuan}.`,
        );
      }

      if (this.sesiAktif.modeAktif !== modeTujuan) {
        this.sesiAktif = {
          ...this.sesiAktif,
          modeAktif: modeTujuan,
        };
        this.commitAndNotify();
      }
      return cloneValue(this.sesiAktif);
    });
  }

  public getAkunPublikById(akunId: string): AkunPublik | null {
    const akun = this.tables.akun.find(a => a.id === akunId);
    return akun ? stripAkunPassword(akun) : null;
  }

  // ===== Direktori Restoran, Menu, Meja & Slot =====

  public getDaftarRestoran(filter?: FilterRestoran): Restoran[] {
    return queryDaftarRestoran(this.tables, filter);
  }

  public getRestoranById(restoranId: string): Restoran | null {
    return queryRestoranById(this.tables, restoranId);
  }

  public async ubahProfilRestoran(
    restoranId: string,
    input: UbahRestoranInput,
  ): Promise<Restoran> {
    return this.mutex.runExclusive(async () => {
      const restoran = await this.callRpc<Restoran>('ubah_profil_restoran_rpc', {
        p_restoran_id: restoranId,
        p_nama: input.nama ?? null,
        p_kategori: input.kategori ?? null,
        p_deskripsi: input.deskripsi ?? null,
        p_alamat: input.alamat ?? null,
        p_kecamatan: input.kecamatan ?? null,
        p_jam_buka: input.jamBuka ?? null,
        p_jam_tutup: input.jamTutup ?? null,
        p_kisaran_harga: input.kisaranHarga ?? null,
        p_telepon: input.telepon ?? null,
        p_foto_url: input.fotoUrl === undefined ? null : (input.fotoUrl ?? ''),
      });
      await this.syncFromRemoteInternal();
      return restoran;
    });
  }

  public getMenuByRestoran(
    restoranId: string,
    hanyaTersedia = false,
  ): ItemMenu[] {
    return queryMenuByRestoran(this.tables, restoranId, hanyaTersedia);
  }

  public async tambahMenu(input: TambahMenuInput): Promise<ItemMenu> {
    return this.mutex.runExclusive(async () => {
      const menu = await this.callRpc<ItemMenu>('tambah_menu_rpc', {
        p_restoran_id: input.restoranId,
        p_nama: input.nama,
        p_kategori: input.kategori,
        p_deskripsi: input.deskripsi ?? '',
        p_harga: Math.round(input.harga),
        p_rekomendasi: Boolean(input.rekomendasi),
        p_foto_url: input.fotoUrl ?? null,
      });
      await this.syncFromRemoteInternal();
      return menu;
    });
  }

  public async ubahMenu(
    menuId: string,
    input: UbahMenuInput,
  ): Promise<ItemMenu> {
    return this.mutex.runExclusive(async () => {
      const menu = await this.callRpc<ItemMenu>('ubah_menu_rpc', {
        p_menu_id: menuId,
        p_nama: input.nama,
        p_kategori: input.kategori,
        p_deskripsi: input.deskripsi ?? '',
        p_harga: Math.round(input.harga),
        p_rekomendasi: Boolean(input.rekomendasi),
        p_foto_url: input.fotoUrl === undefined ? null : (input.fotoUrl ?? ''),
      });
      await this.syncFromRemoteInternal();
      return menu;
    });
  }

  public async ubahStatusMenu(
    menuId: string,
    tersedia: boolean,
  ): Promise<ItemMenu> {
    return this.mutex.runExclusive(async () => {
      const menu = await this.callRpc<ItemMenu>('ubah_status_menu_rpc', {
        p_menu_id: menuId,
        p_tersedia: tersedia,
      });
      await this.syncFromRemoteInternal();
      return menu;
    });
  }

  public getMejaByRestoran(restoranId: string, hanyaAktif = true): Meja[] {
    return queryMejaByRestoran(this.tables, restoranId, hanyaAktif);
  }

  public getSlotByRestoran(
    restoranId: string,
    tanggal?: string,
  ): InfoKetersediaanSlot[] {
    return querySlotByRestoran(this.tables, restoranId, tanggal);
  }

  public async tambahMeja(input: TambahMejaInput): Promise<Meja> {
    return this.mutex.runExclusive(async () => {
      const meja = await this.callRpc<Meja>('tambah_meja_rpc', {
        p_restoran_id: input.restoranId,
        p_kode_meja: input.kodeMeja,
        p_kapasitas: input.kapasitas,
        p_area: input.area,
      });
      await this.syncFromRemoteInternal();
      return meja;
    });
  }

  public async ubahMeja(
    mejaId: string,
    input: UbahMejaInput,
  ): Promise<Meja> {
    return this.mutex.runExclusive(async () => {
      const meja = await this.callRpc<Meja>('ubah_meja_rpc', {
        p_meja_id: mejaId,
        p_kode_meja: input.kodeMeja,
        p_kapasitas: input.kapasitas,
        p_area: input.area,
      });
      await this.syncFromRemoteInternal();
      return meja;
    });
  }

  public async ubahStatusMeja(mejaId: string, aktif: boolean): Promise<Meja> {
    return this.mutex.runExclusive(async () => {
      const meja = await this.callRpc<Meja>('ubah_status_meja_rpc', {
        p_meja_id: mejaId,
        p_aktif: aktif,
      });
      await this.syncFromRemoteInternal();
      return meja;
    });
  }

  public async tambahSlot(input: TambahSlotInput): Promise<Slot> {
    return this.mutex.runExclusive(async () => {
      const { iso: nowIso } = normalizeIsoTimestamp(input.nowIso);
      const slot = await this.callRpc<Slot>('tambah_slot_rpc', {
        p_restoran_id: input.restoranId,
        p_tanggal: input.tanggal,
        p_jam_mulai: input.jamMulai,
        p_jam_selesai: input.jamSelesai,
        p_batas_konfirmasi_menit: input.batasKonfirmasiMenit,
        p_now: nowIso,
      });
      await this.syncFromRemoteInternal();
      return slot;
    });
  }

  public async ubahStatusSlot(
    slotId: string,
    statusSlot: StatusSlot,
  ): Promise<Slot> {
    return this.mutex.runExclusive(async () => {
      const slot = await this.callRpc<Slot>('ubah_status_slot_rpc', {
        p_slot_id: slotId,
        p_status_slot: statusSlot,
      });
      await this.syncFromRemoteInternal();
      return slot;
    });
  }

  // ===== Reservasi & Alokasi (BR01-BR06) =====

  public getReservasiByAkun(akunId?: string): Reservasi[] {
    return queryReservasiByAkun(
      this.tables,
      akunId ?? this.sesiAktif?.akunId,
    );
  }

  public getReservasiByRestoran(restoranId: string): Reservasi[] {
    return queryReservasiByRestoran(this.tables, restoranId);
  }

  public getAlokasiByReservasi(reservasiId: string): Alokasi | null {
    return queryAlokasiByReservasi(this.tables, reservasiId);
  }

  public getReservasiByKode(kodeReservasi: string): Reservasi | null {
    return queryReservasiByKode(this.tables, kodeReservasi);
  }

  public async ajukanReservasi(
    input: AjukanReservasiInput,
  ): Promise<Reservasi> {
    return this.mutex.runExclusive(async () => {
      const { iso: nowIso } = normalizeIsoTimestamp(input.nowIso);
      const reservasi = await this.callRpc<Reservasi>('ajukan_reservasi_rpc', {
        p_restoran_id: input.restoranId,
        p_slot_id: input.slotId,
        p_jumlah_tamu: input.jumlahTamu,
        p_catatan: input.catatan ?? '',
        p_now: nowIso,
      });
      await this.syncFromRemoteInternal();
      return reservasi;
    });
  }

  public async konfirmasiReservasi(
    reservasiId: string,
    options?: { nowIso?: string },
  ): Promise<HasilKonfirmasi> {
    return this.mutex.runExclusive(async () => {
      const { iso: nowIso } = normalizeIsoTimestamp(options?.nowIso);
      const hasil = await this.callRpc<HasilKonfirmasi>(
        'konfirmasi_reservasi_rpc',
        {
          p_reservasi_id: reservasiId,
          p_now: nowIso,
        },
      );
      await this.syncFromRemoteInternal();
      return hasil;
    });
  }

  public async tolakReservasi(
    reservasiId: string,
    alasanPenolakan: string,
    options?: { nowIso?: string },
  ): Promise<Reservasi> {
    return this.mutex.runExclusive(async () => {
      const { iso: nowIso } = normalizeIsoTimestamp(options?.nowIso);
      const reservasi = await this.callRpc<Reservasi>('tolak_reservasi_rpc', {
        p_reservasi_id: reservasiId,
        p_alasan_penolakan: alasanPenolakan,
        p_now: nowIso,
      });
      await this.syncFromRemoteInternal();
      return reservasi;
    });
  }

  public async prosesKedaluwarsa(nowIso?: string): Promise<HasilKedaluwarsa> {
    return this.mutex.runExclusive(async () => {
      const { iso } = normalizeIsoTimestamp(nowIso);
      const hasil = await this.callRpc<HasilKedaluwarsa>(
        'proses_kedaluwarsa_rpc',
        {
          p_now: iso,
        },
      );
      if (hasil.jumlahKedaluwarsa > 0) {
        await this.syncFromRemoteInternal();
      }
      return hasil;
    });
  }

  public async catatKunjungan(
    input: CatatKunjunganInput,
  ): Promise<HasilKonfirmasi> {
    return this.mutex.runExclusive(async () => {
      const { iso: nowIso } = normalizeIsoTimestamp(input.nowIso);
      const hasil = await this.callRpc<HasilKonfirmasi>('catat_kunjungan_rpc', {
        p_kode_reservasi: input.kodeReservasi,
        p_restoran_id: input.restoranId ?? null,
        p_now: nowIso,
      });
      await this.syncFromRemoteInternal();
      return hasil;
    });
  }
}
