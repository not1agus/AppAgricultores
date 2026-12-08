/**
 * Parte una lista en trozos. Para filtros `.in(...)` de Supabase: con cientos de ids
 * la URL se hace demasiado larga.
 */
export function enTrozos<T>(lista: readonly T[], tamano: number): T[][] {
  const trozos: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) trozos.push(lista.slice(i, i + tamano));
  return trozos;
}
