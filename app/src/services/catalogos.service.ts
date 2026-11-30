/**
 * Catálogos oficiales SIEX (FEGA) que pide el servicio de la Junta para cada
 * tratamiento. Los sirve el backend (módulo `catalogos`) desde la tabla
 * `siex_catalogos`; aquí se guardan en el móvil para usarlos sin conexión.
 */
import { api } from '@/services/api';
import { CacheResult, withOfflineCache } from '@/services/offlineCache.service';

export type SiexCatalogo =
  | 'enfermedad'
  | 'plaga'
  | 'mala_hierba'
  | 'regulador'
  | 'justificacion'
  | 'tipo_producto'
  | 'unidad'
  | 'eficacia'
  | 'estado_fenologico';

export type SiexProblematicaTipo = 'enfermedad' | 'plaga' | 'mala_hierba' | 'regulador';

export interface SiexCatalogoItem {
  codigo: number;
  descripcion: string;
}

export type SiexCatalogos = Record<SiexCatalogo, SiexCatalogoItem[]>;

export interface SiexCatalogosResponse {
  /** Versión de los ficheros cargados; null mientras no se hayan cargado. */
  version: string | null;
  catalogos: SiexCatalogos;
}

const CACHE_KEY = 'catalogos:siex';

export const catalogosService = {
  getSiex(): Promise<CacheResult<SiexCatalogosResponse>> {
    return withOfflineCache(CACHE_KEY, () => api.get<SiexCatalogosResponse>('/catalogos/siex'));
  },
};
