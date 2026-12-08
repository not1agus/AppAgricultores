/** "1.234,5" o "1234.5" → 1234.5; vacío o no numérico → null. */
export function leerNumero(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  const normal = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

/** Número → texto con coma decimal para un campo de formulario. */
export const numeroATexto = (n: number | undefined | null): string => (n === undefined || n === null ? '' : String(n).replace('.', ','));
