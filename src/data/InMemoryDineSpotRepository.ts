import { DineSpotError } from '../core/errors';
import { AsyncMutex } from '../core/mutex';
import { hashPasswordDemo, verifyPasswordDemo } from '../core/security';
import {
  cloneValue,
  generateKodeReservasi,
  normalizeIsoTimestamp,
  parseWibDateTimeMs,
} from '../core/time';
import {
  DineSpotRepository,
  DineSpotStorageAdapter,
  SnapshotListener,
} from './DineSpotRepository';
import {
  AjukanReservasiInput,
  Akun,
  AkunPublik,
  Alokasi,
  CatatKunjunganInput,
  DaftarPelangganInput,
  DatabaseTables,
  DineSpotSnapshot,
  FilterRestoran,
  HasilKedaluwarsa,
  HasilKonfirmasi,
  InfoKetersediaanSlot,
  ItemMenu,
  Meja,
  PeranAkun,
  PersistedPayload,
  Reservasi,
  Restoran,
  SesiAktif,
  Slot,
  StatusSlot,
  TableCounts,
  TambahMejaInput,
  TambahSlotInput,
  UbahMejaInput,
} from './models';
import { createSeedDatabase } from './seedData';

const SCHEMA_VERSION = 1;

function stripPassword(akun: Akun): AkunPublik {
  return {
    id: akun.id,
    nama: akun.nama,
    email: akun.email,
    noTelepon: akun.noTelepon,
    aktif: akun.aktif,
    dibuatPada: akun.dibuatPada,
  };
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

export class InMemoryDineSpotRepository implements DineSpotRepository {
  private tables: DatabaseTables;
  private sesiAktif: SesiAktif | null = null;
  private version = 1;
  private lastUpdatedAt: string;
  private idCounter = 100;
  private readonly mutex = new AsyncMutex();
  private readonly listeners = new Set<SnapshotListener>();
  private readonly adapter?: DineSpotStorageAdapter;

  constructor(options?: {
    initialTables?: DatabaseTables;
    baseDate?: Date;
    storageAdapter?: DineSpotStorageAdapter;
  }) {
    const base = options?.baseDate ?? new Date();
    this.tables = options?.initialTables
      ? cloneValue(options.initialTables)
      : createSeedDatabase(base);
    this.lastUpdatedAt = base.toISOString();
    this.adapter = options?.storageAdapter;
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${this.idCounter}`;
  }

  private buildSession(akun: Akun, preferredMode?: PeranAkun): SesiAktif {
    const memberships = this.tables.keanggotaan.filter(
      m => m.akunId === akun.id && m.aktif,
    );
    const peranSet = new Set<PeranAkun>();
    const restoranMitraSet = new Set<string>();

    for (const m of memberships) {
      peranSet.add(m.peran);
      if (m.peran === 'MITRA' && m.restoranId) {
        restoranMitraSet.add(m.restoranId);
      }
    }

    const peranTersedia = Array.from(peranSet);
    if (peranTersedia.length === 0) {
      throw new DineSpotError(
        'ROLE_FORBIDDEN',
        'Akun tidak memiliki keanggotaan aktif.',
      );
    }

    let modeAktif: PeranAkun;
    if (preferredMode && peranSet.has(preferredMode)) {
      modeAktif = preferredMode;
    } else if (peranSet.has('MITRA')) {
      modeAktif = 'MITRA';
    } else {
      modeAktif = 'PELANGGAN';
    }

    return {
      akunId: akun.id,
      nama: akun.nama,
      email: akun.email,
      peranTersedia,
      modeAktif,
      restoranMitraIds: Array.from(restoranMitraSet),
      loginPada: new Date().toISOString(),
    };
  }

  private commitAndNotify(nowIso?: string): void {
    this.version += 1;
    this.lastUpdatedAt = nowIso ?? new Date().toISOString();
    const snapshot = this.getSnapshot();
    this.listeners.forEach(listener => listener(snapshot));

    if (this.adapter) {
      const serialized = this.exportSnapshotJson();
      this.adapter.save(serialized).catch(() => {
        // Persistensi adapter bersifat best-effort agar UI tetap responsif.
      });
    }
  }

  private requireAuth(): SesiAktif {
    if (!this.sesiAktif) {
      throw new DineSpotError(
        'AUTH_REQUIRED',
        'Silakan login terlebih dahulu untuk melakukan tindakan ini.',
      );
    }
    return this.sesiAktif;
  }

  private requireMitraForRestaurant(restoranId: string): SesiAktif {
    const sesi = this.requireAuth();
    if (sesi.modeAktif !== 'MITRA') {
      throw new DineSpotError(
        'ROLE_FORBIDDEN',
        'Beralihlah ke mode MITRA terlebih dahulu untuk mengelola reservasi restoran.',
      );
    }
    if (!sesi.restoranMitraIds.includes(restoranId)) {
      throw new DineSpotError(
        'ROLE_FORBIDDEN',
        'Akun mitra Anda tidak memiliki akses ke restoran ini.',
      );
    }
    return sesi;
  }

  private expireOverdueInternal(nowIso: string, nowMs: number): HasilKedaluwarsa {
    const expiredIds: string[] = [];

    for (const r of this.tables.reservasi) {
      if (r.status !== 'MENUNGGU') {
        continue;
      }
      const slot = this.tables.slot.find(s => s.id === r.slotId);
      const batasMs = Date.parse(r.batasKonfirmasiPada);
      const slotStartMs = slot
        ? parseWibDateTimeMs(slot.tanggal, slot.jamMulai)
        : Infinity;

      if (nowMs >= batasMs || nowMs >= slotStartMs) {
        r.status = 'KEDALUWARSA';
        r.diperbaruiPada = nowIso;
        expiredIds.push(r.id);

        for (const alokasi of this.tables.alokasi) {
          if (alokasi.reservasiId === r.id && alokasi.status === 'AKTIF') {
            alokasi.status = 'DILEPAS';
            alokasi.dilepasPada = nowIso;
          }
        }
      }
    }

    return {
      jumlahKedaluwarsa: expiredIds.length,
      reservasiIds: expiredIds,
    };
  }

  private findBestFitTable(
    restoranId: string,
    slotId: string,
    jumlahTamu: number,
  ): Meja {
    const mejaTerpakai = new Set<string>(
      this.tables.alokasi
        .filter(a => a.slotId === slotId && a.status === 'AKTIF')
        .map(a => a.mejaId),
    );

    const kandidat = this.tables.meja
      .filter(
        m =>
          m.restoranId === restoranId &&
          m.aktif &&
          m.kapasitas >= jumlahTamu &&
          !mejaTerpakai.has(m.id),
      )
      .sort((a, b) => {
        if (a.kapasitas !== b.kapasitas) {
          return a.kapasitas - b.kapasitas;
        }
        return a.kodeMeja.localeCompare(b.kodeMeja);
      });

    if (kandidat.length === 0) {
      throw new DineSpotError(
        'BR03_NO_TABLE_AVAILABLE',
        `Tidak ada meja tersedia untuk ${jumlahTamu} tamu pada slot tersebut.`,
      );
    }

    return kandidat[0];
  }

  private validateSlotForReservation(
    restoranId: string,
    slotId: string,
    jumlahTamu: number,
    nowMs: number,
  ): { restoran: Restoran; slot: Slot; slotStartMs: number } {
    if (!Number.isInteger(jumlahTamu) || jumlahTamu < 1) {
      throw new DineSpotError(
        'BR01_SLOT_INVALID',
        'Jumlah tamu harus berupa bilangan bulat minimal 1 orang.',
      );
    }

    const restoran = this.tables.restoran.find(r => r.id === restoranId);
    if (!restoran || !restoran.aktif) {
      throw new DineSpotError(
        'NOT_FOUND',
        'Restoran tidak ditemukan atau sedang nonaktif.',
      );
    }

    const slot = this.tables.slot.find(
      s => s.id === slotId && s.restoranId === restoranId,
    );
    if (!slot) {
      throw new DineSpotError(
        'BR01_SLOT_INVALID',
        'Slot waktu tidak ditemukan pada restoran yang dipilih.',
      );
    }

    if (slot.statusSlot !== 'BUKA') {
      throw new DineSpotError(
        'BR01_SLOT_INVALID',
        'Slot waktu sedang ditutup dan tidak menerima reservasi.',
      );
    }

    const slotStartMs = parseWibDateTimeMs(slot.tanggal, slot.jamMulai);
    if (nowMs >= slotStartMs) {
      throw new DineSpotError(
        'BR01_SLOT_INVALID',
        'Slot waktu sudah melewati jam mulai.',
      );
    }

    const maxKapasitasMeja = this.tables.meja
      .filter(m => m.restoranId === restoranId && m.aktif)
      .reduce((max, m) => Math.max(max, m.kapasitas), 0);

    if (maxKapasitasMeja === 0 || jumlahTamu > maxKapasitasMeja) {
      throw new DineSpotError(
        'BR01_SLOT_INVALID',
        `Jumlah tamu (${jumlahTamu}) melebihi kapasitas meja terbesar (${maxKapasitasMeja}).`,
      );
    }

    return { restoran, slot, slotStartMs };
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
    return {
      akun: this.tables.akun.length,
      keanggotaan: this.tables.keanggotaan.length,
      restoran: this.tables.restoran.length,
      itemMenu: this.tables.itemMenu.length,
      meja: this.tables.meja.length,
      slot: this.tables.slot.length,
      reservasi: this.tables.reservasi.length,
      alokasi: this.tables.alokasi.length,
    };
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async resetDatabase(baseDate: Date = new Date()): Promise<void> {
    await this.mutex.runExclusive(async () => {
      this.tables = createSeedDatabase(baseDate);
      this.sesiAktif = null;
      this.commitAndNotify(baseDate.toISOString());
      if (this.adapter) {
        await this.adapter.clear();
      }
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
    if (!this.adapter) {
      return false;
    }
    const raw = await this.adapter.load();
    if (!raw) {
      return false;
    }
    await this.importSnapshotJson(raw);
    return true;
  }

  // ===== F01: Auth & Mode Switching =====

  public async login(email: string, password: string): Promise<SesiAktif> {
    return this.mutex.runExclusive(() => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Email dan kata sandi wajib diisi.',
        );
      }

      const akun = this.tables.akun.find(
        a => a.email.toLowerCase() === normalizedEmail && a.aktif,
      );
      if (!akun || !verifyPasswordDemo(password, akun.passwordHash)) {
        throw new DineSpotError(
          'AUTH_INVALID_CREDENTIALS',
          'Email atau kata sandi tidak sesuai.',
        );
      }

      const sesi = this.buildSession(akun);
      this.sesiAktif = sesi;
      this.commitAndNotify();
      return cloneValue(sesi);
    });
  }

  public async daftarPelanggan(
    input: DaftarPelangganInput,
  ): Promise<SesiAktif> {
    return this.mutex.runExclusive(() => {
      const nama = input.nama.trim();
      const email = input.email.trim().toLowerCase();
      const noTelepon = input.noTelepon.trim();

      if (!nama || !email || input.password.length < 6) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Nama, email wajib diisi, dan kata sandi minimal 6 karakter.',
        );
      }

      const exists = this.tables.akun.some(
        a => a.email.toLowerCase() === email,
      );
      if (exists) {
        throw new DineSpotError(
          'AUTH_EMAIL_EXISTS',
          'Email sudah terdaftar pada DineSpot.',
        );
      }

      const nowIso = new Date().toISOString();
      const akunBaru: Akun = {
        id: this.nextId('akun'),
        nama,
        email,
        passwordHash: hashPasswordDemo(input.password),
        noTelepon,
        aktif: true,
        dibuatPada: nowIso,
      };
      this.tables.akun.push(akunBaru);
      this.tables.keanggotaan.push({
        id: this.nextId('mship'),
        akunId: akunBaru.id,
        peran: 'PELANGGAN',
        restoranId: null,
        aktif: true,
        dibuatPada: nowIso,
      });

      const sesi = this.buildSession(akunBaru, 'PELANGGAN');
      this.sesiAktif = sesi;
      this.commitAndNotify(nowIso);
      return cloneValue(sesi);
    });
  }

  public async logout(): Promise<void> {
    await this.mutex.runExclusive(() => {
      this.sesiAktif = null;
      this.commitAndNotify();
    });
  }

  public async pindahMode(modeTujuan: PeranAkun): Promise<SesiAktif> {
    return this.mutex.runExclusive(() => {
      const sesi = this.requireAuth();
      if (!sesi.peranTersedia.includes(modeTujuan)) {
        throw new DineSpotError(
          'ROLE_FORBIDDEN',
          `Akun ini tidak memiliki akses untuk berpindah ke mode ${modeTujuan}.`,
        );
      }

      if (sesi.modeAktif !== modeTujuan) {
        this.sesiAktif = {
          ...sesi,
          modeAktif: modeTujuan,
        };
        this.commitAndNotify();
      }
      return cloneValue(this.sesiAktif as SesiAktif);
    });
  }

  public getAkunPublikById(akunId: string): AkunPublik | null {
    const akun = this.tables.akun.find(a => a.id === akunId);
    return akun ? stripPassword(akun) : null;
  }

  // ===== Direktori Restoran, Menu, Meja & Slot =====

  public getDaftarRestoran(filter?: FilterRestoran): Restoran[] {
    const keyword = filter?.kataKunci?.trim().toLowerCase() ?? '';
    const kecamatan = filter?.kecamatan?.trim().toLowerCase() ?? '';
    const kategori = filter?.kategori?.trim().toLowerCase() ?? '';
    const hanyaAktif = filter?.hanyaAktif ?? true;

    const list = this.tables.restoran.filter(r => {
      if (hanyaAktif && !r.aktif) {
        return false;
      }
      if (kecamatan && r.kecamatan.toLowerCase() !== kecamatan) {
        return false;
      }
      if (kategori && r.kategori.toLowerCase() !== kategori) {
        return false;
      }
      if (keyword) {
        const haystack =
          `${r.nama} ${r.kategori} ${r.deskripsi} ${r.kecamatan}`.toLowerCase();
        return haystack.includes(keyword);
      }
      return true;
    });

    return cloneValue(list);
  }

  public getRestoranById(restoranId: string): Restoran | null {
    const found = this.tables.restoran.find(r => r.id === restoranId);
    return found ? cloneValue(found) : null;
  }

  public getMenuByRestoran(
    restoranId: string,
    hanyaTersedia = false,
  ): ItemMenu[] {
    const list = this.tables.itemMenu.filter(
      m => m.restoranId === restoranId && (!hanyaTersedia || m.tersedia),
    );
    return cloneValue(list);
  }

  public getMejaByRestoran(restoranId: string, hanyaAktif = true): Meja[] {
    const list = this.tables.meja
      .filter(m => m.restoranId === restoranId && (!hanyaAktif || m.aktif))
      .sort((a, b) => a.kapasitas - b.kapasitas || a.kodeMeja.localeCompare(b.kodeMeja));
    return cloneValue(list);
  }

  public getSlotByRestoran(
    restoranId: string,
    tanggal?: string,
  ): InfoKetersediaanSlot[] {
    const mejaAktif = this.tables.meja.filter(
      m => m.restoranId === restoranId && m.aktif,
    );

    const slots = this.tables.slot
      .filter(
        s => s.restoranId === restoranId && (!tanggal || s.tanggal === tanggal),
      )
      .sort((a, b) =>
        `${a.tanggal} ${a.jamMulai}`.localeCompare(`${b.tanggal} ${b.jamMulai}`),
      );

    const info = slots.map(slot => {
      const usedTableIds = new Set(
        this.tables.alokasi
          .filter(a => a.slotId === slot.id && a.status === 'AKTIF')
          .map(a => a.mejaId),
      );
      const tersedia = mejaAktif.filter(m => !usedTableIds.has(m.id));
      const maxCap = tersedia.reduce(
        (max, m) => Math.max(max, m.kapasitas),
        0,
      );
      return {
        slot: cloneValue(slot),
        totalMejaAktif: mejaAktif.length,
        mejaTersedia: tersedia.length,
        kapasitasTerbesarTersedia: maxCap,
      };
    });

    return info;
  }

  public async tambahMeja(input: TambahMejaInput): Promise<Meja> {
    return this.mutex.runExclusive(() => {
      this.requireMitraForRestaurant(input.restoranId);
      const restoran = this.tables.restoran.find(r => r.id === input.restoranId);
      if (!restoran || !restoran.aktif) {
        throw new DineSpotError('NOT_FOUND', 'Restoran tidak ditemukan.');
      }

      const kodeMeja = input.kodeMeja.trim().toUpperCase();
      if (!kodeMeja) {
        throw new DineSpotError('VALIDATION_ERROR', 'Kode meja wajib diisi.');
      }
      if (!Number.isInteger(input.kapasitas) || input.kapasitas < 1) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Kapasitas meja harus bilangan bulat minimal 1 tamu.',
        );
      }

      const duplicate = this.tables.meja.some(
        m =>
          m.restoranId === input.restoranId &&
          m.kodeMeja.toUpperCase() === kodeMeja,
      );
      if (duplicate) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          `Kode meja ${kodeMeja} sudah terdaftar di restoran ini.`,
        );
      }

      const mejaBaru: Meja = {
        id: this.nextId('meja'),
        restoranId: input.restoranId,
        kodeMeja,
        kapasitas: input.kapasitas,
        area: input.area,
        aktif: true,
      };
      this.tables.meja.push(mejaBaru);
      this.commitAndNotify();
      return cloneValue(mejaBaru);
    });
  }

  public async ubahMeja(
    mejaId: string,
    input: UbahMejaInput,
  ): Promise<Meja> {
    return this.mutex.runExclusive(() => {
      const meja = this.tables.meja.find(m => m.id === mejaId);
      if (!meja) {
        throw new DineSpotError('NOT_FOUND', 'Meja tidak ditemukan.');
      }
      this.requireMitraForRestaurant(meja.restoranId);

      const kodeMeja = input.kodeMeja.trim().toUpperCase();
      if (!kodeMeja) {
        throw new DineSpotError('VALIDATION_ERROR', 'Kode meja wajib diisi.');
      }
      if (!Number.isInteger(input.kapasitas) || input.kapasitas < 1) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Kapasitas meja harus bilangan bulat minimal 1 tamu.',
        );
      }

      const duplicate = this.tables.meja.some(
        m =>
          m.id !== meja.id &&
          m.restoranId === meja.restoranId &&
          m.kodeMeja.toUpperCase() === kodeMeja,
      );
      if (duplicate) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          `Kode meja ${kodeMeja} sudah digunakan meja lain.`,
        );
      }

      // BR04: Tolak memperkecil kapasitas di bawah jumlah tamu pada alokasi aktif
      const activeAllocations = this.tables.alokasi.filter(
        a => a.mejaId === meja.id && a.status === 'AKTIF',
      );
      for (const alok of activeAllocations) {
        const res = this.tables.reservasi.find(r => r.id === alok.reservasiId);
        if (res && input.kapasitas < res.jumlahTamu) {
          throw new DineSpotError(
            'BR04_CONCURRENCY_CONFLICT',
            `Meja memiliki alokasi aktif untuk ${res.jumlahTamu} tamu.`,
          );
        }
      }

      meja.kodeMeja = kodeMeja;
      meja.kapasitas = input.kapasitas;
      meja.area = input.area;
      this.commitAndNotify();
      return cloneValue(meja);
    });
  }

  public async ubahStatusMeja(mejaId: string, aktif: boolean): Promise<Meja> {
    return this.mutex.runExclusive(() => {
      const meja = this.tables.meja.find(m => m.id === mejaId);
      if (!meja) {
        throw new DineSpotError('NOT_FOUND', 'Meja tidak ditemukan.');
      }
      this.requireMitraForRestaurant(meja.restoranId);

      // BR04: Tolak menonaktifkan meja yang masih memiliki alokasi aktif
      if (!aktif) {
        const hasActiveAllocation = this.tables.alokasi.some(
          a => a.mejaId === meja.id && a.status === 'AKTIF',
        );
        if (hasActiveAllocation) {
          throw new DineSpotError(
            'BR04_CONCURRENCY_CONFLICT',
            `Meja ${meja.kodeMeja} masih memiliki alokasi aktif dan tidak dapat dinonaktifkan.`,
          );
        }
      }

      meja.aktif = aktif;
      this.commitAndNotify();
      return cloneValue(meja);
    });
  }

  public async tambahSlot(input: TambahSlotInput): Promise<Slot> {
    return this.mutex.runExclusive(() => {
      this.requireMitraForRestaurant(input.restoranId);
      const restoran = this.tables.restoran.find(r => r.id === input.restoranId);
      if (!restoran || !restoran.aktif) {
        throw new DineSpotError('NOT_FOUND', 'Restoran tidak ditemukan.');
      }

      const tanggal = input.tanggal.trim();
      const jamMulai = input.jamMulai.trim();
      const jamSelesai = input.jamSelesai.trim();
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
        !/^\d{2}:\d{2}$/.test(jamMulai) ||
        !/^\d{2}:\d{2}$/.test(jamSelesai)
      ) {
        throw new DineSpotError(
          'BR01_SLOT_INVALID',
          'Format tanggal (YYYY-MM-DD) atau jam (HH:mm) tidak valid.',
        );
      }

      if (
        !Number.isInteger(input.batasKonfirmasiMenit) ||
        input.batasKonfirmasiMenit < 1
      ) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Batas konfirmasi harus minimal 1 menit.',
        );
      }

      const { iso: nowIso, ms: nowMs } = normalizeIsoTimestamp(input.nowIso);
      const startMs = parseWibDateTimeMs(tanggal, jamMulai);
      const endMs = parseWibDateTimeMs(tanggal, jamSelesai);

      if (endMs <= startMs) {
        throw new DineSpotError(
          'BR01_SLOT_INVALID',
          'Jam selesai harus lebih akhir daripada jam mulai.',
        );
      }

      if (startMs <= nowMs) {
        throw new DineSpotError(
          'BR01_SLOT_INVALID',
          'Slot baru harus dijadwalkan di waktu mendatang.',
        );
      }

      // BR01: Pastikan slot berada di dalam jam buka restoran
      const openMs = parseWibDateTimeMs(tanggal, restoran.jamBuka);
      const closeMs = parseWibDateTimeMs(tanggal, restoran.jamTutup);
      if (startMs < openMs || endMs > closeMs) {
        throw new DineSpotError(
          'BR01_SLOT_INVALID',
          `Slot harus berada di dalam jam operasional (${restoran.jamBuka} - ${restoran.jamTutup} WIB).`,
        );
      }

      // BR01: Cegah slot tumpang tindih pada restoran dan tanggal yang sama
      const overlap = this.tables.slot.some(s => {
        if (s.restoranId !== input.restoranId || s.tanggal !== tanggal) {
          return false;
        }
        const sStart = parseWibDateTimeMs(s.tanggal, s.jamMulai);
        const sEnd = parseWibDateTimeMs(s.tanggal, s.jamSelesai);
        return startMs < sEnd && endMs > sStart;
      });
      if (overlap) {
        throw new DineSpotError(
          'BR01_SLOT_INVALID',
          'Rentang waktu slot bertabrakan dengan slot yang sudah ada.',
        );
      }

      const durasiMenit = Math.round((endMs - startMs) / 60_000);
      const slotBaru: Slot = {
        id: this.nextId('slot'),
        restoranId: input.restoranId,
        tanggal,
        jamMulai,
        jamSelesai,
        durasiMenit,
        statusSlot: 'BUKA',
        batasKonfirmasiMenit: input.batasKonfirmasiMenit,
      };
      this.tables.slot.push(slotBaru);
      this.commitAndNotify(nowIso);
      return cloneValue(slotBaru);
    });
  }

  public async ubahStatusSlot(
    slotId: string,
    statusSlot: StatusSlot,
  ): Promise<Slot> {
    return this.mutex.runExclusive(() => {
      const slot = this.tables.slot.find(s => s.id === slotId);
      if (!slot) {
        throw new DineSpotError('NOT_FOUND', 'Slot tidak ditemukan.');
      }
      this.requireMitraForRestaurant(slot.restoranId);
      if (statusSlot === 'TUTUP') {
        const hasActiveAllocation = this.tables.alokasi.some(
          a => a.slotId === slot.id && a.status === 'AKTIF',
        );
        if (hasActiveAllocation) {
          throw new DineSpotError(
            'BR04_CONCURRENCY_CONFLICT',
            'Slot masih memiliki alokasi meja aktif dan tidak dapat ditutup.',
          );
        }
      }
      slot.statusSlot = statusSlot;
      this.commitAndNotify();
      return cloneValue(slot);
    });
  }

  // ===== Reservasi & Alokasi (BR01–BR06) =====

  public getReservasiByAkun(akunId?: string): Reservasi[] {
    const targetAkunId = akunId ?? this.sesiAktif?.akunId;
    if (!targetAkunId) {
      return [];
    }
    const list = this.tables.reservasi
      .filter(r => r.akunId === targetAkunId)
      .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
    return cloneValue(list);
  }

  public getReservasiByRestoran(restoranId: string): Reservasi[] {
    const list = this.tables.reservasi
      .filter(r => r.restoranId === restoranId)
      .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
    return cloneValue(list);
  }

  public getAlokasiByReservasi(reservasiId: string): Alokasi | null {
    const found =
      this.tables.alokasi.find(
        a => a.reservasiId === reservasiId && a.status === 'AKTIF',
      ) ??
      this.tables.alokasi.find(a => a.reservasiId === reservasiId) ??
      null;
    return found ? cloneValue(found) : null;
  }

  public getReservasiByKode(kodeReservasi: string): Reservasi | null {
    const normalized = kodeReservasi.trim().toUpperCase();
    const found = this.tables.reservasi.find(
      r => r.kodeReservasi.toUpperCase() === normalized,
    );
    return found ? cloneValue(found) : null;
  }

  public async ajukanReservasi(
    input: AjukanReservasiInput,
  ): Promise<Reservasi> {
    return this.mutex.runExclusive(() => {
      const sesi = this.requireAuth();
      const { iso: nowIso, ms: nowMs } = normalizeIsoTimestamp(input.nowIso);

      // BR05: Bersihkan reservasi menunggu yang sudah kedaluwarsa sebelum validasi
      const expired = this.expireOverdueInternal(nowIso, nowMs);

      // BR01: Validasi slot, restoran, waktu, dan kapasitas tamu
      const { slot, slotStartMs } = this.validateSlotForReservation(
        input.restoranId,
        input.slotId,
        input.jumlahTamu,
        nowMs,
      );

      // BR02: Cegah duplikasi reservasi aktif oleh akun & slot yang sama
      const duplicate = this.tables.reservasi.some(
        r =>
          r.akunId === sesi.akunId &&
          r.slotId === slot.id &&
          (r.status === 'MENUNGGU' || r.status === 'DIKONFIRMASI'),
      );
      if (duplicate) {
        if (expired.jumlahKedaluwarsa > 0) {
          this.commitAndNotify(nowIso);
        }
        throw new DineSpotError(
          'BR02_DUPLICATE_RESERVATION',
          'Anda sudah memiliki reservasi aktif pada slot waktu ini.',
        );
      }

      const existingCodes = new Set(
        this.tables.reservasi.map(r => r.kodeReservasi.toUpperCase()),
      );
      const kodeReservasi = generateKodeReservasi(existingCodes);
      const batasMs = Math.min(
        nowMs + slot.batasKonfirmasiMenit * 60_000,
        slotStartMs,
      );

      const reservasiBaru: Reservasi = {
        id: this.nextId('res'),
        kodeReservasi,
        restoranId: input.restoranId,
        akunId: sesi.akunId,
        slotId: slot.id,
        jumlahTamu: input.jumlahTamu,
        catatan: input.catatan?.trim() ?? '',
        status: 'MENUNGGU',
        batasKonfirmasiPada: new Date(batasMs).toISOString(),
        dibuatPada: nowIso,
        diperbaruiPada: nowIso,
        alasanPenolakan: null,
        checkInPada: null,
      };

      this.tables.reservasi.push(reservasiBaru);
      this.commitAndNotify(nowIso);
      return cloneValue(reservasiBaru);
    });
  }

  public async konfirmasiReservasi(
    reservasiId: string,
    options?: { nowIso?: string },
  ): Promise<HasilKonfirmasi> {
    return this.mutex.runExclusive(() => {
      const { iso: nowIso, ms: nowMs } = normalizeIsoTimestamp(options?.nowIso);
      const expired = this.expireOverdueInternal(nowIso, nowMs);

      const reservasi = this.tables.reservasi.find(r => r.id === reservasiId);
      if (!reservasi) {
        if (expired.jumlahKedaluwarsa > 0) {
          this.commitAndNotify(nowIso);
        }
        throw new DineSpotError('NOT_FOUND', 'Reservasi tidak ditemukan.');
      }

      this.requireMitraForRestaurant(reservasi.restoranId);

      if (reservasi.status === 'KEDALUWARSA') {
        if (expired.jumlahKedaluwarsa > 0) {
          this.commitAndNotify(nowIso);
        }
        throw new DineSpotError(
          'BR05_RESERVATION_EXPIRED',
          'Reservasi sudah kedaluwarsa dan tidak dapat dikonfirmasi.',
        );
      }

      if (reservasi.status !== 'MENUNGGU') {
        throw new DineSpotError(
          'BR04_CONCURRENCY_CONFLICT',
          `Reservasi berstatus ${reservasi.status} dan tidak dapat dikonfirmasi ulang.`,
        );
      }

      // BR03: Pilih meja aktif terkecil yang muat dan belum teralokasi
      const meja = this.findBestFitTable(
        reservasi.restoranId,
        reservasi.slotId,
        reservasi.jumlahTamu,
      );

      // BR04: Guard tambahan untuk memastikan invarian unik (mejaId + slotId + AKTIF)
      const doubleBooked = this.tables.alokasi.some(
        a =>
          a.mejaId === meja.id &&
          a.slotId === reservasi.slotId &&
          a.status === 'AKTIF',
      );
      if (doubleBooked) {
        throw new DineSpotError(
          'BR04_CONCURRENCY_CONFLICT',
          `Konflik alokasi terdeteksi pada meja ${meja.kodeMeja}.`,
        );
      }

      const alokasiBaru: Alokasi = {
        id: this.nextId('alok'),
        reservasiId: reservasi.id,
        mejaId: meja.id,
        slotId: reservasi.slotId,
        status: 'AKTIF',
        dialokasikanPada: nowIso,
        dilepasPada: null,
      };

      this.tables.alokasi.push(alokasiBaru);
      reservasi.status = 'DIKONFIRMASI';
      reservasi.diperbaruiPada = nowIso;
      reservasi.alasanPenolakan = null;

      this.commitAndNotify(nowIso);
      return {
        reservasi: cloneValue(reservasi),
        alokasi: cloneValue(alokasiBaru),
        meja: cloneValue(meja),
      };
    });
  }

  public async tolakReservasi(
    reservasiId: string,
    alasanPenolakan: string,
    options?: { nowIso?: string },
  ): Promise<Reservasi> {
    return this.mutex.runExclusive(() => {
      const { iso: nowIso, ms: nowMs } = normalizeIsoTimestamp(options?.nowIso);
      this.expireOverdueInternal(nowIso, nowMs);

      const reservasi = this.tables.reservasi.find(r => r.id === reservasiId);
      if (!reservasi) {
        throw new DineSpotError('NOT_FOUND', 'Reservasi tidak ditemukan.');
      }

      this.requireMitraForRestaurant(reservasi.restoranId);

      if (reservasi.status !== 'MENUNGGU') {
        throw new DineSpotError(
          'BR04_CONCURRENCY_CONFLICT',
          `Hanya reservasi berstatus MENUNGGU yang dapat ditolak (saat ini: ${reservasi.status}).`,
        );
      }

      const alasan = alasanPenolakan.trim();
      if (!alasan) {
        throw new DineSpotError(
          'VALIDATION_ERROR',
          'Alasan penolakan reservasi wajib diisi.',
        );
      }

      reservasi.status = 'DITOLAK';
      reservasi.alasanPenolakan = alasan;
      reservasi.diperbaruiPada = nowIso;

      for (const alokasi of this.tables.alokasi) {
        if (alokasi.reservasiId === reservasi.id && alokasi.status === 'AKTIF') {
          alokasi.status = 'DILEPAS';
          alokasi.dilepasPada = nowIso;
        }
      }

      this.commitAndNotify(nowIso);
      return cloneValue(reservasi);
    });
  }

  public async prosesKedaluwarsa(nowIso?: string): Promise<HasilKedaluwarsa> {
    return this.mutex.runExclusive(() => {
      const { iso, ms } = normalizeIsoTimestamp(nowIso);
      const hasil = this.expireOverdueInternal(iso, ms);
      if (hasil.jumlahKedaluwarsa > 0) {
        this.commitAndNotify(iso);
      }
      return hasil;
    });
  }

  public async catatKunjungan(
    input: CatatKunjunganInput,
  ): Promise<HasilKonfirmasi> {
    return this.mutex.runExclusive(() => {
      const { iso: nowIso } = normalizeIsoTimestamp(input.nowIso);
      const normalizedCode = input.kodeReservasi.trim().toUpperCase();
      if (!normalizedCode) {
        throw new DineSpotError(
          'BR06_INVALID_CHECKIN',
          'Kode reservasi wajib diisi untuk check-in.',
        );
      }

      const reservasi = this.tables.reservasi.find(
        r => r.kodeReservasi.toUpperCase() === normalizedCode,
      );
      if (!reservasi) {
        throw new DineSpotError(
          'BR06_INVALID_CHECKIN',
          `Kode reservasi ${normalizedCode} tidak ditemukan.`,
        );
      }

      if (input.restoranId && input.restoranId !== reservasi.restoranId) {
        throw new DineSpotError(
          'BR06_INVALID_CHECKIN',
          'Kode reservasi bukan milik restoran yang dipilih.',
        );
      }

      this.requireMitraForRestaurant(reservasi.restoranId);

      if (reservasi.status !== 'DIKONFIRMASI') {
        throw new DineSpotError(
          'BR06_INVALID_CHECKIN',
          `Check-in hanya valid untuk reservasi berstatus DIKONFIRMASI (status saat ini: ${reservasi.status}).`,
        );
      }

      const alokasi = this.tables.alokasi.find(
        a => a.reservasiId === reservasi.id && a.status === 'AKTIF',
      );
      if (!alokasi) {
        throw new DineSpotError(
          'BR06_INVALID_CHECKIN',
          'Alokasi meja aktif untuk reservasi ini tidak ditemukan.',
        );
      }

      const meja = this.tables.meja.find(m => m.id === alokasi.mejaId);
      if (!meja) {
        throw new DineSpotError('NOT_FOUND', 'Data meja tidak ditemukan.');
      }

      reservasi.status = 'KUNJUNGAN_TERCATAT';
      reservasi.checkInPada = nowIso;
      reservasi.diperbaruiPada = nowIso;
      alokasi.status = 'SELESAI';
      alokasi.dilepasPada = nowIso;

      this.commitAndNotify(nowIso);
      return {
        reservasi: cloneValue(reservasi),
        alokasi: cloneValue(alokasi),
        meja: cloneValue(meja),
      };
    });
  }
}
