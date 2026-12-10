import { api } from '@/services/api';
import type {
  SigpacGeometry,
  SigpacReference,
} from '@/services/sigpac.service';

export interface GeoJsonPolygon {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}

export interface Parcela {
  id: string;
  fincaId: string;
  name: string;
  sigpacRef: SigpacReference | null;
  areaHa: number | null;
  geometry: GeoJsonPolygon | null;
  /** Códigos del REA para el envío a la Junta (texto: hasta 16 cifras). */
  codigoDgc: string | null;
  codigoCultivoRea: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateParcelaInput {
  fincaId: string;
  name: string;
  areaHa?: number;
  sigpacRef?: SigpacReference;
  geometry?: SigpacGeometry;
}

export interface CreateParcelaFromSigpacInput {
  fincaId: string;
  name: string;
  reference: SigpacReference;
}

export interface UpdateParcelaInput {
  name?: string;
  areaHa?: number | null;
  sigpacRef?: SigpacReference | null;
  geometry?: SigpacGeometry | null;
  codigoDgc?: string | null;
  codigoCultivoRea?: string | null;
}

/** DGC del REA: códigos de 16 cifras como texto (pueden ser negativos). */
export interface Dgc {
  id: string;
  parcelaId: string;
  orden: number;
  codigoDgc: string | null;
  codigoDgcAjena: string | null;
  codigoCultivo: string | null;
  cultivo: number | null;
  variedad: number | null;
  sistemaExplotacion: 'S' | 'R' | null;
  sistCultivo: number | null;
  superficieHa: number | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  origen: 'rea' | 'alta' | 'manual';
}

export interface DgcInput {
  codigoDgc?: string;
  codigoCultivo?: string;
  cultivo?: number;
  variedad?: number;
  superficieHa?: number;
  sistemaExplotacion?: 'S' | 'R';
}

export const parcelasService = {
  listByFinca(fincaId: string): Promise<Parcela[]> {
    return api.get<Parcela[]>('/parcelas', { fincaId });
  },
  getById(id: string): Promise<Parcela> {
    return api.get<Parcela>(`/parcelas/${id}`);
  },
  create(input: CreateParcelaInput): Promise<Parcela> {
    return api.post<Parcela>('/parcelas', input, {
      enqueueOnOffline: { label: `Crear parcela "${input.name}"` },
    });
  },
  createFromSigpac(input: CreateParcelaFromSigpacInput): Promise<Parcela> {
    // No SIGPAC lookup offline — the external WFS won't be reachable anyway
    return api.post<Parcela>('/parcelas/from-sigpac', input);
  },
  update(id: string, input: UpdateParcelaInput): Promise<Parcela> {
    return api.patch<Parcela>(`/parcelas/${id}`, input, {
      enqueueOnOffline: { label: 'Editar parcela' },
    });
  },
  remove(id: string): Promise<void> {
    return api.delete<void>(`/parcelas/${id}`, {
      enqueueOnOffline: { label: 'Eliminar parcela' },
    });
  },
  listDgcs(parcelaId: string): Promise<Dgc[]> {
    return api.get<Dgc[]>(`/parcelas/${parcelaId}/dgcs`);
  },
  createDgc(parcelaId: string, input: DgcInput): Promise<Dgc> {
    return api.post<Dgc>(`/parcelas/${parcelaId}/dgcs`, input);
  },
  removeDgc(parcelaId: string, dgcId: string): Promise<void> {
    return api.delete<void>(`/parcelas/${parcelaId}/dgcs/${dgcId}`);
  },
};
