import * as Crypto from 'expo-crypto';

/**
 * UUID v4 hecho en el móvil con bytes aleatorios seguros. No usa `randomUUID`
 * porque en la web solo existe con https, y la app también se abre por http en la
 * red local para probarla.
 */
export function nuevoId(): string {
  const b = Crypto.getRandomBytes(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
