const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/**
 * Mengembalikan tanggal kalender zona waktu WIB (+07:00) dalam format YYYY-MM-DD.
 */
export function formatWibDate(date: Date, dayOffset = 0): string {
  const shiftedMs = date.getTime() + WIB_OFFSET_MS + dayOffset * 86_400_000;
  const shifted = new Date(shiftedMs);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate(),
  )}`;
}

/**
 * Mengubah pasangan tanggal (YYYY-MM-DD) dan jam (HH:mm) WIB menjadi epoch ms.
 */
export function parseWibDateTimeMs(tanggal: string, jam: string): number {
  const iso = `${tanggal}T${jam}:00+07:00`;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) {
    throw new Error(`Format tanggal/jam tidak valid: ${tanggal} ${jam}`);
  }
  return parsed;
}

export function normalizeIsoTimestamp(nowIso?: string): {
  iso: string;
  ms: number;
} {
  if (nowIso) {
    const ms = Date.parse(nowIso);
    if (Number.isNaN(ms)) {
      throw new Error(`Format timestamp ISO tidak valid: ${nowIso}`);
    }
    return { iso: new Date(ms).toISOString(), ms };
  }
  const now = Date.now();
  return { iso: new Date(now).toISOString(), ms: now };
}

/**
 * Membuat kode reservasi unik berformat DS-XXXXXX (tanpa karakter ambigu 0/O/1/I).
 */
export function generateKodeReservasi(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
      suffix += CODE_ALPHABET[idx];
    }
    const candidate = `DS-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  const fallback = Date.now().toString(36).toUpperCase().slice(-6);
  return `DS-${fallback}`;
}

export function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
