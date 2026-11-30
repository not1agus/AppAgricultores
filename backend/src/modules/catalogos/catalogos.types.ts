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
