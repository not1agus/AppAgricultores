/**
 * Catálogos oficiales SIEX (FEGA, Anexo VII) que pide el bloque TratamFito del
 * servicio IUWS de la Junta. Los valores coinciden con el CHECK de
 * `public.siex_catalogos` (migración 0013).
 */
export const SIEX_CATALOGOS = [
  'enfermedad',
  'plaga',
  'mala_hierba',
  'regulador',
  'justificacion',
  'tipo_producto',
  'unidad',
  'eficacia',
  'estado_fenologico',
] as const;
export type SiexCatalogo = (typeof SIEX_CATALOGOS)[number];

export interface CodigoRef {
  catalogo: SiexCatalogo;
  codigo: number;
}

export interface SiexCatalogoItem {
  codigo: number;
  descripcion: string;
}

export type SiexCatalogos = Record<SiexCatalogo, SiexCatalogoItem[]>;

export interface SiexCatalogosResponse {
  /** Versión de los ficheros cargados; null mientras la tabla esté vacía. */
  version: string | null;
  catalogos: SiexCatalogos;
}

export interface SiexCatalogoRow {
  catalogo: SiexCatalogo;
  codigo: number;
  descripcion: string;
  version: string;
}

export function codigoKey(ref: CodigoRef): string {
  return `${ref.catalogo}:${ref.codigo}`;
}

/** Referencias cuyo código no existe en su catálogo (claves `catalogo:codigo`). */
export function findUnknownCodigos(refs: CodigoRef[], known: Set<string>): CodigoRef[] {
  return refs.filter((r) => !known.has(codigoKey(r)));
}

/** Campos con códigos SIEX de un tratamiento (subconjunto de `Fitosanitario`). */
export interface SiexCodigosFields {
  siexProblematica?: { tipo: 'enfermedad' | 'plaga' | 'mala_hierba' | 'regulador'; codigo: number }[] | null;
  siexJustificacion?: number[] | null;
  siexTipoProducto?: number | null;
  siexUnidad?: number | null;
  siexEficacia?: number | null;
  siexEstadoFenologico?: number | null;
}

/** Todos los códigos SIEX de un tratamiento, cada uno con su catálogo. */
export function siexCodigosOf(f: SiexCodigosFields | null): CodigoRef[] {
  if (!f) return [];
  const refs: CodigoRef[] = (f.siexProblematica ?? []).map((p) => ({
    catalogo: p.tipo,
    codigo: p.codigo,
  }));
  for (const codigo of f.siexJustificacion ?? []) refs.push({ catalogo: 'justificacion', codigo });
  const single: Array<[SiexCatalogo, number | null | undefined]> = [
    ['tipo_producto', f.siexTipoProducto],
    ['unidad', f.siexUnidad],
    ['eficacia', f.siexEficacia],
    ['estado_fenologico', f.siexEstadoFenologico],
  ];
  for (const [catalogo, codigo] of single) {
    if (codigo != null) refs.push({ catalogo, codigo });
  }
  return refs;
}

/**
 * Códigos de `next` que no estaban ya guardados en `prev`. Al editar solo se
 * validan estos: un código guardado que el FEGA retire después no debe
 * impedir editar el resto del tratamiento.
 */
export function onlyNewCodigos(next: CodigoRef[], prev: CodigoRef[]): CodigoRef[] {
  const stored = new Set(prev.map(codigoKey));
  return next.filter((r) => !stored.has(codigoKey(r)));
}

/**
 * Lee una tabla entera en páginas. Supabase corta cada petición en el
 * máximo de filas del proyecto (1000 por defecto), y los catálogos de
 * plagas, enfermedades y malas hierbas juntos pueden superarlo.
 */
export async function collectPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize: number,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    all.push(...page);
    if (page.length < pageSize) return all;
  }
}
