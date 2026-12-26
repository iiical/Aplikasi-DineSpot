import { DineSpotError } from '../../core/errors';
import { extractErrorMessage, formatWaktuWib } from '../../utils/formatters';

export { formatWaktuWib };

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
