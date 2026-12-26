import { DineSpotError } from '../core/errors';
import { cloneValue } from '../core/time';
import {
  Akun,
  AkunPublik,
  Alokasi,
  DatabaseTables,
  FilterRestoran,
  InfoKetersediaanSlot,
  ItemMenu,
  Keanggotaan,
  Meja,
  PeranAkun,
  Reservasi,
  Restoran,
  SesiAktif,
  TableCounts,
} from './models';

export function createEmptyTables(): DatabaseTables {
  return {
    akun: [],
    keanggotaan: [],
    restoran: [],
    itemMenu: [],
    meja: [],
    slot: [],
    reservasi: [],
    alokasi: [],
  };
}

export function stripAkunPassword(akun: Akun): AkunPublik {
  return {
    id: akun.id,
    nama: akun.nama,
    email: akun.email,
    noTelepon: akun.noTelepon,
    aktif: akun.aktif,
    dibuatPada: akun.dibuatPada,
  };
}

export function buildSesiFromMemberships(
  akun: Pick<Akun, 'id' | 'nama' | 'email'>,
  keanggotaan: Keanggotaan[],
  preferredMode?: PeranAkun,
  loginPada: string = new Date().toISOString(),
): SesiAktif {
  const memberships = keanggotaan.filter(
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
    loginPada,
  };
}

export function computeTableCounts(tables: DatabaseTables): TableCounts {
  return {
    akun: tables.akun.length,
    keanggotaan: tables.keanggotaan.length,
    restoran: tables.restoran.length,
    itemMenu: tables.itemMenu.length,
    meja: tables.meja.length,
    slot: tables.slot.length,
    reservasi: tables.reservasi.length,
    alokasi: tables.alokasi.length,
  };
}

export function queryDaftarRestoran(
  tables: DatabaseTables,
  filter?: FilterRestoran,
): Restoran[] {
  const keyword = filter?.kataKunci?.trim().toLowerCase() ?? '';
  const kecamatan = filter?.kecamatan?.trim().toLowerCase() ?? '';
  const kategori = filter?.kategori?.trim().toLowerCase() ?? '';
  const hanyaAktif = filter?.hanyaAktif ?? true;

  const list = tables.restoran.filter(r => {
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

export function queryRestoranById(
  tables: DatabaseTables,
  restoranId: string,
): Restoran | null {
  const found = tables.restoran.find(r => r.id === restoranId);
  return found ? cloneValue(found) : null;
}

export function queryMenuByRestoran(
  tables: DatabaseTables,
  restoranId: string,
  hanyaTersedia = false,
): ItemMenu[] {
  const list = tables.itemMenu.filter(
    m => m.restoranId === restoranId && (!hanyaTersedia || m.tersedia),
  );
  return cloneValue(list);
}

export function queryMejaByRestoran(
  tables: DatabaseTables,
  restoranId: string,
  hanyaAktif = true,
): Meja[] {
  const list = tables.meja
    .filter(m => m.restoranId === restoranId && (!hanyaAktif || m.aktif))
    .sort(
      (a, b) => a.kapasitas - b.kapasitas || a.kodeMeja.localeCompare(b.kodeMeja),
    );
  return cloneValue(list);
}

export function querySlotByRestoran(
  tables: DatabaseTables,
  restoranId: string,
  tanggal?: string,
): InfoKetersediaanSlot[] {
  const mejaAktif = tables.meja.filter(
    m => m.restoranId === restoranId && m.aktif,
  );

  const slots = tables.slot
    .filter(
      s => s.restoranId === restoranId && (!tanggal || s.tanggal === tanggal),
    )
    .sort((a, b) =>
      `${a.tanggal} ${a.jamMulai}`.localeCompare(`${b.tanggal} ${b.jamMulai}`),
    );

  return slots.map(slot => {
    const usedTableIds = new Set(
      tables.alokasi
        .filter(a => a.slotId === slot.id && a.status === 'AKTIF')
        .map(a => a.mejaId),
    );
    const tersedia = mejaAktif.filter(m => !usedTableIds.has(m.id));
    const maxCap = tersedia.reduce((max, m) => Math.max(max, m.kapasitas), 0);
    return {
      slot: cloneValue(slot),
      totalMejaAktif: mejaAktif.length,
      mejaTersedia: tersedia.length,
      kapasitasTerbesarTersedia: maxCap,
    };
  });
}

export function queryReservasiByAkun(
  tables: DatabaseTables,
  akunId?: string,
): Reservasi[] {
  if (!akunId) {
    return [];
  }
  const list = tables.reservasi
    .filter(r => r.akunId === akunId)
    .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
  return cloneValue(list);
}

export function queryReservasiByRestoran(
  tables: DatabaseTables,
  restoranId: string,
): Reservasi[] {
  const list = tables.reservasi
    .filter(r => r.restoranId === restoranId)
    .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
  return cloneValue(list);
}

export function queryAlokasiByReservasi(
  tables: DatabaseTables,
  reservasiId: string,
): Alokasi | null {
  const found =
    tables.alokasi.find(
      a => a.reservasiId === reservasiId && a.status === 'AKTIF',
    ) ??
    tables.alokasi.find(a => a.reservasiId === reservasiId) ??
    null;
  return found ? cloneValue(found) : null;
}

export function queryReservasiByKode(
  tables: DatabaseTables,
  kodeReservasi: string,
): Reservasi | null {
  const normalized = kodeReservasi.trim().toUpperCase();
  const found = tables.reservasi.find(
    r => r.kodeReservasi.toUpperCase() === normalized,
  );
  return found ? cloneValue(found) : null;
}
