/**
 * Catálogos oficiales SIEX (FEGA) que pide el servicio de la Junta para cada
 * tratamiento. Los sirve el backend (módulo `catalogos`) desde la tabla
 * `siex_catalogos`; aquí se guardan en el móvil para usarlos sin conexión.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, NetworkError } from '@/services/api';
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

/** Código de cualquier catálogo del cuaderno (`GET /catalogos?nombres=`). */
export interface CatalogoItem {
  codigo: number;
  descripcion: string;
  /** false: el FEGA lo ha retirado. Se muestra en anotaciones antiguas, no se ofrece en las nuevas. */
  vigente: boolean;
  extra: Record<string, string>;
}

export interface CatalogoConVersion {
  version: string | null;
  items: CatalogoItem[];
}

interface CatalogosResponse {
  catalogos: Record<string, CatalogoConVersion>;
}

const claveCatalogo = (nombre: string) => `catalogo:${nombre}`;

/**
 * Los catálogos cambian pocas veces al año: cada uno se guarda en el móvil con su
 * versión y, sin conexión, se usa la última guardada sin caducidad.
 */
async function getCatalogos(nombres: string[]): Promise<{ catalogos: Record<string, CatalogoConVersion>; fromCache: boolean }> {
  try {
    const { catalogos } = await api.get<CatalogosResponse>('/catalogos', { nombres: nombres.join(',') });
    await Promise.all(
      Object.entries(catalogos).map(([n, c]) => AsyncStorage.setItem(claveCatalogo(n), JSON.stringify(c)).catch(() => undefined)),
    );
    return { catalogos, fromCache: false };
  } catch (err) {
    if (!(err instanceof NetworkError)) throw err;
    const guardados = await Promise.all(
      nombres.map(async (n) => {
        const raw = await AsyncStorage.getItem(claveCatalogo(n)).catch(() => null);
        return [n, raw ? (JSON.parse(raw) as CatalogoConVersion) : { version: null, items: [] }] as const;
      }),
    );
    return { catalogos: Object.fromEntries(guardados), fromCache: true };
  }
}

export const catalogosService = {
  getSiex(): Promise<CacheResult<SiexCatalogosResponse>> {
    return withOfflineCache(CACHE_KEY, () => api.get<SiexCatalogosResponse>('/catalogos/siex'));
  },
  getCatalogos,
};
