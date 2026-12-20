import { DineSpotError } from '../../core/errors';
import { formatWibDate } from '../../core/time';
import { extractErrorMessage, formatTanggalPendekWib } from '../../utils/formatters';

function pad2(v: number): string {
  return v < 10 ? `0${v}` : `${v}`;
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
  const jam = `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
  return `${formatTanggalPendekWib(formatWibDate(new Date(ms)))} · ${jam} WIB`;
}

/**
 * Memetakan error repository menjadi pesan untuk mitra.
 * BR03: bila meja habis saat Terima, tampilkan "Slot penuh" (status tetap Menunggu).
 */
export function pesanErrorKeputusan(err: unknown): string {
  if (err instanceof DineSpotError) {
    if (err.code === 'BR03_NO_TABLE_AVAILABLE') {
      return 'Slot penuh. Tidak ada meja kosong yang muat untuk reservasi ini. Status tetap Menunggu, Anda dapat menolak permintaan ini.';
    }
    if (err.code === 'BR05_RESERVATION_EXPIRED') {
      return 'Reservasi sudah kedaluwarsa karena melewati batas konfirmasi atau slot sudah dimulai.';
    }
  }
  return extractErrorMessage(err);
}
