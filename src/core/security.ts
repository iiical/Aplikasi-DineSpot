/**
 * Hash deterministik ringan khusus lingkungan demo / offline React Native
 * tanpa dependensi native atau modul Node.js crypto.
 * Catatan: Untuk backend produksi, selalu gunakan bcrypt / argon2 di server.
 */
const DEMO_SALT = 'dinespot-solo-v1';

export function hashPasswordDemo(plainPassword: string): string {
  const input = `${DEMO_SALT}:${plainPassword}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }

  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `demo$${part1}${part2}`;
}

export function verifyPasswordDemo(
  plainPassword: string,
  expectedHash: string,
): boolean {
  return hashPasswordDemo(plainPassword) === expectedHash;
}
