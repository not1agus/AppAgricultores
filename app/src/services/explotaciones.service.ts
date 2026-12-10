/**
 * Explotaciones: la cabecera del cuaderno que se envía a la Junta. Agrupan fincas.
 * El backend valida los formatos oficiales (NIF, código REA de 14 caracteres…).
 */
import { api } from '@/services/api';
import type { ViaJunta } from '@/services/iuws.service';

export type Entorno = 'integracion' | 'produccion';

export interface Explotacion {
  id: string;
  ownerId: string;
  nombre: string;
  entorno: Entorno;
  caExplotacion: string;
  idTitular: string;
  codigoRea: string;
  codigoSiex: string | null;
  idCuaderno: number | null;
  autorizacionEstado: 'pendiente' | 'autorizada' | 'denegada';
  reaSincronizadoAt: string | null;
  esDueno: boolean;
  puedeEnviarCue: boolean;
  fincaIds: string[];
}

export interface ExplotacionInput {
  nombre: string;
  entorno?: Entorno;
  caExplotacion: string;
  idTitular: string;
  codigoRea: string;
  codigoSiex?: string;
}

/** Resultado de traer los recintos (DGC) de la explotación desde la Junta. */
export interface ResumenRea {
  codigoRea: string;
  sincronizadoAt: string;
  parcelasCreadas: number;
  dgcsNuevas: number;
  dgcsActualizadas: number;
  enlazadas: Array<{ parcelaId: string; parcelaNombre: string; codigoDgc: string; cultivo: number | null; variedad: number | null }>;
  sinParcela: Array<{ referencia: string; codigoDgc: string; superficieHa: number | null; cultivo: number | null; variedad: number | null }>;
  parcelasSinDgc: Array<{ id: string; nombre: string }>;
  yaNoEstan: Array<{ parcelaId: string; parcelaNombre: string; codigoDgc: string }>;
  /** Con qué llave se leyó. */
  via: ViaJunta;
}

export const explotacionesService = {
  list(): Promise<Explotacion[]> {
    return api.get<Explotacion[]>('/explotaciones');
  },
  getById(id: string): Promise<Explotacion> {
    return api.get<Explotacion>(`/explotaciones/${id}`);
  },
  create(input: ExplotacionInput): Promise<Explotacion> {
    return api.post<Explotacion>('/explotaciones', input);
  },
  update(id: string, input: Partial<Omit<ExplotacionInput, 'entorno' | 'codigoSiex'>> & { codigoSiex?: string | null }): Promise<Explotacion> {
    return api.patch<Explotacion>(`/explotaciones/${id}`, input);
  },
  vincularFinca(id: string, fincaId: string): Promise<Explotacion> {
    return api.post<Explotacion>(`/explotaciones/${id}/fincas`, { fincaId });
  },
  /** Trae los recintos del REA. Con `fincaIdParaNuevas`, crea ahí las parcelas que falten. */
  sincronizarRea(id: string, fincaIdParaNuevas?: string): Promise<ResumenRea> {
    return api.post<ResumenRea>(`/explotaciones/${id}/sincronizar-rea`, fincaIdParaNuevas ? { fincaIdParaNuevas } : {});
  },
  getMedidas(id: string, anio: number): Promise<{ anio: number; medidas: number[] }> {
    return api.get<{ anio: number; medidas: number[] }>(`/explotaciones/${id}/medidas-preventivas`, { anio });
  },
  setMedidas(id: string, anio: number, medidas: number[]): Promise<{ anio: number; medidas: number[] }> {
    return api.post<{ anio: number; medidas: number[] }>(`/explotaciones/${id}/medidas-preventivas`, { anio, medidas });
  },
};
