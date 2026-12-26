import { DineSpotError } from '../core/errors';
import { formatWibDate, parseWibDateTimeMs } from '../core/time';
import { InfoKetersediaanSlot, StatusReservasi } from '../data/models';

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/**
 * Format angka ke mata uang Rupiah tanpa desimal (mis. Rp25.000).
 */
export function formatRupiah(nominal: number): string {
  const rounded = Math.round(nominal);
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp${formatted}`;
}

/**
 * Format tanggal YYYY-MM-DD ke tampilan ramah bahasa Indonesia (mis. Sab, 19 Des 2026).
 */
export function formatTanggalWib(tanggal: string): string {
  const parts = tanggal.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return tanggal;
  }
  const [year, month, day] = parts;
  const dateUtc = new Date(Date.UTC(year, month - 1, day));
  const hari = HARI_ID[dateUtc.getUTCDay()] ?? '';
  const bulan = BULAN_ID[month - 1] ?? '';
  return `${hari}, ${day} ${bulan} ${year}`;
}

/**
 * Format tanggal YYYY-MM-DD ke tampilan singkat (mis. Sab, 19 Des).
 */
export function formatTanggalPendekWib(tanggal: string): string {
  const parts = tanggal.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return tanggal;
  }
  const [year, month, day] = parts;
  const dateUtc = new Date(Date.UTC(year, month - 1, day));
  const hari = HARI_ID[dateUtc.getUTCDay()] ?? '';
  const bulan = BULAN_ID[month - 1] ?? '';
  return `${hari}, ${day} ${bulan}`;
}

/**
 * Format jam slot dalam WIB (mis. 17:00 - 19:00 WIB).
 */
export function formatJamSlotWib(jamMulai: string, jamSelesai: string): string {
  return `${jamMulai} - ${jamSelesai} WIB`;
}

/**
 * Format timestamp ISO (UTC) ke tampilan WIB, mis. "Sab, 19 Des · 16:00 WIB".
 */
export function formatWaktuWib(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) {
    return '-';
  }
  const shifted = new Date(ms + 7 * 60 * 60 * 1000);
  const pad = (v: number) => (v < 10 ? `0${v}` : `${v}`);
  const jam = `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
  return `${formatTanggalPendekWib(formatWibDate(new Date(ms)))} · ${jam} WIB`;
}

/**
 * Mengecek apakah slot masih di masa depan berdasarkan waktu WIB.
 */
export function isSlotMasaDepan(
  tanggal: string,
  jamMulai: string,
  nowMs: number = Date.now(),
): boolean {
  try {
    return parseWibDateTimeMs(tanggal, jamMulai) > nowMs;
  } catch {
    return false;
  }
}

/**
 * Mengecek apakah slot dapat dipilih untuk jumlah tamu tertentu (masa depan, BUKA, ada meja muat).
 */
export function isSlotTersediaUntukTamu(
  info: InfoKetersediaanSlot,
  jumlahTamu: number,
  nowMs: number = Date.now(),
): boolean {
  if (info.slot.statusSlot !== 'BUKA') {
    return false;
  }
  if (!isSlotMasaDepan(info.slot.tanggal, info.slot.jamMulai, nowMs)) {
    return false;
  }
  if (info.mejaTersedia <= 0) {
    return false;
  }
  if (jumlahTamu >= 1 && info.kapasitasTerbesarTersedia < jumlahTamu) {
    return false;
  }
  return true;
}

export interface StatusStyleMeta {
  label: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
}

const STATUS_META: Record<StatusReservasi, StatusStyleMeta> = {
  MENUNGGU: {
    label: 'Menunggu',
    backgroundColor: '#FEF3C7',
    textColor: '#92400E',
    borderColor: '#FDE68A',
  },
  DIKONFIRMASI: {
    label: 'Dikonfirmasi',
    backgroundColor: '#DCFCE7',
    textColor: '#166534',
    borderColor: '#86EFAC',
  },
  DITOLAK: {
    label: 'Ditolak',
    backgroundColor: '#FEE2E2',
    textColor: '#991B1B',
    borderColor: '#FCA5A5',
  },
  KEDALUWARSA: {
    label: 'Kedaluwarsa',
    backgroundColor: '#F5F5F4',
    textColor: '#57534E',
    borderColor: '#E7E5E4',
  },
  KUNJUNGAN_TERCATAT: {
    label: 'Kunjungan Tercatat',
    backgroundColor: '#DBEAFE',
    textColor: '#1E40AF',
    borderColor: '#93C5FD',
  },
};

export function getStatusReservasiMeta(
  status: StatusReservasi,
): StatusStyleMeta {
  return STATUS_META[status];
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof DineSpotError || err instanceof Error) {
    return err.message;
  }
  return 'Terjadi gangguan yang tidak terduga. Silakan coba lagi.';
}
