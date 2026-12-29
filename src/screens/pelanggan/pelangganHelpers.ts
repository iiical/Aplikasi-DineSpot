const HARI_SINGKAT = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
const BULAN_SINGKAT = [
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

export interface ParsedDateTile {
  hari: string;
  angka: string;
  bulan: string;
}

export function parseDateTile(tanggal: string): ParsedDateTile {
  const parts = tanggal.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return { hari: '', angka: tanggal, bulan: '' };
  }
  const [year, month, day] = parts;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return {
    hari: HARI_SINGKAT[dt.getUTCDay()] ?? '',
    angka: String(day),
    bulan: BULAN_SINGKAT[month - 1] ?? '',
  };
}

export function getWaktuGreetingWib(now: Date = new Date()): string {
  const shiftedHour = new Date(now.getTime() + 7 * 60 * 60 * 1000).getUTCHours();
  if (shiftedHour < 11) {
    return 'Selamat pagi';
  }
  if (shiftedHour < 15) {
    return 'Selamat siang';
  }
  if (shiftedHour < 18) {
    return 'Selamat sore';
  }
  return 'Selamat malam';
}

export function isRestoranBukaSekarang(
  jamBuka: string,
  jamTutup: string,
  now: Date = new Date(),
): boolean {
  const parseMin = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) {
      return -1;
    }
    return h * 60 + m;
  };
  const open = parseMin(jamBuka);
  const close = parseMin(jamTutup);
  if (open < 0 || close < 0) {
    return true;
  }
  const shifted = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const cur = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  if (close >= open) {
    return cur >= open && cur <= close;
  }
  return cur >= open || cur <= close;
}

export function getShortFirstName(nama: string): string {
  return nama.trim().split(/\s+/)[0] || nama;
}
